/*
 * Coalesces scroll-driven work onto one animation frame.
 *
 * The coordinator owns only the scheduling boundary. The editor remains
 * responsible for deciding which rendering work is safe for that frame.
 */
var HandwritingPanFrameCoordinator = (() => {
  class Coordinator {
    constructor(options = {}) {
      this.requestAnimationFrame = options.requestAnimationFrame
        ?? (typeof requestAnimationFrame === "function" ? requestAnimationFrame : null);
      this.cancelAnimationFrame = options.cancelAnimationFrame
        ?? (typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : null);
      this.onFrame = typeof options.onFrame === "function" ? options.onFrame : () => {};
      this.frame = null;
      this.generation = 0;
      this.reason = "scroll";
    }

    get pending() {
      return this.frame !== null;
    }

    request(reason = "scroll") {
      this.reason = reason;
      if (this.frame !== null || typeof this.requestAnimationFrame !== "function") return false;
      const generation = ++this.generation;
      this.frame = this.requestAnimationFrame(timestamp => {
        this.frame = null;
        if (generation !== this.generation) return;
        const nextReason = this.reason;
        this.reason = "scroll";
        this.onFrame(nextReason, timestamp);
      });
      return true;
    }

    cancel() {
      this.generation++;
      if (this.frame !== null && typeof this.cancelAnimationFrame === "function") {
        this.cancelAnimationFrame(this.frame);
      }
      this.frame = null;
      this.reason = "scroll";
    }
  }

  return Coordinator;
})();
