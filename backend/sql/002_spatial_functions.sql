-- ============================================================================
-- Polisense.AI — Migration 002: PostGIS Spatial RPC Functions
-- Target: PostgreSQL 15+ / PostGIS 3+ (Supabase SQL Editor compatible)
-- Idempotent: Safe to re-run via CREATE OR REPLACE FUNCTION
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. resolve_point_admin_area(p_lng, p_lat)
--    Maps any WGS84 point inside Iraq's bounding box (29.0-37.5 N, 38.7-48.7 E)
--    to its exact district & governorate via ST_Contains, with a nearest-centroid
--    fallback before HDX polygons are loaded. Returns 0 rows if outside Iraq.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_point_admin_area(
  p_lng DOUBLE PRECISION,
  p_lat DOUBLE PRECISION
)
RETURNS TABLE (
  governorate_id TEXT,
  governorate_name_en TEXT,
  governorate_name_ar TEXT,
  district_id TEXT,
  district_name_en TEXT,
  district_name_ar TEXT,
  resolution_method TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_point GEOMETRY(Point, 4326);
BEGIN
  IF p_lng IS NULL OR p_lat IS NULL THEN
    RETURN;
  END IF;

  -- Enforce Iraq national geographic bounding box
  IF p_lat < 29.0 OR p_lat > 37.5 OR p_lng < 38.7 OR p_lng > 48.7 THEN
    RETURN;
  END IF;

  v_point := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326);

  -- Primary match: exact ST_Contains against ADM2 district polygons
  RETURN QUERY
  SELECT
    g.id AS governorate_id,
    g.name_en AS governorate_name_en,
    g.name_ar AS governorate_name_ar,
    d.id AS district_id,
    d.name_en AS district_name_en,
    d.name_ar AS district_name_ar,
    'st_contains_district'::TEXT AS resolution_method
  FROM public.districts d
  JOIN public.governorates g ON g.id = d.governorate_id
  WHERE d.geom IS NOT NULL
    AND ST_Contains(d.geom, v_point)
  LIMIT 1;

  IF FOUND THEN
    RETURN;
  END IF;

  -- Secondary match: exact ST_Contains against ADM1 governorate polygons
  RETURN QUERY
  SELECT
    g.id AS governorate_id,
    g.name_en AS governorate_name_en,
    g.name_ar AS governorate_name_ar,
    nearest_d.id AS district_id,
    nearest_d.name_en AS district_name_en,
    nearest_d.name_ar AS district_name_ar,
    'st_contains_governorate'::TEXT AS resolution_method
  FROM public.governorates g
  LEFT JOIN LATERAL (
    SELECT d.id, d.name_en, d.name_ar
    FROM public.districts d
    WHERE d.governorate_id = g.id
      AND d.geom IS NOT NULL
    ORDER BY d.geom <-> v_point
    LIMIT 1
  ) AS nearest_d ON TRUE
  WHERE g.geom IS NOT NULL
    AND ST_Contains(g.geom, v_point)
  LIMIT 1;

  IF FOUND THEN
    RETURN;
  END IF;

  -- Pre-ETL fallback inside Iraq bounding box: nearest seeded governorate centroid
  RETURN QUERY
  SELECT
    g.id AS governorate_id,
    g.name_en AS governorate_name_en,
    g.name_ar AS governorate_name_ar,
    nearest_d.id AS district_id,
    nearest_d.name_en AS district_name_en,
    nearest_d.name_ar AS district_name_ar,
    'nearest_governorate_centroid'::TEXT AS resolution_method
  FROM public.governorates g
  LEFT JOIN LATERAL (
    SELECT d.id, d.name_en, d.name_ar
    FROM public.districts d
    WHERE d.governorate_id = g.id
      AND d.geom IS NOT NULL
    ORDER BY d.geom <-> v_point
    LIMIT 1
  ) AS nearest_d ON TRUE
  ORDER BY
    ST_SetSRID(ST_MakePoint(g.centroid_lng, g.centroid_lat), 4326)::geography
      <-> v_point::geography
  LIMIT 1;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. recompute_governorate_clusters(p_governorate_id)
