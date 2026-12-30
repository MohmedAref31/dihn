export interface DistilledPreview {
  nowTask: {
    title: string;
    entryStep: string;
    smallerEntryStep: string;
    easierTaskTitle: string;
    easierEntryStep: string;
  };
  todayQueue: string[];
  memoryVault: string[];
}

export interface BrainDumpPreset extends DistilledPreview {
  id: string;
  label: string;
  rawText: string;
}

export const FOCUS_CAP_DEFAULT = 3;
export const IGNITION_SPARK_SECONDS = 120;

export const BRAIN_DUMP_PRESETS: readonly BrainDumpPreset[] = [
  {
    id: 'work-code',
    label: 'ضغط العمل والكود',
    rawText:
      'لازم أصلّح خطأ تسجيل الدخول في PR العميل، وأرد على رسالة الفريق، وأكتب ملخص الاجتماع الأسبوعي، وعندي فكرة أداة جانبية ومقال لازم أقرأه بعدين',
    nowTask: {
      title: 'إصلاح خطأ تسجيل الدخول في PR العميل',
      entryStep: 'افتح ملف الـ PR واقرأ السطر الذي ظهر فيه الخطأ فقط.',
      smallerEntryStep: 'افتح تبويب GitHub فقط دون لمس الكود.',
      easierTaskTitle: 'الرد على رسالة الفريق برسالة سطرين',
      easierEntryStep: 'افتح المحادثة واكتب مسودة «وصلتني، سأراجعها اليوم».',
    },
    todayQueue: [
      'الرد على رسالة الفريق',
      'كتابة ملخص الاجتماع الأسبوعي',
    ],
    memoryVault: [
      'فكرة أداة جانبية',
      'مقال للمراجعة لاحقاً',
    ],
  },
  {
    id: 'study-exam',
    label: 'زحمة المذاكرة والامتحان',
    rawText:
      'باقي فصلين قبل امتحان الخميس، لازم أحل أسئلة المراجعة، وأرتّب ملخص القوانين، وأتأكد من موعد تسليم المشروع، ومش قادر أنسى أبحث عن كورس صيفي',
    nowTask: {
      title: 'حل أول ٣ أسئلة من مراجعة الفصل الأول',
      entryStep: 'ضع ورقة المراجعة أمامك واقرأ السؤال الأول فقط.',
      smallerEntryStep: 'افتح ملف الـ PDF على صفحة الأسئلة وتوقّف عندها.',
      easierTaskTitle: 'التأكد من موعد تسليم المشروع',
      easierEntryStep: 'افتح رسالة المنصة واقرأ التاريخ فقط ثم أغلِقها.',
    },
    todayQueue: [
      'ترتيب ملخص القوانين',
      'التأكد من موعد تسليم المشروع',
    ],
    memoryVault: [
      'البحث عن كورس صيفي',
    ],
  },
  {
    id: 'low-energy-evening',
    label: 'مساء مشتّت وطاقة خفيفة',
    rawText:
      'رأسي مزدحم، ما أرسلت الفاتورة، والغرفة تحتاج ترتيب، ولازم أجهز عرض بكرة، وخطر ببالي كتاب جديد أشتريه ورابط فيديو شفته الصبح',
    nowTask: {
      title: 'إرسال الفاتورة الجاهزة',
      entryStep: 'افتح مجلد الملفات واختر ملف الفاتورة فقط.',
      smallerEntryStep: 'افتح تطبيق البريد واكتب اسم المستلم فقط.',
      easierTaskTitle: 'كتابة عنوان أول شريحة في عرض بكرة',
      easierEntryStep: 'أنشئ ملف عرض فارغ واكتب العنوان في سطر واحد.',
    },
    todayQueue: [
      'تجهيز الخطوط العريضة لعرض بكرة',
      'ترتيب المكتب لمدة ٥ دقائق',
    ],
    memoryVault: [
      'كتاب جديد للبحث لاحقاً',
      'رابط الفيديو من الصباح',
    ],
  },
];

