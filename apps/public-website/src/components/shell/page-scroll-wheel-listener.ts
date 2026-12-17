export type PageScrollWheelListenerCallback = (event: WheelEvent) => void;

export type PageScrollWheelEventTarget = {
  addEventListener: (
    type: "wheel",
    listener: PageScrollWheelListenerCallback,
    options: { passive: false }
  ) => void;
  removeEventListener: (type: "wheel", listener: PageScrollWheelListenerCallback) => void;
};

export class PageScrollWheelListener {
  private attached = false;

  constructor(
    private readonly target: PageScrollWheelEventTarget,
    private readonly listener: PageScrollWheelListenerCallback
  ) {}

  get active() {
    return this.attached;
  }

  setEnabled(enabled: boolean) {
    if (enabled === this.attached) return;
    if (enabled) {
      this.target.addEventListener("wheel", this.listener, { passive: false });
      this.attached = true;
      return;
    }
    this.target.removeEventListener("wheel", this.listener);
    this.attached = false;
  }

  dispose() {
    this.setEnabled(false);
  }
}
