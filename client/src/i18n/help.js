// Step-by-step guide shown on the Help page. Keep it practical: what to click, in what order.
export const helpAr = [
  { title: 'من وين أبدأ؟ (10 دقائق)', intro: 'الترتيب الصحيح حتى يشتغل كل شيء من أول يوم:', steps: [
    'الإعدادات ← الشركة: تأكد من اسم الشركة والعملة واللغة، وكود الشركة (يظهر في روابط العمال والملاك).',
    'الإعدادات ← بوابة المالك: ضع رقم تواصل وواتساب الإدارة — يظهران للمالك كأزرار لما يحتاج مساعدة.',
    'الإعدادات ← طريقة الدفع: رقم/رابط InstaPay الذي يحوّل عليه الملاك قيمة الاشتراك.',
    'أضف أول كمبوند، ثم باقات الغسيل، ثم العمال، ثم السيارات — كل خطوة لها قسم أدناه.',
    'شارك رابط تطبيق العمال مع العمال، ورابط التسجيل الذاتي مع الملاك (الروابط في أعلى هذه الصفحة).',
  ], to: '/settings', cta: 'افتح الإعدادات' },
  { title: 'الكمبوندات والوحدات', intro: 'الكمبوند هو المكان؛ الوحدة هي الشقة/الفيلا؛ المالك صاحب الوحدة وسياراته.', steps: [
    'الكمبوندات ← إضافة كمبوند: الاسم، كود قصير، عدد الوحدات، شخص التواصل.',
    'الوحدات ← تسجيل وحدة: رقم الوحدة + بيانات المالك (الاسم والموبايل). الموبايل هو مفتاح دخول المالك للبوابة.',
    'أو اختصر: "تسجيل عميل" يسجّل الوحدة والمالك والسيارة والاشتراك في شاشة واحدة.',
  ], to: '/compounds', cta: 'افتح الكمبوندات' },
  { title: 'باقات الغسيل', intro: 'الباقة تحدد كم غسلة في الأسبوع والشهر والسعر ومدة الاشتراك.', steps: [
    'باقات الاشتراك ← إنشاء باقة: الاسم، المدة (شهري/ربع سنوي…)، عدد الغسلات بالأسبوع (مثلاً 3) والحد الشهري، السعر.',
    'أيام العمل الافتراضية السبت–الخميس (الجمعة إجازة). النظام يختار للمشترك أياماً ثابتة متوازنة تلقائياً (سبت/اثنين/أربعاء أو أحد/ثلاثاء/خميس).',
    'يمكنك أسعار خاصة لكمبوند أو نوع سيارة، وتقييد باقة على كمبوندات معيّنة.',
  ], to: '/plans', cta: 'افتح الباقات' },
  { title: 'العمال وتطبيق العمال', intro: 'كل عامل له كود موظف ورقم سري (PIN) يدخل بهما من موبايله — بدون تطبيق من المتجر.', steps: [
    'العمال ← إضافة: الاسم، كود الموظف (مثل 001)، الـPIN، أيام العمل، الكمبوندات التي يعمل فيها وطاقته اليومية (سيارات/يوم).',
    'أرسل للعامل رابط تطبيق العمال (أعلى الصفحة). يفتحه مرة ويحفظه على الشاشة الرئيسية، ثم يدخل بالكود والـPIN.',
    'في التطبيق يرى سيارات اليوم وبكرة: صورة قبل ← بدء ← صورة بعد ← خلّصت. ولو ما قدر يغسل يختار السبب (مش موجودة، مقفولة…).',
    'الغياب: من صفحة العمال اضغط "غائب اليوم" وتُعاد سيارات العامل تلقائياً لزملائه.',
  ], to: '/staff', cta: 'افتح العمال' },
  { title: 'تسجيل الملاك والسيارات', intro: 'طريقتان: أنت تسجّل، أو المالك يسجّل نفسه من الرابط.', steps: [
    'تسجيل عميل: الكمبوند ← الوحدة والمالك ← السيارة (اللوحة، الماركة، اللون، مكان الركن) ← الباقة ← الدفع.',
    'التسجيل الذاتي: شارك رابط التسجيل الذاتي؛ المالك يعبّئ بياناته وسياراته ويختار باقة ويحوّل InstaPay ويرفع الإيصال.',
    'طلبات التسجيل الجديدة تظهر في "تسجيلات جديدة": راجع الإيصال واعتمد — يُنشأ المالك والوحدة والسيارة والاشتراك تلقائياً.',
  ], to: '/register', cta: 'افتح تسجيل عميل' },
  { title: 'الاشتراكات والمدفوعات والتجديد', steps: [
    'كل اشتراك له أيام غسيل ثابتة وعدّاد غسلات (مثلاً 5 من 12). تظهر للمالك في بوابته.',
    'قبل الانتهاء يصل المالك تذكير SMS برابط تجديد قصير؛ يختار الباقة ويحوّل ويرفع الإيصال.',
    'طلبات التجديد ← راجع الإيصال ← اعتمد. المدفوعات تعرض كل الإيصالات والحالات.',
    'يمكنك تجديد أو تغيير الباقة يدوياً من تفاصيل الاشتراك.',
  ], to: '/subscriptions', cta: 'افتح الاشتراكات' },
  { title: 'التشغيل اليومي (توزيع السيارات)', intro: 'كل ليلة (الساعة المحددة في الإعدادات) يوزّع النظام سيارات بكرة على العمال حسب الطاقة والموقع.', steps: [
    'عمليات الغسيل: لوحة اليوم/بكرة — من غسل ماذا، المتبقي، غير الموزّع. اسحب سيارة على عامل لتغيير التوزيع.',
    '"وزّع الآن" لإعادة التوزيع فوراً، و"إضافة مهمة" لسيارة خارج الجدول.',
    'اضغط على اللوحة لرؤية صور قبل/بعد والمدة والنتيجة.',
    'الإعدادات ← التوزيع التلقائي: ساعة التوزيع، الطاقة الافتراضية، التجميع بالموقع (GPS).',
  ], to: '/operations', cta: 'افتح عمليات الغسيل' },
  { title: 'الرسائل القصيرة (SMS)', steps: [
    'الرسائل تُرسل تلقائياً: كود دخول المالك، تذكير التجديد، تأكيد الاستلام/الاعتماد، واختيارياً بعد كل غسلة.',
    'مركز الرسائل: كل رسالة وحالتها (مُرسلة/فشلت/لا رصيد) وتعديل نص القوالب.',
    'الرسائل تُخصم من رصيدك (رصيد الباقة الشهري ثم المشترى). اشترِ رسائل إضافية من "الاشتراك والفوترة".',
    'المالك التجريبي: فعّل "بدون رسائل" على أي مالك لا تريد أن تصله رسائل.',
  ], to: '/sms', cta: 'افتح مركز الرسائل' },
  { title: 'التقارير', steps: [
    'التقارير: الاشتراكات، الإيرادات، العمليات، أداء العمال، المتابعة (المنتهية والمتأخرة)، الملاك — مع فلاتر وتصدير Excel.',
    'الداشبورد: الأرقام قابلة للضغط وتفتح القوائم المطابقة.',
  ], to: '/reports', cta: 'افتح التقارير' },
  { title: 'الاشتراك والفوترة (باقتك في المنصة)', steps: [
    'الاشتراك والفوترة: باقتك الحالية، الاستخدام مقابل الحدود، رصيد الرسائل، وتاريخ التجديد.',
    'للترقية أو التجديد: اختر الباقة ← حوّل المبلغ InstaPay ← ارفع الإيصال ← يُفعّل بعد المراجعة.',
    'لشراء رسائل: اختر الكمية ويظهر السعر فوراً حسب الشريحة.',
    'عند انتهاء التجربة أو الاشتراك يصبح النظام للقراءة فقط — بياناتك محفوظة ويعود كل شيء فور التجديد.',
  ], to: '/billing', cta: 'افتح الفوترة' },
];

