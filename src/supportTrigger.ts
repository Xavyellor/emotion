const SUPPORT_THRESHOLD_MS = 3000;
const SUPPORT_COOLDOWN_MS = 45_000;

export type SupportTriggerState = {
  frustrationMs: number;
  bubbleVisible: boolean;
  onCooldown: boolean;
};

export class SupportTrigger {
  private frustrationMs = 0;
  private bubbleVisible = false;
  private cooldownUntil = 0;

  /** Call each detection tick (~500ms). */
  tick(elapsedMs: number, supportAccumulate: boolean, now: number): void {
    if (this.bubbleVisible) return;
    if (now < this.cooldownUntil) {
      this.frustrationMs = 0;
      return;
    }
    if (supportAccumulate) {
      this.frustrationMs += elapsedMs;
      if (this.frustrationMs >= SUPPORT_THRESHOLD_MS) {
        this.bubbleVisible = true;
        this.frustrationMs = 0;
      }
    } else {
      this.frustrationMs = 0;
    }
  }

  dismiss(now: number): void {
    this.bubbleVisible = false;
    this.frustrationMs = 0;
    this.cooldownUntil = now + SUPPORT_COOLDOWN_MS;
  }

  isBubbleVisible(): boolean {
    return this.bubbleVisible;
  }

  snapshot(now: number): SupportTriggerState {
    return {
      frustrationMs: this.frustrationMs,
      bubbleVisible: this.bubbleVisible,
      onCooldown: now < this.cooldownUntil,
    };
  }
}
