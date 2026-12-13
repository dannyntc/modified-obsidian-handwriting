#!/usr/bin/env node
const fs = require("fs");
const vm = require("vm");

const mainPath = "main.js";
const checkOnly = process.argv.includes("--check");
let main = fs.readFileSync(mainPath, "utf8");

function replaceOnce(source, needle, replacement, label) {
  const count = source.split(needle).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  if (checkOnly) throw new Error(`Missing ${label}`);
  return source.replace(needle, replacement);
}

const toolbarActions =
  '},{icon:"trash-2",glyph:"D",label:"Delete selection",startsGroup:!0,commandId:"handwriting:delete-selected-ink",isEnabled:i=>i.hasInkSelection()},{icon:"copy",glyph:"Cp",label:"Lasso: copy selection",commandId:"handwriting:copy-selected-ink",isEnabled:i=>i.hasInkSelection()},{icon:"clipboard-paste",glyph:"V",label:"Lasso: paste",commandId:"handwriting:paste-ink",isEnabled:i=>i.canPasteInk()},{icon:"undo-2"';
const toolbarActionsRemoved =
  '},{icon:"clipboard-paste",glyph:"V",label:"Lasso: paste",startsGroup:!0,commandId:"handwriting:paste-ink",isEnabled:i=>i.canPasteInk()},{icon:"undo-2"';

if (main.includes(toolbarActions)) {
  main = replaceOnce(main, toolbarActions, toolbarActionsRemoved, "duplicate lasso toolbar actions");
  main = replaceOnce(
    main,
    'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:paste-ink","handwriting:copy-selected-ink","handwriting:inline-tool-space"]',
    'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:paste-ink","handwriting:inline-tool-space"]',
    "copy fold-order entry",
  );
}

for (const marker of [
  'icon:"undo-2",glyph:"U",label:"Undo",commandId:"editor:undo",isEnabled:i=>i.canUndo(),startsGroup:!0',
]) {
  if (!main.includes(marker)) throw new Error(`Missing final toolbar marker: ${marker}`);
}
if (!main.includes('ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:inline-tool-space"]')
  && !main.includes('ir=["editor:redo",ai,"handwriting:inline-tool-space"]')) {
  throw new Error("Missing final toolbar fold-order marker");
}

new vm.Script(main, { filename: mainPath });

if (!checkOnly && main !== fs.readFileSync(mainPath, "utf8")) {
  fs.writeFileSync(mainPath, main);
  console.log("Removed duplicate lasso actions from the toolbar");
}