export const helpEn = [
  { title: 'Where do I start? (10 minutes)', intro: 'The order that makes everything work from day one:', steps: [
    'Settings → Company: check the name, currency, language and the company code (it appears in your staff and owner links).',
    'Settings → Owner portal: add the admin contact phone and WhatsApp — owners see them as buttons when they need help.',
    'Settings → Payment: the InstaPay number/link owners transfer subscription fees to.',
    'Add your first compound, then washing plans, then washers, then cars — each has a section below.',
    'Share the staff app link with washers and the self-registration link with owners (links at the top of this page).',
  ], to: '/settings', cta: 'Open settings' },
  { title: 'Compounds & units', intro: 'A compound is the place; a unit is the apartment/villa; the owner is the person with the cars.', steps: [
    'Compounds → Add compound: name, short code, number of units, contact person.',
    'Units → Register unit: unit number + owner details (name and mobile). The mobile is the owner’s key to the portal.',
    'Shortcut: “Register customer” creates unit, owner, car and subscription in one screen.',
  ], to: '/compounds', cta: 'Open compounds' },
  { title: 'Washing plans', intro: 'A plan defines washes per week and month, the price and the duration.', steps: [
    'Subscription plans → Create plan: name, duration (monthly/quarterly…), washes per week (e.g. 3) and monthly cap, price.',
    'Default working days are Sat–Thu (Friday off). Each subscriber automatically gets fixed, balanced days (Sat/Mon/Wed or Sun/Tue/Thu).',
    'You can set special prices per compound or vehicle type, and restrict a plan to specific compounds.',
  ], to: '/plans', cta: 'Open plans' },
  { title: 'Washers & the staff app', intro: 'Each washer logs in from their phone with an employee code and a PIN — nothing to install.', steps: [
    'Staff → Add: name, employee code (e.g. 001), PIN, work days, compounds and daily capacity (cars/day).',
    'Send the washer the staff app link (top of this page). They open it once, add it to the home screen, and log in with code + PIN.',
    'In the app they see today’s and tomorrow’s cars: photo before → start → photo after → done. If a car can’t be washed they pick the reason.',
    'Absence: on the Staff page press “Absent today” and the washer’s cars are redistributed automatically.',
  ], to: '/staff', cta: 'Open staff' },
  { title: 'Registering owners & cars', intro: 'Two ways: you register them, or owners register themselves from the link.', steps: [
    'Register customer: compound → unit & owner → car (plate, brand, color, parking spot) → plan → payment.',
    'Self-registration: share the link; the owner fills in their details and cars, picks a plan, transfers via InstaPay and uploads the receipt.',
    'New requests appear under “New registrations”: check the receipt and approve — owner, unit, car and subscription are created automatically.',
  ], to: '/register', cta: 'Open register customer' },
  { title: 'Subscriptions, payments & renewals', steps: [
    'Every subscription has fixed wash days and a wash counter (e.g. 5 of 12), visible to the owner in the portal.',
    'Before expiry the owner gets an SMS reminder with a short renewal link; they pick a plan, transfer and upload the receipt.',
    'Renewal requests → check the receipt → approve. Payments lists every receipt and status.',
    'You can renew or change the plan manually from the subscription details.',
  ], to: '/subscriptions', cta: 'Open subscriptions' },
  { title: 'Daily operations (car distribution)', intro: 'Every night (at the hour set in Settings) the system distributes tomorrow’s cars to washers by capacity and location.', steps: [
    'Washing operations: today/tomorrow board — who washes what, remaining, unassigned. Drag a car onto a washer to change it.',
    '“Distribute now” redistributes immediately; “Add task” adds a car outside the schedule.',
    'Click a plate to see before/after photos, duration and outcome.',
    'Settings → Automatic distribution: hour, default capacity, GPS clustering.',
  ], to: '/operations', cta: 'Open operations' },
  { title: 'SMS', steps: [
    'Messages go out automatically: owner login code, renewal reminder, receipt received/approved, optionally after each wash.',
    'SMS center: every message with its status (sent/failed/no credit) and editable templates.',
    'Messages are deducted from your credits (monthly plan credits first, then purchased). Buy more under Billing.',
    'Training owners: switch “no SMS” on any owner who should not receive messages.',
  ], to: '/sms', cta: 'Open SMS center' },
  { title: 'Reports', steps: [
    'Reports: subscriptions, revenue, operations, staff performance, follow-ups (expired/overdue), owners — with filters and Excel export.',
    'Dashboard numbers are clickable and open the matching lists.',
  ], to: '/reports', cta: 'Open reports' },
  { title: 'Billing (your platform plan)', steps: [
    'Billing: your current plan, usage vs limits, SMS credits and renewal date.',
    'To upgrade or renew: pick the plan → transfer via InstaPay → upload the receipt → activated after review.',
    'To buy SMS: pick a quantity and the tiered price shows immediately.',
    'When the trial or subscription ends the system becomes read-only — your data is kept and everything resumes on renewal.',
  ], to: '/billing', cta: 'Open billing' },
];
