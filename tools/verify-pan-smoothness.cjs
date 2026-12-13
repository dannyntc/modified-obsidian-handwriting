const fs = require("node:fs");
const vm = require("node:vm");

if (!fs.existsSync("tools/pan-smoothness-source.js")) {
  console.error("FAILED: pan frame coordinator source is missing");
  process.exit(1);
}
const source = fs.readFileSync("tools/pan-smoothness-source.js", "utf8");
const committedSvgSource = fs.readFileSync("tools/committed-svg-source.js", "utf8");
const context = {
  setTimeout,
  clearTimeout,
};
vm.runInNewContext(`${source}\nthis.HandwritingPanFrameCoordinator=HandwritingPanFrameCoordinator;`, context, {
  filename: "tools/pan-smoothness-source.js",
});

const Coordinator = context.HandwritingPanFrameCoordinator;
if (typeof Coordinator !== "function") {
  throw new Error("pan frame coordinator did not expose a constructor");
}

const rafQueue = [];
const cancelled = new Set();
const frames = [];
const coordinator = new Coordinator({
  requestAnimationFrame: callback => {
    const handle = rafQueue.length + 1;
    rafQueue.push({ handle, callback });
    return handle;
  },
  cancelAnimationFrame: handle => cancelled.add(handle),
  onFrame: reason => frames.push(reason),
});

if (!coordinator.request("scroll")) throw new Error("first pan request was not accepted");
if (coordinator.request("scroll")) throw new Error("pan requests were not coalesced");
if (rafQueue.length !== 1) throw new Error("pan scheduled more than one animation frame");
rafQueue.shift().callback(16);
if (frames.join(",") !== "scroll") throw new Error("coalesced pan frame did not flush scroll work");

coordinator.request("scroll");
coordinator.request("scroll");
coordinator.cancel();
if (cancelled.size !== 1) throw new Error("cancel did not release the queued pan frame");
if (rafQueue.shift().callback(32), frames.length !== 1) {
  throw new Error("cancelled pan work still ran after note teardown");
}

const main = fs.readFileSync("main.js", "utf8");
function extractMethod(startNeedle, endNeedle) {
  const start = main.indexOf(startNeedle);
  const end = start >= 0 ? main.indexOf(endNeedle, start + startNeedle.length) : -1;
  if (start < 0 || end < 0) throw new Error(`could not extract ${startNeedle}`);
  return main.slice(start, end);
}

const panMethods = vm.runInNewContext(`({${extractMethod(
  "panNeedsExtentSync(){",
  "cancelPanMaintenance()",
)},${extractMethod(
  "cancelPanMaintenance(){",
  "schedulePanMaintenance()",
)},${extractMethod(
  "schedulePanMaintenance(){",
  "updateExtent(e=!1,t){",
)}})`, { Math, Number });

const timers = [];
const clearedTimers = new Set();
const extentCalls = [];
const maintenance = {
  view: { scrollDOM: { clientWidth: 500, clientHeight: 400, scrollWidth: 4000, scrollHeight: 4000, scrollLeft: 1000, scrollTop: 1000 } },
  panMaintenanceGeneration: 0,
  panMaintenanceTimer: 0,
  winRef: {
    setTimeout: callback => {
      timers.push(callback);
      return timers.length;
    },
    clearTimeout: handle => clearedTimers.add(handle),
  },
  filePath: () => "note.md",
  container: {},
  retiring: false,
  updateExtent: force => extentCalls.push(force),
};
Object.assign(maintenance, panMethods);
if (maintenance.panNeedsExtentSync()) throw new Error("mid-canvas panning was treated as an edge update");
maintenance.schedulePanMaintenance();
if (timers.length !== 1 || extentCalls.length !== 0) {
  throw new Error("quiet pan maintenance was not deferred");
}
maintenance.schedulePanMaintenance();
timers[0]();
if (extentCalls.length !== 0) throw new Error("stale quiet pan timer performed extent work");
timers[1]();
if (extentCalls.length !== 1 || extentCalls[0] !== true) {
  throw new Error("current quiet pan timer did not force extent maintenance");
}
maintenance.view.scrollDOM.scrollLeft = 0;
maintenance.schedulePanMaintenance();
if (extentCalls.length !== 2 || extentCalls[1] !== undefined) {
  throw new Error("edge panning did not update extent immediately");
}
maintenance.view.scrollDOM.scrollLeft = 1000;
maintenance.view.scrollDOM.scrollWidth = maintenance.view.scrollDOM.clientWidth;
if (maintenance.panNeedsExtentSync()) {
  throw new Error("a non-scrollable axis forced extent maintenance during vertical panning");
}

const checks = [
  ["pan coordinator is bundled", main.includes("HandwritingPanFrameCoordinator")],
  ["pan coordinator is used for scroll frames", main.includes("panFrameCoordinator")],
  ["quiet pan maintenance is deferred", main.includes("schedulePanMaintenance") && main.includes("panMaintenanceTimer")],
  ["expanded SVG movement coverage", main.includes("n=256/t") && main.includes("overscan:256")],
  ["bundled SVG source keeps expanded default", main.includes("DEFAULT_OVERSCAN = 256")],
  ["SVG source keeps expanded coverage default", committedSvgSource.includes("DEFAULT_OVERSCAN = 256")],
  ["scroll frames defer full extent work", main.includes("this.repaintScrollOnly?this.schedulePanMaintenance():this.updateExtent()")],
];
const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
if (failures.length) {
  console.error(`FAILED: ${failures.join(", ")}`);
  process.exit(1);
}

console.log(`PASS: ${checks.length} pan smoothness invariants`);
