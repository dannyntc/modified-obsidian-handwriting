#!/usr/bin/env node
const fs = require("fs");
const vm = require("vm");

const main = fs.readFileSync("main.js", "utf8");
const styles = fs.readFileSync("styles.css", "utf8");

for (const marker of [
  'icon:"clipboard-paste",glyph:"V",label:"Lasso: paste",startsGroup:!0,commandId:"handwriting:paste-ink"',
  'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:paste-ink","handwriting:inline-tool-space"]',
]) {
  if (main.includes(marker)) throw new Error(`Toolbar paste marker remains: ${marker}`);
}

for (const marker of [
  'pasteActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-paste-action-pop"})',
  'pasteActionButton=this.pasteActionPop.createEl("button"',
  'pasteHoldDown=e=>',
  'e.pointerType!=="pen"',
  'this.host.lassoOn()',
  'this.host.canPasteInk?.()',
  'this.openPasteAt({x:t.x,y:t.y})',
  'positionPointOverlay(',
  'translateStrokesToPoint(',
  'let n=i.filter(r=>r?.bbox&&Array.isArray(r.points))',
  'Number.isFinite(t.x)',
  'pasteInkAtScreen(e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!this.router?.sampleAt)return 0;',
  'f=r.getBoundingClientRect(),v={x:e.x-f.left,y:e.y-f.top}',
  'if(!translateStrokesToPoint(c,l)||!this.emit({type:"add"',
  'pasteInkAtScreen(e)',
  'pasteFromClipboardAtScreen(e)',
  'this.selectionPage=a.pageNumber',
  'openSelectionActions(){if(this.pasteActionOpen||!this.host.hasInkSelection())return;',
]) {
  if (!main.includes(marker)) throw new Error(`Lasso hold-paste behavior is missing: ${marker}`);
}

for (const marker of [
  '.handwriting-paste-action-pop.is-showing',
  '.handwriting-paste-action-pop button.handwriting-paste-action',
  '-webkit-touch-callout: none',
]) {
  if (!styles.includes(marker)) throw new Error(`Lasso hold-paste styling is missing: ${marker}`);
}

new vm.Script(main, { filename: "main.js" });
console.log("Lasso hold-paste verification passed");
