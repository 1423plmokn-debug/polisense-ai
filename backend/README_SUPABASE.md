# Polisense.AI — Supabase & PostGIS Setup Guide

This guide walks through provisioning the spatial PostgreSQL + PostGIS database, multi-tenant Row-Level Security (RLS) policies, Storage bucket, and official 18-Governorate seed in Supabase.

---

## 1. Prerequisites
- A Supabase project (PostgreSQL 15+).
- Access to the **Supabase Dashboard → SQL Editor**.
- Copy `/backend/.env.example` to `/backend/.env` and populate your project keys locally (never commit `.env`).

---

## 2. Run Migrations in Order (`001` → `004`)

Open the **Supabase SQL Editor** and execute each script sequentially. All scripts are idempotent and safe to re-run.

1. **`sql/001_extensions_and_tables.sql`**
   - Enables `postgis` and `pgcrypto`.
   - Creates the 7 core tables (`governorates`, `districts`, `infrastructure_assets`, `crisis_clusters`, `citizen_incidents`, `directorate_profiles`, `data_provenance_logs`) with `GIST` spatial indexes and `BTREE` indexes.

2. **`sql/002_spatial_functions.sql`**
   - Creates the 3 PostGIS RPC functions callable from FastAPI:
     - `resolve_point_admin_area(p_lng, p_lat)` — maps Iraq coordinates via `ST_Contains` (with Iraq bounding-box nearest-centroid fallback prior to HDX polygon ingestion).
     - `recompute_governorate_clusters(p_governorate_id)` — clusters 72-hour AI-verified incidents via `ST_ClusterDBSCAN(eps := 0.015, minpoints := 2)` and promotes clusters with `report_count >= 3` to verified crises.
     - `get_districts_geojson(p_governorate_id)` — returns a GeoJSON `FeatureCollection` matching `src/types/polisense.ts`.

3. **`sql/003_rls_and_storage.sql`**
   - Enables RLS on all 7 tables.
   - Grants public read access for transparency feeds and verified citizen incidents (`ai_verified = TRUE`).
   - Enforces strict governorate-level isolation for `governorate_director` users (with `UPDATE` restricted strictly to `citizen_incidents.status`) and national scope for `ministry_admin` users.
   - Provisions the `incident-photos` public-read Storage bucket (`5MB` limit, `image/jpeg`, `image/png`, `image/webp`).

4. **`sql/004_seed_governorates.sql`**
   - Seeds the 18 official Iraqi Governorates (`IQ01`–`IQ18`) with bilingual English/Arabic names and WGS84 centroids matching `src/lib/iraqGovernorates.ts`.
   - Contains **zero mock districts, incidents, or telemetry**; Phase 5 ETL populates district polygons and live feeds.

---

## 3. Verification Queries

Run these checks in the Supabase SQL Editor after executing `001` through `004`:

```sql
-- 1. Confirm PostGIS extension is active
SELECT PostGIS_Version();

-- 2. Confirm all 18 Iraqi Governorates are seeded
SELECT id, pcode, name_en, name_ar, centroid_lng, centroid_lat
FROM public.governorates
ORDER BY id;

-- 3. Test spatial lookup for Baghdad coordinates
SELECT * FROM public.resolve_point_admin_area(44.3661, 33.3152);

-- 4. Confirm RLS is enabled across all 7 public tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 5. Confirm incident-photos storage bucket configuration
SELECT id, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'incident-photos';
```

---

## 4. Assigning Directorate Users (Optional Admin Step)

After creating user accounts in **Supabase Authentication → Users**, assign multi-tenant roles in `public.directorate_profiles`:

```sql
-- Example: Ministry-wide administrator (governorate_id MUST be NULL)
INSERT INTO public.directorate_profiles (user_id, role, governorate_id, full_name)
VALUES ('<AUTH_USER_UUID>', 'ministry_admin', NULL, 'Ministry Operations Lead');

-- Example: Baghdad Directorate official (scoped strictly to IQ08)
INSERT INTO public.directorate_profiles (user_id, role, governorate_id, full_name)
VALUES ('<AUTH_USER_UUID>', 'governorate_director', 'IQ08', 'Baghdad Directorate Lead');
```
