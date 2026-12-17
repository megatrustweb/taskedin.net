export const enRequestInboxMessages = {
  "forms.inbox.search": "Search by name, email, phone, company or ID",
  "forms.inbox.refresh": "Refresh",
  "forms.inbox.export": "Export CSV",
  "forms.inbox.allTypes": "All request types",
  "forms.inbox.allSync": "All sync statuses",
  "forms.inbox.back": "Back to requests",
  "forms.inbox.changeStatus": "Change status",
  "forms.inbox.newStatus": "New workflow status",
  "forms.inbox.confirmBody":
    "Save to update this request’s workflow status. Its Odoo sync status stays the same."
} as const;

export const arRequestInboxMessages = {
  "forms.inbox.search": "ابحث بالاسم أو البريد أو الهاتف أو الشركة أو رقم الطلب",
  "forms.inbox.refresh": "تحديث",
  "forms.inbox.export": "تصدير CSV",
  "forms.inbox.allTypes": "جميع أنواع الطلبات",
  "forms.inbox.allSync": "جميع حالات المزامنة",
  "forms.inbox.back": "العودة إلى الطلبات",
  "forms.inbox.changeStatus": "تغيير الحالة",
  "forms.inbox.newStatus": "حالة المعالجة الجديدة",
  "forms.inbox.confirmBody":
    "عند الحفظ تتغير حالة معالجة هذا الطلب وتبقى حالة المزامنة مع Odoo كما هي."
} as const satisfies Record<keyof typeof enRequestInboxMessages, string>;
