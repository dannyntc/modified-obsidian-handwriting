#!/usr/bin/env node
const fs = require("node:fs");
const vm = require("node:vm");

const mainPath = "main.js";
const stylesPath = "styles.css";
const checkOnly = process.argv.includes("--check");
let main = fs.readFileSync(mainPath, "utf8");
let styles = fs.readFileSync(stylesPath, "utf8");

function replaceOnce(source, before, after, label) {
  const beforeCount = source.split(before).length - 1;
  const afterCount = source.split(after).length - 1;
  if (beforeCount === 0 && afterCount === 0 && label === "fixed zoom selection layout bypass") return source;
  if (afterCount === 1) return source;
  if (beforeCount !== 1 || afterCount !== 0) {
    throw new Error(`${label}: expected one unpatched or one patched match, found before=${beforeCount}, after=${afterCount}`);
  }
  if (checkOnly) throw new Error(`Missing ${label}`);
  return source.replace(before, after);
}

const helperBefore = 'function findHandwritingViewActions(i){return i?.closest?.(".workspace-leaf-content")?.querySelector?.(".view-actions")??i?.querySelector?.(".view-actions")??null}function findHandwritingHistoryHost(i){let e=i?.closest?.(".workspace-leaf-content");if(!e)return null;let t=[...(e.children??[])].find(r=>r.classList?.contains("handwriting-history-row"));if(t)return t;let n=[...(e.children??[])].find(r=>r.classList?.contains("view-content"));if(!n||!e.ownerDocument?.createElement)return null;let r=e.ownerDocument.createElement("div");return r.className="handwriting-history-row",e.insertBefore(r,n),r}var UC=';
const helperAfter = 'function findHandwritingViewActions(i){return i?.closest?.(".workspace-leaf-content")?.querySelector?.(".view-actions")??i?.querySelector?.(".view-actions")??null}function findHandwritingHistoryHost(i){let e=i;if(!e?.ownerDocument?.createElement)return null;let t=[...(e.children??[])].find(r=>r.classList?.contains("handwriting-history-overlay"));if(t)return t;let n=e.ownerDocument.createElement("div");return n.className="handwriting-history-overlay",e.append?.(n),n}var UC=';
const viewOnlyHelper = 'function findHandwritingViewActions(i){return i?.closest?.(".workspace-leaf-content")?.querySelector?.(".view-actions")??i?.querySelector?.(".view-actions")??null}var UC=';
const viewWithHistoryHelper = 'function findHandwritingViewActions(i){return i?.closest?.(".workspace-leaf-content")?.querySelector?.(".view-actions")??i?.querySelector?.(".view-actions")??null}function findHandwritingHistoryHost(i){let e=i?.closest?.(".workspace-leaf-content");if(!e)return null;let t=[...(e.children??[])].find(r=>r.classList?.contains("handwriting-history-row"));if(t)return t;let n=[...(e.children??[])].find(r=>r.classList?.contains("view-content"));if(!n||!e.ownerDocument?.createElement)return null;let r=e.ownerDocument.createElement("div");return r.className="handwriting-history-row",e.insertBefore(r,n),r}var UC=';
if (main.includes(viewOnlyHelper)) main = main.replace(viewOnlyHelper, viewWithHistoryHelper);
main = replaceOnce(main, helperBefore, helperAfter, "history row resolver");

main = replaceOnce(
  main,
  'this.host=t,this.excludedCommands=n.excludedCommands??new Set;let r=n.preview===!0;',
  'this.host=t,this.excludedCommands=n.excludedCommands??new Set,this.historyHost=n.historyHost??null,this.historyCommands=n.historyCommands??new Set(["editor:undo","editor:redo"]),this.historyButtons=[];let r=n.preview===!0;',
  "history toolbar options",
);

main = replaceOnce(
  main,
  'Wa=class{constructor(e,t){this.host=t;let n=t.noteViewport;',
  'Wa=class{constructor(e,t,o=null){this.host=t;let n=t.noteViewport;',
  "zoom control mount point",
);

main = replaceOnce(
  main,
  'this.element=e.createDiv({cls:"handwriting-note-viewport-controls",attr:{role:"group","aria-label":"Note zoom"}});let r=this.element.createEl',
  'this.element=e.createDiv({cls:"handwriting-note-viewport-controls",attr:{role:"group","aria-label":"Note zoom"}}),o?.append?.(this.element);let r=this.element.createEl',
  "zoom control fixed-row mount",
);

