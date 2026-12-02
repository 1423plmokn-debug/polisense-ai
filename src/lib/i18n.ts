import type { BilingualText, Locale } from "@/types/polisense";

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

/**
 * Official Arabic transliterations and names for Iraq's ADM2 districts.
 */
export const IRAQ_DISTRICT_NAMES_AR: Record<string, string> = {
  "Abu Al-Khaseeb": "أبو الخصيب",
  "Afaq": "عفك",
  "Ain Al-Tamur": "عين التمر",
  "Al-Adhamiya": "الأعظمية",
  "Al-Amadiya": "العمادية",
  "Al-Amara": "العمارة",
  "Al-Baaj": "البعاج",
  "Al-Basrah": "البصرة",
  "Al-Chibayish": "الجبايش",
  "Al-Daur": "الدور",
  "Al-Diwaniya": "الديوانية",
  "Al-Falluja": "الفلوجة",
  "Al-Faw": "الفاو",
  "Al-Hai": "الحي",
  "Al-Hamdaniya": "الحمدانية",
  "Al-Hamza": "الحمزة",
  "Al-Hashimiya": "الهاشمية",
  "Al-Hatra": "الحضر",
  "Al-Hawiga": "الحويجة",
  "Al-Hilla": "الحلة",
  "Al-Hindiya": "الهندية",
  "Al-Kadhmiyah": "الكاظمية",
  "Al-Kahla": "الكحلاء",
  "Al-Kaim": "القائم",
  "Al-Karkh": "الكرخ",
  "Al-Khalis": "الخالص",
  "Al-Khidhir": "الخضر",
  "Al-Kufa": "الكوفة",
  "Al-Kut": "الكوت",
  "Al-Mada'in": "المدائن",
  "Al-Mahaweel": "المحاويل",
  "Al-Mahmoudiya": "المحمودية",
  "Al-Maimouna": "الميمونة",
  "Al-Manathera": "المناذرة",
  "Al-Mejar Al-Kabir": "المجر الكبير",
  "Al-Midaina": "المدينة",
  "Al-Mosul": "الموصل",
  "Al-Muqdadiya": "المقدادية",
  "Al-Mussyab": "المسيب",
  "Al-Najaf": "النجف",
  "Al-Namaniya": "النعمانية",
  "Al-Nasiriya": "الناصرية",
  "Al-Qurna": "القرنة",
  "Al-Ramadi": "الرمادي",
  "Al-Rifai": "الرفاعي",
  "Al-Risafa": "الرصافة",
  "Al-Rumaitha": "الرميثة",
  "Al-Rutba": "الرطبة",
  "Al-Salman": "السلمان",
  "Al-Samawa": "السماوة",
  "Al-Shamiya": "الشامية",
  "Al-Shatra": "الشطرة",
  "Al-Shikhan": "الشيخان",
  "Al-Shirqat": "الشرقاط",
  "Al-Sulaymaniyah": "السليمانية",
  "Al-Suwaira": "الصويرة",
  "Al-Thawra": "الصدر (الثورة)",
  "Al-Zibar": "الزيبار",
  "Al-Zubair": "الزبير",
  "Ali Al-Gharbi": "علي الغربي",
  "Ana": "عانة",
  "Aqra": "عقرة",
  "Badra": "بدرة",
  "Balad": "بلد",
  "Baladruz": "بلدروز",
  "Baquba": "بعقوبة",
  "Beygee": "بيجي",
  "Chamchamal": "جمجمال",
  "Daquq": "داقوق",
  "Derbendikhan": "دربندخان",
  "Dibis": "دبس",
  "Dokan": "دوكان",
  "Duhok": "دهوك",
  "Erbil": "أربيل",
  "Haditha": "حديثة",
  "Halabcha": "حلبجة",
  "Heet": "هيت",
  "Kalar": "كلار",
  "Kerbela": "كربلاء",
  "Khanaqin": "خانقين",
  "Kifri": "كفري",
  "Kirkuk": "كركوك",
  "Koysinjaq": "كويسنجق",
  "Makhmour": "مخمور",
  "Panjwin": "بنجوين",
  "Pshdar": "بشدر",
  "Qalat Saleh": "قلعة صالح",
  "Rania": "رانيا",
  "Rawanduz": "رواندز",
  "Samarra": "سامراء",
  "Shaqlawa": "شقلاوة",
  "Sharbazher": "شارباژێڕ",
  "Shat Al-Arab": "شط العرب",
  "Sinjar": "سنجار",
  "Sumail": "سميل",
  "Suq Al-Shoyokh": "سوق الشيوخ",
  "Telafar": "تلعفر",
  "Tikrit": "تكريت",
  "Tilkaef": "تلكيف",
  "Tooz Khurmato": "طوزخورماتو",
  "Zakho": "زاخو",
};

