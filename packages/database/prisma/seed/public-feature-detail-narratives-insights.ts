import {
  featureText as t,
  type PublicFeatureDetailNarrative
} from "./public-feature-detail-types.ts";

export const publicFeatureInsightsNarratives = {
  "workload-view": {
    problemDescription: t(
      "Spot the planning signals that disappear when assignments are reviewed without capacity, timing, or team context.",
      "التقط إشارات التخطيط التي تختفي عندما تُراجع الإسنادات دون سياق للطاقة أو التوقيت أو الفريق."
    ),
    processDescription: t(
      "Compare active commitments with available capacity, then rebalance work before overload becomes delay.",
      "قارن الالتزامات النشطة بالطاقة المتاحة ثم أعد موازنة العمل قبل أن يتحول الضغط إلى تأخير."
    ),
    benefitsDescription: t(
      "Protect delivery and team health with earlier workload signals and practical replanning choices.",
      "احمِ التسليم وصحة الفريق بإشارات أبكر لعبء العمل وخيارات عملية لإعادة التخطيط."
    ),
    teamDescription: t(
      "Give managers at every level the capacity context needed to make fair, timely allocation decisions.",
      "امنح المديرين في كل مستوى سياق الطاقة اللازم لاتخاذ قرارات توزيع عادلة وفي الوقت المناسب."
    ),
    mediaDescription: t(
      "Review the team workload, compare capacity, and see the effect of proposed replanning.",
      "راجع عبء عمل الفريق وقارن الطاقة وشاهد أثر إعادة التخطيط المقترحة."
    ),
    relatedDescription: t(
      "Combine workload signals with project ownership, time history, team trends, and detailed reporting.",
      "اجمع إشارات عبء العمل مع مسؤولية المشاريع وسجل الوقت واتجاهات الفريق والتقارير التفصيلية."
    ),
    ctaDescription: t(
      "Review one active team's commitments and rebalance the work that exceeds its real capacity.",
      "راجع التزامات فريق نشط واحد وأعد توزيع العمل الذي يتجاوز طاقته الفعلية."
    ),
    problemDescriptions: [
      t(
        "Overload stays invisible until missed work accumulates because assignments are viewed one task at a time.",
        "يبقى الضغط الزائد غير ظاهر حتى تتراكم الأعمال المتأخرة لأن الإسنادات تُعرض مهمة بعد أخرى."
      ),
      t(
        "A few people become bottlenecks when managers cannot compare commitments across the whole team.",
        "يصبح عدد قليل من الأشخاص نقاط اختناق عندما لا يستطيع المدير مقارنة الالتزامات عبر الفريق كله."
      ),
      t(
        "Plans fail at execution when promised dates exceed the people and time actually available.",
        "تفشل الخطط عند التنفيذ عندما تتجاوز المواعيد الموعودة الأشخاص والوقت المتاحين فعليًا."
      ),
      t(
        "Options shrink when teams wait for a missed date before moving or rescheduling work.",
        "تضيق الخيارات عندما تنتظر الفرق فوات الموعد قبل نقل العمل أو إعادة جدولته."
      ),
      t(
        "Portfolio risk grows quietly when local overload is not connected to downstream delivery dates.",
        "تنمو مخاطر المحفظة بصمت عندما لا يرتبط الضغط المحلي بمواعيد التسليم اللاحقة."
      )
    ],
    stepDescriptions: [
      t(
        "Bring each person's active tasks, projects, and due dates into the same planning window.",
        "اجمع مهام كل شخص ومشاريعه ومواعيده النشطة في نافذة تخطيط واحدة."
      ),
      t(
        "Account for working time and current commitments before promising additional delivery.",
        "احسب وقت العمل والالتزامات الحالية قبل الوعد بتسليم إضافي."
      ),
      t(
        "Find the people, dates, and projects where demand is concentrated beyond a sustainable level.",
        "حدّد الأشخاص والمواعيد والمشاريع التي يتركز فيها الطلب فوق مستوى مستدام."
      ),
      t(
        "Move ownership, change timing, or reduce scope while the plan still has options.",
        "انقل المسؤولية أو غيّر التوقيت أو قلل النطاق بينما ما تزال للخطة خيارات."
      ),
      t(
        "Watch the updated allocation and intervene again when new work changes the balance.",
        "راقب التوزيع المحدث وتدخل مجددًا عندما يغيّر العمل الجديد التوازن."
      )
    ],
    benefitDescriptions: [
      t(
        "Managers can see commitments across people and projects instead of reading isolated task lists.",
        "يستطيع المديرون رؤية الالتزامات عبر الأشخاص والمشاريع بدل قراءة قوائم مهام منفصلة."
      ),
      t(
        "Concentrated demand becomes visible while reassignment and rescheduling can still protect delivery.",
        "يظهر الطلب المركز بينما ما تزال إعادة الإسناد والجدولة قادرة على حماية التسليم."
      ),
      t(
        "Work is distributed with current commitments in view rather than by availability assumptions.",
        "يُوزع العمل مع رؤية الالتزامات الحالية بدل الاعتماد على افتراضات التفرغ."
      ),
      t(
        "Teams compare concrete alternatives before changing owners, dates, or scope.",
        "تقارن الفرق بدائل ملموسة قبل تغيير المسؤولين أو المواعيد أو النطاق."
      ),
      t(
        "Earlier action keeps local overload from becoming a missed milestone or customer commitment.",
        "يمنع التدخل المبكر تحول الضغط المحلي إلى مرحلة أو التزام عميل فائت."
      ),
      t(
        "A visible planning rhythm supports steady output without normalizing chronic overload.",
        "يدعم إيقاع التخطيط الظاهر مخرجات مستقرة دون اعتبار الضغط المزمن أمرًا طبيعيًا."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Compare specialist demand and available capacity across teams before assigning new work.",
        "قارن الطلب على المتخصصين والطاقة المتاحة عبر الفرق قبل إسناد عمل جديد."
      ),
      t(
        "Balance milestone ownership and resolve overloaded dependencies across the project plan.",
        "وازن مسؤولية المراحل وعالج التبعيات المثقلة عبر خطة المشروع."
      ),
      t(
        "Protect customer commitments by matching service demand with the people able to deliver it.",
        "احمِ التزامات العملاء بمطابقة طلب الخدمة مع الأشخاص القادرين على تسليمها."
      ),
      t(
        "Plan concurrent client delivery without placing every urgent request on the same contributors.",
        "خطط لتسليم عملاء متزامن دون وضع كل طلب عاجل على المساهمين أنفسهم."
      ),
      t(
        "Review workload patterns across functions and intervene before sustained pressure affects results.",
        "راجع أنماط العبء عبر الوظائف وتدخل قبل أن يؤثر الضغط المستمر في النتائج."
      ),
      t(
        "Compare portfolio demand and sequence initiatives around shared teams and constrained skills.",
        "قارن طلب المحفظة ورتّب المبادرات حول الفرق المشتركة والمهارات المحدودة."
      )
    ],
    mediaItemDescriptions: [
      t(
        "See each person's active commitments and the dates where planned effort overlaps.",
        "شاهد التزامات كل شخص النشطة والمواعيد التي يتداخل فيها الجهد المخطط."
      ),
      t(
        "Compare assigned demand with available working capacity across the selected period.",
        "قارن الطلب المسند بطاقة العمل المتاحة خلال الفترة المختارة."
      ),
      t(
        "Preview how reassignment or rescheduling changes overload and delivery exposure.",
        "عاين كيف تغيّر إعادة الإسناد أو الجدولة الضغط والتعرض لمخاطر التسليم."
      )
    ]
  },
  "time-tracking": {
    problemDescription: t(
      "See why estimates, capacity, and delivery reports weaken when actual effort is missing from the work record.",
      "اعرف لماذا تضعف التقديرات والطاقة وتقارير التسليم عندما يغيب الجهد الفعلي عن سجل العمل."
    ),
    processDescription: t(
      "Record focused effort against the right task, review it, and compare actual time with the plan.",
      "سجّل الجهد المركز على المهمة الصحيحة وراجعه وقارن الوقت الفعلي بالخطة."
    ),
    benefitsDescription: t(
      "Turn everyday time records into better estimates, clearer delivery evidence, and more realistic planning.",
      "حوّل سجلات الوقت اليومية إلى تقديرات أفضل وأدلة تسليم أوضح وتخطيط أكثر واقعية."
    ),
    teamDescription: t(
      "Give delivery, finance, and capacity teams one contextual history of where effort was spent.",
      "امنح فرق التسليم والمالية وتخطيط الطاقة سجلًا سياقيًا واحدًا لمواضع إنفاق الجهد."
    ),
    mediaDescription: t(
      "Follow a task time entry into estimate comparison and the historical report used for planning.",
      "تابع إدخال وقت المهمة إلى مقارنة التقدير والتقرير التاريخي المستخدم في التخطيط."
    ),
    relatedDescription: t(
      "Use time evidence alongside project delivery, workload planning, detailed reports, and performance context.",
      "استخدم أدلة الوقت بجوار تسليم المشاريع وتخطيط العبء والتقارير التفصيلية وسياق الأداء."
    ),
    ctaDescription: t(
      "Record time on one active task and start building the evidence behind future estimates.",
      "سجّل الوقت على مهمة نشطة وابدأ بناء الأدلة التي تقف خلف التقديرات المستقبلية."
    ),
    problemDescriptions: [
      t(
        "Teams cannot explain delivery effort when working time is absent from the task that consumed it.",
        "لا تستطيع الفرق تفسير جهد التسليم عندما يغيب وقت العمل عن المهمة التي استهلكته."
      ),
      t(
        "Future plans repeat old mistakes when estimates are never compared with completed work.",
        "تكرر الخطط المستقبلية الأخطاء القديمة عندما لا تُقارن التقديرات بالعمل المكتمل."
      ),
      t(
        "Managers see a due date but not the difference between planned effort and the work actually required.",
        "يرى المديرون موعد التسليم دون الفرق بين الجهد المخطط والعمل المطلوب فعليًا."
      ),
      t(
        "Capacity discussions rely on intuition when historical effort is unavailable by task or project.",
        "تعتمد مناقشات الطاقة على الحدس عندما لا يتوفر الجهد التاريخي حسب المهمة أو المشروع."
      ),
      t(
        "Separate timesheets take effort to reconcile and lose the context needed to interpret each entry.",
        "تحتاج كشوف الوقت المنفصلة إلى جهد للمطابقة وتفقد السياق اللازم لفهم كل إدخال."
      )
    ],
    stepDescriptions: [
      t(
        "Start from the exact task so every recorded minute inherits the right project context.",
        "ابدأ من المهمة المحددة ليرث كل وقت مسجل سياق المشروع الصحيح."
      ),
      t(
        "Capture the focused effort while the work and its purpose are still clear.",
        "سجّل الجهد المركز بينما يظل العمل وغرضه واضحين."
      ),
      t(
        "Confirm the duration, date, and task before the entry becomes part of reporting.",
        "أكد المدة والتاريخ والمهمة قبل أن يصبح الإدخال جزءًا من التقارير."
      ),
      t(
        "Use the difference between estimate and actual to understand scope or execution variance.",
        "استخدم الفرق بين التقدير والفعلي لفهم تفاوت النطاق أو التنفيذ."
      ),
      t(
        "Apply completed-work history when estimating similar tasks and planning future capacity.",
        "طبّق سجل العمل المكتمل عند تقدير مهام مشابهة وتخطيط الطاقة المستقبلية."
      )
    ],
    benefitDescriptions: [
      t(
        "Every time entry stays attached to the task, project, owner, and result it supported.",
        "يبقى كل إدخال وقت مرتبطًا بالمهمة والمشروع والمسؤول والنتيجة التي دعمها."
      ),
      t(
        "Completed work provides real reference points for sizing similar future commitments.",
        "يوفر العمل المكتمل نقاطًا مرجعية فعلية لتقدير التزامات مستقبلية مشابهة."
      ),
      t(
        "Stakeholders can see the effort behind a deliverable without relying on a separate explanation.",
        "يستطيع أصحاب المصلحة رؤية الجهد وراء التسليم دون الاعتماد على شرح منفصل."
      ),
      t(
        "Historical demand helps planners understand how much work a team can sustain.",
        "يساعد الطلب التاريخي المخططين على فهم مقدار العمل الذي يستطيع الفريق استدامته."
      ),
      t(
        "Contextual entries reduce the manual work required to prepare a useful time report.",
        "تقلل الإدخالات السياقية العمل اليدوي اللازم لإعداد تقرير وقت مفيد."
      ),
      t(
        "Planning decisions can reference actual effort instead of optimism or incomplete memory.",
        "يمكن لقرارات التخطيط الرجوع إلى الجهد الفعلي بدل التفاؤل أو الذاكرة الناقصة."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Connect billable or delivery effort to the task and outcome that justify the time.",
        "اربط جهد الخدمة أو التسليم بالمهمة والنتيجة التي تبرر الوقت."
      ),
      t(
        "Improve estimates and forecast milestone effort from completed project history.",
        "حسّن التقديرات وتوقع جهد المراحل من سجل المشاريع المكتملة."
      ),
      t(
        "Understand effort across accounts and deliverables without separating time from client work.",
        "افهم الجهد عبر الحسابات والتسليمات دون فصل الوقت عن عمل العميل."
      ),
      t(
        "Measure repeat operational effort and identify routines that consume unexpected capacity.",
        "قس جهد العمليات المتكررة وحدد الإجراءات التي تستهلك طاقة غير متوقعة."
      ),
      t(
        "Review time evidence in its task and project context before interpreting cost or utilization.",
        "راجع أدلة الوقت ضمن سياق المهمة والمشروع قبل تفسير التكلفة أو الاستفادة."
      ),
      t(
        "Use actual effort patterns to model sustainable assignments and future team demand.",
        "استخدم أنماط الجهد الفعلي لبناء إسنادات مستدامة وطلب الفريق المستقبلي."
      )
    ],
    mediaItemDescriptions: [
      t(
        "Record duration and date directly against the task where the effort occurred.",
        "سجّل المدة والتاريخ مباشرة على المهمة التي وقع فيها الجهد."
      ),
      t(
        "Compare planned and recorded effort to understand the variance behind delivery.",
        "قارن الجهد المخطط والمسجل لفهم التفاوت وراء التسليم."
      ),
      t(
        "Filter completed time by task, project, person, or period for planning and review.",
        "صفِّ الوقت المكتمل حسب المهمة أو المشروع أو الشخص أو الفترة للتخطيط والمراجعة."
      )
    ]
  },
  "detailed-reports": {
    problemDescription: t(
      "Identify the reporting gaps that hide project health, delay decisions, and leave teams debating the numbers.",
      "حدّد فجوات التقارير التي تخفي حالة المشروع وتؤخر القرارات وتترك الفرق تتجادل حول الأرقام."
    ),
    processDescription: t(
      "Move from a defined question to filtered live data, interpreted trends, and a shared decision view.",
      "انتقل من سؤال محدد إلى بيانات حية مصفاة واتجاهات مفسرة وعرض قرار مشترك."
    ),
    benefitsDescription: t(
      "Give operating reviews a current evidence base without rebuilding reports from disconnected sources.",
      "امنح المراجعات التشغيلية قاعدة أدلة محدثة دون إعادة بناء التقارير من مصادر منفصلة."
    ),
    teamDescription: t(
      "Let each decision maker focus the same underlying work data on the question they need to answer.",
      "مكّن كل صانع قرار من تركيز بيانات العمل الأساسية نفسها على السؤال الذي يحتاج إلى إجابته."
    ),
    mediaDescription: t(
      "Explore the executive dashboard, a filtered performance report, and the project-health view.",
      "استعرض لوحة المتابعة التنفيذية وتقرير الأداء المصفى وعرض حالة المشروع."
    ),
    relatedDescription: t(
      "Bring team performance, workload, time evidence, and goals into the reporting questions that matter.",
      "اجمع أداء الفريق وعبء العمل وأدلة الوقت والأهداف في أسئلة التقارير المهمة."
    ),
    ctaDescription: t(
      "Choose one operating question and build a shared filtered view from the work already in Taskedin.",
      "اختر سؤالًا تشغيليًا واحدًا وأنشئ عرضًا مصفى مشتركًا من العمل الموجود بالفعل في Taskedin."
    ),
    problemDescriptions: [
      t(
        "Status loses credibility when completion, delays, and output come from separate spreadsheets.",
        "تفقد الحالة مصداقيتها عندما يأتي الإنجاز والتأخير والمخرجات من جداول منفصلة."
      ),
      t(
        "A report that arrives after the review cannot guide the decision that needed it.",
        "لا يستطيع تقرير يصل بعد المراجعة توجيه القرار الذي كان يحتاج إليه."
      ),
      t(
        "Green labels hide risk when leaders cannot see overdue work, blockers, and changing scope.",
        "تخفي التصنيفات الخضراء المخاطر عندما لا يرى القادة العمل المتأخر والعوائق والنطاق المتغير."
      ),
      t(
        "A fixed summary cannot answer new questions about a team, project, period, or status.",
        "لا يستطيع الملخص الجامد الإجابة عن أسئلة جديدة تخص فريقًا أو مشروعًا أو فترة أو حالة."
      ),
      t(
        "Teams choose direction by opinion when the relevant work evidence is unavailable or disputed.",
        "تختار الفرق الاتجاه بالرأي عندما تكون أدلة العمل ذات الصلة غير متاحة أو محل خلاف."
      )
    ],
    stepDescriptions: [
      t(
        "Define the team, project, period, or outcome the report must explain.",
        "حدّد الفريق أو المشروع أو الفترة أو النتيجة التي يجب أن يشرحها التقرير."
      ),
      t(
        "Narrow the view by the dimensions that separate useful evidence from noise.",
        "ضيّق العرض بالأبعاد التي تفصل الأدلة المفيدة عن الضوضاء."
      ),
      t(
        "Read completed work and current output beside the plan and open commitments.",
        "اقرأ العمل المكتمل والمخرجات الحالية بجوار الخطة والالتزامات المفتوحة."
      ),
      t(
        "Look for movement, concentration, delay, and exceptions that require a decision.",
        "ابحث عن الحركة والتركيز والتأخير والاستثناءات التي تتطلب قرارًا."
      ),
      t(
        "Use the same filtered evidence in the review so participants discuss one operating picture.",
        "استخدم الأدلة المصفاة نفسها في المراجعة ليناقش المشاركون صورة تشغيلية واحدة."
      )
    ],
    benefitDescriptions: [
      t(
        "Current completion data replaces manually reconciled status updates for routine reviews.",
        "تحل بيانات الإنجاز الحالية محل تحديثات الحالة التي تتم مطابقتها يدويًا في المراجعات الدورية."
      ),
      t(
        "Shared definitions let leaders compare output without mixing unrelated types of work.",
        "تسمح التعريفات المشتركة للقادة بمقارنة المخرجات دون خلط أنواع عمل غير مرتبطة."
      ),
      t(
        "Overdue work, blockers, and changing completion patterns reveal risk before a missed milestone.",
        "تكشف الأعمال المتأخرة والعوائق وأنماط الإنجاز المتغيرة المخاطر قبل فوات المرحلة."
      ),
      t(
        "Filters answer different operating questions while preserving one trusted source of data.",
        "تجيب المرشحات عن أسئلة تشغيلية مختلفة مع الحفاظ على مصدر بيانات موثوق واحد."
      ),
      t(
        "Prepared evidence gives review time back to interpretation, trade-offs, and action.",
        "تعيد الأدلة المجهزة وقت المراجعة إلى التفسير والمفاضلات والعمل."
      ),
      t(
        "Decisions retain the live work evidence that informed the chosen direction.",
        "تحتفظ القرارات بأدلة العمل الحية التي وجّهت الاتجاه المختار."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Review organization-level completion, risk, and trends without losing the underlying work context.",
        "راجع الإنجاز والمخاطر والاتجاهات على مستوى المؤسسة دون فقدان سياق العمل الأساسي."
      ),
      t(
        "Compare initiatives, capacity pressure, and milestone health across a portfolio.",
        "قارن المبادرات وضغط الطاقة وحالة المراحل عبر المحفظة."
      ),
      t(
        "Standardize project-health evidence while allowing focused views for each program.",
        "وحّد أدلة حالة المشاريع مع السماح بعروض مركزة لكل برنامج."
      ),
      t(
        "Track service output, exceptions, and recurring bottlenecks across operating teams.",
        "تابع مخرجات الخدمة والاستثناءات ونقاط الاختناق المتكررة عبر الفرق التشغيلية."
      ),
      t(
        "Use current work evidence in coaching, prioritization, and weekly delivery reviews.",
        "استخدم أدلة العمل الحالية في التوجيه وترتيب الأولويات ومراجعات التسليم الأسبوعية."
      ),
      t(
        "Build clear customer reports from agreed filters and the work completed for each account.",
        "أنشئ تقارير عملاء واضحة من مرشحات متفق عليها والعمل المكتمل لكل حساب."
      )
    ],
    mediaItemDescriptions: [
      t(
        "Review high-level completion, output, delay, and risk across the selected scope.",
        "راجع الإنجاز والمخرجات والتأخير والمخاطر على مستوى عالٍ ضمن النطاق المختار."
      ),
      t(
        "Narrow performance evidence by team, project, status, or period to answer a precise question.",
        "ضيّق أدلة الأداء حسب الفريق أو المشروع أو الحالة أو الفترة للإجابة عن سؤال محدد."
      ),
      t(
        "See milestones, overdue work, blockers, and recent movement in one project-health summary.",
        "شاهد المراحل والعمل المتأخر والعوائق والحركة الأخيرة في ملخص واحد لحالة المشروع."
      )
    ]
  }
} as const satisfies Record<string, PublicFeatureDetailNarrative>;