const currentZoomRouting = 'this.headerHost=n.headerHost??null,this.dockedInHeader=!!this.headerHost,t.noteViewport&&!r&&(this.viewportControls=new Wa(e,t)),';
const historyZoomRouting = 'this.headerHost=n.headerHost??null,this.dockedInHeader=!!this.headerHost,this.ownsViewportControls=!1,t.noteViewport&&!r&&(this.viewportControls=n.viewportControls??new Wa(e,t,this.historyHost),this.ownsViewportControls=!n.viewportControls,this.historyHost?.append?.(this.viewportControls.element)),';
if (main.includes(currentZoomRouting)) main = main.replace(currentZoomRouting, historyZoomRouting);
const currentHistoryButtonRouting = 'let u=this.el.createEl("button",{cls:"handwriting-mobile-tool",attr:{"aria-label":d.label,type:"button"}});this.rowOrder.push(u),';
const historyButtonRouting = 'let u=this.el.createEl("button",{cls:"handwriting-mobile-tool",attr:{"aria-label":d.label,type:"button"}});let f=!!(this.historyHost&&this.historyCommands.has(d.commandId));f?(this.historyHost.insertBefore(u,this.viewportControls?.element??null),this.historyButtons.push(u)):this.rowOrder.push(u),';
if (main.includes(currentHistoryButtonRouting)) main = main.replace(currentHistoryButtonRouting, historyButtonRouting);
const currentMarkdownHistoryOption = 'headerHost:findHandwritingViewActions(this.chromeHost()),supportedCommands:new Set([...ps.map(s=>s.commandId).filter(s=>s!==ai),"handwriting:mode-handwriting","handwriting:mode-typing"]),excludedCommands:';
const historyMarkdownOption = 'headerHost:findHandwritingViewActions(this.chromeHost()),historyHost:findHandwritingHistoryHost(this.chromeHost()),viewportControls:this.noteZoomControls,supportedCommands:new Set([...ps.map(s=>s.commandId).filter(s=>s!==ai),"handwriting:mode-handwriting","handwriting:mode-typing"]),excludedCommands:';
if (main.includes(currentMarkdownHistoryOption)) main = main.replace(currentMarkdownHistoryOption, historyMarkdownOption);
const currentSelectionLayout = 'let t=this.selectionOverlayIsOpen(),n=this.viewportControls;if(!t){';
const historySelectionLayout = 'let t=this.selectionOverlayIsOpen(),n=this.viewportControls;if(n.element.closest?.(".handwriting-history-overlay")){this.selectionOverlayOpen=!1,this.selectionOverlayOffset={x:0,y:0},n.setSelectionOverlayTransform(0,0,!1),this.paintTransform();return}if(!t){';
if (main.includes(currentSelectionLayout)) main = main.replace(currentSelectionLayout, historySelectionLayout);

main = replaceOnce(
  main,
  'this.headerHost=n.headerHost??null,this.dockedInHeader=!!this.headerHost,t.noteViewport&&!r&&(this.viewportControls=new Wa(e,t,this.historyHost)),',
  'this.headerHost=n.headerHost??null,this.dockedInHeader=!!this.headerHost,this.ownsViewportControls=!1,t.noteViewport&&!r&&(this.viewportControls=n.viewportControls??new Wa(e,t,this.historyHost),this.ownsViewportControls=!n.viewportControls,this.historyHost?.append?.(this.viewportControls.element)),',
  "zoom control history-row routing",
);

main = replaceOnce(
  main,
  'this.viewportControls?.destroy(),this.viewportControls=null,',
  'this.ownsViewportControls&&this.viewportControls?.destroy(),this.viewportControls=null,',
  "shared zoom ownership cleanup",
);

main = replaceOnce(
  main,
  'function Lb(i,e,t,n){return i??(e?new Wa(t(),n):null)}',
  'function Lb(i,e,t,n){let r=t?.();if(i){r?.append?.(i.element);return i}return e&&r?new Wa(r,n):null}',
  "note zoom remount helper",
);