const FALLBACK_DISTILLATION: DistilledPreview = {
  nowTask: {
    title: 'تحديد أول خطوة ملموسة في يومك',
    entryStep: 'اكتب في سطر واحد: ما الذي لو انتهى اليوم سيجعلك ترتاح؟',
    smallerEntryStep: 'خذ نفساً عميقاً واكتب كلمتين فقط تصفان أول شيء يشغلك.',
    easierTaskTitle: 'إغلاق تبويب واحد غير ضروري أمامك',
    easierEntryStep: 'أغلق تبويباً واحداً لا تحتاجه الآن.',
  },
  todayQueue: [],
  memoryVault: [],
};

const LEADING_FILLER_RE =
  /^(?:لازم|محتاج|المفروض|عندي|عاوز|عايز|أحتاج|ينبغي|يجب|اريد|أريد|ودي|بدي|ان|أن|بس|ثم|وكمان|كمان|برضه|أيضاً|ايضا|also|need to|i need to|have to)\s+/i;

const PARKING_HINT_RE =
  /(?:فكرة|فكره|بعدين|لاحقاً|لاحقا|مقال|كتاب|رابط|فيديو|كورس|مشروع جانبي|أبحث عن|ابحث عن|أشتريه|اشتريه|http|www\.|someday|later|idea|article|link)/i;

function normalizeClause(raw: string): string {
  let text = raw
    .replace(/^[\s•\-*–—·\d.٠-٩)]+/, '')
    .replace(/[.!؟?،,;؛:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  for (let i = 0; i < 2; i++) {
    const stripped = text.replace(LEADING_FILLER_RE, '').trim();
    if (!stripped || stripped === text) break;
    text = stripped;
  }

  // Strip a stray leading Arabic conjunction "و" left over after comma splitting.
  text = text.replace(
    /^و(?=(?:أرد|ارد|أرتّب|أرتب|ارتب|أكتب|اكتب|أقرأ|اقرأ|أراجع|اراجع|أصلّح|أصلح|اصلح|أجهّز|أجهز|اجهز|أرسل|ارسل|أبعت|ابعت|أتابع|اتابع|أتأكد|اتاكد|أنظّف|أنظف|انظف|أذاكر|اذاكر|أحل|احل|أعمل|اعمل|أتصل|اتصل))/,
    '',
  );

  return text;
}

function splitDumpClauses(rawText: string): string[] {
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const primaryParts = cleaned
    .split(/(?:\n+|[،,;؛]+|\s+\+\s+|\s+-\s+|\s+—\s+|\.\s+)/)
    .flatMap((part) => {
      const trimmed = part.trim();
      if (!trimmed) return [];
      // Split Arabic "و" conjunctions only when followed by a fresh clause marker
      return trimmed.split(
        /\s+(?:ثم|وكمان|و(?:لازم|محتاج|عندي|عاوز|عايز|أحتاج|خطر|أريد|اريد|أبعت|أرسل|أكتب|اكتب|أقرأ|اقرأ|أراجع|اراجع|أصلّح|اصلح|أرتّب|ارتب|أجهّز|اجهز))\b/,
      );
    });

  // Preserve the stripped leading verb if a split cut right before it
  const recovered: string[] = [];
  const rawSegments = cleaned
    .split(/(?:\n+|[،,;؛]+|\s+\+\s+|\s+-\s+|\s+—\s+|\.\s+|\s+و(?=لازم|محتاج|عندي|عاوز|عايز|أحتاج|خطر|أريد|اريد|أرسل|أكتب|أقرأ|أراجع|أصلّح|أرتّب|أجهّز|ثم))/)
    .map(normalizeClause)
    .filter((s) => s.length >= 3);

  const source = rawSegments.length > 0 ? rawSegments : primaryParts.map(normalizeClause).filter((s) => s.length >= 3);

  const seen = new Set<string>();
  for (const item of source) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recovered.push(item);
  }

  return recovered;
}

