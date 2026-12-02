import type { BilingualText } from "@/types/polisense";

export interface IraqGovernorateMeta {
  /** Short lowercase slug identifier matching backend governorate IDs where applicable */
  id: string;
  /** Official HDX short governorate pcode (IQ01–IQ18) */
  pcode: string;
  /** Full UN OCHA COD-AB ADM1 pcode (IQG01–IQG18) */
  hdxPcode: string;
  /** Official bilingual governorate name */
  name: BilingualText;
  /** Administrative center / capital name */
  capital: BilingualText;
  /** Real-world geographic center coordinates [longitude, latitude] */
  centroid: [number, number];
  /** Ideal MapLibre zoom level when flying to this governorate */
  defaultZoom: number;
}

export const IRAQ_NATIONAL_VIEW = {
  center: [43.6793, 33.2232] as [number, number],
  zoom: 5.35,
};

/**
 * Official 18 Iraqi Governorates with HDX P-codes (IQ01–IQ18 / IQG01–IQG18)
 * and real-world WGS84 centroids [lng, lat].
 */
export const IRAQ_GOVERNORATES: readonly IraqGovernorateMeta[] = [
  {
    id: "anbar",
    pcode: "IQ01",
    hdxPcode: "IQG01",
    name: { en: "Al-Anbar", ar: "الأنبار" },
    capital: { en: "Ramadi", ar: "الرمادي" },
    centroid: [41.9196, 33.3558],
    defaultZoom: 7.1,
  },
  {
    id: "basrah",
    pcode: "IQ02",
    hdxPcode: "IQG02",
    name: { en: "Al-Basrah", ar: "البصرة" },
    capital: { en: "Basrah", ar: "البصرة" },
    centroid: [47.7835, 30.5081],
    defaultZoom: 8.2,
  },
  {
    id: "muthanna",
    pcode: "IQ03",
    hdxPcode: "IQG03",
    name: { en: "Al-Muthanna", ar: "المثنى" },
    capital: { en: "Samawah", ar: "السماوة" },
    centroid: [45.2804, 30.2512],
    defaultZoom: 7.6,
  },
  {
    id: "najaf",
    pcode: "IQ04",
    hdxPcode: "IQG04",
    name: { en: "Al-Najaf", ar: "النجف" },
    capital: { en: "Najaf", ar: "النجف" },
    centroid: [44.3353, 31.9985],
    defaultZoom: 8.1,
  },
  {
    id: "qadissiya",
    pcode: "IQ05",
    hdxPcode: "IQG05",
    name: { en: "Al-Qadissiya", ar: "القادسية" },
    capital: { en: "Diwaniyah", ar: "الديوانية" },
    centroid: [44.9255, 31.9889],
    defaultZoom: 8.4,
  },
  {
    id: "sulaymaniyah",
    pcode: "IQ06",
    hdxPcode: "IQG06",
    name: { en: "Al-Sulaymaniyah", ar: "السليمانية" },
    capital: { en: "Sulaymaniyah", ar: "السليمانية" },
    centroid: [45.4359, 35.5613],
    defaultZoom: 8.2,
  },
  {
    id: "babil",
    pcode: "IQ07",
    hdxPcode: "IQG07",
    name: { en: "Babil", ar: "بابل" },
    capital: { en: "Hillah", ar: "الحلة" },
    centroid: [44.4203, 32.4637],
    defaultZoom: 8.7,
  },
  {
    id: "baghdad",
    pcode: "IQ08",
    hdxPcode: "IQG08",
    name: { en: "Baghdad", ar: "بغداد" },
    capital: { en: "Baghdad", ar: "بغداد" },
    centroid: [44.3661, 33.3152],
    defaultZoom: 9.6,
  },
  {
    id: "duhok",
    pcode: "IQ09",
    hdxPcode: "IQG09",
    name: { en: "Duhok", ar: "دهوك" },
    capital: { en: "Duhok", ar: "دهوك" },
    centroid: [42.9884, 36.8669],
    defaultZoom: 8.6,
  },
  {
    id: "diyala",
    pcode: "IQ10",
    hdxPcode: "IQG10",
    name: { en: "Diyala", ar: "ديالى" },
    capital: { en: "Baqubah", ar: "بعقوبة" },
    centroid: [44.9834, 33.7495],
    defaultZoom: 8.1,
  },
  {
    id: "erbil",
    pcode: "IQ11",
    hdxPcode: "IQG11",
    name: { en: "Erbil", ar: "أربيل" },
    capital: { en: "Erbil", ar: "أربيل" },
    centroid: [44.0092, 36.1911],
    defaultZoom: 8.3,
  },
  {
    id: "kerbala",
    pcode: "IQ12",
    hdxPcode: "IQG12",
    name: { en: "Kerbala", ar: "كربلاء" },
    capital: { en: "Karbala", ar: "كربلاء" },
    centroid: [44.0249, 32.616],
    defaultZoom: 8.7,
  },
  {
    id: "kirkuk",
    pcode: "IQ13",
    hdxPcode: "IQG13",
    name: { en: "Kirkuk", ar: "كركوك" },
    capital: { en: "Kirkuk", ar: "كركوك" },
    centroid: [44.3922, 35.4681],
    defaultZoom: 8.5,
  },
  {
    id: "maysan",
    pcode: "IQ14",
    hdxPcode: "IQG14",
    name: { en: "Maysan", ar: "ميسان" },
    capital: { en: "Amarah", ar: "العمارة" },
    centroid: [47.1449, 31.8356],
    defaultZoom: 8.3,
  },
  {
    id: "nineveh",
    pcode: "IQ15",
    hdxPcode: "IQG15",
    name: { en: "Nineveh", ar: "نينوى" },
    capital: { en: "Mosul", ar: "الموصل" },
    centroid: [43.1577, 36.3489],
    defaultZoom: 7.7,
  },
  {
    id: "salah_al_din",
    pcode: "IQ16",
    hdxPcode: "IQG16",
    name: { en: "Salah al-Din", ar: "صلاح الدين" },
    capital: { en: "Tikrit", ar: "تكريت" },
    centroid: [43.6793, 34.5998],
    defaultZoom: 8.0,
  },
  {
    id: "thi_qar",
    pcode: "IQ17",
    hdxPcode: "IQG17",
    name: { en: "Thi-Qar", ar: "ذي قار" },
    capital: { en: "Nasiriyah", ar: "الناصرية" },
    centroid: [46.2573, 31.0439],
    defaultZoom: 8.3,
  },
  {
    id: "wasit",
    pcode: "IQ18",
    hdxPcode: "IQG18",
    name: { en: "Wasit", ar: "واسط" },
    capital: { en: "Kut", ar: "الكوت" },
    centroid: [45.8266, 32.5128],
    defaultZoom: 8.3,
  },
] as const;

export function findGovernorateMeta(
  query?: string | null
): IraqGovernorateMeta | null {
  if (!query) return null;
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;

  return (
    IRAQ_GOVERNORATES.find(
      (gov) =>
        gov.id === normalized ||
        gov.pcode.toLowerCase() === normalized ||
        gov.hdxPcode.toLowerCase() === normalized ||
        gov.name.en.toLowerCase() === normalized ||
        gov.name.ar === query.trim()
    ) ?? null
  );
}