const DISTRICT_AR_LOOKUP: Record<string, string> = Object.fromEntries(
  Object.entries(IRAQ_DISTRICT_NAMES_AR).map(([en, ar]) => [en.toLowerCase(), ar])
);

const UNIT_AR_MAP: Record<string, string> = {
  reports: "بلاغات",
  report: "بلاغ",
  hospitals: "مستشفيات",
  hospital: "مستشفى",
  substations: "محطات تحويلية",
  substation: "محطة تحويلية",
  km: "كم",
  "nw/cm²": "نانوواط/سم²",
  "nw/cm2": "نانوواط/سم²",
  "kwh/m²": "ك.و.س/م²",
  "kwh/m2": "ك.و.س/م²",
  "°c": "°م",
  mw: "م.و",
  hours: "ساعة",
  hrs: "ساعة",
};

const FACTOR_SOURCE_AR_MAP: Record<string, string> = {
  "nasa viirs black marble": "مرصد ناسا VIIRS للإضاءة الليلية",
  "open-meteo live thermal": "مرصد Open-Meteo للحمل الحراري الحي",
  "openstreetmap power grid": "خريطة شبكة كهرباء OpenStreetMap",
  "osm & hdx iraq": "بيانات OpenStreetMap وHDX العراق",
  "gemini vision & postgis dbscan": "تحقق Gemini Vision وتجميع PostGIS",
  "hdx iraq boundaries": "حدود HDX الرسمية للعراق",
  "nasa power solar": "مرصد ناسا POWER للإشعاع الشمسي",
};

/**
 * Resolves a district name cleanly in the active locale, translating untranslated
 * English district names into their official Arabic transliterations when `locale === "ar"`.
 */
export function localizeDistrictName(
  name: BilingualText | string | null | undefined,
  locale: Locale,
  englishHint?: string
): string {
  if (!name) {
    if (locale === "ar" && englishHint) {
      return DISTRICT_AR_LOOKUP[englishHint.trim().toLowerCase()] ?? `قضاء ${englishHint}`;
    }
    return englishHint ?? "";
  }

  if (typeof name === "string") {
    const trimmed = name.trim();
    if (locale === "ar") {
      if (ARABIC_CHAR_REGEX.test(trimmed)) return trimmed;
      const mapped = DISTRICT_AR_LOOKUP[trimmed.toLowerCase()];
      return mapped ?? (trimmed ? `قضاء ${trimmed}` : "");
    }
    return trimmed;
  }

  const en = (name.en || englishHint || "").trim();
  const ar = (name.ar || "").trim();

  if (locale === "en") {
    return en || ar;
  }

  if (ar && ARABIC_CHAR_REGEX.test(ar)) {
    return ar;
  }

  const mapped = DISTRICT_AR_LOOKUP[en.toLowerCase()] ?? DISTRICT_AR_LOOKUP[ar.toLowerCase()];
  if (mapped) {
    return mapped;
  }
  return en ? `قضاء ${en}` : ar;
}

/**
 * Localizes telemetry units (e.g. `reports`, `hospitals`, `km`) for Arabic UI rendering.
 */
export function localizeUnit(unit: string, locale: Locale): string {
  const trimmed = unit.trim();
  if (locale !== "ar" || !trimmed) {
    return trimmed;
  }
  return UNIT_AR_MAP[trimmed.toLowerCase()] ?? trimmed;
}

/**
 * Localizes explainable factor & provenance source subtitles when `locale === "ar"`.
 */
export function localizeFactorSourceName(
  sourceName: string,
  locale: Locale
): string {
  const trimmed = sourceName.trim();
  if (locale !== "ar" || !trimmed) {
    return trimmed;
  }
  return FACTOR_SOURCE_AR_MAP[trimmed.toLowerCase()] ?? trimmed;
}
