import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  PrayerTimes,
} from 'adhan';
import {
  DEFAULT_PRAYER_BUFFER_MINUTES,
  MAX_PRAYER_ANCHOR_SECONDS,
  ObligatoryPrayerKey,
  PrayerCalcMethod,
} from './enums';

export interface PrayerCityOption {
  key: string;
  labelAr: string;
  countryAr: string;
  lat: number;
  lng: number;
  method: PrayerCalcMethod;
  timezones: string[];
}

export const PRAYER_CALC_METHOD_LABELS_AR: Record<PrayerCalcMethod, string> = {
  [PrayerCalcMethod.EGYPTIAN]: 'الهيئة المصرية العامة للمساحة',
  [PrayerCalcMethod.UMM_AL_QURA]: 'أم القرى (السعودية)',
  [PrayerCalcMethod.MUSLIM_WORLD_LEAGUE]: 'رابطة العالم الإسلامي',
  [PrayerCalcMethod.KARACHI]: 'جامعة كراتشي',
  [PrayerCalcMethod.NORTH_AMERICA]: 'ISNA (أمريكا الشمالية)',
  [PrayerCalcMethod.DUBAI]: 'دبي (الإمارات)',
  [PrayerCalcMethod.KUWAIT]: 'الكويت',
  [PrayerCalcMethod.QATAR]: 'قطر',
  [PrayerCalcMethod.TURKEY]: 'رئاسة الشؤون الدينية (تركيا)',
  [PrayerCalcMethod.SINGAPORE]: 'سنغافورة (MUIS)',
};

export const OBLIGATORY_PRAYER_LABELS_AR: Record<ObligatoryPrayerKey, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

