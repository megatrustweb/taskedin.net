export const enRequestTypeMessages = {
  "forms.requestTypes.search": "Search by Arabic or English name or key",
  "forms.requestTypes.actions.editNamed": "Edit {name}",
  "forms.requestTypes.actions.activateNamed": "Activate {name}",
  "forms.requestTypes.actions.deactivateNamed": "Deactivate {name}",
  "forms.requestTypes.actions.activate": "Activate",
  "forms.requestTypes.actions.deactivate": "Deactivate",
  "forms.requestTypes.editor.edit": "Edit request type",
  "forms.requestTypes.editor.description":
    "Use the language switch to enter both names. Lower numbers appear first.",
  "forms.requestTypes.editor.fixedKey":
    "The key stays the same so existing integrations keep working.",
  "forms.requestTypes.editor.keyHint":
    "Start with a lowercase English letter or a number. You can also use hyphens and underscores. The key is permanent.",
  "forms.requestTypes.validation.key":
    "Use lowercase English letters, numbers, hyphens and underscores. Start with a letter or number.",
  "forms.requestTypes.validation.duplicate": "This key is already in use. Choose a different key.",
  "forms.requestTypes.validation.label": "Enter the name in this language.",
  "forms.requestTypes.validation.length": "Use up to 160 characters for the name.",
  "forms.requestTypes.validation.order": "Enter a whole number from 0 to 2,147,483,647.",
  "forms.requestTypes.confirm.activate":
    "This type will be available for new requests in the contact form.",
  "forms.requestTypes.confirm.deactivate":
    "This type will be hidden from the contact form. Existing requests will stay available.",
  "forms.requestTypes.protected.pricing":
    "Reserved for pricing quotes. This request type must remain active.",
  "forms.requestTypes.protected.last":
    "Keep at least one request type active for the contact form.",
  "forms.requestTypes.errors.linked":
    "Assign a different request type to the linked pricing plans before deactivating this one.",
  "forms.requestTypes.errors.stale":
    "Someone else changed this request type. Close the dialog and reopen it to see the latest version.",
  "forms.requestTypes.errors.update":
    "Could not update the request type. Check the details and try again.",
  "forms.requestTypes.feedback.updated": "Request type updated.",
  "forms.requestTypes.feedback.activated": "Request type activated.",
  "forms.requestTypes.feedback.deactivated": "Request type deactivated."
} as const;

export const arRequestTypeMessages = {
  "forms.requestTypes.search": "ابحث بالاسم العربي أو الإنجليزي أو بالمفتاح",
  "forms.requestTypes.actions.editNamed": "تعديل {name}",
  "forms.requestTypes.actions.activateNamed": "تفعيل {name}",
  "forms.requestTypes.actions.deactivateNamed": "تعطيل {name}",
  "forms.requestTypes.actions.activate": "تفعيل",
  "forms.requestTypes.actions.deactivate": "تعطيل",
  "forms.requestTypes.editor.edit": "تعديل نوع الطلب",
  "forms.requestTypes.editor.description":
    "استخدم زر اللغة لإدخال الاسم بالعربية والإنجليزية. تظهر الأرقام الأصغر أولًا.",
  "forms.requestTypes.editor.fixedKey": "يبقى المفتاح ثابتًا لاستمرار عمل التكاملات الحالية.",
  "forms.requestTypes.editor.keyHint":
    "ابدأ بحرف إنجليزي صغير أو رقم. يمكنك أيضًا استخدام الشرطة والشرطة السفلية. لا يمكن تغيير المفتاح بعد الحفظ.",
  "forms.requestTypes.validation.key":
    "استخدم أحرفًا إنجليزية صغيرة وأرقامًا وشرطات وشرطات سفلية فقط، وابدأ بحرف أو رقم.",
  "forms.requestTypes.validation.duplicate": "هذا المفتاح مستخدم بالفعل. اختر مفتاحًا آخر.",
  "forms.requestTypes.validation.label": "أدخل الاسم بهذه اللغة.",
  "forms.requestTypes.validation.length": "أدخل اسمًا لا يتجاوز ١٦٠ حرفًا.",
  "forms.requestTypes.validation.order": "أدخل عددًا صحيحًا من ٠ إلى ٢٬١٤٧٬٤٨٣٬٦٤٧.",
  "forms.requestTypes.confirm.activate":
    "سيظهر هذا النوع ضمن خيارات الطلبات الجديدة في نموذج التواصل.",
  "forms.requestTypes.confirm.deactivate":
    "سيختفي هذا النوع من نموذج التواصل. ستظل الطلبات السابقة متاحة.",
  "forms.requestTypes.protected.pricing": "هذا النوع مخصص لطلبات عروض الأسعار ويجب أن يظل مفعّلًا.",
  "forms.requestTypes.protected.last": "يجب إبقاء نوع طلب واحد على الأقل مفعّلًا في نموذج التواصل.",
  "forms.requestTypes.errors.linked":
    "اختر نوع طلب آخر لباقات الأسعار المرتبطة بهذا النوع قبل تعطيله.",
  "forms.requestTypes.errors.stale":
    "عدّل مستخدم آخر هذا النوع. أغلق النافذة وافتحها من جديد لمراجعة أحدث البيانات.",
  "forms.requestTypes.errors.update": "تعذّر تحديث نوع الطلب. راجع البيانات وحاول مرة أخرى.",
  "forms.requestTypes.feedback.updated": "تم تحديث نوع الطلب.",
  "forms.requestTypes.feedback.activated": "تم تفعيل نوع الطلب.",
  "forms.requestTypes.feedback.deactivated": "تم تعطيل نوع الطلب."
} as const satisfies Record<keyof typeof enRequestTypeMessages, string>;
