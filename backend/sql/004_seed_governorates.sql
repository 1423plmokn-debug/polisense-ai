-- ============================================================================
-- Polisense.AI — Migration 004: Official 18 Iraqi Governorates Seed (IQ01–IQ18)
-- Source alignment: src/lib/iraqGovernorates.ts (HDX COD-AB ADM1 P-codes)
-- Zero mock data: Seeds static official governorate metadata & centroids only.
-- Idempotent: Safe to re-run via ON CONFLICT (id) DO UPDATE.
-- ============================================================================

INSERT INTO public.governorates (
  id,
  pcode,
  name_en,
  name_ar,
  centroid_lng,
  centroid_lat
)
VALUES
  ('IQ01', 'IQ01', 'Al-Anbar',        'الأنبار',      41.9196, 33.3558),
  ('IQ02', 'IQ02', 'Al-Basrah',       'البصرة',       47.7835, 30.5081),
  ('IQ03', 'IQ03', 'Al-Muthanna',     'المثنى',       45.2804, 30.2512),
  ('IQ04', 'IQ04', 'Al-Najaf',        'النجف',        44.3353, 31.9985),
  ('IQ05', 'IQ05', 'Al-Qadissiya',    'القادسية',     44.9255, 31.9889),
  ('IQ06', 'IQ06', 'Al-Sulaymaniyah', 'السليمانية',   45.4359, 35.5613),
  ('IQ07', 'IQ07', 'Babil',           'بابل',         44.4203, 32.4637),
  ('IQ08', 'IQ08', 'Baghdad',         'بغداد',        44.3661, 33.3152),
  ('IQ09', 'IQ09', 'Duhok',           'دهوك',         42.9884, 36.8669),
  ('IQ10', 'IQ10', 'Diyala',          'ديالى',        44.9834, 33.7495),
  ('IQ11', 'IQ11', 'Erbil',           'أربيل',        44.0092, 36.1911),
  ('IQ12', 'IQ12', 'Kerbala',         'كربلاء',       44.0249, 32.6160),
  ('IQ13', 'IQ13', 'Kirkuk',          'كركوك',        44.3922, 35.4681),
  ('IQ14', 'IQ14', 'Maysan',          'ميسان',        47.1449, 31.8356),
  ('IQ15', 'IQ15', 'Nineveh',         'نينوى',        43.1577, 36.3489),
  ('IQ16', 'IQ16', 'Salah al-Din',    'صلاح الدين',   43.6793, 34.5998),
  ('IQ17', 'IQ17', 'Thi-Qar',         'ذي قار',       46.2573, 31.0439),
  ('IQ18', 'IQ18', 'Wasit',           'واسط',         45.8266, 32.5128)
ON CONFLICT (id) DO UPDATE
SET
  pcode = EXCLUDED.pcode,
  name_en = EXCLUDED.name_en,
  name_ar = EXCLUDED.name_ar,
  centroid_lng = EXCLUDED.centroid_lng,
  centroid_lat = EXCLUDED.centroid_lat;
