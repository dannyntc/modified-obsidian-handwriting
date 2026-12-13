const fs = require("node:fs");
const vm = require("node:vm");

const bundlePath = "main.js";
const sourcePath = "tools/pan-smoothness-source.js";
let bundle = fs.readFileSync(bundlePath, "utf8");
const source = fs.readFileSync(sourcePath, "utf8").trim();
const checkOnly = process.argv.includes("--check");

function replaceOnce(label, before, after) {
  const count = bundle.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  bundle = bundle.replace(before, after);
}

function replaceAllExact(label, before, after, expected = null) {
  const count = bundle.split(before).length - 1;
  if (expected !== null && count !== expected) {
    throw new Error(`${label}: expected ${expected} matches, found ${count}`);
  }
  if (count === 0) throw new Error(`${label}: no matches found`);
  bundle = bundle.split(before).join(after);
}

function replaceRange(label, startNeedle, endNeedle, replacement) {
  const start = bundle.indexOf(startNeedle);
  const end = start >= 0 ? bundle.indexOf(endNeedle, start + startNeedle.length) : -1;
  if (start < 0 || end < 0) throw new Error(`${label}: method range not found`);
  bundle = `${bundle.slice(0, start)}${replacement}${bundle.slice(end)}`;
}

const oldPanExtent = 'panNeedsExtentSync(){let e=this.view?.scrollDOM;if(!e)return!1;let t=Math.max(256,Math.ceil(Math.max(e.clientWidth||0,e.clientHeight||0)*.5)),n=Math.max(0,e.scrollWidth-e.clientWidth-e.scrollLeft),r=Math.max(0,e.scrollHeight-e.clientHeight-e.scrollTop);return e.scrollLeft<=t||e.scrollTop<=t||n<=t||r<=t}';
const newPanExtent = 'panNeedsExtentSync(){let e=this.view?.scrollDOM;if(!e)return!1;let t=Math.max(256,Math.ceil(Math.max(e.clientWidth||0,e.clientHeight||0)*.5)),n=Math.max(0,e.scrollWidth-e.clientWidth-e.scrollLeft),r=Math.max(0,e.scrollHeight-e.clientHeight-e.scrollTop),s=e.scrollWidth>e.clientWidth+1,o=e.scrollHeight>e.clientHeight+1;return s&&(e.scrollLeft<=t||n<=t)||o&&(e.scrollTop<=t||r<=t)}';

if (checkOnly) {
  const checks = [
    ["coordinator marker", bundle.includes("/* BEGIN HANDWRITING PAN SMOOTHNESS */")],
    ["coordinator usage", bundle.includes("panFrameCoordinator")],
    ["deferred maintenance", bundle.includes("schedulePanMaintenance") && bundle.includes("panMaintenanceTimer")],
    ["retained SVG coverage", bundle.includes("n=256/t") && bundle.includes("overscan:256")],
    ["scroll-only extent deferral", bundle.includes("this.repaintScrollOnly?this.schedulePanMaintenance():this.updateExtent()")],
  ];
  const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
  if (failures.length) throw new Error(`pan smoothness patch is incomplete: ${failures.join(", ")}`);
  new vm.Script(bundle, { filename: bundlePath });
  console.log("PASS: pan smoothness patch is valid");
  process.exit(0);
}

if (bundle.includes("panNeedsExtentSync(){") && bundle.includes("n=256/t")) {
  let changed = false;
  if (bundle.includes(oldPanExtent)) {
    bundle = bundle.replace(oldPanExtent, newPanExtent);
    changed = true;
  }
  if (bundle.includes("DEFAULT_OVERSCAN = 128;")) {
    bundle = bundle.replace("DEFAULT_OVERSCAN = 128;", "DEFAULT_OVERSCAN = 256;");
    changed = true;
  }
  if (changed) {
    new vm.Script(bundle, { filename: bundlePath });
    fs.writeFileSync(bundlePath, bundle);
    console.log("Synchronized pan edge handling and bundled SVG overscan default");
  } else {
    console.log("Pan smoothness patch is already applied");
  }
  process.exit(0);
}

if (!bundle.includes("/* BEGIN HANDWRITING PAN SMOOTHNESS */")) {
  const marker = '/* BEGIN HANDWRITING PAN SMOOTHNESS */\n';
  const insertion = `${marker}${source}\n/* END HANDWRITING PAN SMOOTHNESS */\n`;
  replaceOnce("pan coordinator insertion point", "var Ep=class", `${insertion}var Ep=class`);
}

