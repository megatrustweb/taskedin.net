export function eventNameForExternalKey(key?: string | null) {
  switch (key) {
    case "free_trial":
    case "FREE_TRIAL":
      return "free_trial_cta_click";
    case "subscription":
    case "SUBSCRIPTION":
      return "subscription_cta_click";
    case "app_store":
    case "APP_STORE":
      return "app_store_click";
    case "google_play":
    case "GOOGLE_PLAY":
      return "google_play_click";
    case "app_support_form":
    case "APP_SUPPORT_FORM":
      return "contact_support_cta_click";
    default:
      return "external_link_click";
  }
}