--    Clusters active AI-verified reports within the last 72 hours using
--    ST_ClusterDBSCAN(eps := 0.015, minpoints := 2) (~1.5 km radius).
--    Marks clusters with >= 3 reports as verified crises and binds cluster_id.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recompute_governorate_clusters(
  p_governorate_id TEXT
)
RETURNS TABLE (
  clusters_count INTEGER,
  verified_crises_count INTEGER,
  incidents_clustered INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_rec RECORD;
  v_cluster_id UUID;
  v_clusters_count INTEGER := 0;
  v_verified_count INTEGER := 0;
  v_incidents_count INTEGER := 0;
BEGIN
  IF p_governorate_id IS NULL OR LENGTH(TRIM(p_governorate_id)) = 0 THEN
    RAISE EXCEPTION 'p_governorate_id is required';
  END IF;

  -- Remove stale clusters for this governorate (FK ON DELETE SET NULL clears cluster_id)
  DELETE FROM public.crisis_clusters
  WHERE governorate_id = p_governorate_id;

  FOR v_rec IN
    WITH active_verified AS (
      SELECT
        ci.id,
        ci.district_id,
        ci.location,
        CASE ci.ai_severity
          WHEN 'critical' THEN 3.0
          WHEN 'medium' THEN 2.0
          ELSE 1.0
        END AS severity_weight,
        ST_ClusterDBSCAN(
          ci.location::geography::geometry,
          eps := 0.015,
          minpoints := 2
        ) OVER () AS cluster_seq
      FROM public.citizen_incidents ci
      WHERE ci.governorate_id = p_governorate_id
        AND ci.ai_verified = TRUE
        AND ci.status IN ('new', 'verified', 'dispatched')
        AND ci.created_at >= NOW() - INTERVAL '72 hours'
    )
    SELECT
      av.cluster_seq,
      ARRAY_AGG(av.id) AS incident_ids,
      MODE() WITHIN GROUP (ORDER BY av.district_id) AS primary_district_id,
      ST_Centroid(ST_Collect(av.location)) AS centroid_geom,
      COUNT(*)::INTEGER AS report_count,
      ROUND(AVG(av.severity_weight)::NUMERIC, 2)::DOUBLE PRECISION AS avg_severity
    FROM active_verified av
    WHERE av.cluster_seq IS NOT NULL
    GROUP BY av.cluster_seq
  LOOP
    INSERT INTO public.crisis_clusters (
      governorate_id,
      district_id,
      centroid_lat,
      centroid_lng,
      centroid_geom,
      report_count,
      avg_severity,
      is_verified_crisis,
      updated_at
    )
    VALUES (
      p_governorate_id,
      v_rec.primary_district_id,
      ST_Y(v_rec.centroid_geom),
      ST_X(v_rec.centroid_geom),
      v_rec.centroid_geom,
      v_rec.report_count,
      v_rec.avg_severity,
      (v_rec.report_count >= 3),
      NOW()
    )
    RETURNING id INTO v_cluster_id;

    UPDATE public.citizen_incidents
    SET cluster_id = v_cluster_id
    WHERE id = ANY(v_rec.incident_ids);

    v_clusters_count := v_clusters_count + 1;
    IF v_rec.report_count >= 3 THEN
      v_verified_count := v_verified_count + 1;
    END IF;
    v_incidents_count := v_incidents_count + v_rec.report_count;
  END LOOP;

  RETURN QUERY
  SELECT v_clusters_count, v_verified_count, v_incidents_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. get_districts_geojson(p_governorate_id DEFAULT NULL)
--    Returns a valid GeoJSON FeatureCollection with full DistrictMetrics
--    properties aligned with src/types/polisense.ts for /api/v1/intelligence/overview.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_districts_geojson(
  p_governorate_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH verified_counts AS (
    SELECT
      ci.district_id,
      COUNT(*)::INTEGER AS verified_reports_count
    FROM public.citizen_incidents ci
    WHERE ci.ai_verified = TRUE
      AND ci.status IN ('new', 'verified', 'dispatched')
      AND ci.district_id IS NOT NULL
    GROUP BY ci.district_id
  ),
  features AS (
    SELECT
      jsonb_build_object(
        'type', 'Feature',
        'id', d.id,
        'geometry', ST_AsGeoJSON(d.geom)::jsonb,
        'properties', jsonb_build_object(
          'id', d.id,
          'district_id', d.id,
          'governorate_id', d.governorate_id,
          'name_en', d.name_en,
          'name_ar', d.name_ar,
          'population', d.population,
          'viirs_nightlight', d.viirs_nightlight,
          'solar_ghi', d.solar_ghi,
          'substations_count', d.substations_count,
          'hospitals_count', d.hospitals_count,
          'avg_dist_to_substation_km', d.avg_dist_to_substation_km,
          'current_temp_c', d.current_temp_c,
          'priority_score', d.priority_score,
          'confidence_score', d.confidence_score,
          'alpha_maturity', d.alpha_maturity,
          'recommended_intervention', d.recommended_intervention,
          'verified_reports_count', COALESCE(vc.verified_reports_count, 0)
        )
      ) AS feature
    FROM public.districts d
    LEFT JOIN verified_counts vc ON vc.district_id = d.id
    WHERE d.geom IS NOT NULL
      AND (p_governorate_id IS NULL OR d.governorate_id = p_governorate_id)
    ORDER BY d.priority_score DESC, d.id ASC
  )
  SELECT jsonb_build_object(
    'type', 'FeatureCollection',
    'features', COALESCE(jsonb_agg(feature), '[]'::jsonb)
  )
  FROM features;
$$;

-- Restrict cluster recomputation execution to authenticated backend/service callers
REVOKE ALL ON FUNCTION public.recompute_governorate_clusters(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recompute_governorate_clusters(TEXT) TO service_role;

GRANT EXECUTE ON FUNCTION public.resolve_point_admin_area(DOUBLE PRECISION, DOUBLE PRECISION)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_districts_geojson(TEXT)
  TO anon, authenticated, service_role;