main = replaceOnce(
  main,
  'Lb(this.noteZoomControls,this.container,()=>this.chromeHost(),{noteViewport:',
  'Lb(this.noteZoomControls,this.container,()=>findHandwritingHistoryHost(this.chromeHost())??this.chromeHost(),{noteViewport:',
  "Markdown note zoom history-row host",
);

main = replaceOnce(
  main,
  'let t=this.selectionOverlayIsOpen(),n=this.viewportControls;if(n.element.closest?.(".handwriting-history-row")){this.selectionOverlayOpen=!1,this.selectionOverlayOffset={x:0,y:0},n.setSelectionOverlayTransform(0,0,!1),this.paintTransform();return}if(!t){',
  'let t=this.selectionOverlayIsOpen(),n=this.viewportControls;if(n.element.closest?.(".handwriting-history-overlay")){this.selectionOverlayOpen=!1,this.selectionOverlayOffset={x:0,y:0},n.setSelectionOverlayTransform(0,0,!1),this.paintTransform();return}if(!t){',
  "fixed zoom selection layout bypass",
);

main = replaceOnce(
  main,
  'f?this.historyButtons.push(u):this.rowOrder.push(u),',
  'f?(this.historyHost.insertBefore(u,this.viewportControls?.element??null),this.historyButtons.push(u)):this.rowOrder.push(u),',
  "history button routing",
);

main = replaceOnce(
  main,
  'this.dockHost?.remove(),this.dockHost=null,this.docked&&!this.dockedInHeader&&this.pane.classList.remove("handwriting-toolbar-dock-host"),this.headerHost=null,this.dockedInHeader=!1,this.docked=!1,this.buttons=[]}',
  'this.historyButtons.forEach(e=>e.remove()),this.historyButtons=[],this.historyHost?.remove(),this.historyHost=null,this.dockHost?.remove(),this.dockHost=null,this.docked&&!this.dockedInHeader&&this.pane.classList.remove("handwriting-toolbar-dock-host"),this.headerHost=null,this.dockedInHeader=!1,this.docked=!1,this.buttons=[]}',
  "history row cleanup",
);

main = replaceOnce(
  main,
  'headerHost:findHandwritingViewActions(this.chromeHost()),historyHost:findHandwritingHistoryHost(this.chromeHost()),viewportControls:this.noteZoomControls,supportedCommands:new Set([...ps.map(s=>s.commandId).filter(s=>s!==ai),"handwriting:mode-handwriting","handwriting:mode-typing"]),excludedCommands:',
  'headerHost:findHandwritingViewActions(this.chromeHost()),historyHost:findHandwritingHistoryHost(this.chromeHost()),supportedCommands:new Set([...ps.map(s=>s.commandId).filter(s=>s!==ai),"handwriting:mode-handwriting","handwriting:mode-typing"]),viewportControls:this.noteZoomControls,excludedCommands:',
  "Markdown history row option",
);

main = replaceOnce(
  main,
  'headerHost:findHandwritingViewActions(this.root)}),this.tools.setCorner',
  'headerHost:findHandwritingViewActions(this.root),historyHost:findHandwritingHistoryHost(this.root)}),this.tools.setCorner',
  "PDF history row option",
);

const css = `
/* History controls sit in a dedicated row immediately below the pane header.
   The buttons remain owned by the main toolbar instance so command state stays
   synchronized, but they never compete with the horizontally swipeable rail. */
.workspace-leaf-content > .handwriting-history-row {
\tbox-sizing: border-box;
\tflex: 0 0 auto;
\tdisplay: flex;
\talign-items: center;
\tjustify-content: flex-end;
\tgap: 2px;
\tmin-width: 0;
\tmin-height: 38px;
\tpadding: 2px max(4px, env(safe-area-inset-right, 0px)) 2px 8px;
\tbackground: var(--background-secondary);
\tborder-top: 1px solid var(--background-modifier-border);
\tborder-bottom: 1px solid var(--background-modifier-border);
\ttouch-action: manipulation;
}
.workspace-leaf-content > .handwriting-history-row + .view-content {
\tmin-height: 0;
\tflex: 1 1 auto;
}
.handwriting-history-row .handwriting-mobile-tool {
\tflex: 0 0 auto;
\twidth: 32px;
\theight: 32px;
\tmargin: 0;
}

/* Pane toolbars stay fully expanded; the old chevron is no longer part of
   the user-facing control surface. */
.handwriting-toolbar-header-host .handwriting-tools-collapse,
.handwriting-toolbar-dock .handwriting-tools-collapse {
\tdisplay: none !important;
}
`;

