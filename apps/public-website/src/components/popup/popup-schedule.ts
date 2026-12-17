import type { PublicPopupCampaign } from "@taskedin/shared-types-validation";

type Trigger = "DELAY" | "SCROLL";
type TimedCampaign = Pick<PublicPopupCampaign, "delayMs" | "trigger">;
type PopupIdentity = Pick<PublicPopupCampaign, "id" | "publicRevision">;

// A linked Page or image can change independently of the campaign revision.
// Keep timing per visit, but resolve the currently safe projection on refresh.
export function currentPopup<Campaign extends PopupIdentity>(
  campaigns: readonly Campaign[],
  active: PopupIdentity
) {
  return campaigns.find(
    ({ id, publicRevision }) => id === active.id && publicRevision === active.publicRevision
  );
}

interface PopupScheduleOptions<Campaign, Prepared> {
  campaigns: readonly Campaign[];
  isSuppressed: (campaign: Campaign) => boolean;
  prepare: (campaign: Campaign) => Promise<Prepared>;
  whenClear: (show: () => void) => () => void;
  show: (campaign: Campaign, prepared: Prepared) => void;
}

// One page owns one schedule. The API already places the highest priority first,
// breaking priority ties by ID. Preserve that order within each trigger group.
export function createPopupSchedule<Campaign extends TimedCampaign, Prepared>({
  campaigns,
  isSuppressed,
  prepare,
  whenClear,
  show
}: PopupScheduleOptions<Campaign, Prepared>) {
  const groups = { DELAY: new Map<number, Campaign[]>(), SCROLL: new Map<number, Campaign[]>() };
  for (const campaign of campaigns) {
    if (isSuppressed(campaign)) continue;
    const { trigger } = campaign;
    const queue = groups[trigger?.type ?? "DELAY"];
    const at = trigger?.type === "SCROLL" ? trigger.percent : campaign.delayMs;
    const group = queue.get(at) ?? [];
    group.push(campaign);
    queue.set(at, group);
  }
  const remaining = {
    DELAY: [...groups.DELAY.keys()].sort((a, b) => b - a),
    SCROLL: [...groups.SCROLL.keys()].sort((a, b) => b - a)
  };

  let generation = 0;
  let disposed = false;
  let cancelWait: (() => void) | undefined;
  const warmed = new Map<Campaign, Promise<Prepared | undefined>>();
  const load = async (campaign: Campaign) => {
    try {
      return await prepare(campaign);
    } catch {
      // An optional campaign must not take down the page on a failed chunk load.
      return undefined;
    }
  };

  async function activate(campaign: Campaign) {
    const current = ++generation;
    cancelWait?.();
    const warm = warmed.get(campaign);
    let prepared = await (warm ?? load(campaign));
    if (disposed || generation !== current) return;
    // A failed speculative import gets one more chance at its actual deadline.
    if (warm && prepared === undefined) prepared = await load(campaign);
    if (disposed || generation !== current || prepared === undefined) return;
    const ready = prepared;
    cancelWait = whenClear(() => {
      if (!disposed && generation === current && !isSuppressed(campaign)) show(campaign, ready);
    });
  }

  return {
    hasScroll: remaining.SCROLL.length > 0,
    advance(type: Trigger, progress: number) {
      if (disposed) return;
      const queue = remaining[type];
      const groupsByPoint = groups[type];
      let next = queue.at(-1);
      let latest: Campaign | undefined;
      while (next !== undefined && next <= progress) {
        const winner = groupsByPoint.get(next)?.find((item) => !isSuppressed(item));
        if (winner) latest = winner;
        queue.pop();
        next = queue.at(-1);
      }
      // A fast scroll or late hydration can pass several thresholds at once.
      // Consume those events without flashing each intermediate campaign.
      if (latest) void activate(latest);
      if (next === undefined) return;
      const warmAt = next - (type === "DELAY" ? 1500 : 5);
      if (progress < warmAt) return warmAt;
      const candidate = groupsByPoint.get(next)?.[0];
      if (candidate && !warmed.has(candidate) && !isSuppressed(candidate)) {
        warmed.set(candidate, load(candidate));
      }
      return next;
    },
    dispose() {
      disposed = true;
      cancelWait?.();
      warmed.clear();
    }
  };
}

export function scrollProgress(top: number, scrollHeight: number, clientHeight: number) {
  const range = scrollHeight - clientHeight;
  if (range <= 0 || top <= 0) return 0;
  // Scroll offsets are fractional but the other two dimensions are integers.
  return range - top <= 1 ? 100 : (top / range) * 100;
}
