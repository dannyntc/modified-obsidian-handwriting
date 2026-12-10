const fs = require("node:fs");
const vm = require("node:vm");

const sourcePath = "tools/performance-recorder-source.js";
const source = fs.readFileSync(sourcePath, "utf8");
const context = {
  console,
  setTimeout,
  clearTimeout,
  window: {},
};
vm.runInNewContext(`${source}\nthis.HandwritingPerformanceRecorder=HandwritingPerformanceRecorder;`, context, { filename: sourcePath });

const Recorder = context.HandwritingPerformanceRecorder;
let now = 0;
const recorder = new Recorder({
  now: () => now,
  requestAnimationFrame: callback => 1,
  cancelAnimationFrame: () => {},
  getTargetKey: () => "active",
  getTargetMeta: () => ({ mode: "ink", renderer: "canvas", strokes: 1, points: 2, viewport: { width: 1, height: 1, dpr: 1 } }),
});
context.window.__handwritingPerformanceRecorder = recorder;

class Controller {
  mode = "ink";
  builder = { pointCount: 0 };
  committedSvgRenderer = { getMode: () => "canvas" };
  penDown() { return "down-result"; }
  penRaw(batch) { this.builder.pointCount += batch.length; return "raw-result"; }
  penUp() { throw new Error("lift failed"); }
  repaint() { return "paint-result"; }
}
class Wet { appendPoint() { return "wet-result"; } }
class Store { async writeNowInFlight() { return Recorder.async("save-file-io", () => { now += 5; return "save-result"; }, { operation: "fake-write" }); } }
class Snap { async capture() { now += 3; return "snapshot-result"; } inlineClone() { return "clone-result"; } }

Recorder.install({ controllerClass: Controller, wetClass: Wet, storeClass: Store, snapshotClass: Snap });

(async () => {
  if (!recorder.start().ok) throw new Error("hook test recorder did not start");
  const controller = new Controller();
  if (controller.penDown() !== "down-result") throw new Error("controller return value changed by hook");
  if (controller.penRaw([{}, {}, {}]) !== "raw-result") throw new Error("raw handler return value changed by hook");
  if (controller.repaint() !== "paint-result") throw new Error("repaint return value changed by hook");
  let threw = false;
  try { controller.penUp(); } catch (error) { threw = error.message === "lift failed"; }
  if (!threw) throw new Error("controller error was not preserved by hook");
  if (new Wet().appendPoint() !== "wet-result") throw new Error("wet renderer return value changed by hook");
  if (await new Store().writeNowInFlight() !== "save-result") throw new Error("save return value changed by hook");
  if (await new Snap().capture() !== "snapshot-result") throw new Error("snapshot return value changed by hook");
  if (new Snap().inlineClone() !== "clone-result") throw new Error("snapshot clone return value changed by hook");

  const report = recorder.reportText();
  for (const stage of ["input-handler", "redraw-full", "live-render", "save-file-io", "snapshot-async", "snapshot-clone"]) {
    if (!report.includes(stage)) throw new Error(`hook did not record ${stage}`);
  }
  if (!report.includes("down 1") || !report.includes("raw 1") || !report.includes("up 1")) throw new Error("hook input counters are incomplete");
  recorder.stop("test-cleanup");
  console.log("PASS: performance hooks preserve controller behavior and record pipeline stages");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
