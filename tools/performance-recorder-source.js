/*
 * Bounded handwriting performance diagnostics.
 *
 * The recorder is deliberately opt-in. The normal plugin path does not create
 * an instance, install observers, read a clock, or retain span data. When a
 * developer starts a session, this helper records timings and counters only;
 * it never records note paths, titles, text, coordinates, SVG paths, hashes,
 * or exception messages.
 */
var HandwritingPerformanceRecorder = (() => {
  const REVISION = "handwriting-perf-1";
  const MAX_SPANS = 4096;
  const MAX_FRAME_GAPS = 512;
  const MAX_ASYNC = 64;
  const MAX_REPORT_GAPS = 10;
  const FRAME_GAP_MS = 33.3;
  const SESSION_LIMIT_MS = 5 * 60 * 1000;
  const STAGES = [
    "input-handler",
    "live-render",
    "live-svg-geometry",
    "save-schedule",
    "save-operation",
    "save-serialize",
    "save-hash",
    "save-file-io",
    "reload-file-io",
    "snapshot-async",
    "snapshot-images",
    "snapshot-clone",
    "snapshot-layout",
    "snapshot-serialization",
    "snapshot-recovery",
    "snapshot-publish",
    "redraw-full",
    "redraw-partial",
    "canvas-allocation",
    "layout",
    "svg-index",
    "svg-reconcile",
    "svg-presentation",
    "other",
  ];
  const STAGE_SET = new Set(STAGES);
  const host = typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : {};

  const current = () => host.__handwritingPerformanceRecorder ?? null;
  const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
  const integer = (value, fallback = 0) => Number.isFinite(value) ? Math.max(0, Math.round(value)) : fallback;
  const text = (value, fallback = "unknown") => {
    try {
      const result = String(value ?? fallback).replace(/[\r\n]+/g, " ").trim();
      return result.slice(0, 48) || fallback;
    } catch {
      return fallback;
    }
  };
  const stageName = stage => STAGE_SET.has(stage) ? stage : "other";
  const outcomeName = outcome => outcome === "error" || outcome === "cancelled" || outcome === "timeout" ? outcome : "ok";
  const modeName = value => ["ink", "erase", "lasso", "space", "pan"].includes(value) ? value : "unknown";
  const rendererName = value => value === "svg" || value === "canvas" ? value : "unknown";
  const average = (total, count) => count > 0 ? total / count : 0;
  const formatMs = value => `${finite(value).toFixed(2)}ms`;
  const sumIntervals = intervals => {
    const sorted = intervals
      .filter(interval => interval && Number.isFinite(interval.start) && Number.isFinite(interval.end) && interval.end > interval.start)
      .sort((a, b) => a.start - b.start);
    let total = 0;
    let start = null;
    let end = null;
    for (const interval of sorted) {
      if (start === null) {
        start = interval.start;
        end = interval.end;
      } else if (interval.start <= end) {
        end = Math.max(end, interval.end);
      } else {
        total += end - start;
        start = interval.start;
        end = interval.end;
      }
    }
    return start === null ? 0 : total + end - start;
  };

  class Recorder {
    constructor(options = {}) {
      this.options = options;
      this.version = text(options.version, "unknown");
      this.now = typeof options.now === "function"
        ? options.now
        : () => typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
      this.requestAnimationFrame = options.requestAnimationFrame
        ?? options.window?.requestAnimationFrame?.bind(options.window)
        ?? (typeof requestAnimationFrame === "function" ? requestAnimationFrame : null);
      this.cancelAnimationFrame = options.cancelAnimationFrame
        ?? options.window?.cancelAnimationFrame?.bind(options.window)
        ?? (typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : null);
      this.setTimeout = options.setTimeout ?? (typeof setTimeout === "function" ? setTimeout : null);
      this.clearTimeout = options.clearTimeout ?? (typeof clearTimeout === "function" ? clearTimeout : null);
      this.session = null;
      this.lastSession = null;
      this.nextSessionId = 0;
      this.frameHandle = 0;
      this.timeoutHandle = 0;
      this.visibilityDocument = null;
      this.visibilityHandler = null;
    }

    get active() {
      return !!this.session?.active;
    }

    targetKey() {
      try {
        return typeof this.options.getTargetKey === "function" ? this.options.getTargetKey() : null;
      } catch {
        return null;
      }
    }

    targetMeta() {
      let value = {};
      try {
        value = typeof this.options.getTargetMeta === "function" ? this.options.getTargetMeta() ?? {} : {};
      } catch {
        value = {};
      }
      const viewport = value.viewport ?? {};
      return {
        mode: modeName(value.mode),
        renderer: rendererName(value.renderer),
        strokes: integer(value.strokes),
        points: integer(value.points),
        viewport: {
          width: integer(viewport.width),
          height: integer(viewport.height),
          dpr: finite(viewport.dpr, 1),
        },
      };
    }

    _time() {
      try {
        const value = Number(this.now());
        return Number.isFinite(value) ? value : 0;
      } catch {
        return 0;
      }
    }

    _newSession(key, startedAt) {
      const meta = this.targetMeta();
      const stages = new Map(STAGES.map(stage => [stage, { count: 0, total: 0, max: 0, errors: 0 }]));
      return {
        id: ++this.nextSessionId,
        revision: REVISION,
        active: true,
        startedAt,
        endedAt: null,
        stopReason: null,
        targetKey: key,
        startMeta: meta,
        endMeta: null,
        spans: [],
        open: new Set(),
        stageStats: stages,
        input: {
          down: 0,
          move: 0,
          raw: 0,
          up: 0,
          cancel: 0,
          backstop: 0,
          samples: 0,
          accepted: 0,
          filtered: 0,
          coalesced: 0,
        },
        modes: new Map([[meta.mode, 1]]),
        renderers: new Map([[meta.renderer, 1]]),
        frameCount: 0,
        lastFrameAt: null,
        frameGaps: [],
        omittedSpans: 0,
        omittedFrameGaps: 0,
        asyncLimitReached: 0,
        operationCount: 0,
        eventCount: 0,
        lastInputAt: null,
        errorCount: 0,
      };
    }

    start() {
      if (this.active) return { ok: false, reason: "already-active" };
      const key = this.targetKey();
      if (typeof key !== "string" || key.length === 0) return { ok: false, reason: "no-active-markdown-editor" };
      const startedAt = this._time();
      this.session = this._newSession(key, startedAt);
      this.lastSession = this.session;
      this._installVisibilityWatcher();
      this._scheduleFrame(this.session.id);
      if (this.setTimeout) {
        const id = this.session.id;
        this.timeoutHandle = this.setTimeout(() => {
          if (this.session?.id === id && this.session.active) this.stop("timeout");
        }, SESSION_LIMIT_MS);
      }
      return { ok: true, reason: "started" };
    }

    stop(reason = "manual") {
      const session = this.session;
      if (!session?.active) return { ok: false, reason: "not-active" };
      session.active = false;
      session.stopReason = text(reason, "manual");
      session.endedAt = this._time();
      session.endMeta = this.targetMeta();
      for (const token of [...session.open]) this._finish(token, "cancelled", session.endedAt);
      this._cancelFrame();
      this._removeVisibilityWatcher();
      if (this.timeoutHandle && this.clearTimeout) this.clearTimeout(this.timeoutHandle);
      this.timeoutHandle = 0;
      return { ok: true, reason: session.stopReason };
    }

    destroy() {
      if (this.active) this.stop("unload");
      this._cancelFrame();
      this._removeVisibilityWatcher();
      if (this.timeoutHandle && this.clearTimeout) this.clearTimeout(this.timeoutHandle);
      this.timeoutHandle = 0;
      if (host.__handwritingPerformanceRecorder === this) delete host.__handwritingPerformanceRecorder;
    }

    _installVisibilityWatcher() {
      const documentRef = this.options.document ?? this.options.window?.document ?? (typeof document !== "undefined" ? document : null);
      if (!documentRef || typeof documentRef.addEventListener !== "function") return;
      this.visibilityDocument = documentRef;
      this.visibilityHandler = () => {
        if (documentRef.visibilityState === "hidden" && this.active) this.stop("document-hidden");
      };
      documentRef.addEventListener("visibilitychange", this.visibilityHandler, { passive: true });
    }

    _removeVisibilityWatcher() {
      if (this.visibilityDocument && this.visibilityHandler) {
        try { this.visibilityDocument.removeEventListener("visibilitychange", this.visibilityHandler); } catch {}
      }
      this.visibilityDocument = null;
      this.visibilityHandler = null;
    }

    _cancelFrame() {
      if (this.frameHandle && this.cancelAnimationFrame) {
        try { this.cancelAnimationFrame(this.frameHandle); } catch {}
      }
      this.frameHandle = 0;
    }

    _scheduleFrame(sessionId) {
      if (!this.active || this.session?.id !== sessionId || typeof this.requestAnimationFrame !== "function") return;
      try {
        this.frameHandle = this.requestAnimationFrame(timestamp => {
          this.frameHandle = 0;
          if (!this.active || this.session?.id !== sessionId) return;
          this.frame(timestamp);
          this._scheduleFrame(sessionId);
        });
      } catch {
        this.frameHandle = 0;
      }
    }

    _checkTarget() {
      const session = this.session;
      if (!session?.active) return false;
      const key = this.targetKey();
      if (key !== session.targetKey) {
        this.stop(key === null || key === undefined ? "pane-unmounted" : "note-change");
        return false;
      }
      return true;
    }

    frame(timestamp) {
      const session = this.session;
      if (!session?.active) return;
      const at = Number.isFinite(timestamp) ? timestamp : this._time();
      if (session.lastFrameAt !== null) {
        const interval = Math.max(0, at - session.lastFrameAt);
        session.frameCount++;
        if (interval > FRAME_GAP_MS) {
          const start = session.lastFrameAt;
          const end = at;
          const openAsync = [...session.open]
            .filter(token => token.kind === "async" && token.open)
            .map(token => token.stage)
            .filter((stage, index, list) => list.indexOf(stage) === index)
            .sort();
          const syncSpans = [...session.spans]
            .filter(span => span.kind === "sync" && span.start < end && span.end > start)
            .map(span => ({ start: Math.max(start, span.start), end: Math.min(end, span.end) }));
          const gap = {
            duration: interval,
            at: Math.max(0, at - session.startedAt),
            syncOverlap: sumIntervals(syncSpans),
            asyncStages: openAsync,
          };
          if (session.frameGaps.length < MAX_FRAME_GAPS) session.frameGaps.push(gap);
          else session.omittedFrameGaps++;
        }
      }
      session.lastFrameAt = at;
      this._checkTarget();
    }

    _recordStage(span, end, outcome) {
      const session = this.session?.id === span.sessionId ? this.session : this.lastSession?.id === span.sessionId ? this.lastSession : null;
      if (!session) return;
      const duration = Math.max(0, end - span.start);
      const stage = stageName(span.stage);
      const stats = session.stageStats.get(stage) ?? session.stageStats.get("other");
      stats.count++;
      stats.total += duration;
      stats.max = Math.max(stats.max, duration);
      if (outcome !== "ok") stats.errors++;
      if (outcome === "error") session.errorCount++;
      if (session.spans.length < MAX_SPANS) session.spans.push({
        stage,
        kind: span.kind,
        operation: span.operation,
        start: span.start,
        end,
        outcome,
      });
      else session.omittedSpans++;
    }

    begin(stage, meta = {}) {
      const session = this.session;
      if (!session?.active || !this._checkTarget()) return null;
      const kind = meta.kind === "async" ? "async" : "sync";
      if (kind === "async" && [...session.open].filter(token => token.kind === "async").length >= MAX_ASYNC) {
        session.asyncLimitReached++;
        return null;
      }
      const token = {
        recorder: this,
        sessionId: session.id,
        stage: stageName(stage),
        kind,
        operation: text(meta.operation, stageName(stage)),
        operationId: text(meta.operationId, `${session.id}.${++session.operationCount}`),
        start: this._time(),
        open: true,
      };
      session.open.add(token);
      return token;
    }

    _finish(token, outcome = "ok", at = this._time()) {
      if (!token || token.recorder !== this || !token.open) return;
      token.open = false;
      const session = this.session?.id === token.sessionId ? this.session : this.lastSession?.id === token.sessionId ? this.lastSession : null;
      if (session) session.open.delete(token);
      this._recordStage(token, at, outcomeName(outcome));
    }

    end(token, outcome = "ok") {
      if (!token) return;
      this._finish(token, outcome);
    }

    beginAsync(stage, meta = {}) {
      const token = this.begin(stage, { ...meta, kind: "async" });
      return {
        token,
        end: outcome => this._finish(token, outcomeName(outcome)),
      };
    }

    sync(stage, operation, meta = {}) {
      if (typeof operation !== "function") return operation;
      const token = this.begin(stage, { ...meta, kind: "sync" });
      if (!token) return operation();
      try {
        const result = operation();
        this.end(token, "ok");
        return result;
      } catch (error) {
        this.end(token, "error");
        throw error;
      }
    }

    asyncOperation(stage, operation, meta = {}) {
      const token = this.beginAsync(stage, meta);
      let result;
      try {
        result = typeof operation === "function" ? operation() : operation;
      } catch (error) {
        token.end("error");
        throw error;
      }
      return Promise.resolve(result).then(value => {
        token.end("ok");
        return value;
      }, error => {
        token.end("error");
        throw error;
      });
    }

    recordInput(type, data = {}) {
      const session = this.session;
      if (!session?.active || !this._checkTarget()) return;
      const key = ["down", "move", "raw", "up", "cancel", "backstop"].includes(type) ? type : "move";
      session.input[key]++;
      session.input.samples += integer(data.samples);
      session.input.accepted += integer(data.accepted);
      session.input.filtered += integer(data.filtered);
      session.input.coalesced += integer(data.coalesced);
      session.eventCount++;
      session.lastInputAt = this._time();
      const mode = modeName(data.mode ?? this.targetMeta().mode);
      const renderer = rendererName(data.renderer ?? this.targetMeta().renderer);
      session.modes.set(mode, (session.modes.get(mode) ?? 0) + 1);
      session.renderers.set(renderer, (session.renderers.get(renderer) ?? 0) + 1);
    }

    reportText() {
      const session = this.session ?? this.lastSession;
      if (!session) return `Handwriting performance report\ndiagnostic: ${REVISION}\nstate: idle\nNo recording is available.`;
      const end = session.endedAt ?? this._time();
      const duration = Math.max(0, end - session.startedAt);
      const mode = session.endMeta?.mode ?? session.startMeta.mode;
      const renderer = session.endMeta?.renderer ?? session.startMeta.renderer;
      const viewport = session.startMeta.viewport;
      const lines = [
        "Handwriting performance report",
        `diagnostic: ${REVISION}`,
        `plugin: ${this.version}`,
        `state: ${session.active ? "active" : "stopped"}`,
        `duration: ${formatMs(duration)}`,
        `stop: ${session.stopReason ?? "(active)"}`,
        `target: active Markdown editor; mode ${mode}; renderer ${renderer}`,
        `viewport: ${viewport.width}x${viewport.height} dpr ${viewport.dpr}`,
        `ink counts: start ${session.startMeta.strokes} strokes / ${session.startMeta.points} points; end ${(session.endMeta ?? session.startMeta).strokes} strokes / ${(session.endMeta ?? session.startMeta).points} points`,
        "",
        `input: down ${session.input.down} move ${session.input.move} raw ${session.input.raw} up ${session.input.up} cancel ${session.input.cancel} backstop ${session.input.backstop}`,
        `samples: ${session.input.samples} accepted ${session.input.accepted} filtered ${session.input.filtered} coalesced ${session.input.coalesced}`,
        `modes: ${[...session.modes.entries()].map(([name, count]) => `${name}=${count}`).join(" ")}`,
        `renderers: ${[...session.renderers.entries()].map(([name, count]) => `${name}=${count}`).join(" ")}`,
        "",
        "stages (count / total / max):",
      ];
      for (const stage of STAGES) {
        const stats = session.stageStats.get(stage);
        if (!stats?.count) continue;
        lines.push(`  ${stage}: ${stats.count} / ${formatMs(stats.total)} / ${formatMs(stats.max)}${stats.errors ? ` errors ${stats.errors}` : ""}`);
      }
      lines.push("", "frame gaps >33.3ms:");
      const gaps = [...session.frameGaps].sort((a, b) => b.duration - a.duration).slice(0, MAX_REPORT_GAPS);
      if (gaps.length === 0) lines.push("  (none recorded)");
      else for (const gap of gaps) {
        const asyncText = gap.asyncStages.length ? gap.asyncStages.join(",") : "none";
        lines.push(`  +${formatMs(gap.at)} gap ${formatMs(gap.duration)}; sync overlap ${formatMs(gap.syncOverlap)}; async in flight: ${asyncText}; covered unexplained: ${gap.duration > gap.syncOverlap ? formatMs(gap.duration - gap.syncOverlap) : "0.00ms"}`);
      }
      lines.push(
        "",
        `frames: ${session.frameCount}; errors: ${session.errorCount}`,
        `retention: spans ${session.spans.length}/${MAX_SPANS}, frame gaps ${session.frameGaps.length}/${MAX_FRAME_GAPS}, async limit events ${session.asyncLimitReached}, omitted spans ${session.omittedSpans ?? 0}, omitted frame gaps ${session.omittedFrameGaps}`,
        "timings show correlation only; they do not prove causation. rAF gaps are not physical display-presentation measurements.",
      );
      return lines.join("\n");
    }

    static install(options = {}) {
      const wrapSync = (prototype, name, stage, after) => {
        if (!prototype || typeof prototype[name] !== "function") return false;
        const original = prototype[name];
        if (original.__handwritingPerformanceWrapped) return false;
        const wrapped = function (...args) {
          const recorder = current();
          if (!recorder) return original.apply(this, args);
          const token = recorder.begin(stage, { operation: name, kind: "sync" });
          let before;
          try { before = after?.before?.(this, args); } catch {}
          try {
            const result = original.apply(this, args);
            recorder.end(token, "ok");
            try { after?.after?.(this, args, result, before); } catch {}
            return result;
          } catch (error) {
            recorder.end(token, "error");
            try { after?.after?.(this, args, undefined, before, error); } catch {}
            throw error;
          }
        };
        wrapped.__handwritingPerformanceWrapped = true;
        wrapped.__handwritingPerformanceOriginal = original;
        prototype[name] = wrapped;
        return true;
      };
      const wrapAsync = (prototype, name, stage) => {
        if (!prototype || typeof prototype[name] !== "function") return false;
        const original = prototype[name];
        if (original.__handwritingPerformanceWrapped) return false;
        const wrapped = function (...args) {
          const recorder = current();
          if (!recorder) return original.apply(this, args);
          const handle = recorder.beginAsync(stage, { operation: name });
          let result;
          try { result = original.apply(this, args); }
          catch (error) { handle.end("error"); throw error; }
          return Promise.resolve(result).then(value => {
            handle.end("ok");
            return value;
          }, error => {
            handle.end("error");
            throw error;
          });
        };
        wrapped.__handwritingPerformanceWrapped = true;
        wrapped.__handwritingPerformanceOriginal = original;
        prototype[name] = wrapped;
        return true;
      };

      const controller = options.controllerClass?.prototype;
      const wet = options.wetClass?.prototype;
      const store = options.storeClass?.prototype;
      const snapshots = options.snapshotClass?.prototype;
      const rawAfter = {
        before(instance) { return instance.builder?.pointCount ?? 0; },
        after(instance, args, _result, before) {
          const batch = Array.isArray(args[0]) ? args[0] : [];
          const after = instance.builder?.pointCount ?? before ?? 0;
          const accepted = Math.max(0, after - (before ?? after));
          const renderer = instance.committedSvgRenderer?.getMode?.() ?? "canvas";
          current()?.recordInput("raw", { samples: batch.length, accepted, filtered: Math.max(0, batch.length - accepted), mode: instance.mode, renderer });
        },
      };
      const one = type => ({ after(instance) {
        current()?.recordInput(type, { mode: instance.mode, renderer: instance.committedSvgRenderer?.getMode?.() ?? "canvas" });
      } });
      for (const [name, stage, after] of [
        ["penDown", "input-handler", one("down")],
        ["penRaw", "input-handler", rawAfter],
        ["penUp", "input-handler", one("up")],
        ["contactEndedWithoutLift", "input-handler", one("backstop")],
        ["strokeAbandoned", "input-handler", one("cancel")],
        ["startActiveSvgStroke", "live-render", null],
        ["scheduleActiveSvgStroke", "live-render", null],
        ["flushActiveSvgStroke", "live-render", null],
        ["handoffActiveSvgStroke", "live-render", null],
        ["repaint", "redraw-full", null],
        ["repaintPath", "redraw-partial", null],
        ["allocateWet", "canvas-allocation", null],
        ["allocateHighlightPair", "canvas-allocation", null],
        ["handleResize", "layout", null],
        ["syncCamera", "layout", null],
        ["updateExtent", "layout", null],
        ["syncBand", "layout", null],
        ["updateCommittedSvgViewport", "svg-presentation", null],
        ["reconcileCommittedSvg", "svg-reconcile", null],
        ["committedSvgStrokes", "svg-index", null],
      ]) wrapSync(controller, name, stage, after);
      for (const name of ["appendPoint", "finishStroke"]) wrapSync(wet, name, "live-render", null);
      wrapSync(store, "schedule", "save-schedule", null);
      for (const [name, stage] of [
        ["writeNowInFlight", "save-operation"],
        ["externallyChanged", "reload-file-io"],
      ]) wrapAsync(store, name, stage);
      for (const [name, stage] of [
        ["run", "snapshot-async"],
        ["capture", "snapshot-async"],
        ["inlineImages", "snapshot-images"],
        ["publish", "snapshot-publish"],
      ]) wrapAsync(snapshots, name, stage);
      for (const [name, stage] of [
        ["inlineClone", "snapshot-clone"],
        ["inkBounds", "snapshot-layout"],
        ["background", "snapshot-layout"],
      ]) wrapSync(snapshots, name, stage, null);
      return true;
    }

    static sync(stage, operation, meta = {}) {
      const recorder = current();
      return recorder ? recorder.sync(stage, operation, meta) : operation();
    }

    static async(stage, operation, meta = {}) {
      const recorder = current();
      return recorder ? recorder.asyncOperation(stage, operation, meta) : typeof operation === "function" ? operation() : operation;
    }

    static input(type, data = {}) {
      current()?.recordInput(type, data);
    }
  }

  return Recorder;
})();
