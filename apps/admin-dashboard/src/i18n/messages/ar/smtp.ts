export const arSmtpMessages = {
  "system.smtp.provider": "مزوّد البريد SMTP",
  "system.smtp.server": "إعدادات الخادم",
  "system.smtp.dashboard": "إعدادات لوحة الإدارة",
  "system.smtp.source": "مصدر الإعدادات",
  "system.smtp.host": "خادم SMTP",
  "system.smtp.port": "المنفذ",
  "system.smtp.encryption": "تأمين الاتصال",
  "system.smtp.username": "اسم مستخدم SMTP",
  "system.smtp.secret": "كلمة مرور SMTP أو كلمة مرور التطبيق",
  "system.smtp.keep": "اترك الحقل فارغًا للاحتفاظ بكلمة المرور المحفوظة.",
  "system.smtp.newSecret": "أدخل كلمة مرور مزوّد البريد لهذا الاتصال.",
  "system.smtp.auth": "تسجيل الدخول إلى خادم SMTP",
  "system.smtp.saved": "كلمة المرور محفوظة",
  "system.smtp.noAuth": "بدون تسجيل دخول",
  "system.smtp.tls": "تشفير TLS من بدء الاتصال",
  "system.smtp.starttls": "فرض STARTTLS",
  "system.smtp.capture": "التقاط محلي فقط",
  "system.smtp.choose": "اختر خادمًا معتمدًا",
  "system.smtp.setup": "إعداد مزوّد البريد",
  "system.smtp.edit": "تعديل مزوّد البريد",
  "system.smtp.restore": "استعادة إعدادات الخادم",
  "system.smtp.restoreConfirm":
    "سيُحذف إعداد المزوّد وكلمة مروره من لوحة الإدارة. سيعتمد إرسال البريد على إعدادات الخادم، وقد يكون الإرسال معطَّلًا.",
  "system.smtp.unavailable":
    "يلزم إعداد مفتاح تشفير وعنوان صالح للوحة الإدارة على الخادم قبل حفظ المزوّد.",
  "system.smtp.blocked":
    "توقف الإرسال لتعذّر استخدام المزوّد المحفوظ. راجع مفتاح التشفير وقائمة الخوادم المعتمدة.",
  "system.smtp.noHosts":
    "لا توجد خوادم SMTP معتمدة حاليًا. اطلب من مسؤول الخادم إضافة المزوّد إلى قائمة الخوادم المسموح بها.",
  "system.smtp.confirm": "حفظ مزوّد البريد",
  "system.smtp.warning":
    "يسري هذا التغيير على كل الرسائل الصادرة، بما فيها استعادة كلمة المرور ودعوات الفريق. أكّد هويتك للمتابعة.",
  "system.smtp.changed": "تم حفظ إعدادات المزوّد.",
  "system.smtp.restored": "تمت استعادة إعدادات الخادم.",
  "system.smtp.locked": "احفظ تعديلاتك أو ألغِها قبل إرسال رسالة الاختبار.",
  "system.smtp.accepted":
    "قَبِل خادم البريد رسالة الاختبار. تحقّق من صندوق الوارد للتأكد من وصولها.",
  "system.smtp.captured": "وصلت رسالة الاختبار إلى صندوق البريد المحلي فقط."
} as const;
