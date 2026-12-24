#!/usr/bin/env node
const fs = require("fs");
const vm = require("vm");

const mainPath = "main.js";
const stylesPath = "styles.css";
const checkOnly = process.argv.includes("--check");
let main = fs.readFileSync(mainPath, "utf8");
let styles = fs.readFileSync(stylesPath, "utf8");

function replaceOnce(source, needle, replacement, label) {
  const count = source.split(needle).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  if (checkOnly) throw new Error(`Missing ${label}`);
  return source.replace(needle, replacement);
}

function ensure(source, marker, label) {
  if (!source.includes(marker)) throw new Error(`Missing ${label}: ${marker}`);
}

const headerMarkers = [
  'findHandwritingViewActions',
  'this.headerHost=n.headerHost??null',
  'dockedInHeader=!!this.headerHost',
  'handwriting-toolbar-header-host',
  'if(this.dockedInHeader){this.el.toggleClass("is-wrapped",!1)',
  'return this.docked&&!this.dockedInHeader',
  'headerHost:findHandwritingViewActions(this.chromeHost())',
  'headerHost:findHandwritingViewActions(this.root)',
];

if (main.includes('findHandwritingViewActions')) {
  for (const marker of headerMarkers) ensure(main, marker, "toolbar header implementation");
  ensure(styles, '.handwriting-toolbar-header-host', "toolbar header styles");
  ensure(styles, 'overflow-x: auto', "toolbar header scrolling");
  new vm.Script(main, { filename: mainPath });
  console.log(checkOnly ? "" : "Toolbar header integration already present");
  process.exit(0);
}

main = replaceOnce(
  main,
  'var UC=ps.filter(i=>i.shownOn!==void 0),Eb=!1,KC=160,xt=class{',
  'function findHandwritingViewActions(i){return i?.closest?.(".workspace-leaf-content")?.querySelector?.(".view-actions")??i?.querySelector?.(".view-actions")??null}var UC=ps.filter(i=>i.shownOn!==void 0),Eb=!1,KC=160,xt=class{',
  "pane header resolver",
);

main = replaceOnce(
  main,
  'this.isPreview=r,this.pane=e,this.docked=n.dock==="top",this.onDockResize=n.onDockResize??(()=>{}),t.noteViewport',
  'this.isPreview=r,this.pane=e,this.docked=n.dock==="top",this.onDockResize=n.onDockResize??(()=>{}),this.headerHost=n.headerHost??null,this.dockedInHeader=!!this.headerHost,t.noteViewport',
  "toolbar header options",
);

main = replaceOnce(
  main,
  'this.el.insertBefore(this.recordingDot,this.moreBtn),this.docked&&(this.dockHost=e.createDiv({cls:"handwriting-toolbar-dock"}),e.insertBefore(this.dockHost,e.firstChild),this.dockHost.append(this.el,this.pill,this.pillTip),e.classList.add("handwriting-toolbar-dock-host"));let l=',
  'this.el.insertBefore(this.recordingDot,this.moreBtn),this.docked&&(this.dockHost=e.createDiv({cls:this.dockedInHeader?"handwriting-toolbar-header-host":"handwriting-toolbar-dock"}),this.dockedInHeader?this.headerHost.insertBefore(this.dockHost,this.headerHost.firstChild):(e.insertBefore(this.dockHost,e.firstChild),e.classList.add("handwriting-toolbar-dock-host")),this.dockHost.append(this.el,this.pill,this.pillTip));let l=',
  "toolbar header mount",
);

main = replaceOnce(
  main,
  'isPreview;dockHeight(){return this.docked?this.dockHost?.getBoundingClientRect().height??0:0}layoutOverflow(){',
  'isPreview;dockHeight(){return this.docked&&!this.dockedInHeader?this.dockHost?.getBoundingClientRect().height??0:0}layoutOverflow(){if(this.dockedInHeader){this.el.toggleClass("is-wrapped",!1),this.el.toggleClass("is-more-needed",!1),this.el.toggleClass("is-more-open",!1);return}',
  "toolbar header layout behavior",
);

main = replaceOnce(
  main,
  'corner="top-right";docked=!1;dockHost=null;onDockResize=null;',
  'corner="top-right";docked=!1;dockHost=null;headerHost=null;dockedInHeader=!1;onDockResize=null;',
  "toolbar header fields",
);

