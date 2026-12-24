const fs = require("node:fs");
const vm = require("node:vm");

const bundlePath = "main.js";
const sourcePath = "tools/note-scroll-stability-source.js";
const bundle = fs.readFileSync(bundlePath, "utf8");
const source = fs.readFileSync(sourcePath, "utf8").trim();
const checkOnly = process.argv.includes("--check");

function check(candidate) {
  const checks = [
    ["stability marker", candidate.includes("/* BEGIN HANDWRITING NOTE SCROLL STABILITY */")],
    ["identity-gap guard", candidate.includes("HandwritingNoteScrollStability.isTransientIdentityGap")],
    ["stable camera capture", candidate.includes("HandwritingNoteScrollStability.capture")],
    ["latest scroll sample", candidate.includes("lastNoteScroll") && candidate.includes("viewport:m")],
    ["explicit note-switch reset", candidate.includes("this.view.scrollDOM.scrollTop=0")],
  ];
  const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
  if (failures.length) throw new Error(`note scroll stability patch is incomplete: ${failures.join(", ")}`);
  new vm.Script(candidate, { filename: bundlePath });
}

if (checkOnly) {
  check(bundle);
  console.log("PASS: note scroll stability patch is valid");
  process.exit(0);
}

let next = bundle;
if (!next.includes("/* BEGIN HANDWRITING NOTE SCROLL STABILITY */")) {
  const marker = "/* BEGIN HANDWRITING NOTE SCROLL STABILITY */\n";
  next = next.replace("var Ep=class", `${marker}${source}\n/* END HANDWRITING NOTE SCROLL STABILITY */\nvar Ep=class`);
}

const oldIdentity = 'if(n===this.lastPath)this.lastFile=r;else if(this.renamedFrom(this.lastPath,n,r))';
const newIdentity = 'if(n===this.lastPath)this.lastFile=r;else if(HandwritingNoteScrollStability.isTransientIdentityGap({path:n,lastPath:this.lastPath,file:r,ownsRoot:!0}))return;else if(this.renamedFrom(this.lastPath,n,r))';
if (next.includes(oldIdentity)) {
  next = next.replace(oldIdentity, newIdentity);
} else if (!next.includes(newIdentity)) {
  throw new Error("note identity transition guard: expected one updateInner pattern");
}

const oldSave = 'saveNoteCamera(){let e=this.lastPath;if(!e||!this.container||this.pinchPreview||this.scaleGeometryValid===!1)return;let t=this.view.scrollDOM;t.clientHeight!==0&&Vt.save(e,{zoom:this.pinchScaleNow,left:t.scrollLeft,top:t.scrollTop})}';
const newSave = 'saveNoteCamera(){let e=this.lastPath;if(!e||!this.container||this.pinchPreview)return;let t=this.view.scrollDOM,n=HandwritingNoteScrollStability.capture(e,t,this.pinchScaleNow);n&&Vt.save(e,n)}';
const fallbackSave = 'saveNoteCamera(){let e=this.lastPath;if(!e||!this.container||this.pinchPreview)return;let t=this.view.scrollDOM,n=HandwritingNoteScrollStability.capture(e,t,this.pinchScaleNow),r=n??(this.lastNoteScroll?.path===e?this.lastNoteScroll.viewport:null);r&&Vt.save(e,r)}';
if (next.includes(oldSave)) {
  next = next.replace(oldSave, newSave);
} else if (!next.includes(newSave) && !next.includes(fallbackSave)) {
  throw new Error("camera persistence: expected one saveNoteCamera pattern");
}

const oldState = 'lastFile=null;currentFile(){';
const newState = 'lastFile=null;lastNoteScroll=null;currentFile(){';
if (next.includes(oldState)) {
  next = next.replace(oldState, newState);
} else if (!next.includes(newState)) {
  throw new Error("scroll sample state: expected one controller field pattern");
}

const oldScroll = 'let v=this.filePath();v&&this.scrollExpansion?.sample(v,this.canvasMode,d,u),';
const newScroll = 'let v=this.filePath();if(v){let m=HandwritingNoteScrollStability.capture(v,h,this.pinchScaleNow);m&&(this.lastNoteScroll={path:v,viewport:m})}v&&this.scrollExpansion?.sample(v,this.canvasMode,d,u),';
if (next.includes(oldScroll)) {
  next = next.replace(oldScroll, newScroll);
} else if (!next.includes(newScroll)) {
  throw new Error("scroll sample capture: expected one scroll handler pattern");
}

const oldSwitch = 'this.saveNoteCamera(),this.lastFile=r,this.endPreviewPaper("note-switch"),';
const newSwitch = 'this.saveNoteCamera(),this.lastFile=r,this.lastNoteScroll=null,this.endPreviewPaper("note-switch"),';
if (next.includes(oldSwitch)) {
  next = next.replace(oldSwitch, newSwitch);
} else if (!next.includes(newSwitch)) {
  throw new Error("scroll sample reset: expected one note-switch pattern");
}

const oldStableSave = 'let t=this.view.scrollDOM,n=HandwritingNoteScrollStability.capture(e,t,this.pinchScaleNow);n&&Vt.save(e,n)';
const newStableSave = 'let t=this.view.scrollDOM,n=HandwritingNoteScrollStability.capture(e,t,this.pinchScaleNow),r=n??(this.lastNoteScroll?.path===e?this.lastNoteScroll.viewport:null);r&&Vt.save(e,r)';
if (next.includes(oldStableSave)) {
  next = next.replace(oldStableSave, newStableSave);
} else if (!next.includes(newStableSave)) {
  throw new Error("camera persistence fallback: expected one stable save pattern");
}

check(next);
fs.writeFileSync(bundlePath, next);
console.log("Updated main.js for stable note scrolling");
