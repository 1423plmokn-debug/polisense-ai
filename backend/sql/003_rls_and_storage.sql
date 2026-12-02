-- ============================================================================
-- Polisense.AI — Migration 003: Multi-Tenant RLS Policies & Storage Bucket
-- Target: PostgreSQL 15+ / Supabase Auth + Supabase Storage
-- Idempotent: Safe to re-run (DROP POLICY IF EXISTS before CREATE POLICY)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enable Row-Level Security on All 7 Core Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.governorates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.infrastructure_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crisis_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.citizen_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.directorate_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_provenance_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 2. Helper Functions for Safe, Non-Recursive Role & Governorate Checks
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_ministry_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.directorate_profiles dp
    WHERE dp.user_id = auth.uid()
      AND dp.role = 'ministry_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.director_governorate_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT dp.governorate_id
  FROM public.directorate_profiles dp
  WHERE dp.user_id = auth.uid()
    AND dp.role = 'governorate_director'
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 3. Public Transparency Read Policies (anon + authenticated)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public read governorates" ON public.governorates;
CREATE POLICY "Public read governorates"
  ON public.governorates
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Public read districts" ON public.districts;
CREATE POLICY "Public read districts"
  ON public.districts
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Public read infrastructure assets" ON public.infrastructure_assets;
CREATE POLICY "Public read infrastructure assets"
  ON public.infrastructure_assets
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Public read crisis clusters" ON public.crisis_clusters;
CREATE POLICY "Public read crisis clusters"
  ON public.crisis_clusters
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Public read data provenance logs" ON public.data_provenance_logs;
CREATE POLICY "Public read data provenance logs"
  ON public.data_provenance_logs
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Public read verified citizen incidents" ON public.citizen_incidents;
CREATE POLICY "Public read verified citizen incidents"
  ON public.citizen_incidents
  FOR SELECT
  TO anon, authenticated
  USING (ai_verified = TRUE);

-- ----------------------------------------------------------------------------
-- 4. Directorate Profiles Self-Access & Ministry Read Access
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users read own directorate profile" ON public.directorate_profiles;
CREATE POLICY "Users read own directorate profile"
  ON public.directorate_profiles
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_ministry_admin());

-- ----------------------------------------------------------------------------
-- 5. Strict Directorate Multi-Tenant Isolation on citizen_incidents & crisis_clusters
--    - Governorate directors can view and update (status column only) within
--      their assigned governorate_id.
--    - Ministry admins can view and update across all 18 governorates.
--    - FastAPI backend (service_role) bypasses RLS for ETL and AI intake.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Directorate read scoped citizen incidents" ON public.citizen_incidents;
CREATE POLICY "Directorate read scoped citizen incidents"
  ON public.citizen_incidents
  FOR SELECT
  TO authenticated
  USING (
    public.is_ministry_admin()
    OR governorate_id = public.director_governorate_id()
  );

DROP POLICY IF EXISTS "Directorate update incident status" ON public.citizen_incidents;
CREATE POLICY "Directorate update incident status"
  ON public.citizen_incidents
  FOR UPDATE
  TO authenticated
  USING (
    public.is_ministry_admin()
    OR governorate_id = public.director_governorate_id()
  )
  WITH CHECK (
    public.is_ministry_admin()
    OR governorate_id = public.director_governorate_id()
  );

-- Restrict authenticated UPDATE privilege strictly to the `status` column
REVOKE UPDATE ON public.citizen_incidents FROM anon, authenticated;
GRANT UPDATE (status) ON public.citizen_incidents TO authenticated;

DROP POLICY IF EXISTS "Directorate read scoped crisis clusters" ON public.crisis_clusters;
CREATE POLICY "Directorate read scoped crisis clusters"
  ON public.crisis_clusters
  FOR SELECT
  TO authenticated
  USING (
    public.is_ministry_admin()
    OR governorate_id = public.director_governorate_id()
  );

DROP POLICY IF EXISTS "Directorate update scoped crisis clusters" ON public.crisis_clusters;
CREATE POLICY "Directorate update scoped crisis clusters"
  ON public.crisis_clusters
  FOR UPDATE
  TO authenticated
  USING (
    public.is_ministry_admin()
    OR governorate_id = public.director_governorate_id()
  )
  WITH CHECK (
    public.is_ministry_admin()
    OR governorate_id = public.director_governorate_id()
  );

-- ----------------------------------------------------------------------------
-- 6. Supabase Storage Bucket: incident-photos (5MB limit, JPEG/PNG/WebP)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'incident-photos',
  'incident-photos',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read incident photos" ON storage.objects;
CREATE POLICY "Public read incident photos"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'incident-photos');

DROP POLICY IF EXISTS "Validated upload incident photos" ON storage.objects;
CREATE POLICY "Validated upload incident photos"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'incident-photos'
    AND LOWER(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
  );

DROP POLICY IF EXISTS "Ministry admin delete incident photos" ON storage.objects;
CREATE POLICY "Ministry admin delete incident photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'incident-photos'
    AND public.is_ministry_admin()
  );
