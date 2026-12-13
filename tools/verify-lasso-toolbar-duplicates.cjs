const fs = require("fs");
const vm = require("vm");

const main = fs.readFileSync("main.js", "utf8");

for (const marker of [
  'icon:"trash-2",glyph:"D",label:"Delete selection"',
  'icon:"copy",glyph:"Cp",label:"Lasso: copy selection"',
  'icon:"clipboard-paste",glyph:"V",label:"Lasso: paste",startsGroup:!0',
]) {
  if (main.includes(marker)) throw new Error(`Duplicate lasso toolbar action remains: ${marker}`);
}

for (const marker of [
  'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:inline-tool-space"]',
  'name:"copy",icon:"copy",glyph:"C",commandId:"handwriting:copy-selected-ink"',
  'name:"delete",icon:"trash-2",glyph:"D",commandId:"handwriting:delete-selected-ink"',
  'else if(s==="handwriting:delete-selected-ink")',
  'else if(s==="handwriting:copy-selected-ink")',
  'pasteActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-paste-action-pop"})',
]) {
  if (!main.includes(marker)) throw new Error(`Required lasso behavior is missing: ${marker}`);
}

new vm.Script(main, { filename: "main.js" });
console.log("Lasso toolbar duplicate verification passed");
