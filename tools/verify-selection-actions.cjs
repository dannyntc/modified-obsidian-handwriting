const fs = require("fs");
const vm = require("vm");

const main = fs.readFileSync("main.js", "utf8");

for (const marker of [
  'handwriting-selection-action-"+e.name',
  'name:"cut",icon:"scissors"',
  'name:"copy",icon:"copy"',
  'name:"duplicate",icon:"copy-plus"',
  'name:"delete",icon:"trash-2"',
  'this.selectionStyleAction,"sliders-horizontal"',
  'handwriting:duplicate-selected-ink',
  'selectionActionCommands',
  'duplicateSelectedInk()',
  'duplicateSelectionCommand()',
  'this.tools?.openSelectionActions()',
]) {
  if (!main.includes(marker)) throw new Error(`Missing selection-actions marker: ${marker}`);
}

const iconOrder = [
  'name:"cut",icon:"scissors"',
  'name:"copy",icon:"copy"',
  'name:"duplicate",icon:"copy-plus"',
  'name:"delete",icon:"trash-2"',
].map(marker => main.indexOf(marker));
if (iconOrder.some(index => index < 0) || iconOrder.some((index, i) => i > 0 && index <= iconOrder[i - 1])) {
  throw new Error("Selection icon action order is missing or incorrect");
}
if (!main.includes('title:e.label+" selected handwriting"') || !main.includes('title:"Style selected handwriting"')) {
  throw new Error("Selection icon actions are missing discoverable titles");
}
if (main.includes('selectionActionPop.createEl("button",{cls:"handwriting-selection-action handwriting-selection-action-"+e.name,text:e.label')) {
  throw new Error("Selection actions still render visible text labels");
}
if (!main.includes('this.host.exec(e.commandId)')) {
  throw new Error("Selection popup actions do not dispatch through the shared host");
}
if (!main.includes('this.host.supportsSelectionStyle?.()??!1')) {
  throw new Error("Note-only Style capability is not preserved");
}
if (!main.includes('this.selectionTap&&!this.selectionTap.moved')) {
  throw new Error("Markdown stationary-tap protection is missing");
}
if (!main.includes('this.selectionTap={x:s.x,y:s.y,moved:!1}')) {
  throw new Error("PDF stationary-tap state is missing");
}
if (!main.includes('this.tools?.openSelectionActions()')) {
  throw new Error("PDF stationary taps do not open the shared popup");
}
if (!main.includes('if(this.selectionTap&&!this.selectionTap.moved){if(Math.hypot')) {
  throw new Error("PDF stationary taps do not suppress sub-threshold jitter");
}

const clipboardStart = main.indexOf("var lT=16,Ut=[],");
const clipboardEnd = main.indexOf("var dw=!1", clipboardStart);
if (clipboardStart < 0 || clipboardEnd < 0) throw new Error("Could not isolate the editable ink clipboard helpers");
const clipboard = new Function(
  "Be",
  "or",
  `${main.slice(clipboardStart, clipboardEnd)};return{ja,Za,yn,qa};`,
)(
  (() => `selection-action-${++verifyId}`),
  () => {},
);
const sourceStrokes = [{
  id: "original",
  tool: "pen",
  width: 4,
  color: "#2f6de0",
  points: [{ x: 1, y: 2 }],
  bbox: { x: 1, y: 2, width: 2, height: 2 },
}];
var verifyId = 0;
if (clipboard.ja(sourceStrokes, "note") !== 1) throw new Error("Editable clipboard did not capture the selection");
const duplicate = clipboard.Za("note");
if (duplicate.length !== 1 || duplicate[0].id === "original") throw new Error("Duplicate did not receive a fresh stroke ID");
if (duplicate[0].points[0].x !== 17 || duplicate[0].points[0].y !== 18) throw new Error("Duplicate offset is incorrect");
if (duplicate[0].bbox.x !== 17 || duplicate[0].bbox.y !== 18) throw new Error("Duplicate bounds were not offset");

new vm.Script(main, { filename: "main.js" });
console.log("Selection actions verification passed");