export const PRAYER_CITIES: readonly PrayerCityOption[] = [
  { key: 'cairo', labelAr: 'القاهرة', countryAr: 'مصر', lat: 30.0444, lng: 31.2357, method: PrayerCalcMethod.EGYPTIAN, timezones: ['Africa/Cairo'] },
  { key: 'alexandria', labelAr: 'الإسكندرية', countryAr: 'مصر', lat: 31.2001, lng: 29.9187, method: PrayerCalcMethod.EGYPTIAN, timezones: [] },
  { key: 'riyadh', labelAr: 'الرياض', countryAr: 'السعودية', lat: 24.7136, lng: 46.6753, method: PrayerCalcMethod.UMM_AL_QURA, timezones: ['Asia/Riyadh'] },
  { key: 'jeddah', labelAr: 'جدة', countryAr: 'السعودية', lat: 21.4858, lng: 39.1925, method: PrayerCalcMethod.UMM_AL_QURA, timezones: [] },
  { key: 'makkah', labelAr: 'مكة المكرمة', countryAr: 'السعودية', lat: 21.3891, lng: 39.8579, method: PrayerCalcMethod.UMM_AL_QURA, timezones: [] },
  { key: 'madinah', labelAr: 'المدينة المنورة', countryAr: 'السعودية', lat: 24.5247, lng: 39.5692, method: PrayerCalcMethod.UMM_AL_QURA, timezones: [] },
  { key: 'dubai', labelAr: 'دبي', countryAr: 'الإمارات', lat: 25.2048, lng: 55.2708, method: PrayerCalcMethod.DUBAI, timezones: ['Asia/Dubai'] },
  { key: 'abu_dhabi', labelAr: 'أبو ظبي', countryAr: 'الإمارات', lat: 24.4539, lng: 54.3773, method: PrayerCalcMethod.DUBAI, timezones: [] },
  { key: 'doha', labelAr: 'الدوحة', countryAr: 'قطر', lat: 25.2854, lng: 51.531, method: PrayerCalcMethod.QATAR, timezones: ['Asia/Qatar'] },
  { key: 'kuwait', labelAr: 'الكويت', countryAr: 'الكويت', lat: 29.3759, lng: 47.9774, method: PrayerCalcMethod.KUWAIT, timezones: ['Asia/Kuwait'] },
  { key: 'amman', labelAr: 'عمّان', countryAr: 'الأردن', lat: 31.9454, lng: 35.9284, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Asia/Amman'] },
  { key: 'beirut', labelAr: 'بيروت', countryAr: 'لبنان', lat: 33.8938, lng: 35.5018, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Asia/Beirut'] },
  { key: 'damascus', labelAr: 'دمشق', countryAr: 'سوريا', lat: 33.5138, lng: 36.2765, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Asia/Damascus'] },
  { key: 'baghdad', labelAr: 'بغداد', countryAr: 'العراق', lat: 33.3152, lng: 44.3661, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Asia/Baghdad'] },
  { key: 'casablanca', labelAr: 'الدار البيضاء', countryAr: 'المغرب', lat: 33.5731, lng: -7.5898, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Africa/Casablanca'] },
  { key: 'tunis', labelAr: 'تونس', countryAr: 'تونس', lat: 36.8065, lng: 10.1815, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Africa/Tunis'] },
  { key: 'algiers', labelAr: 'الجزائر', countryAr: 'الجزائر', lat: 36.7538, lng: 3.0588, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Africa/Algiers'] },
  { key: 'khartoum', labelAr: 'الخرطوم', countryAr: 'السودان', lat: 15.5007, lng: 32.5599, method: PrayerCalcMethod.EGYPTIAN, timezones: ['Africa/Khartoum'] },
  { key: 'muscat', labelAr: 'مسقط', countryAr: 'عُمان', lat: 23.588, lng: 58.3829, method: PrayerCalcMethod.UMM_AL_QURA, timezones: ['Asia/Muscat'] },
  { key: 'sanaa', labelAr: 'صنعاء', countryAr: 'اليمن', lat: 15.3694, lng: 44.191, method: PrayerCalcMethod.UMM_AL_QURA, timezones: ['Asia/Aden'] },
  { key: 'istanbul', labelAr: 'إسطنبول', countryAr: 'تركيا', lat: 41.0082, lng: 28.9784, method: PrayerCalcMethod.TURKEY, timezones: ['Europe/Istanbul'] },
  { key: 'london', labelAr: 'لندن', countryAr: 'المملكة المتحدة', lat: 51.5072, lng: -0.1276, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Europe/London'] },
  { key: 'paris', labelAr: 'باريس', countryAr: 'فرنسا', lat: 48.8566, lng: 2.3522, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Europe/Paris'] },
  { key: 'berlin', labelAr: 'برلين', countryAr: 'ألمانيا', lat: 52.52, lng: 13.405, method: PrayerCalcMethod.MUSLIM_WORLD_LEAGUE, timezones: ['Europe/Berlin'] },
  { key: 'new_york', labelAr: 'نيويورك', countryAr: 'أمريكا', lat: 40.7128, lng: -74.006, method: PrayerCalcMethod.NORTH_AMERICA, timezones: ['America/New_York'] },
  { key: 'toronto', labelAr: 'تورونتو', countryAr: 'كندا', lat: 43.6532, lng: -79.3832, method: PrayerCalcMethod.NORTH_AMERICA, timezones: ['America/Toronto'] },
  { key: 'kuala_lumpur', labelAr: 'كوالالمبور', countryAr: 'ماليزيا', lat: 3.139, lng: 101.6869, method: PrayerCalcMethod.SINGAPORE, timezones: ['Asia/Kuala_Lumpur'] },
  { key: 'jakarta', labelAr: 'جاكرتا', countryAr: 'إندونيسيا', lat: -6.2088, lng: 106.8456, method: PrayerCalcMethod.SINGAPORE, timezones: ['Asia/Jakarta'] },
];

export const DEFAULT_PRAYER_CITY = PRAYER_CITIES[0]; // Cairo

export function inferDefaultPrayerLocationFromTimezone(
  timezone: string,
): PrayerCityOption {
  const normalized = timezone.trim();
  const matched = PRAYER_CITIES.find((c) => c.timezones.includes(normalized));
  return matched ?? DEFAULT_PRAYER_CITY;
}

export function findPrayerCityByKey(
  cityKey: string | null | undefined,
): PrayerCityOption | null {
  if (!cityKey) return null;
  return PRAYER_CITIES.find((c) => c.key === cityKey) ?? null;
}

function resolveCalculationParameters(
  method: PrayerCalcMethod,
): CalculationParameters {
  switch (method) {
    case PrayerCalcMethod.EGYPTIAN:
      return CalculationMethod.Egyptian();
    case PrayerCalcMethod.UMM_AL_QURA:
      return CalculationMethod.UmmAlQura();
    case PrayerCalcMethod.KARACHI:
      return CalculationMethod.Karachi();
    case PrayerCalcMethod.NORTH_AMERICA:
      return CalculationMethod.NorthAmerica();
    case PrayerCalcMethod.DUBAI:
      return CalculationMethod.Dubai();
    case PrayerCalcMethod.KUWAIT:
      return CalculationMethod.Kuwait();
    case PrayerCalcMethod.QATAR:
      return CalculationMethod.Qatar();
    case PrayerCalcMethod.TURKEY:
      return CalculationMethod.Turkey();
    case PrayerCalcMethod.SINGAPORE:
      return CalculationMethod.Singapore();
    case PrayerCalcMethod.MUSLIM_WORLD_LEAGUE:
    default:
      return CalculationMethod.MuslimWorldLeague();
  }
}

export interface NextPrayerAnchorConfig {
  lat: number;
  lng: number;
  method: PrayerCalcMethod;
  bufferMinutes?: number;
}

export interface NextPrayerAnchorResult {
  prayerKey: ObligatoryPrayerKey;
  prayerNameAr: string;
  adhanAtIso: string;
  targetEndAtIso: string;
  remainingSeconds: number;
  remainingMinutes: number;
  bufferMinutes: number;
  anchorLabel: string;
  skippedImminentPrayerNameAr: string | null;
}

function buildDayObligatoryEntries(
  coords: Coordinates,
  date: Date,
  params: CalculationParameters,
): Array<{ key: ObligatoryPrayerKey; adhanAt: Date }> {
  const times = new PrayerTimes(coords, date, params);
  return [
    { key: 'fajr', adhanAt: times.fajr },
    { key: 'dhuhr', adhanAt: times.dhuhr },
    { key: 'asr', adhanAt: times.asr },
    { key: 'maghrib', adhanAt: times.maghrib },
    { key: 'isha', adhanAt: times.isha },
  ];
}

export function computeNextPrayerAnchor(
  now: Date,
  config: NextPrayerAnchorConfig,
): NextPrayerAnchorResult | null {
  if (
    !Number.isFinite(config.lat) ||
    !Number.isFinite(config.lng) ||
    config.lat < -90 ||
    config.lat > 90 ||
    config.lng < -180 ||
    config.lng > 180
  ) {
    return null;
  }

  const bufferMinutes = Math.max(
    0,
    Math.min(30, config.bufferMinutes ?? DEFAULT_PRAYER_BUFFER_MINUTES),
  );
  const coords = new Coordinates(config.lat, config.lng);
  const params = resolveCalculationParameters(config.method);

  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const candidates = [
    ...buildDayObligatoryEntries(coords, yesterday, params),
    ...buildDayObligatoryEntries(coords, now, params),
    ...buildDayObligatoryEntries(coords, tomorrow, params),
  ]
    .sort((a, b) => a.adhanAt.getTime() - b.adhanAt.getTime())
    .filter((entry) => entry.adhanAt.getTime() > now.getTime());

  let skippedImminentPrayerNameAr: string | null = null;
  for (const entry of candidates) {
    const targetMs = entry.adhanAt.getTime() - bufferMinutes * 60_000;
    const rawRemainingSeconds = Math.floor((targetMs - now.getTime()) / 1000);
    if (rawRemainingSeconds < 60) {
      if (!skippedImminentPrayerNameAr) {
        skippedImminentPrayerNameAr = OBLIGATORY_PRAYER_LABELS_AR[entry.key];
      }
      continue;
    }

    const remainingSeconds = Math.min(
      MAX_PRAYER_ANCHOR_SECONDS,
      rawRemainingSeconds,
    );
    const prayerNameAr = OBLIGATORY_PRAYER_LABELS_AR[entry.key];
    const effectiveTargetMs =
      rawRemainingSeconds > MAX_PRAYER_ANCHOR_SECONDS
        ? now.getTime() + remainingSeconds * 1000
        : targetMs;

    return {
      prayerKey: entry.key,
      prayerNameAr,
      adhanAtIso: entry.adhanAt.toISOString(),
      targetEndAtIso: new Date(effectiveTargetMs).toISOString(),
      remainingSeconds,
      remainingMinutes: Math.max(1, Math.round(remainingSeconds / 60)),
      bufferMinutes,
      anchorLabel: `صلاة ${prayerNameAr}`,
      skippedImminentPrayerNameAr,
    };
  }

  return null;
}