replaceOnce(
  "pan scheduling state",
  'repaintQueued=!1;repaintScrollOnly=!1;repaintReason="other";movementFrameSamples=[];',
  'repaintQueued=!1;repaintScrollOnly=!1;repaintReason="other";panFrameCoordinator=null;panMaintenanceTimer=0;panMaintenanceGeneration=0;movementFrameSamples=[];',
);

const scheduleStart = bundle.indexOf('scheduleRepaint(e="other"){');
const scheduleEnd = scheduleStart >= 0 ? bundle.indexOf("committedCtxFor(e)", scheduleStart) : -1;
if (scheduleStart < 0 || scheduleEnd < 0) throw new Error("pan repaint scheduler range not found");
const schedule = `ensurePanFrameCoordinator(){if(this.panFrameCoordinator)return this.panFrameCoordinator;return this.panFrameCoordinator=new HandwritingPanFrameCoordinator({requestAnimationFrame:e=>this.winRef.requestAnimationFrame(e),cancelAnimationFrame:e=>this.winRef.cancelAnimationFrame(e),onFrame:e=>this.flushPanFrame(e)})}flushPanFrame(e="scroll"){if(!this.container||this.retiring)return;let t=performance.now();this.repaintQueued=!1,this.repaintScrollOnly=!0,this.repaintReason=e,this.inQueuedFrame=!0;try{this.repaint()}finally{this.recordMovementFrame(e,t),this.inQueuedFrame=!1}}scheduleRepaint(e="other"){if(e==="scroll"){if(this.repaintQueued)return;this.lastScrollAskAt=performance.now(),this.ensurePanFrameCoordinator().request("scroll");return}this.panFrameCoordinator?.cancel(),e!=="partial"&&(this.damage.addAll(),this.indexDirty=!0),this.repaintQueued||(this.container&&(this.repaintScrollOnly=!1,this.repaintReason=e,this.repaintQueued=!0,Dv(e),this.winRefRef.requestAnimationFrame(()=>{})))} `;
// Replace only the scheduler body, then add the real rAF callback below. Keeping
// this as a single range makes the patch fail loudly if the bundle structure moves.
replaceRange("pan repaint scheduler", 'scheduleRepaint(e="other"){', "committedCtxFor(e)", schedule.replace("this.winRefRef.requestAnimationFrame(()=>{})", 'this.winRef.requestAnimationFrame(()=>{let t=performance.now();this.repaintQueued=!1,this.inQueuedFrame=!0;try{this.repaint()}finally{this.recordMovementFrame(e,t),this.inQueuedFrame=!1}})'));

replaceOnce(
  "pan extent method insertion",
  "updateExtent(e=!1,t){",
  `${newPanExtent}cancelPanMaintenance(){this.panMaintenanceGeneration++,this.panMaintenanceTimer!==0&&(this.winRef.clearTimeout(this.panMaintenanceTimer),this.panMaintenanceTimer=0)}schedulePanMaintenance(){if(this.panNeedsExtentSync()){this.cancelPanMaintenance(),this.updateExtent();return}this.cancelPanMaintenance();let e=this.panMaintenanceGeneration,t=this.filePath();this.panMaintenanceTimer=this.winRef.setTimeout(()=>{this.panMaintenanceTimer=0,this.panMaintenanceGeneration===e&&!this.retiring&&this.container&&this.filePath()===t&&this.updateExtent(!0)},120)}updateExtent(e=!1,t){`,
);

replaceOnce(
  "scroll extent deferral",
  'this.scheduleSettledSvgPresentation(this.repaintReason??"repaint"),this.flushSettledSvgPresentation(),this.updateExtent()}',
  'this.scheduleSettledSvgPresentation(this.repaintReason??"repaint"),this.flushSettledSvgPresentation(),this.repaintScrollOnly?this.schedulePanMaintenance():this.updateExtent()}',
);

replaceOnce(
  "pan coordinator teardown",
  'this.shrinkIdleTimer!==null&&(this.winRef.clearTimeout(this.shrinkIdleTimer),this.shrinkIdleTimer=null),',
  'this.panFrameCoordinator?.cancel(),this.panFrameCoordinator=null,this.cancelPanMaintenance(),this.shrinkIdleTimer!==null&&(this.winRef.clearTimeout(this.shrinkIdleTimer),this.shrinkIdleTimer=null),',
);

replaceAllExact("SVG coverage margin", "n=128/t", "n=256/t", 1);
replaceAllExact("SVG viewport overscan", "overscan:128", "overscan:256", 1);

new vm.Script(bundle, { filename: bundlePath });
fs.writeFileSync(bundlePath, bundle);
console.log("Updated main.js for smoother pan scheduling and retained SVG coverage");
