const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const main = fs.readFileSync("main.js", "utf8");
const styles = fs.readFileSync("styles.css", "utf8");

for (const marker of [
  "findHandwritingHistoryHost",
  "this.historyHost=n.historyHost??null",
  "this.historyCommands=n.historyCommands??new Set([\"editor:undo\",\"editor:redo\"])",
  "this.historyButtons=[]",
  "f=!!(this.historyHost&&this.historyCommands.has(d.commandId))",
  "f?(this.historyHost.insertBefore(u,this.viewportControls?.element??null),this.historyButtons.push(u)):this.rowOrder.push(u)",
  "this.historyHost?.remove()",
  "historyHost:findHandwritingHistoryHost(this.chromeHost())",
  "historyHost:findHandwritingHistoryHost(this.root)",
  'Wa=class{constructor(e,t,o=null)',
  'o?.append?.(this.element)',
  'this.viewportControls=n.viewportControls??new Wa(e,t,this.historyHost)',
  'this.ownsViewportControls=!n.viewportControls',
  'this.historyHost?.append?.(this.viewportControls.element)',
  'this.ownsViewportControls&&this.viewportControls?.destroy()',
  'this.historyHost.insertBefore(u,this.viewportControls?.element??null)',
  'function Lb(i,e,t,n){let r=t?.();if(i){r?.append?.(i.element);return i}return e&&r?new Wa(r,n):null}',
  'Lb(this.noteZoomControls,this.container,()=>findHandwritingHistoryHost(this.chromeHost())??this.chromeHost(),{noteViewport:',
  'n.element.closest?.(".handwriting-history-overlay")',
]) {
  assert.ok(main.includes(marker), `missing history toolbar marker: ${marker}`);
}

assert.match(styles, /\.handwriting-history-overlay\s*\{[^}]*position:\s*absolute/s);
assert.match(styles, /\.handwriting-history-overlay\s*\{[^}]*flex-direction:\s*row/s);
assert.match(styles, /\.handwriting-history-overlay\s*\{[^}]*direction:\s*ltr/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-mobile-tool\s*\{[^}]*width:\s*32px/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-mobile-tool\s*\{[^}]*order:\s*0/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-note-viewport-controls\s*\{[^}]*position:\s*static/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-note-viewport-controls\s*\{[^}]*order:\s*1/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-note-viewport-controls\s*\{[^}]*margin-inline-start:\s*12px/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-note-viewport-controls button\s*\{[^}]*min-width:\s*64px/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-note-viewport-controls button\s*\{[^}]*width:\s*64px/s);
assert.match(styles, /\.handwriting-history-overlay \.handwriting-note-viewport-controls button\s*\{[^}]*border-radius:\s*8px/s);
assert.match(styles, /\.handwriting-toolbar-header-host \.handwriting-tools-collapse,[\s\S]*?\.handwriting-toolbar-dock \.handwriting-tools-collapse\s*\{[\s\S]*?display:\s*none\s*!important/s);

new vm.Script(main, { filename: "main.js" });
console.log("PASS: undo/redo history row and pane toolbar collapse removal are present");
