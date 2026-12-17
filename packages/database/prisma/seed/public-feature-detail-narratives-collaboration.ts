import {
  featureText as t,
  type PublicFeatureDetailNarrative
} from "./public-feature-detail-types.ts";

export const publicFeatureCollaborationNarratives = {
  "meetings-decisions": {
    problemDescription: t(
      "Find the gaps that turn useful conversations into forgotten decisions and ownerless follow-up.",
      "اكتشف الفجوات التي تحول الحوارات المفيدة إلى قرارات منسية ومتابعات بلا مسؤول."
    ),
    processDescription: t(
      "Carry context from a prepared agenda through documented decisions and completed action items.",
      "انقل السياق من جدول أعمال مجهز إلى قرارات موثقة وبنود عمل مكتملة."
    ),
    benefitsDescription: t(
      "Make meeting time valuable by preserving what was agreed, who will act, and what happens next.",
      "اجعل وقت الاجتماع ذا قيمة عبر حفظ ما تم الاتفاق عليه ومن سينفذ وما سيحدث تاليًا."
    ),
    teamDescription: t(
      "Give every recurring forum a dependable record without forcing every team into the same meeting style.",
      "امنح كل اجتماع دوري سجلًا موثوقًا دون فرض أسلوب اجتماع واحد على جميع الفرق."
    ),
    mediaDescription: t(
      "Follow an agenda into its decision register and the action-item view used for follow-up.",
      "تابع جدول الأعمال وصولًا إلى سجل القرارات وعرض بنود العمل المستخدم للمتابعة."
    ),
    relatedDescription: t(
      "Connect meetings with contextual updates, project execution, owned goals, and time evidence.",
      "اربط الاجتماعات بالتحديثات المرتبطة بالسياق وتنفيذ المشاريع والأهداف المسندة وأدلة الوقت."
    ),
    ctaDescription: t(
      "Prepare the next agenda in Taskedin and leave the meeting with decisions and owners already recorded.",
      "جهّز جدول الاجتماع التالي في Taskedin وأنهِ الاجتماع بقرارات ومسؤولين موثقين بالفعل."
    ),
    problemDescriptions: [
      t(
        "A meeting starts slowly when participants do not know the purpose, topics, or expected decisions.",
        "يبدأ الاجتماع ببطء عندما لا يعرف المشاركون الغرض أو الموضوعات أو القرارات المتوقعة."
      ),
      t(
        "Important context becomes unreliable when every attendee keeps a separate version of the notes.",
        "يصبح السياق المهم غير موثوق عندما يحتفظ كل حاضر بنسخة منفصلة من الملاحظات."
      ),
      t(
        "Teams revisit the same debate when the chosen direction and its reasoning were never captured.",
        "تعيد الفرق النقاش نفسه عندما لا يُوثق الاتجاه المختار وأسبابه."
      ),
      t(
        "A good discussion produces no change when the next action has no named owner or date.",
        "لا ينتج النقاش الجيد تغييرًا عندما لا يكون للإجراء التالي مسؤول أو موعد محدد."
      ),
      t(
        "Nobody can tell what happened after the call when actions and updates lack a shared record.",
        "لا يستطيع أحد معرفة ما حدث بعد الاجتماع عندما تفتقر الإجراءات والتحديثات إلى سجل مشترك."
      )
    ],
    stepDescriptions: [
      t(
        "Set the purpose, ordered topics, supporting material, and decisions needed from participants.",
        "حدّد الغرض والموضوعات المرتبة والمواد الداعمة والقرارات المطلوبة من المشاركين."
      ),
      t(
        "Keep attendance and concise discussion notes together in the meeting record.",
        "احتفظ بالحضور وملاحظات النقاش المختصرة معًا في سجل الاجتماع."
      ),
      t(
        "Write the agreed choice, its context, and any condition that could change it.",
        "اكتب الخيار المتفق عليه وسياقه وأي شرط قد يغيره."
      ),
      t(
        "Turn each follow-up into an owned action with a clear expectation and due date.",
        "حوّل كل متابعة إلى إجراء مسند بتوقع واضح وموعد تسليم."
      ),
      t(
        "Return to open actions before the next meeting and resolve blocked or overdue work.",
        "عد إلى الإجراءات المفتوحة قبل الاجتماع التالي وعالج العمل المتعطل أو المتأخر."
      )
    ],
    benefitDescriptions: [
      t(
        "Prepared topics keep discussion on the questions that require shared attention.",
        "تحافظ الموضوعات المجهزة على تركيز النقاش في الأسئلة التي تحتاج اهتمامًا مشتركًا."
      ),
      t(
        "A searchable register preserves what the team decided and why it chose that direction.",
        "يحفظ سجل قابل للبحث ما قرره الفريق ولماذا اختار ذلك الاتجاه."
      ),
      t(
        "Every follow-up leaves the meeting with a visible owner and expected completion date.",
        "تخرج كل متابعة من الاجتماع بمسؤول ظاهر وموعد إنجاز متوقع."
      ),
      t(
        "Owners update action items directly instead of rebuilding status in another document.",
        "يحدّث المسؤولون بنود العمل مباشرة بدل إعادة بناء الحالة في مستند آخر."
      ),
      t(
        "Past reasoning stays available, reducing repeated conversations about settled questions.",
        "تبقى الأسباب السابقة متاحة فتقل الحوارات المتكررة حول مسائل حُسمت."
      ),
      t(
        "Leaders can see which meetings create action and which follow-ups remain unresolved.",
        "يستطيع القادة رؤية الاجتماعات التي تنتج عملًا والمتابعات التي ما زالت دون حل."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Preserve strategic choices, executive owners, and follow-up commitments across leadership forums.",
        "احفظ الخيارات الاستراتيجية والمسؤولين التنفيذيين والتزامات المتابعة عبر اجتماعات القيادة."
      ),
      t(
        "Review milestones, risks, decisions, and recovery actions against the live project plan.",
        "راجع المراحل والمخاطر والقرارات وإجراءات المعالجة مقابل خطة المشروع الفعلية."
      ),
      t(
        "Keep customer agreements and internal follow-up owners connected after every conversation.",
        "أبقِ اتفاقات العميل ومسؤولي المتابعة الداخليين مترابطين بعد كل حوار."
      ),
      t(
        "Capture short operational decisions and turn blockers into assigned actions immediately.",
        "وثّق القرارات التشغيلية القصيرة وحوّل العوائق إلى إجراءات مسندة فورًا."
      ),
      t(
        "Record panel evidence, the hiring decision, and the follow-up required from each participant.",
        "سجّل أدلة اللجنة وقرار التوظيف والمتابعة المطلوبة من كل مشارك."
      ),
      t(
        "Align dependencies and decisions across teams without losing the source conversation.",
        "نسّق التبعيات والقرارات بين الفرق دون فقدان الحوار الأصلي."
      )
    ],
    mediaItemDescriptions: [
      t(
        "Prepare ordered topics, context, participants, and intended decisions before the meeting.",
        "جهّز الموضوعات المرتبة والسياق والمشاركين والقرارات المقصودة قبل الاجتماع."
      ),
      t(
        "Review each decision beside its date, reasoning, meeting, and accountable participants.",
        "راجع كل قرار بجوار تاريخه وأسبابه واجتماعه والمشاركين المسؤولين عنه."
      ),
      t(
        "See open, completed, blocked, and overdue actions created by past meetings.",
        "شاهد الإجراءات المفتوحة والمكتملة والمتعطلة والمتأخرة الناتجة عن الاجتماعات السابقة."
      )
    ]
  },
  "comments-files-updates": {
    problemDescription: t(
      "Understand how conversations, files, and progress lose meaning when they are separated from the work.",
      "افهم كيف تفقد المحادثات والملفات والتقدم معناها عندما تنفصل عن العمل."
    ),
    processDescription: t(
      "Create one chronological record that connects discussion, evidence, changes, and current progress.",
      "أنشئ سجلًا زمنيًا واحدًا يربط النقاش والأدلة والتغييرات والتقدم الحالي."
    ),
    benefitsDescription: t(
      "Reduce searching and repeated questions by keeping every update attached to the item it explains.",
      "قلل البحث والأسئلة المتكررة بإبقاء كل تحديث مرتبطًا بالعنصر الذي يشرحه."
    ),
    teamDescription: t(
      "Support different collaboration styles while preserving one dependable source of work context.",
      "ادعم أساليب التعاون المختلفة مع الحفاظ على مصدر واحد موثوق لسياق العمل."
    ),
    mediaDescription: t(
      "See how a task conversation, its attachments, and the activity timeline form a complete record.",
      "شاهد كيف تشكل محادثة المهمة ومرفقاتها وخط النشاط الزمني سجلًا متكاملًا."
    ),
    relatedDescription: t(
      "Carry shared context into meeting decisions, workspace structure, project delivery, and bilingual work.",
      "انقل السياق المشترك إلى قرارات الاجتماعات وهيكل المساحات وتسليم المشاريع والعمل ثنائي اللغة."
    ),
    ctaDescription: t(
      "Bring one active conversation and its files back beside the task so the next update has full context.",
      "أعد محادثة نشطة وملفاتها إلى جانب المهمة ليحمل التحديث التالي السياق كاملًا."
    ),
    problemDescriptions: [
      t(
        "A decision made in chat is hard to find later and invisible to people who join the work.",
        "يصعب العثور لاحقًا على قرار اتُخذ في المحادثة ولا يراه من ينضم إلى العمل."
      ),
      t(
        "An attachment loses meaning when it is stored without the task, version, or discussion it supports.",
        "يفقد المرفق معناه عندما يُحفظ دون المهمة أو النسخة أو النقاش الذي يدعمه."
      ),
      t(
        "Stakeholders cannot react to change when progress updates are visible only to part of the team.",
        "لا يستطيع أصحاب المصلحة الاستجابة للتغيير عندما تظهر تحديثات التقدم لجزء من الفريق فقط."
      ),
      t(
        "Teams cannot reconstruct what changed when edits, comments, and status updates have no timeline.",
        "لا تستطيع الفرق إعادة بناء ما تغير عندما لا تمتلك التعديلات والتعليقات والحالات خطًا زمنيًا."
      ),
      t(
        "People ask for status again when the latest answer is buried in another tool or channel.",
        "يعيد الأشخاص السؤال عن الحالة عندما تكون الإجابة الأحدث مدفونة في أداة أو قناة أخرى."
      )
    ],
    stepDescriptions: [
      t(
        "Start from the task, project, or decision that gives the conversation its meaning.",
        "ابدأ من المهمة أو المشروع أو القرار الذي يمنح المحادثة معناها."
      ),
      t(
        "Write the question, decision, or clarification where every contributor can find it.",
        "اكتب السؤال أو القرار أو التوضيح في موضع يستطيع كل مساهم العثور عليه."
      ),
      t(
        "Upload the evidence or deliverable beside the comment that explains its purpose.",
        "ارفع الدليل أو التسليم بجوار التعليق الذي يشرح غرضه."
      ),
      t(
        "Record meaningful movement, blockers, and changed expectations as the work evolves.",
        "سجّل الحركة المهمة والعوائق والتوقعات المتغيرة مع تطور العمل."
      ),
      t(
        "Read the ordered history before deciding, handing over, or asking the team for an update.",
        "اقرأ السجل المرتب قبل اتخاذ قرار أو تسليم العمل أو طلب تحديث من الفريق."
      )
    ],
    benefitDescriptions: [
      t(
        "Comments, decisions, files, and status stay together around the same work record.",
        "تبقى التعليقات والقرارات والملفات والحالة معًا حول سجل العمل نفسه."
      ),
      t(
        "Each attachment retains the conversation, task, and point in time that explain it.",
        "يحتفظ كل مرفق بالمحادثة والمهمة واللحظة الزمنية التي تفسره."
      ),
      t(
        "Contributors can see the latest progress without waiting for a separate status meeting.",
        "يستطيع المساهمون رؤية أحدث تقدم دون انتظار اجتماع حالة منفصل."
      ),
      t(
        "The next owner receives the history and evidence needed to continue without restarting discovery.",
        "يتلقى المسؤول التالي السجل والأدلة اللازمة للمتابعة دون إعادة الاستكشاف."
      ),
      t(
        "A visible current answer reduces interruptions and duplicate requests across channels.",
        "تقلل الإجابة الحالية الظاهرة المقاطعات والطلبات المكررة بين القنوات."
      ),
      t(
        "An ordered activity trail supports review without reconstructing events from memory.",
        "يدعم سجل النشاط المرتب المراجعة دون إعادة بناء الأحداث من الذاكرة."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Collaborate asynchronously while keeping decisions and files available across time zones.",
        "تعاون بشكل غير متزامن مع إبقاء القرارات والملفات متاحة عبر المناطق الزمنية."
      ),
      t(
        "Preserve customer context, requested changes, and evidence beside each service item.",
        "احفظ سياق العميل والتغييرات المطلوبة والأدلة بجوار كل عنصر خدمة."
      ),
      t(
        "Connect review comments and source files to the deliverable and version they address.",
        "اربط تعليقات المراجعة والملفات المصدرية بالتسليم والنسخة المقصودة."
      ),
      t(
        "Keep product, design, and engineering updates aligned around the same delivery record.",
        "أبقِ تحديثات المنتج والتصميم والهندسة متوافقة حول سجل التسليم نفسه."
      ),
      t(
        "Document operational exceptions, evidence, and resolutions where follow-up work occurs.",
        "وثّق الاستثناءات التشغيلية والأدلة والحلول في موضع عمل المتابعة."
      ),
      t(
        "Review the complete activity trail without asking contributors to rebuild the evidence.",
        "راجع سجل النشاط الكامل دون مطالبة المساهمين بإعادة جمع الأدلة."
      )
    ],
    mediaItemDescriptions: [
      t(
        "Read questions, answers, mentions, and decisions in the context of one task.",
        "اقرأ الأسئلة والإجابات والإشارات والقرارات ضمن سياق مهمة واحدة."
      ),
      t(
        "Find the files connected to the work and the comments that explain each attachment.",
        "اعثر على الملفات المرتبطة بالعمل والتعليقات التي تشرح كل مرفق."
      ),
      t(
        "Follow status changes, comments, uploads, and ownership updates in chronological order.",
        "تابع تغييرات الحالة والتعليقات والملفات وتحديثات المسؤولية بترتيب زمني."
      )
    ]
  },
  "custom-workspaces": {
    problemDescription: t(
      "Recognize when a single undifferentiated space creates noise, unclear access, and difficult navigation.",
      "تعرّف إلى اللحظة التي تصنع فيها المساحة الواحدة غير المنظمة ضوضاء ووصولًا غير واضح وتنقلًا صعبًا."
    ),
    processDescription: t(
      "Create a named workspace with an explicit purpose, intentional members, and an understandable project structure.",
      "أنشئ مساحة عمل باسم وغرض واضحين وأعضاء مقصودين وهيكل مشاريع مفهوم."
    ),
    benefitsDescription: t(
      "Separate work cleanly while preserving the shared standards and visibility each organization needs.",
      "افصل العمل بوضوح مع الحفاظ على المعايير المشتركة والرؤية التي تحتاجها المؤسسة."
    ),
    teamDescription: t(
      "Give departments, clients, programs, and sensitive initiatives a focused home designed around their boundaries.",
      "امنح الإدارات والعملاء والبرامج والمبادرات الحساسة موطنًا مركزًا مصممًا حول حدودها."
    ),
    mediaDescription: t(
      "Explore the workspace directory, membership controls, and project structure used to organize access and context.",
      "استعرض دليل المساحات وضوابط العضوية وهيكل المشاريع المستخدم لتنظيم الوصول والسياق."
    ),
    relatedDescription: t(
      "Combine workspace structure with governed roles, contextual collaboration, capacity planning, and bilingual access.",
      "اجمع هيكل المساحات مع الأدوار المحكومة والتعاون المرتبط بالسياق وتخطيط الطاقة والوصول ثنائي اللغة."
    ),
    ctaDescription: t(
      "Create a focused workspace for one team or client and invite only the people who need its context.",
      "أنشئ مساحة مركزة لفريق أو عميل واحد وادعُ فقط من يحتاجون إلى سياقها."
    ),
    problemDescriptions: [
      t(
        "Unrelated requests compete for attention when every team shares one undivided work area.",
        "تتنافس الطلبات غير المرتبطة على الانتباه عندما تشترك كل الفرق في مساحة واحدة غير مقسمة."
      ),
      t(
        "People cannot judge what they should see or manage when membership has no clear boundary.",
        "لا يستطيع الأشخاص تحديد ما ينبغي أن يروه أو يديروه عندما لا تكون للعضوية حدود واضحة."
      ),
      t(
        "Sensitive client or department information reaches broader audiences than the work requires.",
        "تصل معلومات العميل أو الإدارة الحساسة إلى جمهور أوسع مما يتطلبه العمل."
      ),
      t(
        "Teams create duplicate spaces and lose trust when names and purposes do not follow a clear convention.",
        "تنشئ الفرق مساحات مكررة وتفقد الثقة عندما لا تتبع الأسماء والأغراض قاعدة واضحة."
      ),
      t(
        "Finding the right project becomes slow when all work sits at the same level without grouping.",
        "يصبح العثور على المشروع المناسب بطيئًا عندما يقع كل العمل في مستوى واحد دون تجميع."
      )
    ],
    stepDescriptions: [
      t(
        "Choose a recognizable name that communicates the team, client, program, or boundary.",
        "اختر اسمًا واضحًا يعبّر عن الفريق أو العميل أو البرنامج أو الحد التنظيمي."
      ),
      t(
        "State which work belongs here and which work should remain in another space.",
        "حدّد العمل الذي ينتمي إلى المساحة والعمل الذي يجب أن يبقى في مساحة أخرى."
      ),
      t(
        "Add the contributors and stakeholders who need access to this shared context.",
        "أضف المساهمين وأصحاب المصلحة الذين يحتاجون الوصول إلى هذا السياق المشترك."
      ),
      t(
        "Match workspace and project roles to each member's actual responsibility.",
        "طابق أدوار المساحة والمشروع مع مسؤولية كل عضو الفعلية."
      ),
      t(
        "Group related projects so teams can navigate work without mixing unrelated delivery.",
        "جمّع المشاريع المرتبطة ليتمكن الفريق من التنقل دون خلط أعمال التسليم غير المرتبطة."
      )
    ],
    benefitDescriptions: [
      t(
        "People enter a space built around the work, conversations, and projects relevant to their team.",
        "يدخل الأشخاص مساحة مبنية حول العمل والمحادثات والمشاريع المرتبطة بفريقهم."
      ),
      t(
        "Membership reflects a deliberate need for context rather than default organization-wide access.",
        "تعكس العضوية حاجة مقصودة إلى السياق بدل الوصول الافتراضي على مستوى المؤسسة."
      ),
      t(
        "Consistent names make the right workspace recognizable before a user opens it.",
        "تجعل الأسماء المتسقة مساحة العمل الصحيحة قابلة للتعرف قبل فتحها."
      ),
      t(
        "Workspace boundaries reduce accidental exposure while roles govern actions inside each project.",
        "تقلل حدود المساحة التعرض غير المقصود بينما تحكم الأدوار الإجراءات داخل كل مشروع."
      ),
      t(
        "Teams can group projects around clients, programs, or departments without changing the work model.",
        "تستطيع الفرق تجميع المشاريع حول العملاء أو البرامج أو الإدارات دون تغيير نموذج العمل."
      ),
      t(
        "A clear hierarchy reduces searching and keeps unrelated projects out of the current view.",
        "يقلل التسلسل الواضح البحث ويُبعد المشاريع غير المرتبطة عن العرض الحالي."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Give each department a focused project area with membership aligned to its responsibility.",
        "امنح كل إدارة منطقة مشاريع مركزة بعضوية متوافقة مع مسؤوليتها."
      ),
      t(
        "Separate each customer's projects, files, conversations, and collaborators from other accounts.",
        "افصل مشاريع كل عميل وملفاته ومحادثاته ومتعاونيه عن الحسابات الأخرى."
      ),
      t(
        "Group related initiatives while preserving distinct projects and delivery ownership beneath them.",
        "جمّع المبادرات المرتبطة مع الحفاظ على مشاريع ومسؤوليات تسليم منفصلة داخلها."
      ),
      t(
        "Organize local delivery around a region while maintaining shared organizational standards.",
        "نظّم التسليم المحلي حول منطقة مع الحفاظ على معايير المؤسسة المشتركة."
      ),
      t(
        "Limit sensitive planning to approved members without removing the tools needed to collaborate.",
        "اقصر التخطيط الحساس على الأعضاء المعتمدين دون إزالة الأدوات اللازمة للتعاون."
      ),
      t(
        "Create a temporary boundary for a focused initiative and archive its context when work ends.",
        "أنشئ حدًا مؤقتًا لمبادرة مركزة وأرشف سياقها عند انتهاء العمل."
      )
    ],
    mediaItemDescriptions: [
      t(
        "Find active spaces by purpose, team, or client without opening unrelated projects.",
        "اعثر على المساحات النشطة حسب الغرض أو الفريق أو العميل دون فتح مشاريع غير مرتبطة."
      ),
      t(
        "Review who belongs to the workspace and the role that defines each person's access.",
        "راجع أعضاء المساحة والدور الذي يحدد وصول كل شخص."
      ),
      t(
        "See how projects are grouped inside a focused workspace and navigate directly to active work.",
        "شاهد كيفية تجميع المشاريع داخل مساحة مركزة وانتقل مباشرة إلى العمل النشط."
      )
    ]
  }
} as const satisfies Record<string, PublicFeatureDetailNarrative>;
