#!/usr/bin/env node
const fs = require("node:fs");
const vm = require("node:vm");

const bundlePath = "main.js";
const checkOnly = process.argv.includes("--check");
let bundle = fs.readFileSync(bundlePath, "utf8");

function replaceOnce(before, after, label) {
  if (bundle.includes(after)) return;
  const count = bundle.split(before).length - 1;
  if (count !== 1) {
    throw new Error(`${label}: expected one unpatched match or one patched bundle, found ${count}`);
  }
  if (!checkOnly) bundle = bundle.replace(before, after);
}

function replaceAllExact(before, after, expectedCount, label) {
  if (bundle.includes(after)) return;
  const count = bundle.split(before).length - 1;
  if (count !== expectedCount) {
    throw new Error(`${label}: expected ${expectedCount} unpatched matches or a patched bundle, found ${count}`);
  }
  if (!checkOnly) bundle = bundle.split(before).join(after);
}

replaceOnce(
  '{icon:"unfold-vertical",glyph:"S",label:"Insert space",commandId:"handwriting:inline-tool-space",isActive:i=>i.spaceOn()},{icon:"hand",glyph:"M",label:"Pan",commandId:"handwriting:inline-tool-pan",isActive:i=>i.panOn()},{icon:"keyboard"',
  '{icon:"unfold-vertical",glyph:"S",label:"Insert space",commandId:"handwriting:inline-tool-space",isActive:i=>i.spaceOn()},{icon:"keyboard"',
  "Pan toolbar descriptor",
);

replaceOnce(
  'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:inline-tool-space"]',
  'ir=["editor:redo",ai,"handwriting:inline-tool-space"]',
  "Pan toolbar order entry",
);

replaceOnce(
  'title:"Reset note zoom to 100%"',
  'title:"Set note zoom to 150%"',
  "zoom action title",
);

replaceOnce(
  '"aria-label":"Reset note zoom to 100%"',
  '"aria-label":"Set note zoom to 150%"',
  "zoom action label",
);

replaceOnce(
  'r.addEventListener("pointerdown",s=>s.preventDefault()),r.addEventListener("click",()=>{n.resetNoteZoom(),this.refresh()})',
  'r.addEventListener("pointerdown",s=>s.preventDefault()),r.addEventListener("click",()=>{n.zoomNoteTo(1.5),this.refresh()})',
  "zoom action callback",
);

replaceOnce(
  'zoomNoteBy(e){if(this.getNoteViewportState().busy||!Number.isFinite(e)||e<=0)return!1;let t=Math.max(Math.min(this.zoomFloor,this.pinchScaleNow),Math.min(mn,this.pinchScaleNow*e));return t===this.pinchScaleNow||this.zoomAroundCenter(t)}resetNoteZoom(){',
  'zoomNoteBy(e){if(this.getNoteViewportState().busy||!Number.isFinite(e)||e<=0)return!1;let t=Math.max(Math.min(this.zoomFloor,this.pinchScaleNow),Math.min(mn,this.pinchScaleNow*e));return t===this.pinchScaleNow||this.zoomAroundCenter(t)}zoomNoteTo(e){if(this.getNoteViewportState().busy||!Number.isFinite(e)||e<=0)return!1;let t=Math.max(this.zoomFloor,Math.min(mn,e));return t===this.pinchScaleNow||this.zoomAroundCenter(t)}resetNoteZoom(){',
  "absolute zoom setter",
);

replaceOnce(
  'noteViewport:{getNoteViewportState:()=>this.getNoteViewportState(),zoomNoteBy:s=>this.zoomNoteBy(s),resetNoteZoom:()=>this.resetNoteZoom(),fitHandwriting:()=>this.fitHandwriting()}',
  'noteViewport:{getNoteViewportState:()=>this.getNoteViewportState(),zoomNoteBy:s=>this.zoomNoteBy(s),zoomNoteTo:s=>this.zoomNoteTo(s),resetNoteZoom:()=>this.resetNoteZoom(),fitHandwriting:()=>this.fitHandwriting()}',
  "zoom viewport bridge",
);

replaceOnce(
  'var mn=1.5,si=.1,Ed=1.1;',
  'var mn=1.5,DEFAULT_NOTE_ZOOM=1.5,si=.1,Ed=1.1;',
  "default note zoom constant",
);

replaceOnce(
  'pinchScaleNow=1;zoomFloor=si;',
  'pinchScaleNow=DEFAULT_NOTE_ZOOM;zoomFloor=si;',
  "initial note zoom",
);

replaceAllExact(
  'this.pinchScaleNow=1,this.zoomFloor=si,',
  'this.pinchScaleNow=DEFAULT_NOTE_ZOOM,this.zoomFloor=si,',
  2,
  "note zoom reset paths",
);

replaceOnce(
  'this.pinchScaleNow!==1||n.scrollLeft!==0||n.scrollTop!==0',
  'this.pinchScaleNow!==DEFAULT_NOTE_ZOOM||n.scrollLeft!==0||n.scrollTop!==0',
  "saved camera default baseline",
);

new vm.Script(bundle, { filename: bundlePath });

for (const marker of [
  'inline-tool-pan",name:"Toggle pan on / off"',
  'title:"Set note zoom to 150%"',
  'n.zoomNoteTo(1.5)',
  'zoomNoteTo(e){',
  'var mn=1.5,DEFAULT_NOTE_ZOOM=1.5,si=.1,Ed=1.1;',
]) {
  if (!bundle.includes(marker)) throw new Error(`Missing final toolbar/zoom marker: ${marker}`);
}

if (checkOnly) {
  console.log("PASS: toolbar Pan/zoom patch is valid");
} else {
  fs.writeFileSync(bundlePath, bundle);
  console.log("Updated main.js to remove the Pan toolbar icon and target 150% zoom");
}