function buildEntryStep(taskTitle: string): string {
  if (/(?:كود|خطأ|bug|pr|تقرير|ملف|مقال|عرض|ملخص|كتابة|أكتب|اكتب)/i.test(taskTitle)) {
    return 'افتح الملف المطلوب وحدّد السطر الأول الذي ستبدأ منه فقط.';
  }
  if (/(?:رسالة|إيميل|ايميل|بريد|واتس|رد|أرسل|ارسل|فاتورة)/i.test(taskTitle)) {
    return 'افتح المحادثة أو البريد واكتب أول جملة مسودة فقط.';
  }
  if (/(?:مذاكرة|امتحان|قراءة|فصل|كتاب|أسئلة|اسئلة|درس|كورس)/i.test(taskTitle)) {
    return 'افتح الصفحة الأولى واقرأ فقرة أو سؤالاً واحداً فقط.';
  }
  if (/(?:ترتيب|مكتب|غرفة|تنظيف|مطبخ)/i.test(taskTitle)) {
    return 'اجمع أو رتّب ٣ أشياء أمامك فقط ثم توقف.';
  }
  return `جهّز مكان العمل وابدأ أول دقيقتين في: «${taskTitle}».`;
}

function buildSmallerEntryStep(taskTitle: string): string {
  if (/(?:كود|خطأ|bug|pr|تقرير|ملف|عرض|ملخص)/i.test(taskTitle)) {
    return 'افتح التبويب أو الملف فقط واتركه مفتوحاً أمامك.';
  }
  if (/(?:رسالة|إيميل|ايميل|بريد|واتس|رد|أرسل|ارسل)/i.test(taskTitle)) {
    return 'افتح التطبيق فقط وابحث عن اسم الشخص دون أن تكتب شيئاً.';
  }
  if (/(?:ترتيب|مكتب|غرفة|تنظيف|مطبخ)/i.test(taskTitle)) {
    return 'التقط شيئاً واحداً فقط وأعده لمكانه.';
  }
  return 'ضع مؤشرك على أول عنصر واكتب كلمة واحدة فقط.';
}

export function distillLocalBrainDump(rawText: string): DistilledPreview {
  const clauses = splitDumpClauses(rawText);
  if (clauses.length === 0) {
    return FALLBACK_DISTILLATION;
  }

  const actionable: string[] = [];
  const parked: string[] = [];

  for (const clause of clauses) {
    if (PARKING_HINT_RE.test(clause)) {
      parked.push(clause);
    } else {
      actionable.push(clause);
    }
  }

  // Always promote at least one item to Now Task so the user gets immediate clarity.
  if (actionable.length === 0 && parked.length > 0) {
    actionable.push(parked.shift()!);
  }

  const nowTitle = actionable[0];
  const restActionable = actionable.slice(1);
  const queueLimit = FOCUS_CAP_DEFAULT - 1; // 2 items alongside 1 Now Task
  const todayQueue = restActionable.slice(0, queueLimit);
  const overflow = restActionable.slice(queueLimit);
  const memoryVault = [...overflow, ...parked];

  const easiestCandidate = todayQueue[todayQueue.length - 1] ?? todayQueue[0];

  return {
    nowTask: {
      title: nowTitle,
      entryStep: buildEntryStep(nowTitle),
      smallerEntryStep: buildSmallerEntryStep(nowTitle),
      easierTaskTitle: easiestCandidate ?? nowTitle,
      easierEntryStep: easiestCandidate
        ? buildSmallerEntryStep(easiestCandidate)
        : 'خذ دقيقتين فقط بدون أي شرط للإكمال.',
    },
    todayQueue,
    memoryVault,
  };
}

export interface CalmLoopStep {
  number: string;
  id: string;
  title: string;
  subtitle: string;
  description: string;
  glossaryTerms: string[];
}

