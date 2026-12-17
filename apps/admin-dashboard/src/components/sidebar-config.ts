import {
  Activity,
  DatabaseBackup,
  ListChecks,
  Logs,
  Mail,
  MailCheck,
  Bell,
  MailOpen,
  BarChart3,
  BookOpen,
  Boxes,
  Download,
  Files,
  FilePlus2,
  FileText,
  FolderKanban,
  FolderTree,
  FormInput,
  Gauge,
  Image,
  Inbox,
  KeyRound,
  Layers3,
  LayoutDashboard,
  Megaphone,
  Newspaper,
  PanelTop,
  PanelBottom,
  PanelsTopLeft,
  Settings,
  Shield,
  SquarePlus,
  Tags,
  Table2,
  UserRound,
  UsersRound,
  UploadCloud
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AdminMessageKey } from "../i18n/messages/catalog";

export interface SidebarEntry {
  labelKey: AdminMessageKey;
  href: string;
  icon?: LucideIcon;
  permissions?: string[];
  allPermissions?: string[];
  disabled?: boolean;
  phase?: "3A" | "3B" | "3C";
  children?: SidebarEntry[];
}

export interface SidebarGroup {
  key: string;
  labelKey: AdminMessageKey;
  icon: LucideIcon;
  items: SidebarEntry[];
}

export const dashboardSidebarEntry: SidebarEntry = {
  labelKey: "shell.navigation.dashboard",
  href: "/dashboard",
  icon: LayoutDashboard
};

