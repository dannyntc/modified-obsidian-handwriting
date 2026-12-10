const fs = require("node:fs");
const vm = require("node:vm");

const sourcePath = "tools/performance-recorder-source.js";
if (!fs.existsSync(sourcePath)) throw new Error("performance recorder source is missing");
const source = fs.readFileSync(sourcePath, "utf8");
const context = {
  console,
  performance: { now: () => 0 },
  setTimeout,
  clearTimeout,
  window: {},
};
vm.runInNewContext(`${source}\nthis.HandwritingPerformanceRecorder=HandwritingPerformanceRecorder;`, context, { filename: sourcePath });

const Recorder = context.HandwritingPerformanceRecorder;
if (typeof Recorder !== "function") throw new Error("performance recorder did not expose a constructor");

let now = 0;
let targetKey = "active-note";
const frames = [];
const recorder = new Recorder({
  version: "1.10.0",
  now: () => now,
  requestAnimationFrame: callback => { frames.push(callback); return frames.length; },
  cancelAnimationFrame: () => {},
  getTargetKey: () => targetKey,
  getTargetMeta: () => ({ mode: "ink", renderer: "svg", strokes: 12, points: 480, viewport: { width: 1024, height: 768, dpr: 2 } }),
});

const started = recorder.start();
if (!started.ok) throw new Error(`recorder refused to start: ${started.reason}`);
if (frames.length !== 1) throw new Error("recorder did not install one frame observer");

const input = recorder.begin("input-handler", { operation: "penRaw", kind: "sync" });
now = 4;
recorder.recordInput("raw", { samples: 8, accepted: 8, filtered: 0, coalesced: 1, mode: "ink", renderer: "svg" });
recorder.end(input, "ok");

let resolveIo;
const io = recorder.beginAsync("save-file-io", { operation: "writeNowInFlight" });
const pending = new Promise(resolve => { resolveIo = resolve; });
if (!io || typeof io.end !== "function") throw new Error("async spans did not return an end handle");
now = 12;
frames.shift()(12);
now = 72;
frames.shift()(72);
if (recorder.session.frameGaps.length !== 1) throw new Error("an 60ms frame gap was not recorded");
resolveIo();
io.end("ok");

const report = recorder.reportText();
if (!report.includes("diagnostic: handwriting-perf-1")) throw new Error("report revision is missing");
if (!report.includes("plugin: 1.10.0")) throw new Error("report plugin version is missing");
if (!report.includes("input-handler")) throw new Error("report omitted the input stage");
if (!report.includes("save-file-io")) throw new Error("report omitted the async save stage");
if (!report.includes("frame gaps >33.3ms")) throw new Error("report omitted frame-gap analysis");
if (!report.includes("async in flight: save-file-io")) throw new Error("frame-gap analysis omitted in-flight async work");
if (/active-note|Private|Meeting|\.md|path:|text:/i.test(report)) throw new Error("report leaked a note identifier or content");

const stopped = recorder.stop("manual");
if (!stopped.ok || stopped.reason !== "manual") throw new Error("manual stop did not freeze the session");
const stoppedReport = recorder.reportText();
if (!stoppedReport.includes("stop: manual")) throw new Error("stopped report omitted the stop reason");
if (recorder.start().ok !== true) throw new Error("a new session could not start after stopping");
if (recorder.session.spans.length !== 0 || recorder.session.frameGaps.length !== 0) throw new Error("new session retained prior spans");
targetKey = null;
recorder.frame(100);
if (recorder.session.stopReason !== "pane-unmounted") throw new Error(`pane disappearance was reported as ${recorder.session.stopReason}`);
targetKey = "active-note";
if (recorder.start().ok !== true) throw new Error("recorder could not restart after pane-unmount stop");
recorder.stop("test-cleanup");

const bundle = fs.readFileSync("main.js", "utf8");
for (const required of [
  "/* BEGIN HANDWRITING PERFORMANCE RECORDER */",
  "id:\"start-ink-performance-recording\"",
  "id:\"stop-ink-performance-recording\"",
  "id:\"show-ink-performance-report\"",
  "window.__handwritingPerformanceRecorder",
  "HandwritingPerformanceRecorder.install",
  "HandwritingPerformanceRecorder.sync(\"save-serialize\"",
  "HandwritingPerformanceRecorder.sync(\"save-hash\"",
]) {
  if (!bundle.includes(required)) throw new Error(`bundle integration is missing ${required}`);
}
if (!fs.existsSync("tools/patch-performance-recorder.cjs")) throw new Error("performance recorder patch script is missing");

console.log("PASS: performance recorder bounds spans, separates async work, detects frame gaps, and keeps reports private");
