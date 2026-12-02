-- ============================================================================
-- Polisense.AI — Migration 001: Extensions, Spatial Schema & Indexes
-- Target: PostgreSQL 15+ / PostGIS 3+ (Supabase SQL Editor compatible)
-- Idempotent: Safe to re-run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Governorates (18 Official Iraqi Governorates, HDX IQ01–IQ18)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.governorates (
  id TEXT PRIMARY KEY,
  pcode TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  centroid_lng DOUBLE PRECISION NOT NULL,
  centroid_lat DOUBLE PRECISION NOT NULL,
  geom GEOMETRY(MultiPolygon, 4326),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_governorates_geom_gist
  ON public.governorates USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_governorates_pcode
  ON public.governorates (pcode);

-- ----------------------------------------------------------------------------
-- 2. Districts (ADM2 Subnational Boundaries + Live MCDA Telemetry)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.districts (
  id TEXT PRIMARY KEY,
  governorate_id TEXT NOT NULL REFERENCES public.governorates(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  population INTEGER NOT NULL DEFAULT 0,
  viirs_nightlight DOUBLE PRECISION NOT NULL DEFAULT 0,
  solar_ghi DOUBLE PRECISION NOT NULL DEFAULT 0,
  substations_count INTEGER NOT NULL DEFAULT 0,
  hospitals_count INTEGER NOT NULL DEFAULT 0,
  avg_dist_to_substation_km DOUBLE PRECISION NOT NULL DEFAULT 0,
  current_temp_c DOUBLE PRECISION NOT NULL DEFAULT 0,
  priority_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  confidence_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  alpha_maturity DOUBLE PRECISION NOT NULL DEFAULT 0.15,
  recommended_intervention TEXT NOT NULL DEFAULT 'grid_rehab'
    CHECK (recommended_intervention IN ('solar_microgrid', 'grid_rehab', 'hybrid_bess', 'new_substation')),
  factors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  geom GEOMETRY(MultiPolygon, 4326),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_districts_geom_gist
  ON public.districts USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_districts_governorate_id
  ON public.districts (governorate_id);

CREATE INDEX IF NOT EXISTS idx_districts_priority_score
  ON public.districts (priority_score DESC);

CREATE INDEX IF NOT EXISTS idx_districts_updated_at
  ON public.districts (updated_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Infrastructure Assets (OSM Substations, Power Plants, Hospitals, Lines)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.infrastructure_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  osm_id TEXT UNIQUE,
  district_id TEXT REFERENCES public.districts(id) ON DELETE SET NULL,
  governorate_id TEXT REFERENCES public.governorates(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL
    CHECK (asset_type IN ('substation', 'power_plant', 'hospital', 'transmission_line')),
  name TEXT,
  location GEOMETRY(Point, 4326) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_infrastructure_assets_location_gist
  ON public.infrastructure_assets USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_infrastructure_assets_governorate_id
  ON public.infrastructure_assets (governorate_id);

CREATE INDEX IF NOT EXISTS idx_infrastructure_assets_district_id
  ON public.infrastructure_assets (district_id);

CREATE INDEX IF NOT EXISTS idx_infrastructure_assets_type
  ON public.infrastructure_assets (asset_type);

CREATE INDEX IF NOT EXISTS idx_infrastructure_assets_synced_at
  ON public.infrastructure_assets (synced_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Crisis Clusters (DBSCAN Spatial Aggregations of Verified Reports)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crisis_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  governorate_id TEXT NOT NULL REFERENCES public.governorates(id) ON DELETE CASCADE,
  district_id TEXT REFERENCES public.districts(id) ON DELETE SET NULL,
  centroid_lat DOUBLE PRECISION NOT NULL,
  centroid_lng DOUBLE PRECISION NOT NULL,
  centroid_geom GEOMETRY(Point, 4326) NOT NULL,
  report_count INTEGER NOT NULL DEFAULT 1,
  avg_severity DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_verified_crisis BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crisis_clusters_centroid_gist
  ON public.crisis_clusters USING GIST (centroid_geom);

CREATE INDEX IF NOT EXISTS idx_crisis_clusters_governorate_id
  ON public.crisis_clusters (governorate_id);

CREATE INDEX IF NOT EXISTS idx_crisis_clusters_district_id
  ON public.crisis_clusters (district_id);

CREATE INDEX IF NOT EXISTS idx_crisis_clusters_verified_updated
  ON public.crisis_clusters (is_verified_crisis, updated_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Citizen Incidents (Geotagged Field Reports + AI Vision Screening)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.citizen_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  governorate_id TEXT NOT NULL REFERENCES public.governorates(id) ON DELETE CASCADE,
  district_id TEXT REFERENCES public.districts(id) ON DELETE SET NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  location GEOMETRY(Point, 4326) NOT NULL,
  description_text TEXT NOT NULL,
  outage_hours INTEGER NOT NULL CHECK (outage_hours BETWEEN 0 AND 24),
  generator_amp_price_iqd INTEGER NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL,
  image_phash TEXT,
  ai_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ai_issue_type TEXT,
  ai_severity TEXT CHECK (ai_severity IN ('critical', 'medium', 'low')),
  ai_confidence DOUBLE PRECISION NOT NULL DEFAULT 0,
  cluster_id UUID REFERENCES public.crisis_clusters(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'verified', 'dispatched', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_citizen_incidents_location_gist
  ON public.citizen_incidents USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_citizen_incidents_governorate_id
  ON public.citizen_incidents (governorate_id);

CREATE INDEX IF NOT EXISTS idx_citizen_incidents_district_id
  ON public.citizen_incidents (district_id);

CREATE INDEX IF NOT EXISTS idx_citizen_incidents_cluster_id
  ON public.citizen_incidents (cluster_id);

CREATE INDEX IF NOT EXISTS idx_citizen_incidents_status_created
  ON public.citizen_incidents (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_citizen_incidents_ai_verified_created
  ON public.citizen_incidents (ai_verified, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_citizen_incidents_image_phash
  ON public.citizen_incidents (image_phash)
  WHERE image_phash IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 6. Directorate Profiles (Multi-Tenant Role & Governorate Assignment)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.directorate_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('ministry_admin', 'governorate_director')),
  governorate_id TEXT REFERENCES public.governorates(id) ON DELETE SET NULL,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_directorate_profile_scope CHECK (
    (role = 'ministry_admin' AND governorate_id IS NULL)
    OR (role = 'governorate_director' AND governorate_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_directorate_profiles_governorate_id
  ON public.directorate_profiles (governorate_id);

-- ----------------------------------------------------------------------------
-- 7. Data Provenance Logs (Ingestion & Audit Transparency)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.data_provenance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT UNIQUE NOT NULL,
  source_url TEXT NOT NULL,
  records_updated INTEGER NOT NULL DEFAULT 0,
  sync_status TEXT NOT NULL CHECK (sync_status IN ('synced', 'running', 'error')),
  error_message TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_data_provenance_logs_synced_at
  ON public.data_provenance_logs (synced_at DESC);