const overlayCss = `
/* Undo, Redo, and Zoom share a compact overlay on the note surface. */
.handwriting-history-overlay {
\tflex-direction: row;
\tdirection: ltr;
\tposition: absolute;
\ttop: 8px;
\tright: max(8px, env(safe-area-inset-right, 0px));
\tz-index: 30;
\tdisplay: flex;
\talign-items: center;
\tjustify-content: flex-end;
\tgap: 4px;
\tmin-width: 0;
\tpointer-events: none;
\ttouch-action: manipulation;
}
.handwriting-history-overlay > * { pointer-events: auto; }
.handwriting-history-overlay .handwriting-mobile-tool {
\torder: 0;
\tflex: 0 0 auto;
\twidth: 32px;
\theight: 32px;
\tmargin: 0;
}
.workspace-leaf-content > .handwriting-history-row { display: none !important; }

`;

const zoomCss = `
/* The note zoom control lives with Undo/Redo in the fixed row rather than
   floating over the writing surface. Keep the same native button language,
   touch target, and right-edge alignment as the history controls. */
.handwriting-history-overlay .handwriting-note-viewport-controls {
\torder: 1;
	position: static;
	inset: auto;
	z-index: auto;
	flex: 0 0 auto;
	gap: 2px;
	margin-inline-start: 12px;
	padding: 0;
	border: 0;
	border-radius: 0;
	background: transparent;
	box-shadow: none;
	contain: none;
	max-width: none;
	overflow: visible;
	transform: none !important;
	will-change: auto;
	transition: none;
}
.handwriting-history-overlay .handwriting-note-viewport-controls button {
	box-sizing: border-box;
	min-width: 64px;
	width: 64px;
	height: 32px;
	padding: 0 8px;
	font-size: 12px;
	border: 1px solid var(--background-modifier-border);
	border-radius: 8px;
	background: var(--background-primary);
}
`;

if (!styles.includes(".handwriting-history-overlay")) {
  if (checkOnly) throw new Error("Missing history overlay styles");
  styles += css;
  styles += overlayCss + zoomCss;
}

for (const marker of [
  "findHandwritingHistoryHost",
  "this.historyHost=n.historyHost??null",
  "this.historyCommands=n.historyCommands??new Set([\"editor:undo\",\"editor:redo\"])",
  "this.historyButtons=[]",
  "f?(this.historyHost.insertBefore(u,this.viewportControls?.element??null),this.historyButtons.push(u)):this.rowOrder.push(u)",
  "this.historyHost?.remove()",
  "historyHost:findHandwritingHistoryHost(this.chromeHost())",
  "historyHost:findHandwritingHistoryHost(this.root)",
  'Wa=class{constructor(e,t,o=null)',
  'o?.append?.(this.element)',
  'this.viewportControls=n.viewportControls??new Wa(e,t,this.historyHost)',
  'this.ownsViewportControls=!n.viewportControls',
  'this.historyHost.insertBefore(u,this.viewportControls?.element??null)',
  'function Lb(i,e,t,n){let r=t?.();if(i){r?.append?.(i.element);return i}return e&&r?new Wa(r,n):null}',
  'Lb(this.noteZoomControls,this.container,()=>findHandwritingHistoryHost(this.chromeHost())??this.chromeHost(),{noteViewport:',
  'n.element.closest?.(".handwriting-history-overlay")',
]) {
  if (!main.includes(marker)) throw new Error(`Missing toolbar history marker: ${marker}`);
}
for (const marker of [
  ".handwriting-history-overlay",
  ".handwriting-history-overlay .handwriting-mobile-tool",
  ".handwriting-history-overlay .handwriting-note-viewport-controls",
  ".handwriting-history-overlay .handwriting-note-viewport-controls button",
  ".handwriting-tools-collapse",
]) {
  if (!styles.includes(marker)) throw new Error(`Missing toolbar history style: ${marker}`);
}

new vm.Script(main, { filename: mainPath });
if (!checkOnly) {
  fs.writeFileSync(mainPath, main);
  fs.writeFileSync(stylesPath, styles);
  console.log("Updated main.js and styles.css with history row and non-collapsible pane toolbar");
}