export const sidebarGroups: SidebarGroup[] = [
  {
    key: "pages",
    labelKey: "shell.navigation.pages",
    icon: Files,
    items: [
      {
        labelKey: "shell.navigation.allPages",
        href: "/pages",
        icon: Files,
        permissions: ["pages.read"]
      },
      {
        labelKey: "shell.navigation.addNewPage",
        href: "/pages/new",
        icon: PanelsTopLeft,
        permissions: ["pages.write"]
      },
      {
        labelKey: "shell.navigation.templates",
        href: "/pages/templates",
        icon: PanelsTopLeft,
        permissions: ["templates.read"]
      },
      {
        labelKey: "shell.navigation.blocksLibrary",
        href: "/pages/blocks",
        icon: Boxes,
        permissions: ["blocks.read"]
      }
    ]
  },
  {
    key: "features",
    labelKey: "shell.navigation.features",
    icon: FolderKanban,
    items: [
      {
        labelKey: "shell.navigation.allFeatures",
        href: "/features",
        icon: Layers3,
        allPermissions: ["pages.read", "features.read"]
      },
      {
        labelKey: "shell.navigation.addFeaturePage",
        href: "/features/new",
        icon: SquarePlus,
        allPermissions: ["pages.write", "features.write", "features.read"]
      },
      {
        labelKey: "shell.navigation.featureCategories",
        href: "/features/categories",
        icon: FolderTree,
        permissions: ["features.read"]
      }
    ]
  },
  {
    key: "blogs",
    labelKey: "shell.navigation.blogs",
    icon: Newspaper,
    items: [
      {
        labelKey: "shell.navigation.allBlogs",
        href: "/blogs",
        icon: Newspaper,
        allPermissions: ["pages.read", "blog.read"]
      },
      {
        labelKey: "shell.navigation.addBlogPost",
        href: "/blogs/new",
        icon: FilePlus2,
        allPermissions: ["pages.write", "blog.write", "blog.read"]
      },
      {
        labelKey: "shell.navigation.blogCategories",
        href: "/blogs/categories",
        icon: FolderTree,
        permissions: ["blog.read"]
      },
      {
        labelKey: "shell.navigation.blogTags",
        href: "/blogs/tags",
        icon: Tags,
        permissions: ["blog.read"]
      }
    ]
  },
  {
    key: "popups",
    labelKey: "shell.navigation.popups",
    icon: Megaphone,
    items: [
      {
        labelKey: "shell.navigation.allPopups",
        href: "/popups",
        icon: PanelsTopLeft,
        permissions: ["popups.read"]
      },
      {
        labelKey: "shell.navigation.addPopup",
        href: "/popups/new",
        icon: SquarePlus,
        allPermissions: ["popups.read", "popups.write"]
      },
      {
        labelKey: "shell.navigation.popupTypes",
        href: "/popups/types",
        icon: Layers3,
        permissions: ["popups.read"]
      },
      {
        labelKey: "shell.navigation.popupLeads",
        href: "/popups/leads",
        icon: UsersRound,
        permissions: ["popup_leads.read"]
      }
    ]
  },
  {
    key: "pricing",
    labelKey: "shell.navigation.pricing",
    icon: BarChart3,
    items: [
      {
        labelKey: "shell.navigation.plans",
        href: "/pricing/plans",
        icon: BarChart3,
        permissions: ["pricing.read"]
      },
      {
        labelKey: "shell.navigation.planModules",
        href: "/pricing/modules",
        icon: Boxes,
        permissions: ["pricing.read"]
      },
      {
        labelKey: "shell.navigation.comparisonTable",
        href: "/pricing/comparison-table",
        icon: Table2,
        permissions: ["pricing.read"]
      },
      {
        labelKey: "shell.navigation.quotes",
        href: "/pricing/quote-requests",
        icon: FileText,
        permissions: ["quotes.read"]
      }
    ]
  },
  {
    key: "forms-requests",
    labelKey: "shell.navigation.formsRequests",
    icon: FormInput,
    items: [
      {
        labelKey: "shell.navigation.serviceRequests",
        href: "/forms/requests",
        icon: Inbox,
        permissions: ["forms.read"]
      },
      {
        labelKey: "shell.navigation.requestTypes",
        href: "/forms/request-types",
        icon: Tags,
        permissions: ["forms.read"]
      },
      {
        labelKey: "shell.navigation.export",
        href: "/forms/export",
        icon: Download,
        allPermissions: ["forms.read", "forms.export"]
      }
    ]
  },
  {
    key: "odoo-integration",
    labelKey: "shell.navigation.odooIntegration",
    icon: Gauge,
    items: [
      {
        labelKey: "shell.navigation.syncDashboard",
        href: "/odoo",
        icon: Gauge,
        permissions: ["odoo.read"]
      },
      {
        labelKey: "shell.navigation.failedSyncQueue",
        href: "/odoo/failed-queue",
        permissions: ["odoo.read"]
      },
      { labelKey: "shell.navigation.syncLogs", href: "/odoo/logs", permissions: ["odoo.read"] },
      {
        labelKey: "shell.navigation.fieldMapping",
        href: "/odoo/field-mapping",
        permissions: ["odoo.read"]
      },
      { labelKey: "shell.navigation.settings", href: "/odoo/settings", permissions: ["odoo.read"] }
    ]
  },
  {
    key: "media-library",
    labelKey: "shell.navigation.mediaLibrary",
    icon: Image,
    items: [
      {
        labelKey: "shell.navigation.allMedia",
        href: "/media",
        icon: Image,
        permissions: ["media.read"]
      },
      {
        labelKey: "shell.navigation.addNewMedia",
        href: "/media/new",
        icon: UploadCloud,
        permissions: ["media.write"]
      }
    ]
  },
  {
    key: "site-settings",
    labelKey: "shell.navigation.siteSettings",
    icon: Settings,
    items: [
      {
        labelKey: "general.title",
        href: "/general",
        icon: Settings,
        permissions: ["branding.read", "settings.read", "external_links.read"]
      },
      {
        labelKey: "shell.navigation.navigationMenus",
        href: "/site/header",
        icon: PanelTop,
        permissions: ["navigation.read"]
      },
      {
        labelKey: "shell.navigation.footer",
        href: "/site/footer",
        icon: PanelBottom,
        permissions: ["navigation.read"]
      }
    ]
  },
  {
    key: "administration",
    labelKey: "shell.navigation.administration",
    icon: UsersRound,
    items: [
      {
        labelKey: "shell.navigation.staffManagement",
        href: "/administration/staff",
        icon: UsersRound,
        permissions: ["staff.read"]
      },
      {
        labelKey: "shell.navigation.rolesPermissions",
        href: "/administration/roles",
        icon: KeyRound,
        permissions: ["roles.read"]
      },
      {
        labelKey: "shell.navigation.auditTrail",
        href: "/administration/audit-trail",
        icon: BookOpen,
        permissions: ["audit.read"]
      },
      { labelKey: "shell.navigation.myProfile", href: "/profile", icon: UserRound }
    ]
  },
  {
    key: "system",
    labelKey: "shell.navigation.system",
    icon: Shield,
    items: [
      {
        labelKey: "ops.overview",
        href: "/system/overview",
        icon: Activity,
        permissions: ["system.read"]
      },
      {
        labelKey: "shell.navigation.securitySettings",
        href: "/system/security",
        icon: Shield,
        permissions: ["system.read"]
      },
      {
        labelKey: "shell.navigation.fileUploadSettings",
        href: "/system/file-uploads",
        icon: UploadCloud,
        permissions: ["system.read"]
      },
      {
        labelKey: "shell.navigation.emailSettings",
        href: "/system/email",
        icon: Mail,
        permissions: ["system.read"],
        children: [
          {
            labelKey: "ops.templates",
            href: "/system/email/templates",
            icon: MailOpen,
            permissions: ["system.read"]
          },
          {
            labelKey: "ops.notifications",
            href: "/system/email/notifications",
            icon: Bell,
            permissions: ["system.read"]
          },
          {
            labelKey: "ops.emailLogs",
            href: "/system/email/logs",
            icon: MailCheck,
            permissions: ["system.read"]
          }
        ]
      },
      {
        labelKey: "ops.jobs",
        href: "/system/jobs",
        icon: ListChecks,
        permissions: ["system.read"]
      },
      {
        labelKey: "shell.navigation.systemLogs",
        href: "/system/logs",
        icon: Logs,
        allPermissions: ["system.read", "system.logs.read"]
      },
      {
        labelKey: "ops.backups",
        href: "/system/backups",
        icon: DatabaseBackup,
        allPermissions: ["system.read", "system.backups.read"]
      }
    ]
  }
];
