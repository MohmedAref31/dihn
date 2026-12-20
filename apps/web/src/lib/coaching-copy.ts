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
        ? `${timeSalutation} ${displayName} — لنختَر حركة واحدة ونبدأ.`
        : `${timeSalutation} — حركة واحدة فقط الآن.`;
    case CoachingTone.CALM:
      return displayName ? `أهلاً ${displayName}` : 'مساحتك جاهزة';
    case CoachingTone.WARM:
    default:
      return displayName
        ? `${timeSalutation} ${displayName} — خذها خطوة صغيرة بلا أي ضغط.`
        : `${timeSalutation} — خطوة صغيرة واحدة تكفي الآن.`;
  }
}

export function getEnergyGuidance(
  tone: CoachingTone,
  energy: EnergyState,
): string {
  if (energy === EnergyState.HEAVY) {
    if (tone === CoachingTone.DIRECT) {
      return 'بطارية منخفضة: شرارة دقيقتين فقط أو بدّل لمهمة خفيفة.';
    }
    if (tone === CoachingTone.CALM) {
      return 'وضع الطاقة المنخفضة — مقترح البدء بدقيقتين.';
    }
    return 'اليوم طاقتك خفيفة وهذا طبيعي تماماً — دقيقتان فقط تكفي لكسر الجمود.';
  }
  if (energy === EnergyState.FLOW) {
    if (tone === CoachingTone.DIRECT) {
      return 'طاقة انطلاق! التقط المهمة الآن وادخل في تدفّق ٢٥ دقيقة.';
    }
    if (tone === CoachingTone.CALM) {
      return 'طاقة عالية — جاهز لجلسة ٢٥–٤٥ دقيقة.';
    }
    return 'نشاطك جميل الآن — استثمر هذه الدفعة في مهمتك الأساسية بهدوء.';
  }
  if (tone === CoachingTone.DIRECT) {
    return 'إيقاع متوازن — خطوة البداية أمامك، اضغط وابدأ.';
  }
  if (tone === CoachingTone.CALM) {
    return 'إيقاع متوازن — خطوة واحدة في كل مرة.';
  }
  return 'إيقاع هادئ ومتوازن — خطوة صغيرة الآن تفتح الطريق للباقي.';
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
      return `تم! أغلقت "${taskTitle}"${minsBit}. رائع، التالي بهدوء.`;
    case CoachingTone.CALM:
      return `أُنجزت "${taskTitle}"${minsBit}.`;
    case CoachingTone.WARM:
    default:
      return `أحسنت! أتممت "${taskTitle}"${minsBit} — خطوة تُحسب لك اليوم.`;
  }
}

export function getSparkCompleteMessage(tone: CoachingTone): string {
  switch (tone) {
    case CoachingTone.DIRECT:
      return '★ كسرت الحاجز! واصل الزخم أو خذ استراحة قصيرة:';
    case CoachingTone.CALM:
      return 'انتهت الدقيقتان — اختر خطوتك التالية:';
    case CoachingTone.WARM:
    default:
      return '★ رائع! كسرت جمود البداية — اختر خطوتك بهدوء:';
  }
}

export function getHyperfocusCheckMessage(
  tone: CoachingTone,
  minutes: number,
): string {
  switch (tone) {
    case CoachingTone.DIRECT:
      return `مرّت ${minutes} دقيقة تركيز متواصل! اشرب ماء أو مدّد جسمك دقيقتين ثم قرّر.`;
    case CoachingTone.CALM:
      return `تنبيه لطيف: ${minutes} دقيقة متواصلة — هل تود التوقف للماء أو المتابعة؟`;
    case CoachingTone.WARM:
    default:
      return `تعمل بتركيز جميل منذ ${minutes} دقيقة — تفقّد جسمك: رشفة ماء، نفس، أو استراحة قصيرة بلا أي ذنب.`;
  }
}

export function getReEntryMessage(
  tone: CoachingTone,
  daysAway: number,
  staleCount: number,
): string {
  if (daysAway >= 2) {
    if (tone === CoachingTone.DIRECT) {
      return `عدت بعد ${daysAway} أيام — لا مشكلة أبداً! نظّف القديم بضغطة واحدة وابدأ من الآن.`;
    }
    if (tone === CoachingTone.CALM) {
      return `آخر نشاط منذ ${daysAway} أيام. يمكنك مسح المعلّق والبدء من جديد.`;
    }
    return `سعيد بعودتك بعد ${daysAway} أيام — لا توجد أي سلاسل مكسورة ولا ذنب هنا. لنرتّب اليوم بخفة.`;
  }
  if (staleCount > 0) {
    return tone === CoachingTone.CALM
      ? `${staleCount} مهام من يوم سابق بانتظار قرار سريع.`
      : `تبقّت ${staleCount} مهام من الأمس — قرّر لها بضغطة واحدة بدون أي لوم.`;
  }
  return tone === CoachingTone.DIRECT
    ? 'كيف طاقتك الآن لنضبط لك أنسب بداية؟'
    : 'كيف طاقتك الآن؟ سأكيّف لك البداية والمؤقت على مقاسك.';
}

export function getEveningWindDownCopy(
  tone: CoachingTone,
  winsCount: number,
  focusMinutes: number,
): string {
  const summary =
    winsCount > 0 || focusMinutes > 0
      ? `أنجزت اليوم ${winsCount} مهام وركّزت ${focusMinutes} دقيقة.`
      : 'يكفي أنك حاولت اليوم وحافظت على مساحتك.';

  switch (tone) {
    case CoachingTone.DIRECT:
      return `${summary} ثبّت أول حركة لغدٍ في ١٥ ثانية وأغلق يومك مرتاحاً.`;
    case CoachingTone.CALM:
      return `${summary} جهّز أول خطوة لغدٍ اختيارياً.`;
    case CoachingTone.WARM:
    default:
      return `${summary} أحسنت! جهّز أول خطوة سهلة لغدٍ حتى يستقبلك الصباح بلا حيرة.`;
  }
}

export function getEmptyNowCopy(tone: CoachingTone): string {
  switch (tone) {
    case CoachingTone.DIRECT:
      return 'المسرح فارغ — أضف مهمة سريعة أو فرّغ فكرة وابدأ فوراً.';
    case CoachingTone.CALM:
      return 'لا توجد مهمة نشطة الآن. فرّغ فكرة أو ابدأ جلسة تركيز حرة.';
    case CoachingTone.WARM:
    default:
      return 'الذهن صافٍ الآن — فرّغ ما يدور في بالك بالأعلى أو ابدأ جلسة هادئة على راحتك.';
  }
}
