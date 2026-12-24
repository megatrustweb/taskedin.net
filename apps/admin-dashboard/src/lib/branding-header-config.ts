import {
  defaultPublicHeaderConfig,
  isBlockButtonStyle,
  resolvePublicHeaderConfig,
  type PublicHeaderConfig
} from "@taskedin/shared-types-validation";

export type MarketingBannerLanguage = "ar" | "en";
export type MarketingBannerText = Record<MarketingBannerLanguage, string>;
export type PublicHeaderAction = PublicHeaderConfig["actions"][number];

function recordFrom(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function editableHeaderAction(value: unknown): PublicHeaderAction | null {
  const action = recordFrom(value);
  const label = recordFrom(action?.label);
  const visibility = recordFrom(action?.visibility);
  if (
    !action ||
    typeof action.id !== "string" ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(action.id) ||
    typeof label?.ar !== "string" ||
    typeof label.en !== "string"
  ) {
    return null;
  }

  const emphasis =
    action.emphasis === "primary" || action.emphasis === "secondary" || action.emphasis === "text"
      ? action.emphasis
      : "primary";
  const destination = {
    ...(typeof action.pageId === "string" ? { pageId: action.pageId } : {}),
    ...(typeof action.link === "string" ? { link: action.link } : {}),
    ...(typeof action.externalLinkKey === "string"
      ? { externalLinkKey: action.externalLinkKey }
      : {})
  };

  return {
    id: action.id,
    label: { ar: label.ar, en: label.en },
    ...destination,
    ...(isBlockButtonStyle(action.buttonStyle) ? { buttonStyle: action.buttonStyle } : {}),
    emphasis,
    visibility: {
      ar: typeof visibility?.ar === "boolean" ? visibility.ar : true,
      en: typeof visibility?.en === "boolean" ? visibility.en : true
    }
  };
}

function headerBase(headerConfig: unknown): PublicHeaderConfig {
  const record = recordFrom(headerConfig);
  if (!record) return defaultPublicHeaderConfig;
  return resolvePublicHeaderConfig({ ...record, actions: [] }).data;
}

function copyAction(action: PublicHeaderAction): PublicHeaderAction {
  return {
    ...action,
    label: { ...action.label },
    visibility: { ...action.visibility }
  };
}

export function readHeaderActions(headerConfig: unknown): PublicHeaderAction[] {
  const resolution = resolvePublicHeaderConfig(headerConfig);
  if (resolution.issues.length === 0) return resolution.data.actions.map(copyAction);

  const actions = recordFrom(headerConfig)?.actions;
  return Array.isArray(actions)
    ? actions
        .flatMap((action) => {
          const editable = editableHeaderAction(action);
          return editable ? [editable] : [];
        })
        .slice(0, 6)
    : [];
}

export function updateHeaderActions(
  headerConfig: unknown,
  actions: readonly PublicHeaderAction[]
): PublicHeaderConfig {
  return {
    ...headerBase(headerConfig),
    actions: actions.slice(0, 6).map(copyAction)
  };
}

export function updateHeaderAction(
  headerConfig: unknown,
  actionId: string,
  update: (action: PublicHeaderAction) => PublicHeaderAction
): PublicHeaderConfig {
  return updateHeaderActions(
    headerConfig,
    readHeaderActions(headerConfig).map((action) =>
      action.id === actionId ? update(copyAction(action)) : action
    )
  );
}

export function addHeaderAction(headerConfig: unknown): PublicHeaderConfig {
  const actions = readHeaderActions(headerConfig);
  if (actions.length >= 6) return updateHeaderActions(headerConfig, actions);
  return updateHeaderActions(headerConfig, [
    ...actions,
    {
      id: `header-action-${globalThis.crypto.randomUUID()}`,
      label: { ar: "", en: "" },
      link: "/",
      emphasis: "secondary",
      visibility: { ar: true, en: true }
    }
  ]);
}

export function removeHeaderAction(headerConfig: unknown, actionId: string): PublicHeaderConfig {
  return updateHeaderActions(
    headerConfig,
    readHeaderActions(headerConfig).filter((action) => action.id !== actionId)
  );
}

export function moveHeaderAction(
  headerConfig: unknown,
  actionId: string,
  direction: -1 | 1
): PublicHeaderConfig {
  const actions = readHeaderActions(headerConfig);
  const currentIndex = actions.findIndex((action) => action.id === actionId);
  const nextIndex = currentIndex + direction;
  if (currentIndex < 0 || nextIndex < 0 || nextIndex >= actions.length) {
    return updateHeaderActions(headerConfig, actions);
  }

  const next = [...actions];
  [next[currentIndex], next[nextIndex]] = [next[nextIndex]!, next[currentIndex]!];
  return updateHeaderActions(headerConfig, next);
}

export function readMarketingBannerText(headerConfig: unknown): MarketingBannerText {
  const data = headerBase(headerConfig);
  return {
    ar: data.bannerText?.ar ?? "",
    en: data.bannerText?.en ?? ""
  };
}

export function updateMarketingBannerText(
  headerConfig: unknown,
  language: MarketingBannerLanguage,
  nextText: string
): PublicHeaderConfig {
  const data = headerBase(headerConfig);
  const currentText = readMarketingBannerText(data);

  return {
    ...data,
    actions: readHeaderActions(headerConfig),
    bannerText: {
      ...currentText,
      [language]: nextText
    }
  };
}
