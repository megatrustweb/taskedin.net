import type { PopupCampaignWrite } from "@taskedin/shared-types-validation";

type Trigger = PopupCampaignWrite["config"]["trigger"];
export interface PopupTriggerFields {
  triggerMode: "DELAY" | "HALFWAY" | "NEAR_END" | "CUSTOM";
  scrollPercent: number;
}

export function popupTriggerFields(trigger?: Trigger): PopupTriggerFields {
  const percent = trigger?.type === "SCROLL" ? trigger.percent : null;
  return {
    triggerMode:
      percent === null
        ? "DELAY"
        : percent === 50
          ? "HALFWAY"
          : percent === 90
            ? "NEAR_END"
            : "CUSTOM",
    scrollPercent: percent ?? 75
  };
}

export function popupWriteTrigger({
  triggerMode,
  scrollPercent
}: PopupTriggerFields): Pick<PopupCampaignWrite["config"], "trigger"> {
  if (!triggerMode || triggerMode === "DELAY") return {};
  return {
    trigger: {
      type: "SCROLL",
      percent: triggerMode === "HALFWAY" ? 50 : triggerMode === "NEAR_END" ? 90 : scrollPercent
    }
  };
}
