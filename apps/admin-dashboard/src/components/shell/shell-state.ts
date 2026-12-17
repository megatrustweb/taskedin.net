export const SIDEBAR_COLLAPSE_STORAGE_KEY = "taskedin.admin.shell.v1.collapsed";

export interface ShellState {
  isCollapsed: boolean;
  openGroupKey: string | null;
  flyoutGroupKey: string | null;
  isMobileOpen: boolean;
  isStaffMenuOpen: boolean;
}

export type ShellAction =
  | { type: "hydrate_collapsed"; isCollapsed: boolean }
  | { type: "toggle_collapsed" }
  | { type: "toggle_group"; groupKey: string }
  | { type: "toggle_mobile" }
  | { type: "close_mobile" }
  | { type: "toggle_staff_menu" }
  | { type: "dismiss_layers" }
  | { type: "route_changed"; activeGroupKey: string | null };

interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createShellState(activeGroupKey: string | null, isCollapsed: boolean): ShellState {
  return {
    isCollapsed,
    openGroupKey: activeGroupKey,
    flyoutGroupKey: null,
    isMobileOpen: false,
    isStaffMenuOpen: false
  };
}

export function shellReducer(state: ShellState, action: ShellAction): ShellState {
  switch (action.type) {
    case "hydrate_collapsed":
      return { ...state, isCollapsed: action.isCollapsed, flyoutGroupKey: null };
    case "toggle_collapsed":
      return { ...state, isCollapsed: !state.isCollapsed, flyoutGroupKey: null };
    case "toggle_group":
      return state.isCollapsed && !state.isMobileOpen
        ? {
            ...state,
            flyoutGroupKey: state.flyoutGroupKey === action.groupKey ? null : action.groupKey
          }
        : {
            ...state,
            openGroupKey: state.openGroupKey === action.groupKey ? null : action.groupKey,
            flyoutGroupKey: null
          };
    case "toggle_mobile":
      return { ...state, isMobileOpen: !state.isMobileOpen, isStaffMenuOpen: false };
    case "close_mobile":
      return { ...state, isMobileOpen: false };
    case "toggle_staff_menu":
      return { ...state, isStaffMenuOpen: !state.isStaffMenuOpen, flyoutGroupKey: null };
    case "dismiss_layers":
      return {
        ...state,
        flyoutGroupKey: null,
        isMobileOpen: false,
        isStaffMenuOpen: false
      };
    case "route_changed":
      return {
        ...state,
        openGroupKey: action.activeGroupKey,
        flyoutGroupKey: null,
        isMobileOpen: false,
        isStaffMenuOpen: false
      };
  }
}

export function readCollapsedPreference(storage: PreferenceStorage): boolean | null {
  try {
    const value = storage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY);
    if (value === "true") return true;
    if (value === "false") return false;
  } catch {
    // Storage can be unavailable in restricted browsing contexts.
  }

  return null;
}

export function writeCollapsedPreference(storage: PreferenceStorage, isCollapsed: boolean) {
  try {
    storage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(isCollapsed));
  } catch {
    // A non-persistent shell remains fully functional.
  }
}
