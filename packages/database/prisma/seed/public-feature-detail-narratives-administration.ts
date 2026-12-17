import {
  featureText as t,
  type PublicFeatureDetailNarrative
} from "./public-feature-detail-types.ts";

export const publicFeatureAdministrationNarratives = {
  "team-performance-tracking": {
    problemDescription: t(
      "Recognize the review habits that remove context, hide contributions, and turn coaching into a late reaction.",
      "تعرّف إلى عادات المراجعة التي تزيل السياق وتخفي المساهمات وتحول التوجيه إلى استجابة متأخرة."
    ),
    processDescription: t(
      "Review a defined period through completed work, team trends, workload context, and agreed coaching actions.",
      "راجع فترة محددة عبر العمل المكتمل واتجاهات الفريق وسياق العبء وإجراءات التوجيه المتفق عليها."
    ),
    benefitsDescription: t(
      "Support fairer performance conversations with balanced evidence instead of one metric or recent memory.",
      "ادعم حوارات أداء أكثر عدلًا بأدلة متوازنة بدل مقياس واحد أو ذاكرة حديثة."
    ),
    teamDescription: t(
      "Give people leaders the documented context needed to recognize contribution and plan useful development.",
      "امنح قادة الأفراد السياق الموثق اللازم لتقدير المساهمة وتخطيط تطوير مفيد."
    ),
    mediaDescription: t(
      "Explore team trends, individual work context, and the coaching record that turns review into follow-through.",
      "استعرض اتجاهات الفريق وسياق عمل الفرد وسجل التوجيه الذي يحول المراجعة إلى متابعة."
    ),
    relatedDescription: t(
      "Add reporting, owned goals, workload context, and governed roles to every performance review.",
      "أضف التقارير والأهداف المسندة وسياق عبء العمل والأدوار المحكومة إلى كل مراجعة أداء."
    ),
    ctaDescription: t(
      "Choose a review period and bring the work, outcomes, and workload context into one balanced conversation.",
      "اختر فترة مراجعة واجمع العمل والنتائج وسياق العبء في حوار واحد متوازن."
    ),
    problemDescriptions: [
      t(
        "Reviews feel arbitrary when conclusions depend on impressions instead of documented work and outcomes.",
        "تبدو المراجعات اعتباطية عندما تعتمد النتائج على الانطباعات بدل العمل والنتائج الموثقة."
      ),
      t(
        "Important effort goes unseen when completed work and cross-team contribution have no reliable history.",
        "يمر الجهد المهم دون تقدير عندما لا يكون للعمل المكتمل والمساهمة بين الفرق سجل موثوق."
      ),
      t(
        "The same output can mean different things when one person's overload or constraints are excluded.",
        "قد تعني المخرجات نفسها أشياء مختلفة عندما يُستبعد ضغط شخص أو قيوده."
      ),
      t(
        "Development needs become harder to address when signals surface only during formal review periods.",
        "تصبح احتياجات التطوير أصعب في المعالجة عندما لا تظهر الإشارات إلا في فترات المراجعة الرسمية."
      ),
      t(
        "Accountability loses trust when people cannot see the evidence behind a performance conclusion.",
        "تفقد المساءلة الثقة عندما لا يرى الأشخاص الأدلة وراء نتيجة الأداء."
      )
    ],
    stepDescriptions: [
      t(
        "Select a consistent period so the evidence and comparisons describe the same window of work.",
        "اختر فترة متسقة لتصف الأدلة والمقارنات نافذة العمل نفسها."
      ),
      t(
        "Read completed commitments, outcomes, collaboration, and unresolved work before forming a conclusion.",
        "اقرأ الالتزامات المكتملة والنتائج والتعاون والعمل غير المحسوم قبل تكوين نتيجة."
      ),
      t(
        "Use team patterns as context without turning different roles into a simplistic ranking.",
        "استخدم أنماط الفريق كسياق دون تحويل الأدوار المختلفة إلى ترتيب مبسط."
      ),
      t(
        "Consider allocation, overload, leave, and constraints that affected the work being reviewed.",
        "ضع في الاعتبار التوزيع والضغط والإجازات والقيود التي أثرت في العمل المراجع."
      ),
      t(
        "Agree on specific support, development, or accountability actions and record the follow-up.",
        "اتفق على إجراءات محددة للدعم أو التطوير أو المساءلة وسجّل المتابعة."
      )
    ],
    benefitDescriptions: [
      t(
        "Completed work and outcomes make contribution visible beyond who speaks most in meetings.",
        "يجعل العمل المكتمل والنتائج المساهمة ظاهرة بعيدًا عمن يتحدث أكثر في الاجتماعات."
      ),
      t(
        "Balanced evidence and role context support conclusions people can understand and discuss.",
        "تدعم الأدلة المتوازنة وسياق الدور نتائج يستطيع الأشخاص فهمها ومناقشتها."
      ),
      t(
        "Current trends reveal opportunities for support before a formal review or missed commitment.",
        "تكشف الاتجاهات الحالية فرص الدعم قبل المراجعة الرسمية أو فوات الالتزام."
      ),
      t(
        "Leaders can see movement across the team while retaining the context behind each pattern.",
        "يستطيع القادة رؤية الحركة عبر الفريق مع الاحتفاظ بالسياق وراء كل نمط."
      ),
      t(
        "Expectations stay connected to owned commitments, documented work, and practical constraints.",
        "تبقى التوقعات مرتبطة بالالتزامات المسندة والعمل الموثق والقيود العملية."
      ),
      t(
        "Agreed coaching actions remain visible so development continues after the review conversation.",
        "تبقى إجراءات التوجيه المتفق عليها ظاهرة ليستمر التطوير بعد حوار المراجعة."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Prepare one-to-ones and reviews from documented work, workload, and agreed goals.",
        "جهّز الاجتماعات الفردية والمراجعات من العمل والعبء والأهداف الموثقة."
      ),
      t(
        "Compare patterns across teams while accounting for different responsibilities and operating contexts.",
        "قارن الأنماط عبر الفرق مع مراعاة اختلاف المسؤوليات والسياقات التشغيلية."
      ),
      t(
        "Support consistent review practices and identify where managers need better evidence or coaching.",
        "ادعم ممارسات مراجعة متسقة وحدد أين يحتاج المديرون إلى أدلة أو توجيه أفضل."
      ),
      t(
        "Discuss contribution and blockers using the same delivery record the project team maintains.",
        "ناقش المساهمة والعوائق باستخدام سجل التسليم نفسه الذي يحافظ عليه فريق المشروع."
      ),
      t(
        "Review organization-level trends without reducing individuals or teams to one score.",
        "راجع الاتجاهات على مستوى المؤسسة دون اختزال الأفراد أو الفرق في رقم واحد."
      ),
      t(
        "Track agreed development actions and the work evidence that shows progress over time.",
        "تابع إجراءات التطوير المتفق عليها وأدلة العمل التي تظهر التقدم عبر الزمن."
      )
    ],
    mediaItemDescriptions: [
      t(
        "See movement in completion, contribution, workload, and coaching signals across the team.",
        "شاهد الحركة في الإنجاز والمساهمة والعبء وإشارات التوجيه عبر الفريق."
      ),
      t(
        "Review one person's commitments and outcomes beside the workload and role context that shaped them.",
        "راجع التزامات شخص ونتائجه بجوار سياق العبء والدور الذي شكّلهما."
      ),
      t(
        "Preserve the evidence, discussion, agreed actions, and follow-up date from each review.",
        "احفظ الأدلة والنقاش والإجراءات المتفق عليها وموعد المتابعة من كل مراجعة."
      )
    ]
  },
  "roles-permissions": {
    problemDescription: t(
      "Identify where broad access, vague roles, and inconsistent changes create avoidable operational risk.",
      "حدّد مواضع الخطر التشغيلي الممكن تجنبه الناتجة عن الوصول الواسع والأدوار المبهمة والتغييرات غير المتسقة."
    ),
    processDescription: t(
      "Start from responsibility, choose the correct scope, grant access, and keep every permission reviewable.",
      "ابدأ من المسؤولية واختر النطاق الصحيح وامنح الوصول وأبقِ كل صلاحية قابلة للمراجعة."
    ),
    benefitsDescription: t(
      "Protect sensitive context while giving each person the access required to complete their work.",
      "احمِ السياق الحساس مع منح كل شخص الوصول اللازم لإنجاز عمله."
    ),
    teamDescription: t(
      "Match workspace and project access to real responsibilities across internal and external collaborators.",
      "طابق وصول المساحات والمشاريع مع المسؤوليات الفعلية عبر المتعاونين الداخليين والخارجيين."
    ),
    mediaDescription: t(
      "Review the role directory, workspace access settings, and recurring permission-review view.",
      "راجع دليل الأدوار وإعدادات وصول المساحة وعرض المراجعة الدورية للصلاحيات."
    ),
    relatedDescription: t(
      "Use governed access with workspace boundaries, bilingual work, owned goals, and decision reporting.",
      "استخدم الوصول المحكوم مع حدود المساحات والعمل ثنائي اللغة والأهداف المسندة وتقارير القرارات."
    ),
    ctaDescription: t(
      "Review one workspace and align every member's role with the responsibility they actually hold.",
      "راجع مساحة عمل واحدة ووافق دور كل عضو مع المسؤولية التي يحملها فعليًا."
    ),
    problemDescriptions: [
      t(
        "Sensitive projects become visible beyond their working group when access is granted at the broadest level.",
        "تصبح المشاريع الحساسة ظاهرة خارج فريقها عندما يُمنح الوصول على أوسع مستوى."
      ),
      t(
        "People hesitate or overreach when a project role does not explain what they may view or change.",
        "يتردد الأشخاص أو يتجاوزون حدودهم عندما لا يوضح دور المشروع ما يمكنهم رؤيته أو تغييره."
      ),
      t(
        "Private files and discussions can reach unintended audiences when boundaries are not deliberate.",
        "قد تصل الملفات والنقاشات الخاصة إلى جمهور غير مقصود عندما لا تكون الحدود متعمدة."
      ),
      t(
        "Access drifts over time when role changes and departures are handled differently by each manager.",
        "ينحرف الوصول بمرور الوقت عندما يتعامل كل مدير بشكل مختلف مع تغير الأدوار والمغادرة."
      ),
      t(
        "An organization cannot explain who had access and why when responsibility is undocumented.",
        "لا تستطيع المؤسسة تفسير من كان لديه الوصول ولماذا عندما لا تكون المسؤولية موثقة."
      )
    ],
    stepDescriptions: [
      t(
        "Clarify the work a person must perform before selecting any permission or role.",
        "وضّح العمل الذي يجب على الشخص تنفيذه قبل اختيار أي صلاحية أو دور."
      ),
      t(
        "Choose whether responsibility belongs at organization, workspace, or project level.",
        "اختر ما إذا كانت المسؤولية تقع على مستوى المؤسسة أو المساحة أو المشروع."
      ),
      t(
        "Add the person to only the workspaces whose context they need to perform the role.",
        "أضف الشخص فقط إلى المساحات التي يحتاج سياقها لتنفيذ دوره."
      ),
      t(
        "Refine project actions so access matches ownership, collaboration, or review duties.",
        "اضبط إجراءات المشروع ليطابق الوصول مسؤوليات الملكية أو التعاون أو المراجعة."
      ),
      t(
        "Revisit membership and roles when teams, responsibilities, or external relationships change.",
        "أعد مراجعة العضوية والأدوار عند تغير الفرق أو المسؤوليات أو العلاقات الخارجية."
      )
    ],
    benefitDescriptions: [
      t(
        "People see the information required for their scope without receiving unrelated sensitive context.",
        "يرى الأشخاص المعلومات اللازمة لنطاقهم دون تلقي سياق حساس غير مرتبط."
      ),
      t(
        "Every role communicates the responsibility it grants and the actions that remain restricted.",
        "يوضح كل دور المسؤولية التي يمنحها والإجراءات التي تظل مقيدة."
      ),
      t(
        "Intentional workspace and project boundaries reduce accidental exposure of private work.",
        "تقلل الحدود المقصودة للمساحات والمشاريع التعرض العرضي للعمل الخاص."
      ),
      t(
        "A shared role model makes access changes predictable across managers and teams.",
        "يجعل نموذج الأدوار المشترك تغييرات الوصول متوقعة عبر المديرين والفرق."
      ),
      t(
        "Reviewers can understand current access by workspace, project, role, and responsibility.",
        "يستطيع المراجعون فهم الوصول الحالي حسب المساحة والمشروع والدور والمسؤولية."
      ),
      t(
        "Teams collaborate with the necessary context without choosing between openness and control.",
        "تتعاون الفرق بالسياق اللازم دون الاختيار بين الانفتاح والتحكم."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Maintain workspace membership and role boundaries as teams and projects change.",
        "حافظ على عضوية المساحة وحدود الأدوار مع تغير الفرق والمشاريع."
      ),
      t(
        "Grant contributors and reviewers the project actions required by their delivery responsibility.",
        "امنح المساهمين والمراجعين إجراءات المشروع التي تتطلبها مسؤولية التسليم."
      ),
      t(
        "Keep departmental access aligned with job responsibilities and internal information boundaries.",
        "أبقِ وصول الإدارة متوافقًا مع مسؤوليات الوظائف وحدود المعلومات الداخلية."
      ),
      t(
        "Give partners limited access to the specific workspace or project where collaboration occurs.",
        "امنح الشركاء وصولًا محدودًا إلى المساحة أو المشروع المحدد الذي يحدث فيه التعاون."
      ),
      t(
        "Review access evidence and role scope without needing unrestricted entry to operational content.",
        "راجع أدلة الوصول ونطاق الدور دون الحاجة إلى دخول غير مقيد للمحتوى التشغيلي."
      ),
      t(
        "Apply and review a consistent access model across workspaces, projects, and staff changes.",
        "طبّق وراجع نموذج وصول متسقًا عبر المساحات والمشاريع وتغييرات الموظفين."
      )
    ],
    mediaItemDescriptions: [
      t(
        "See the available roles, their intended responsibility, and the scope each one governs.",
        "شاهد الأدوار المتاحة ومسؤوليتها المقصودة والنطاق الذي يحكمه كل دور."
      ),
      t(
        "Review members and role assignments within a workspace before opening individual projects.",
        "راجع الأعضاء وإسنادات الأدوار داخل المساحة قبل فتح المشاريع الفردية."
      ),
      t(
        "Inspect current access and identify memberships or roles that need confirmation or change.",
        "افحص الوصول الحالي وحدد العضويات أو الأدوار التي تحتاج إلى تأكيد أو تغيير."
      )
    ]
  },
  "arabic-first-bilingual-support": {
    problemDescription: t(
      "See where partial translation and inconsistent direction create friction for Arabic and English teams.",
      "شاهد أين تصنع الترجمة الجزئية والاتجاهات غير المتسقة احتكاكًا للفرق العربية والإنجليزية."
    ),
    processDescription: t(
      "Choose a language, work in its natural direction, and keep one connected workflow across preferences.",
      "اختر لغة واعمل باتجاهها الطبيعي وحافظ على سير عمل واحد مترابط عبر التفضيلات."
    ),
    benefitsDescription: t(
      "Give bilingual organizations a consistent operating experience without treating Arabic as a secondary layer.",
      "امنح المؤسسات ثنائية اللغة تجربة تشغيل متسقة دون التعامل مع العربية كطبقة ثانوية."
    ),
    teamDescription: t(
      "Let every contributor navigate and read naturally while collaborating on the same records and outcomes.",
      "مكّن كل مساهم من التنقل والقراءة بطبيعية مع التعاون على السجلات والنتائج نفسها."
    ),
    mediaDescription: t(
      "Compare the Arabic workspace, English workspace, and shared activity flow that connects both experiences.",
      "قارن مساحة العمل العربية والإنجليزية ومسار النشاط المشترك الذي يربط التجربتين."
    ),
    relatedDescription: t(
      "Carry bilingual usability into workspaces, collaboration, governed access, and meeting decisions.",
      "انقل سهولة الاستخدام ثنائية اللغة إلى المساحات والتعاون والوصول المحكوم وقرارات الاجتماعات."
    ),
    ctaDescription: t(
      "Open the same workflow in Arabic and English and give every team member a natural way to participate.",
      "افتح سير العمل نفسه بالعربية والإنجليزية وامنح كل عضو طريقة طبيعية للمشاركة."
    ),
    problemDescriptions: [
      t(
        "Arabic users lose trust when core actions, labels, or content patterns appear only in English.",
        "يفقد المستخدم العربي الثقة عندما تظهر الإجراءات أو التسميات أو أنماط المحتوى الأساسية بالإنجليزية فقط."
      ),
      t(
        "Navigation becomes tiring when alignment and directional controls behave differently from one screen to another.",
        "يصبح التنقل مرهقًا عندما تتصرف المحاذاة وأدوات الاتجاه بشكل مختلف من شاشة إلى أخرى."
      ),
      t(
        "Teams duplicate work when Arabic and English users are pushed into separate records or tools.",
        "تكرر الفرق العمل عندما يُدفع مستخدمو العربية والإنجليزية إلى سجلات أو أدوات منفصلة."
      ),
      t(
        "Names, numbers, and mixed phrases become difficult to scan when bidirectional text is not handled carefully.",
        "تصعب قراءة الأسماء والأرقام والعبارات المختلطة عندما لا يُعالج النص ثنائي الاتجاه بعناية."
      ),
      t(
        "Processes drift when a language choice changes the available steps or business behavior.",
        "تنحرف الإجراءات عندما يغيّر اختيار اللغة الخطوات المتاحة أو سلوك العمل."
      )
    ],
    stepDescriptions: [
      t(
        "Select Arabic or English without changing the work, permissions, or destination being opened.",
        "اختر العربية أو الإنجليزية دون تغيير العمل أو الصلاحيات أو الوجهة المفتوحة."
      ),
      t(
        "Use RTL or LTR navigation that follows the reading direction while preserving product meaning.",
        "استخدم تنقلًا من اليمين أو اليسار يتبع اتجاه القراءة مع الحفاظ على معنى المنتج."
      ),
      t(
        "Author the Arabic and English values independently so each one reads naturally and accurately.",
        "اكتب القيم العربية والإنجليزية بشكل مستقل لتقرأ كل منهما بطبيعية ودقة."
      ),
      t(
        "Let collaborators use their preferred interface while contributing to the same shared work record.",
        "دع المتعاونين يستخدمون واجهتهم المفضلة مع المساهمة في سجل العمل المشترك نفسه."
      ),
      t(
        "Keep status, ownership, routing, and workflow behavior consistent across both languages.",
        "حافظ على اتساق الحالة والمسؤولية والتوجيه وسلوك سير العمل عبر اللغتين."
      )
    ],
    benefitDescriptions: [
      t(
        "Arabic layouts follow natural reading order, logical spacing, and direction-aware interaction.",
        "تتبع التخطيطات العربية ترتيب القراءة الطبيعي والمسافات المنطقية والتفاعل الواعي بالاتجاه."
      ),
      t(
        "English users receive the same complete workflow through a clear left-to-right experience.",
        "يحصل مستخدمو الإنجليزية على سير العمل الكامل نفسه عبر تجربة واضحة من اليسار إلى اليمين."
      ),
      t(
        "Bidirectional names, dates, numbers, and phrases remain readable inside practical work records.",
        "تبقى الأسماء والتواريخ والأرقام والعبارات ثنائية الاتجاه مقروءة داخل سجلات العمل العملية."
      ),
      t(
        "Both languages describe the same task, project, decision, or update without splitting the source of truth.",
        "تصف اللغتان المهمة أو المشروع أو القرار أو التحديث نفسه دون تقسيم مصدر الحقيقة."
      ),
      t(
        "A familiar language and direction reduce training friction for regional teams and customers.",
        "تقلل اللغة والاتجاه المألوفان احتكاك التدريب للفرق والعملاء في المنطقة."
      ),
      t(
        "Shared rules and records keep operations consistent even when interface language preferences differ.",
        "تحافظ القواعد والسجلات المشتركة على اتساق العمليات حتى عند اختلاف تفضيلات لغة الواجهة."
      )
    ],
    teamUseCaseDescriptions: [
      t(
        "Operate primarily in Arabic without losing access to the complete workflow or product structure.",
        "اعمل أساسًا بالعربية دون فقدان الوصول إلى سير العمل الكامل أو هيكل المنتج."
      ),
      t(
        "Let Arabic and English colleagues collaborate on the same regional projects and responsibilities.",
        "مكّن الزملاء العرب والإنجليز من التعاون على المشاريع والمسؤوليات الإقليمية نفسها."
      ),
      t(
        "Coordinate work across offices while each team uses the interface language that suits it.",
        "نسّق العمل عبر المكاتب بينما يستخدم كل فريق لغة الواجهة التي تناسبه."
      ),
      t(
        "Serve customers in their language while internal teams retain one connected work history.",
        "اخدم العملاء بلغتهم مع احتفاظ الفرق الداخلية بسجل عمل واحد مترابط."
      ),
      t(
        "Support Arabic-first staff and bilingual stakeholders through the same governed processes.",
        "ادعم الموظفين الذين يعتمدون العربية وأصحاب المصلحة ثنائيي اللغة عبر العمليات المحكومة نفسها."
      ),
      t(
        "Review shared outcomes across language preferences without reconciling duplicate reports.",
        "راجع النتائج المشتركة عبر تفضيلات اللغة دون مطابقة تقارير مكررة."
      )
    ],
    mediaItemDescriptions: [
      t(
        "See navigation, content, forms, and work records arranged for natural right-to-left use.",
        "شاهد التنقل والمحتوى والنماذج وسجلات العمل مرتبة للاستخدام الطبيعي من اليمين إلى اليسار."
      ),
      t(
        "Open the same work through a complete left-to-right interface without changing its state.",
        "افتح العمل نفسه عبر واجهة كاملة من اليسار إلى اليمين دون تغيير حالته."
      ),
      t(
        "Follow shared updates and ownership while collaborators move between Arabic and English preferences.",
        "تابع التحديثات والمسؤولية المشتركة بينما ينتقل المتعاونون بين تفضيلات العربية والإنجليزية."
      )
    ]
  }
} as const satisfies Record<string, PublicFeatureDetailNarrative>;
