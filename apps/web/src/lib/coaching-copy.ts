import { CoachingTone, EnergyState } from '@adhd-sec-brain/shared';

export function getGreeting(
  tone: CoachingTone,
  name: string | undefined,
  hour: number,
): string {
  const displayName = name?.trim() ? `يا ${name.trim()}` : '';
  const timeSalutation =
    hour >= 4 && hour < 12
      ? 'صباح الخير'
      : hour >= 12 && hour < 18
        ? 'مساء النور'
        : 'مساء الهدوء';

  switch (tone) {
    case CoachingTone.DIRECT:
      return displayName
        ? `${timeSalutation} ${displayName}. حركة واحدة ونبدأ.`
        : `${timeSalutation}. حركة واحدة الآن.`;
    case CoachingTone.CALM:
      return displayName ? `أهلاً ${displayName}` : 'مساحتك جاهزة';
    case CoachingTone.WARM:
    default:
      return displayName
        ? `${timeSalutation} ${displayName}. نبدأ بخطوة صغيرة.`
        : `${timeSalutation}. خطوة صغيرة تكفي.`;
  }
}

export function getEnergyGuidance(
  tone: CoachingTone,
  energy: EnergyState,
): string {
  if (energy === EnergyState.HEAVY) {
    if (tone === CoachingTone.DIRECT) {
      return 'بطارية منخفضة. ابدأ بدقيقتين أو بدّل لمهمة أخف.';
    }
    if (tone === CoachingTone.CALM) {
      return 'طاقة منخفضة. يُفضّل البدء بدقيقتين.';
    }
    return 'طاقتك خفيفة اليوم. دقيقتان تكفيان للبداية.';
  }
  if (energy === EnergyState.FLOW) {
    if (tone === CoachingTone.DIRECT) {
      return 'طاقتك عالية. ابدأ جلسة ٢٥ دقيقة الآن.';
    }
    if (tone === CoachingTone.CALM) {
      return 'طاقة عالية. مناسب لجلسة ٢٥ إلى ٤٥ دقيقة.';
    }
    return 'نشاطك جيد الآن. وقت مناسب لمهمتك الأساسية.';
  }
  if (tone === CoachingTone.DIRECT) {
    return 'إيقاعك متوازن. ابدأ بأول خطوة.';
  }
  if (tone === CoachingTone.CALM) {
    return 'إيقاع متوازن. خطوة واحدة في كل مرة.';
  }
  return 'إيقاعك متوازن. خطوة صغيرة تفتح لك الباقي.';
}

export function getTaskCompletedMessage(
  tone: CoachingTone,
  taskTitle: string,
  loggedMinutes?: number,
): string {
  const minsBit =
    loggedMinutes && loggedMinutes > 0 ? ` (${loggedMinutes} د تركيز)` : '';
  switch (tone) {
    case CoachingTone.DIRECT:
      return `أُغلقت "${taskTitle}"${minsBit}. ننتقل للتالية.`;
    case CoachingTone.CALM:
      return `اكتملت "${taskTitle}"${minsBit}.`;
    case CoachingTone.WARM:
    default:
      return `تم إنجاز "${taskTitle}"${minsBit}.`;
  }
}

export function getSparkCompleteMessage(tone: CoachingTone): string {
  switch (tone) {
    case CoachingTone.DIRECT:
      return 'انتهت الدقيقتان. واصل أو خذ استراحة قصيرة:';
    case CoachingTone.CALM:
      return 'انتهت الدقيقتان. اختر خطوتك التالية:';
    case CoachingTone.WARM:
    default:
      return 'بدأت بالفعل! اختر خطوتك التالية:';
  }
}

export function getHyperfocusCheckMessage(
  tone: CoachingTone,
  minutes: number,
): string {
  switch (tone) {
    case CoachingTone.DIRECT:
      return `مرّت ${minutes} دقيقة متواصلة. اشرب ماء أو تمدّد دقيقتين.`;
    case CoachingTone.CALM:
      return `${minutes} دقيقة متواصلة. تود استراحة قصيرة أم المتابعة؟`;
    case CoachingTone.WARM:
    default:
      return `مضت ${minutes} دقيقة تركيز. خذ رشفة ماء أو استراحة قصيرة إذا احتجت.`;
  }
}

export function getReEntryMessage(
  tone: CoachingTone,
  daysAway: number,
  staleCount: number,
): string {
  if (daysAway >= 2) {
    if (tone === CoachingTone.DIRECT) {
      return `مرّت ${daysAway} أيام. صفّ القديم بضغطة وابدأ من الآن.`;
    }
    if (tone === CoachingTone.CALM) {
      return `آخر نشاط منذ ${daysAway} أيام. يمكنك تصفية المعلّق والبدء من جديد.`;
    }
    return `أهلاً بعودتك بعد ${daysAway} أيام. صفّ القديم وابدأ من اليوم.`;
  }
  if (staleCount > 0) {
    return tone === CoachingTone.CALM
      ? `${staleCount} مهام سابقة بانتظار قرار سريع.`
      : `${staleCount} مهام من الأمس. قرّر مصيرها بضغطة واحدة.`;
  }
  return tone === CoachingTone.DIRECT
    ? 'كيف طاقتك الآن؟'
    : 'كيف طاقتك الآن لنضبط البداية والمؤقت؟';
}

export function getEveningWindDownCopy(
  tone: CoachingTone,
  winsCount: number,
  focusMinutes: number,
): string {
  const summary =
    winsCount > 0 || focusMinutes > 0
      ? `أنجزت اليوم ${winsCount} مهام وركّزت ${focusMinutes} دقيقة.`
      : 'تقدّمك اليوم محفوظ.';

  switch (tone) {
    case CoachingTone.DIRECT:
      return `${summary} حدّد أول خطوة لغدٍ في ١٥ ثانية.`;
    case CoachingTone.CALM:
      return `${summary} يمكنك تجهيز أول خطوة لغدٍ.`;
    case CoachingTone.WARM:
    default:
      return `${summary} جهّز أول خطوة لغدٍ لتبدأ صباحك بوضوح.`;
  }
}

export function getEmptyNowCopy(tone: CoachingTone): string {
  switch (tone) {
    case CoachingTone.DIRECT:
      return 'لا توجد مهمة نشطة. أضف مهمة أو ابدأ جلسة حرة.';
    case CoachingTone.CALM:
      return 'لا توجد مهمة نشطة الآن.';
    case CoachingTone.WARM:
    default:
      return 'لا توجد مهمة نشطة. فرّغ فكرة بالأعلى أو ابدأ جلسة حرة.';
  }
}
