import {
  featureText as t,
  type PublicFeatureDetailNarrative
} from "./public-feature-detail-types.ts";

export const publicFeatureExecutionNarratives = {
  "project-task-management": {
    problemDescription: t(
      "Recognize the delivery gaps that appear when plans, owners, dates, and status live in separate places.",
      "تعرّف إلى فجوات التسليم التي تظهر عندما تتوزع الخطط والمسؤوليات والمواعيد والحالات بين أماكن منفصلة."
    ),
    processDescription: t(
      "Build one traceable path from the project brief through assigned tasks, active blockers, and final acceptance.",
      "أنشئ مسارًا واحدًا قابلًا للتتبع من موجز المشروع إلى المهام المسندة والعوائق النشطة والاعتماد النهائي."
    ),
    benefitsDescription: t(
      "Give the team a current operating picture while preserving the decisions and ownership behind every delivery.",
      "امنح الفريق صورة تشغيلية محدثة مع الاحتفاظ بالقرارات والمسؤوليات التي تقف خلف كل تسليم."
    ),
    teamDescription: t(
      "Let every contributor work from the same priorities while seeing the level of detail relevant to their role.",
      "مكّن كل مساهم من العمل وفق الأولويات نفسها مع رؤية مستوى التفاصيل المناسب لدوره."
    ),
    mediaDescription: t(
      "Walk through the project overview, ownership board, and delivery view that keep execution connected.",
      "استعرض نظرة المشروع ولوحة المسؤوليات وعرض التسليم التي تحافظ على ترابط التنفيذ."
    ),
    relatedDescription: t(
      "Add repeatable routines, measurable goals, capacity planning, and reporting to the same delivery system.",
      "أضف الإجراءات المتكررة والأهداف القابلة للقياس وتخطيط الطاقة والتقارير إلى نظام التسليم نفسه."
    ),
    ctaDescription: t(
      "Start with one live project and give every task a visible owner, priority, and next action.",
      "ابدأ بمشروع فعلي واحد وامنح كل مهمة مسؤولًا وأولوية وإجراءً تاليًا واضحًا."
    ),
    problemDescriptions: [
      t(
        "Work stalls when nobody can see who owns the next decision or deliverable.",
        "يتعطل العمل عندما لا يستطيع أحد معرفة مسؤول القرار أو التسليم التالي."
      ),
      t(
        "Urgent requests crowd out important work when priorities are not ranked in one view.",
        "تزاحم الطلبات العاجلة العمل المهم عندما لا تُرتب الأولويات في عرض واحد."
      ),
      t(
        "Leaders discover risk late when progress and blockers are scattered across private updates.",
        "يكتشف القادة المخاطر متأخرًا عندما يتشتت التقدم والعوائق بين تحديثات منفصلة."
      ),
      t(
        "Dates slip quietly when dependencies and overdue tasks are not reviewed together.",
        "تنزلق المواعيد دون انتباه عندما لا تُراجع التبعيات والمهام المتأخرة معًا."
      ),
      t(
        "Teams repeat questions when files, decisions, and task history are stored away from the plan.",
        "تكرر الفرق الأسئلة عندما تُحفظ الملفات والقرارات وسجل المهام بعيدًا عن الخطة."
      )
    ],
    stepDescriptions: [
      t(
        "Capture the outcome, scope, dates, and delivery owner before work begins.",
        "سجّل النتيجة والنطاق والمواعيد ومسؤول التسليم قبل بدء العمل."
      ),
      t(
        "Translate the brief into concrete tasks that can be estimated, assigned, and completed.",
        "حوّل الموجز إلى مهام محددة يمكن تقديرها وإسنادها وإنجازها."
      ),
      t(
        "Name one accountable owner and make the order of work visible to everyone.",
        "عيّن مسؤولًا واحدًا واضحًا واجعل ترتيب العمل ظاهرًا للجميع."
      ),
      t(
        "Update progress where the work lives and surface blockers before they affect the date.",
        "حدّث التقدم في موضع العمل وأظهر العوائق قبل أن تؤثر في الموعد."
      ),
      t(
        "Confirm the result, preserve the delivery record, and close outstanding follow-ups.",
        "أكد النتيجة واحتفظ بسجل التسليم وأغلق المتابعات المتبقية."
      )
    ],
    benefitDescriptions: [
      t(
        "Every deliverable has a named person who can act, answer, or escalate.",
        "لكل تسليم شخص محدد يستطيع التنفيذ أو الإجابة أو التصعيد."
      ),
      t(
        "The team can distinguish urgent work from the commitments that matter most.",
        "يستطيع الفريق تمييز العمل العاجل عن الالتزامات الأعلى أهمية."
      ),
      t(
        "Progress, overdue work, and blockers form one current view of project health.",
        "يشكل التقدم والعمل المتأخر والعوائق عرضًا محدثًا واحدًا لحالة المشروع."
      ),
      t(
        "Clear dependencies and ownership reduce tasks lost between people or teams.",
        "تقلل التبعيات والمسؤوليات الواضحة المهام المفقودة بين الأشخاص أو الفرق."
      ),
      t(
        "Important choices remain connected to the work they changed and the people involved.",
        "تبقى القرارات المهمة مرتبطة بالعمل الذي غيّرته وبالأشخاص المشاركين."
      ),
      t(
        "Teams forecast delivery from current evidence instead of optimistic status reports.",
        "تتوقع الفرق التسليم من أدلة محدثة بدل تقارير حالة متفائلة."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Coordinate scope, milestones, dependencies, owners, and delivery reviews from one plan.",
        "نسّق النطاق والمراحل والتبعيات والمسؤولين ومراجعات التسليم من خطة واحدة."
      ),
      t(
        "Balance daily assignments while resolving blockers before they spread across the team.",
        "وازن الإسنادات اليومية وعالج العوائق قبل أن تمتد إلى بقية الفريق."
      ),
      t(
        "Standardize cross-functional requests and keep recurring operational delivery visible.",
        "وحّد الطلبات المشتركة بين الوظائف وأبقِ التسليم التشغيلي المتكرر ظاهرًا."
      ),
      t(
        "Connect customer commitments to internal owners, dates, files, and approvals.",
        "اربط التزامات العملاء بالمسؤولين الداخليين والمواعيد والملفات والاعتمادات."
      ),
      t(
        "Link roadmap outcomes to the tasks, decisions, and contributors needed to ship them.",
        "اربط نتائج خارطة الطريق بالمهام والقرارات والمساهمين اللازمين لتسليمها."
      ),
      t(
        "Review portfolio health without losing the ownership and context behind each status.",
        "راجع حالة المحفظة دون فقدان المسؤولية والسياق وراء كل حالة."
      )
    ],
    mediaItemDescriptions: [
      t(
        "See milestones, open work, owners, dates, and risk in a single project summary.",
        "شاهد المراحل والعمل المفتوح والمسؤولين والمواعيد والمخاطر في ملخص مشروع واحد."
      ),
      t(
        "Review who owns each task and where unassigned or blocked work needs attention.",
        "راجع مسؤول كل مهمة وحدد العمل غير المسند أو المتعطل الذي يحتاج إلى انتباه."
      ),
      t(
        "Follow completed, active, overdue, and blocked delivery without rebuilding a status report.",
        "تابع التسليم المكتمل والنشط والمتأخر والمتعطل دون إعادة إعداد تقرير حالة."
      )
    ]
  },
  "task-checklists-recurring-tasks": {
    problemDescription: t(
      "Identify the points where routine work becomes inconsistent, forgotten, or impossible to audit.",
      "حدّد النقاط التي يصبح فيها العمل الروتيني غير متسق أو منسيًا أو صعب التدقيق."
    ),
    processDescription: t(
      "Turn a proven procedure into assigned checklist steps that return on the right schedule.",
      "حوّل الإجراء المجرب إلى خطوات تحقق مسندة تعود وفق الجدول المناسب."
    ),
    benefitsDescription: t(
      "Protect quality and continuity without asking managers to rebuild or chase every recurring task.",
      "احمِ الجودة والاستمرارية دون مطالبة المديرين بإعادة إنشاء كل مهمة متكررة أو ملاحقتها."
    ),
    teamDescription: t(
      "Give operating teams repeatable routines that still show ownership, exceptions, and completion evidence.",
      "امنح الفرق التشغيلية إجراءات قابلة للتكرار تُظهر المسؤولية والاستثناءات ودليل الإنجاز."
    ),
    mediaDescription: t(
      "Explore how teams define a checklist, schedule its return, and review the history of every run.",
      "استعرض كيف تعرّف الفرق قائمة التحقق وتجدول عودتها وتراجع سجل كل تنفيذ."
    ),
    relatedDescription: t(
      "Connect recurring work to projects, goals, time evidence, and meeting follow-ups.",
      "اربط العمل المتكرر بالمشاريع والأهداف وأدلة الوقت ومتابعات الاجتماعات."
    ),
    ctaDescription: t(
      "Choose one routine that depends on memory today and turn it into a dependable shared workflow.",
      "اختر إجراءً يعتمد اليوم على الذاكرة وحوّله إلى سير عمل مشترك يمكن الاعتماد عليه."
    ),
    problemDescriptions: [
      t(
        "People finish the same task differently when nobody has written down what complete means.",
        "ينجز الأشخاص المهمة نفسها بطرق مختلفة عندما لا يكون معنى الاكتمال موثقًا."
      ),
      t(
        "Periodic work disappears between cycles when its next occurrence depends on memory.",
        "يختفي العمل الدوري بين الدورات عندما يعتمد تكراره التالي على الذاكرة."
      ),
      t(
        "Customers receive uneven results when each owner follows a different sequence.",
        "يحصل العملاء على نتائج متفاوتة عندما يتبع كل مسؤول تسلسلًا مختلفًا."
      ),
      t(
        "Spreadsheets and calendars make it difficult to see every upcoming responsibility together.",
        "تجعل الجداول والتقاويم من الصعب رؤية جميع المسؤوليات القادمة معًا."
      ),
      t(
        "A task may look finished even when a required inspection or approval was skipped.",
        "قد تبدو المهمة مكتملة رغم تجاوز فحص أو اعتماد مطلوب."
      )
    ],
    stepDescriptions: [
      t(
        "Name the trigger, expected result, and owner for the routine before adding detail.",
        "حدّد سبب الإجراء ونتيجته المتوقعة ومسؤوله قبل إضافة التفاصيل."
      ),
      t(
        "List the required actions in the exact order that produces a complete result.",
        "اكتب الإجراءات المطلوبة بالترتيب الدقيق الذي ينتج نتيجة مكتملة."
      ),
      t(
        "Set the cadence and start date so the next occurrence appears automatically.",
        "اضبط دورية البدء وتاريخه ليظهر التكرار التالي تلقائيًا."
      ),
      t(
        "Route each occurrence to the person responsible for that period or location.",
        "وجّه كل تكرار إلى الشخص المسؤول عن تلك الفترة أو الموقع."
      ),
      t(
        "Inspect skipped steps, exceptions, and completion evidence to improve the routine.",
        "افحص الخطوات المتجاوزة والاستثناءات ودليل الإنجاز لتحسين الإجراء."
      )
    ],
    benefitDescriptions: [
      t(
        "Everyone follows the same visible criteria before marking work complete.",
        "يتبع الجميع المعايير الظاهرة نفسها قبل اعتبار العمل مكتملًا."
      ),
      t(
        "Future occurrences arrive on time without rebuilding tasks or relying on reminders.",
        "تصل التكرارات المستقبلية في موعدها دون إعادة إنشاء المهام أو الاعتماد على التذكير."
      ),
      t(
        "Required actions remain visible until they are completed or deliberately resolved.",
        "تبقى الإجراءات المطلوبة ظاهرة حتى تُنجز أو تُعالج بقرار واضح."
      ),
      t(
        "Repeatable execution reduces variation across shifts, locations, and team members.",
        "يقلل التنفيذ القابل للتكرار التفاوت بين الورديات والمواقع وأعضاء الفريق."
      ),
      t(
        "Managers can see who owns the current run and which occurrence needs help.",
        "يستطيع المديرون رؤية مسؤول التنفيذ الحالي وأي تكرار يحتاج إلى مساعدة."
      ),
      t(
        "Completion history makes exceptions and recurring quality issues easier to review.",
        "يجعل سجل الإنجاز الاستثناءات ومشكلات الجودة المتكررة أسهل في المراجعة."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Run opening, closing, handover, and compliance routines on a predictable schedule.",
        "نفّذ إجراءات الفتح والإغلاق والتسليم والامتثال وفق جدول متوقع."
      ),
      t(
        "Embed inspections and acceptance criteria directly into the work being checked.",
        "ادمج الفحوص ومعايير القبول مباشرة في العمل الذي تتم مراجعته."
      ),
      t(
        "Keep month-end, reconciliation, and reporting steps complete and reviewable.",
        "حافظ على اكتمال خطوات نهاية الشهر والتسوية والتقارير وقابليتها للمراجعة."
      ),
      t(
        "Coordinate onboarding, offboarding, reviews, and recurring employee administration.",
        "نسّق الانضمام والمغادرة والمراجعات والإدارة الدورية للموظفين."
      ),
      t(
        "Standardize account reviews, renewal preparation, and customer follow-up actions.",
        "وحّد مراجعات الحسابات والتحضير للتجديد وإجراءات متابعة العملاء."
      ),
      t(
        "Track inspections, maintenance cycles, and site responsibilities without paper lists.",
        "تابع الفحوص ودورات الصيانة ومسؤوليات المواقع دون قوائم ورقية."
      )
    ],
    mediaItemDescriptions: [
      t(
        "Define ordered steps, required checks, and a shared completion standard.",
        "عرّف الخطوات المرتبة والفحوص المطلوبة ومعيار الإنجاز المشترك."
      ),
      t(
        "Choose when the routine repeats and who receives each new occurrence.",
        "اختر موعد تكرار الإجراء ومن يتلقى كل تكرار جديد."
      ),
      t(
        "Review completed runs, exceptions, skipped steps, and owners across time.",
        "راجع عمليات التنفيذ المكتملة والاستثناءات والخطوات المتجاوزة والمسؤولين عبر الزمن."
      )
    ]
  },
  "goals-responsibilities": {
    problemDescription: t(
      "See why goals lose influence when outcomes, owners, evidence, and review dates are not connected.",
      "اعرف لماذا تفقد الأهداف تأثيرها عندما لا تترابط النتائج والمسؤوليات والأدلة ومواعيد المراجعة."
    ),
    processDescription: t(
      "Translate an intended outcome into a measurable target, an accountable owner, and visible supporting work.",
      "حوّل النتيجة المقصودة إلى هدف قابل للقياس ومسؤول واضح وعمل داعم ظاهر."
    ),
    benefitsDescription: t(
      "Keep strategic direction close to daily execution and make every progress conversation evidence-based.",
      "أبقِ الاتجاه الاستراتيجي قريبًا من التنفيذ اليومي واجعل كل حوار عن التقدم قائمًا على الأدلة."
    ),
    teamDescription: t(
      "Connect leadership priorities, team commitments, and individual contributions without blurring accountability.",
      "اربط أولويات القيادة والتزامات الفرق ومساهمات الأفراد دون طمس المسؤولية."
    ),
    mediaDescription: t(
      "Review the goal overview, responsibility map, and progress history that turn intent into accountable action.",
      "راجع نظرة الأهداف وخريطة المسؤوليات وسجل التقدم التي تحول النية إلى عمل مسؤول."
    ),
    relatedDescription: t(
      "Link goals to project delivery, team performance, detailed reporting, and governed ownership.",
      "اربط الأهداف بتسليم المشاريع وأداء الفريق والتقارير التفصيلية والمسؤولية المحكومة."
    ),
    ctaDescription: t(
      "Choose one important outcome, name its owner, and make the first measurable review visible.",
      "اختر نتيجة مهمة وعيّن مسؤولها واجعل أول مراجعة قابلة للقياس ظاهرة."
    ),
    problemDescriptions: [
      t(
        "Broad ambitions cannot guide decisions when success has no observable measure.",
        "لا تستطيع الطموحات العامة توجيه القرارات عندما لا يوجد مقياس واضح للنجاح."
      ),
      t(
        "Shared responsibility becomes no responsibility when no person owns the result.",
        "تتحول المسؤولية المشتركة إلى غياب للمسؤولية عندما لا يملك شخص محدد النتيجة."
      ),
      t(
        "Teams react too late when goals are discussed only at quarter-end or annual reviews.",
        "تستجيب الفرق متأخرة عندما لا تُناقش الأهداف إلا في نهاية الربع أو المراجعة السنوية."
      ),
      t(
        "Daily tasks compete with strategy when contributors cannot see which outcome their work supports.",
        "تتنافس المهام اليومية مع الاستراتيجية عندما لا يرى المساهمون النتيجة التي يدعمها عملهم."
      ),
      t(
        "Accountability feels subjective when progress claims are separated from documented work and results.",
        "تبدو المساءلة ذاتية عندما تنفصل ادعاءات التقدم عن العمل والنتائج الموثقة."
      )
    ],
    stepDescriptions: [
      t(
        "State the result in observable terms and choose the measure that proves progress.",
        "صِغ النتيجة بعبارات يمكن ملاحظتها واختر المقياس الذي يثبت التقدم."
      ),
      t(
        "Assign one accountable owner who can coordinate contributors and resolve trade-offs.",
        "عيّن مسؤولًا واحدًا يستطيع تنسيق المساهمين وحسم المفاضلات."
      ),
      t(
        "Attach the projects and tasks that create evidence for the intended outcome.",
        "اربط المشاريع والمهام التي تنشئ دليلًا على النتيجة المقصودة."
      ),
      t(
        "Use a consistent review cadence to record movement, risk, and changed assumptions.",
        "استخدم إيقاع مراجعة ثابتًا لتسجيل الحركة والمخاطر والافتراضات المتغيرة."
      ),
      t(
        "Close the period with the measured result, lessons learned, and any next commitment.",
        "اختم الفترة بالنتيجة المقاسة والدروس المستفادة وأي التزام تالٍ."
      )
    ],
    benefitDescriptions: [
      t(
        "Specific measures help teams choose work that changes the result instead of adding activity.",
        "تساعد المقاييس المحددة الفرق على اختيار عمل يغيّر النتيجة بدل زيادة النشاط."
      ),
      t(
        "A visible owner can coordinate decisions and answer for the outcome without ambiguity.",
        "يستطيع المسؤول الظاهر تنسيق القرارات والإجابة عن النتيجة دون غموض."
      ),
      t(
        "Current measures and linked work show whether a goal is advancing or drifting.",
        "توضح المقاييس المحدثة والعمل المرتبط ما إذا كان الهدف يتقدم أو ينحرف."
      ),
      t(
        "Contributors can prioritize the tasks that directly support agreed outcomes.",
        "يستطيع المساهمون إعطاء الأولوية للمهام التي تدعم النتائج المتفق عليها مباشرة."
      ),
      t(
        "Reviews focus on evidence, blockers, and decisions rather than memory or opinion.",
        "تركز المراجعات على الأدلة والعوائق والقرارات بدل الذاكرة أو الرأي."
      ),
      t(
        "Completed, missed, and changed outcomes remain available for future planning.",
        "تبقى النتائج المكتملة والمتعثرة والمتغيرة متاحة للتخطيط المستقبلي."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Turn strategic priorities into measurable outcomes with visible executive ownership.",
        "حوّل الأولويات الاستراتيجية إلى نتائج قابلة للقياس بمسؤولية تنفيذية ظاهرة."
      ),
      t(
        "Connect departmental targets to the initiatives and managers responsible for delivery.",
        "اربط أهداف الإدارات بالمبادرات والمديرين المسؤولين عن التسليم."
      ),
      t(
        "Give teams a review rhythm that links weekly work to agreed objectives.",
        "امنح الفرق إيقاع مراجعة يربط العمل الأسبوعي بالأهداف المتفق عليها."
      ),
      t(
        "Show how milestones and delivery evidence advance the outcome behind a project.",
        "أظهر كيف تدفع المراحل وأدلة التسليم النتيجة التي يقف خلفها المشروع."
      ),
      t(
        "Support fair goal conversations with named ownership and documented evidence.",
        "ادعم حوارات أهداف عادلة بمسؤولية محددة وأدلة موثقة."
      ),
      t(
        "Understand how individual commitments contribute to team and organization results.",
        "افهم كيف تسهم التزامات الأفراد في نتائج الفريق والمؤسسة."
      )
    ],
    mediaItemDescriptions: [
      t(
        "See measures, owners, confidence, and supporting work for every active outcome.",
        "شاهد المقاييس والمسؤولين ومستوى الثقة والعمل الداعم لكل نتيجة نشطة."
      ),
      t(
        "Understand how strategic outcomes move through departments, teams, and named owners.",
        "افهم كيف تنتقل النتائج الاستراتيجية عبر الإدارات والفرق والمسؤولين المحددين."
      ),
      t(
        "Review each recorded measure, update, blocker, and decision across the goal period.",
        "راجع كل مقياس وتحديث وعائق وقرار مسجل خلال فترة الهدف."
      )
    ]
  }
} as const satisfies Record<string, PublicFeatureDetailNarrative>;