main = replaceOnce(
  main,
  'this.dockHost?.remove(),this.dockHost=null,this.docked&&(this.pane.classList.remove("handwriting-toolbar-dock-host"),this.docked=!1),this.buttons=[]}',
  'this.dockHost?.remove(),this.dockHost=null,this.docked&&!this.dockedInHeader&&this.pane.classList.remove("handwriting-toolbar-dock-host"),this.headerHost=null,this.dockedInHeader=!1,this.docked=!1,this.buttons=[]}',
  "toolbar header cleanup",
);

main = replaceOnce(
  main,
  'fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn()},{dock:"top",onDockResize:()=>this.handleResize(),supportedCommands:',
  'fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn()},{dock:"top",onDockResize:()=>this.handleResize(),headerHost:findHandwritingViewActions(this.chromeHost()),supportedCommands:',
  "Markdown header host option",
);

main = replaceOnce(
  main,
  'hasTouch:()=>vn()},{dock:"top",onDockResize:()=>{this.invalidateProbe(),this.schedule()}}),this.tools.setCorner(Nn())',
  'hasTouch:()=>vn()},{dock:"top",onDockResize:()=>{this.invalidateProbe(),this.schedule()},headerHost:findHandwritingViewActions(this.root)}),this.tools.setCorner(Nn())',
  "PDF header host option",
);

const headerCss = `
/* The handwriting tools share Obsidian's pane action row on wide touch
   surfaces. The rail is compact, horizontally swipeable, and visually part
   of the header rather than a second floating toolbar row. */
.handwriting-toolbar-header-host {
\tflex: 0 1 auto;
\tmin-width: 0;
\tmax-width: min(52vw, 520px);
\tdisplay: flex;
\talign-items: center;
\tgap: 2px;
\tmargin-inline: 4px;
\tpadding: 2px 0 2px 4px;
\tborder-inline-start: 1px solid var(--background-modifier-border);
\toverflow-x: auto;
\toverflow-y: visible;
\tscrollbar-width: none;
\t-webkit-overflow-scrolling: touch;
\ttouch-action: pan-x;
\toverscroll-behavior-x: contain;
\tz-index: 20;
}
.handwriting-toolbar-header-host::-webkit-scrollbar {
\tdisplay: none;
}
.handwriting-toolbar-header-host > .handwriting-mobile-tools {
\tposition: relative;
\ttop: auto !important;
\tright: auto !important;
\tbottom: auto !important;
\tleft: auto !important;
\tdisplay: flex;
\tflex: 0 0 auto;
\tflex-wrap: nowrap;
\tjustify-content: flex-start;
\twidth: max-content;
\tmax-width: none;
\tmargin: 0;
\tpadding: 0 2px 0 0;
\tgap: 2px;
\tbackground: transparent;
\tborder: 0;
\tborder-radius: 0;
\tbox-shadow: none;
\topacity: 1;
\ttransform: none !important;
}
.handwriting-toolbar-header-host > .handwriting-pen-pill {
\tposition: relative;
\ttop: auto !important;
\tright: auto !important;
\tbottom: auto !important;
\tleft: auto !important;
\tflex: 0 0 auto;
\tmargin: 0 2px 0 0;
\ttransform: none !important;
}
.handwriting-toolbar-header-host .handwriting-tools-grip,
.handwriting-toolbar-header-host .handwriting-mobile-tools-more {
\tdisplay: none !important;
}
.handwriting-toolbar-header-host .handwriting-mobile-tools-divider {
\talign-self: center;
\twidth: 1px;
\theight: 24px;
}
.handwriting-toolbar-header-host .handwriting-mobile-tool {
\tflex: 0 0 auto;
}
@media (max-width: 700px) {
\t.handwriting-toolbar-header-host {
\t\tmax-width: min(48vw, 360px);
\t\tmargin-inline: 2px;
\t\tpadding-inline-start: 2px;
\t}
}
`;

if (styles.includes('.handwriting-toolbar-header-host')) {
  if (checkOnly) throw new Error("Missing toolbar header styles");
} else {
  if (checkOnly) throw new Error("Missing toolbar header styles");
  styles += headerCss;
}

for (const marker of headerMarkers) ensure(main, marker, "final toolbar header marker");
ensure(styles, '.handwriting-toolbar-header-host', "final toolbar header styles");
ensure(styles, 'overflow-x: auto', "final toolbar header scrolling");
new vm.Script(main, { filename: mainPath });

if (!checkOnly) {
  fs.writeFileSync(mainPath, main);
  fs.writeFileSync(stylesPath, styles);
  console.log("Updated main.js and styles.css with pane-header toolbar integration");
}
