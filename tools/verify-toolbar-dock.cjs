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
  'findHandwritingViewActions',
  'this.headerHost=n.headerHost??null',
  'dockedInHeader=!!this.headerHost',
  'handwriting-toolbar-header-host',
  'overflow-x: auto',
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
if (!main.includes('o=Math.max(1,r);')) {
  throw new Error("Docked viewport height is not kept in pane coordinates");
}
if (main.includes('o=Math.max(1,r)*this.pinchScaleNow')) {
  throw new Error("Docked viewport height is still incorrectly multiplied by zoom");
}
if (!main.includes('fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn()},{dock:"top",onDockResize:()=>this.handleResize(),headerHost:findHandwritingViewActions(this.chromeHost()),historyHost:findHandwritingHistoryHost(this.chromeHost()),supportedCommands:')) {
  throw new Error("Markdown toolbar dock options are not passed as the toolbar options argument");
}
if (!main.includes('hasTouch:()=>vn()},{dock:"top",onDockResize:()=>{this.invalidateProbe(),this.schedule()},headerHost:findHandwritingViewActions(this.root),historyHost:findHandwritingHistoryHost(this.root)}),this.tools.setCorner')) {
  throw new Error("PDF toolbar dock options are not passed as the toolbar options argument");
}
if (!main.includes('headerHost:findHandwritingViewActions(this.chromeHost())')) {
  throw new Error("Markdown toolbar is not connected to the pane header actions");
}
if (!main.includes('headerHost:findHandwritingViewActions(this.root)')) {
  throw new Error("PDF toolbar is not connected to the pane header actions");
}
if (!main.includes('if(this.dockedInHeader){this.el.toggleClass("is-wrapped",!1)')) {
  throw new Error("Header toolbar still uses the wrapped toolbar layout");
}
if (!main.includes('return this.docked&&!this.dockedInHeader')) {
  throw new Error("Header toolbar still consumes writing viewport height");
}
if (!styles.includes('.handwriting-toolbar-dock-host > .cm-editor.handwriting-note-viewport')) {
  throw new Error("Markdown viewport is not assigned the remaining dock height");
}
if (!styles.includes('.handwriting-toolbar-dock-host > .pdf-viewer-container')) {
  throw new Error("PDF viewport is not assigned the remaining dock height");
}

new vm.Script(main, { filename: "main.js" });
console.log("Toolbar dock verification passed");