export const CALM_LOOP_STEPS: readonly CalmLoopStep[] = [
  {
    number: '٠١',
    id: 'dump',
    title: 'فرّغ ذهنك دفعة واحدة',
    subtitle: 'تفريغ ذهني نصي أو صوتي بدون ترتيب مسبق',
    description:
      'اكتب أو سجّل كل ما يضغط على ذاكرتك العاملة كما هو. ذِهن يفرز الفوضى إلى مهام واضحة، ويحفظ الأفكار غير العاجلة والروابط في خزنة ذاكرة واحدة بلا مجلدات معقدة — فتظل قابلة للاسترجاع دائماً.',
    glossaryTerms: ['تفريغ الذهن', 'خزنة الذاكرة'],
  },
  {
    number: '٠٢',
    id: 'start',
    title: 'ابدأ بدقيقتين فقط',
    subtitle: 'سقف يومي ٣ مهام + مهمة واحدة في «الآن فقط»',
    description:
      'بدل عشرين بطاقة تشلّك، يضع ذِهن مهمة واحدة في الواجهة بخطوة بداية فعلية تستغرق ٢–٥ دقائق. اضغط «شرارة دقيقتين» لكسر الجمود، وإن تدفّقت يمكنك التمديد بهدوء.',
    glossaryTerms: ['مهمة الآن', 'سقف التركيز ٣', 'شرارة دقيقتين'],
  },
  {
    number: '٠٣',
    id: 'protect',
    title: 'احمِ سياقك وسط التشتت',
    subtitle: 'وضع النفق، نقطة الحفظ، وإغلاق آخر ١٠٪',
    description:
      'فعّل وضع النفق ليختفي كل ما عدا المهمة الحالية. لو قاطعك تشتت أو توتر، استخدم «توقفت أو تشتّت؟» لخفض خطوة البداية أو ركن الفكرة فوراً، واترك «نقطة حفظ» تعيدك لنفس المكان، وعند القرب من النهاية افتح «آخر ١٠٪».',
    glossaryTerms: ['وضع النفق', 'نقطة حفظ', 'آخر ١٠٪'],
  },
  {
    number: '٠٤',
    id: 'return',
    title: 'استأنف بلا ذنب',
    subtitle: 'يوم منطقي يبدأ ٤:٠٠ فجراً وإيقاع تركيز بلا سلاسل',
    description:
      'العمل بعد منتصف الليل لا يُحسب كتأخير. وعندما تفوتك أيام، تفتح لك مراجعة هادئة بلا إنذارات حمراء: أبقِ المهمة لليوم، أجّلها، احفظها في الخزنة، أو اتركها تماماً. وترى دقائق تركيزك الحقيقية في «إيقاع التركيز» خلال ٧ أيام.',
    glossaryTerms: ['اليوم المنطقي', 'مراجعة بلا ذنب', 'إيقاع التركيز'],
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: 'free',
    question: 'هل ذِهن مجاني فعلاً؟',
    answer:
      'نعم. لا توجد باقات مدفوعة ولا بطاقة بنكية ولا إعلانات. تنشئ حسابك وتدخل مساحتك المعزولة مباشرةً وتبدأ استخدام كل المزايا الأساسية فوراً.',
  },
  {
    id: 'byok',
    question: 'هل أحتاج مفتاح ذكاء اصطناعي (API Key) للبدء؟',
    answer:
      'لا إطلاقاً. ذِهن يعمل فوراً بمحرك فرز وتخطيط محلي مجاني بدون أي مفتاح. وإذا رغبت في فرز أذكى أو تفريغ صوتي بالذكاء الاصطناعي، يمكنك إضافة مفتاحك المجاني من Gemini أو Groq أو OpenRouter، ويُحفظ مشفّراً بخوارزمية AES-256-GCM داخل مساحتك الخاصة فقط.',
  },
  {
    id: 'adhd-diagnosis',
    question: 'هل يجب أن يكون لدي تشخيص ADHD حتى يفيدني؟',
    answer:
      'لا. صُمّم ذِهن بالأساس لعقول ADHD، لكنه يفيد أي شخص يعاني من زحمة المهام، أو صعوبة البدء، أو ضياع السياق وسط المقاطعات، ويريد مساحة عربية هادئة بلا ضغط.',
  },
  {
    id: 'pwa',
    question: 'كيف أستخدمه على الهاتف؟',
    answer:
      'ذِهن يعمل كتطبيق ويب تقدّمي (PWA) على الحاسوب والهاتف. ثبّته من المتصفح ليفتح مباشرة على مساحتك، ويدعم مشاركة الروابط والنصوص إلى خزنة الذاكرة، وإشعارات تركيز هادئة، وأصوات خلفية تعمل بدون إنترنت.',
  },
  {
    id: 'missed-days',
    question: 'ماذا يحدث إذا غبت عدة أيام أو لم أكمل مهامي؟',
    answer:
      'لا شيء يُعاقبك. لا عدادات سلاسل تنكسر ولا رسائل لوم. المهام المفتوحة من يوم سابق تنتظرك في مراجعة لطيفة تختار فيها إبقاءها، تأجيلها، حفظها كفكرة، أو تركها والمضي قدماً.',
  },
];
