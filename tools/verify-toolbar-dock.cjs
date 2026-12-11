const fs = require("fs");
const vm = require("vm");

const main = fs.readFileSync("main.js", "utf8");
const styles = fs.readFileSync("styles.css", "utf8");

for (const marker of [
  'dock:"top"',
  'handwriting-toolbar-dock-host',
  'handwriting-toolbar-dock',
  'dockHeight()',
  'onDockResize',
  'this.dockHost&&d.observe',
]) {
  if (!main.includes(marker) && !styles.includes(marker)) {
    throw new Error(`Missing toolbar dock marker: ${marker}`);
  }
}

if (!main.includes('this.docked||this.armDrag(this.pill)')) {
  throw new Error("Docked toolbar still arms the floating pill drag handler");
}
if (!main.includes('this.docked||this.armDrag(this.grip)')) {
  throw new Error("Docked toolbar still arms the floating grip drag handler");
}
if (!styles.includes('.handwriting-toolbar-dock-host > .cm-editor.handwriting-note-viewport')) {
  throw new Error("Markdown viewport is not assigned the remaining dock height");
}
if (!styles.includes('.handwriting-toolbar-dock-host > .pdf-viewer-container')) {
  throw new Error("PDF viewport is not assigned the remaining dock height");
}

new vm.Script(main, { filename: "main.js" });
console.log("Toolbar dock verification passed");
