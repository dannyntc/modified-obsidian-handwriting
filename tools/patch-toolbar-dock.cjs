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

if (main.includes('this.docked=n.dock==="top"')) {
  const dockWiring = [
    [
      'fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn(),dock:"top",onDockResize:()=>this.handleResize()},{supportedCommands:',
      'fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn()},{dock:"top",onDockResize:()=>this.handleResize(),supportedCommands:',
      "Markdown toolbar dock argument wiring",
    ],
    [
      'hasTouch:()=>vn(),dock:"top",onDockResize:()=>{this.invalidateProbe(),this.schedule()}}),this.tools.setCorner(Nn())',
      'hasTouch:()=>vn()},{dock:"top",onDockResize:()=>{this.invalidateProbe(),this.schedule()}}),this.tools.setCorner(Nn())',
      "PDF toolbar dock argument wiring",
    ],
  ];
  let changed = false;
  const wrongDockHeightFormula = 'o=Math.max(1,r)*this.pinchScaleNow';
  const correctDockHeightFormula = 'o=Math.max(1,r)';
  if (main.includes(wrongDockHeightFormula)) {
    if (checkOnly) throw new Error("Missing zoom-independent dock height formula");
    main = main.replace(wrongDockHeightFormula, correctDockHeightFormula);
    changed = true;
  }
  for (const [wrong, right, label] of dockWiring) {
    if (!main.includes(wrong)) continue;
    if (checkOnly) throw new Error(`Missing ${label}`);
    main = main.replace(wrong, right);
    changed = true;
  }
  for (const [, right, label] of dockWiring) {
    const compatibleHeaderWiring = label === "Markdown toolbar dock argument wiring" &&
      main.includes('fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn()},{dock:"top",onDockResize:()=>this.handleResize(),headerHost:');
    const compatiblePdfHeaderWiring = label === "PDF toolbar dock argument wiring" &&
      main.includes('hasTouch:()=>vn()},{dock:"top",onDockResize:()=>{this.invalidateProbe(),this.schedule()},headerHost:');
    if (!main.includes(right) && !compatibleHeaderWiring && !compatiblePdfHeaderWiring) ensure(main, right, label);
  }
  ensure(main, correctDockHeightFormula, "zoom-independent dock height formula");
  const directResizeCall = 'handleResize(){this.syncToolbarDockLayout(),';
  const optionalResizeCall = 'handleResize(){this.syncToolbarDockLayout?.(),';
  if (main.includes(directResizeCall)) {
    if (checkOnly) throw new Error("Missing optional toolbar dock resize call");
    main = main.replace(directResizeCall, optionalResizeCall);
    changed = true;
  }
  for (const marker of [
    'handwriting-toolbar-dock-host',
    'dockHeight(){',
    'syncToolbarDockLayout(){',
    'dock:"top"',
    'this.docked||this.armDrag(this.pill)',
    'this.docked||this.armDrag(this.grip)',
  ]) ensure(main, marker, "toolbar dock implementation");
  ensure(styles, '.handwriting-toolbar-dock-host > .cm-editor.handwriting-note-viewport', "Markdown dock layout");
  ensure(styles, '.handwriting-toolbar-dock-host > .pdf-viewer-container', "PDF dock layout");
  new vm.Script(main, { filename: mainPath });
  if (changed && !checkOnly) fs.writeFileSync(mainPath, main);
  console.log(checkOnly ? "" : "Toolbar dock already present");
  process.exit(0);
}

main = replaceOnce(
  main,
  'this.isPreview=r,this.pane=e,t.noteViewport&&!r&&(this.viewportControls=new Wa(e,t))',
  'this.isPreview=r,this.pane=e,this.docked=n.dock==="top",this.onDockResize=n.onDockResize??(()=>{}),t.noteViewport&&!r&&(this.viewportControls=new Wa(e,t))',
  "toolbar dock state",
);

main = replaceOnce(
  main,
  'this.pill.addEventListener("click",d=>{d.preventDefault(),!(this.consumeDragClick()&&d.detail!==0)&&this.setCollapsed(!1)}),this.armDrag(this.pill),',
  'this.pill.addEventListener("click",d=>{d.preventDefault(),!(this.consumeDragClick()&&d.detail!==0)&&this.setCollapsed(!1)}),this.docked||this.armDrag(this.pill),',
  "docked pill drag guard",
);

main = replaceOnce(
  main,
  'this.el.insertBefore(this.recordingDot,this.moreBtn);let l=',
  'this.el.insertBefore(this.recordingDot,this.moreBtn),this.docked&&(this.dockHost=e.createDiv({cls:"handwriting-toolbar-dock"}),e.insertBefore(this.dockHost,e.firstChild),this.dockHost.append(this.el,this.pill,this.pillTip),e.classList.add("handwriting-toolbar-dock-host"));let l=',
  "toolbar dock host",
);

main = replaceOnce(
  main,
  'this.grip.createDiv({cls:"handwriting-tools-grip-dots"}),this.armDrag(this.grip),this.recordingDot=',
  'this.grip.createDiv({cls:"handwriting-tools-grip-dots"}),this.docked||this.armDrag(this.grip),this.recordingDot=',
  "docked grip drag guard",
);

main = replaceOnce(
  main,
  'let d=new h(()=>{this.layoutOverflow(),r||this.applyHeaderClearance()});d.observe(e),d.observe(this.collapseBtn),this.resizeWatch=d',
  'let d=new h(()=>{this.layoutOverflow(),this.docked&&this.onDockResize?.(),r||this.applyHeaderClearance()});d.observe(e),d.observe(this.collapseBtn),this.dockHost&&d.observe(this.dockHost),this.resizeWatch=d',
  "toolbar dock resize observation",
);

main = replaceOnce(
  main,
  'corner="top-right";dodge={x:0,y:0};dragOffset={x:0,y:0};',
  'corner="top-right";docked=!1;dockHost=null;onDockResize=null;dodge={x:0,y:0};dragOffset={x:0,y:0};',
  "toolbar dock fields",
);

main = replaceOnce(
  main,
  'isPreview;layoutOverflow(){',
  'isPreview;dockHeight(){return this.docked?this.dockHost?.getBoundingClientRect().height??0:0}layoutOverflow(){',
  "toolbar dock measurement",
);

main = replaceOnce(
  main,
  'destroy(){this.closeInkSliders(!0),this.stopModeWatch?.(),this.stopModeWatch=null,this.cancelSliderClose(),this.stepAside.cancel(),this.cancelRecordingHold(),this.cancelPresetHold(),this.cancelTipTimer(),this.cancelDrag(!1),this.endAnchorFlight(),zd.delete(this),nr.owner===this&&(nr.owner=null),this.resizeWatch?.disconnect(),this.resizeWatch=null,this.el.ownerDocument.removeEventListener("pointerdown",this.outsideTap,{capture:!0}),this.el.ownerDocument.removeEventListener("keydown",this.escapeKey,{capture:!0}),this.el.ownerDocument.removeEventListener("pointerup",this.releaseSlider,{capture:!0}),this.el.ownerDocument.removeEventListener("pointercancel",this.releaseSlider,{capture:!0}),this.el.ownerDocument.removeEventListener("pointerup",this.endDrag,{capture:!0}),this.el.ownerDocument.removeEventListener("pointercancel",this.endDrag,{capture:!0}),this.el.ownerDocument.removeEventListener("click",this.traceClick,{capture:!0}),this.heldSlider=null,this.restoreSelectionOverlayPop(),this.selectionOverlayRoot?.remove(),this.el.remove(),this.pill.remove(),this.pillTip.remove(),this.viewportControls?.destroy(),this.viewportControls=null,this.buttons=[]}',
  'destroy(){this.closeInkSliders(!0),this.stopModeWatch?.(),this.stopModeWatch=null,this.cancelSliderClose(),this.stepAside.cancel(),this.cancelRecordingHold(),this.cancelPresetHold(),this.cancelTipTimer(),this.cancelDrag(!1),this.endAnchorFlight(),zd.delete(this),nr.owner===this&&(nr.owner=null),this.resizeWatch?.disconnect(),this.resizeWatch=null,this.el.ownerDocument.removeEventListener("pointerdown",this.outsideTap,{capture:!0}),this.el.ownerDocument.removeEventListener("keydown",this.escapeKey,{capture:!0}),this.el.ownerDocument.removeEventListener("pointerup",this.releaseSlider,{capture:!0}),this.el.ownerDocument.removeEventListener("pointercancel",this.releaseSlider,{capture:!0}),this.el.ownerDocument.removeEventListener("pointerup",this.endDrag,{capture:!0}),this.el.ownerDocument.removeEventListener("pointercancel",this.endDrag,{capture:!0}),this.el.ownerDocument.removeEventListener("click",this.traceClick,{capture:!0}),this.heldSlider=null,this.restoreSelectionOverlayPop(),this.selectionOverlayRoot?.remove(),this.el.remove(),this.pill.remove(),this.pillTip.remove(),this.viewportControls?.destroy(),this.viewportControls=null,this.dockHost?.remove(),this.dockHost=null,this.docked&&(this.pane.classList.remove("handwriting-toolbar-dock-host"),this.docked=!1),this.buttons=[]}',
  "toolbar dock cleanup",
);

main = replaceOnce(
  main,
  'applyHeaderClearance(){for(let r of[this.el,this.pill])r.setCssStyles({transform:""});',
  'applyHeaderClearance(){if(this.docked){this.dodge={x:0,y:0},this.paintTransform(),this.scheduleSelectionOverlayLayout();return}for(let r of[this.el,this.pill])r.setCssStyles({transform:""});',
  "docked header clearance guard",
);

main = replaceOnce(
  main,
  'paintTransform(){let e=this.dodge.x+this.dragOffset.x+this.selectionOverlayOffset.x,t=this.dodge.y+this.dragOffset.y+this.selectionOverlayOffset.y,',
  'paintTransform(){let e=this.docked?0:this.dodge.x+this.dragOffset.x+this.selectionOverlayOffset.x,t=this.docked?0:this.dodge.y+this.dragOffset.y+this.selectionOverlayOffset.y,',
  "docked toolbar transform guard",
);

main = replaceOnce(
  main,
  'handleResize(){this.settledSvgGeometryCache=null,(!this.pinchPreview&&!this.activeSvgStroke?.report?.().active)&&this.exitSettledSvgPresentation?.("resize");',
  'syncToolbarDockLayout(){let e=this.viewportLayout,t=this.mobileTools;if(!e||!t?.docked||this.frame.locked)return;let n=e.parent,r=n.clientHeight-t.dockHeight(),s=n.clientHeight,o=Math.max(1,r);if(!(r>0)||Math.abs(e.height-o)<.5&&e.paneHeight===s)return;let a=this.view.scrollDOM,l=a.scrollLeft,c=a.scrollTop;e.height=o,e.paneHeight=s;let h=this.measureNaturalColumn({width:e.width,height:o});h.column>0&&(e.column=h.column,e.columnBox=h.columnBox,e.gutterX=h.gutterX,e.sizerColumn=h.sizerColumn,e.columnInset=h.columnInset,e.ownLines=h.ownLines,e.left=h.left,e.right=h.right),e.columnLocal=h.columnLocal,e.columnReserve=h.columnReserve,e.columnAuto=h.columnAuto,this.applyViewportBox(this.pinchScaleNow),a.scrollLeft=l,a.scrollTop=c}handleResize(){this.syncToolbarDockLayout?.(),this.settledSvgGeometryCache=null,(!this.pinchPreview&&!this.activeSvgStroke?.report?.().active)&&this.exitSettledSvgPresentation?.("resize");',
  "note dock viewport resize",
);

main = replaceOnce(
  main,
  'setPlacement:s=>ui(s),eraserOn:()=>Rn(),',
  'setPlacement:s=>ui(s),dockHeight:()=>this.mobileTools?.dockHeight?.()??0,eraserOn:()=>Rn(),',
  "note dock height host bridge",
);

main = replaceOnce(
  main,
  'fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn()},{supportedCommands:',
  'fingerInkAvailable:()=>W.Platform.isIosApp&&W.Platform.isPhone,prepareFingerInk:()=>this.prepareFingerInk(),hasTouch:()=>vn()},{dock:"top",onDockResize:()=>this.handleResize(),supportedCommands:',
  "note toolbar dock option",
);

main = replaceOnce(
  main,
  'hasTouch:()=>vn()}),this.tools.setCorner(Nn())',
  'hasTouch:()=>vn()},{dock:"top",onDockResize:()=>{this.invalidateProbe(),this.schedule()}}),this.tools.setCorner(Nn())',
  "PDF toolbar dock option",
);

const dockCss = `
/* The writing toolbar owns a top row in notes and PDFs. The page/viewer is a
   flex sibling, so the dock height is real layout space and can never cover
   the first line or page. */
.handwriting-toolbar-dock-host {
\tdisplay: flex !important;
\tflex-direction: column !important;
\tmin-height: 0 !important;
}
.handwriting-toolbar-dock {
\tposition: relative;
\tz-index: 12;
\tflex: 0 0 auto;
\tdisplay: flex;
\talign-items: stretch;
\tjustify-content: flex-end;
\twidth: 100%;
\tmin-width: 0;
\tbackground: var(--background-secondary);
\tborder-bottom: 1px solid var(--background-modifier-border);
}
.handwriting-toolbar-dock > .handwriting-mobile-tools {
\tposition: relative;
\ttop: auto !important;
\tright: auto !important;
\tbottom: auto !important;
\tleft: auto !important;
\tmargin: 0;
\twidth: 100%;
\tmax-width: none;
\tborder: 0;
\tborder-radius: 0;
\tbox-shadow: none;
\topacity: 1;
\ttransform: none !important;
}
.handwriting-toolbar-dock > .handwriting-pen-pill {
\tposition: relative;
\ttop: auto !important;
\tright: auto !important;
\tbottom: auto !important;
\tleft: auto !important;
\tmargin: 4px 8px 4px auto;
\ttransform: none !important;
}
.handwriting-toolbar-dock .handwriting-tools-grip {
\tdisplay: none;
}
.handwriting-toolbar-dock-host > .cm-editor.handwriting-note-viewport,
.handwriting-toolbar-dock-host > .pdf-viewer-container,
.handwriting-toolbar-dock-host > .pdfViewer,
.handwriting-toolbar-dock-host > #viewerContainer,
.handwriting-toolbar-dock-host > .pdf-content-container {
\tflex: 1 1 auto !important;
\tmin-height: 0 !important;
}
`;

styles = replaceOnce(
  styles,
  '.handwriting-note-viewport-pane { overflow: hidden; overflow: clip; }',
  '.handwriting-note-viewport-pane { overflow: hidden; overflow: clip; }\n' + dockCss,
  "toolbar dock styles",
);

for (const marker of [
  'this.docked=n.dock==="top"',
  'handwriting-toolbar-dock-host',
  'dockHeight(){',
  'syncToolbarDockLayout(){',
  'dock:"top"',
  'this.docked||this.armDrag(this.pill)',
  'this.docked||this.armDrag(this.grip)',
]) ensure(main, marker, "final toolbar dock marker");
ensure(styles, '.handwriting-toolbar-dock-host > .cm-editor.handwriting-note-viewport', "final Markdown dock style");
ensure(styles, '.handwriting-toolbar-dock-host > .pdf-viewer-container', "final PDF dock style");

new vm.Script(main, { filename: mainPath });

if (!checkOnly) {
  fs.writeFileSync(mainPath, main);
  fs.writeFileSync(stylesPath, styles);
  console.log("Updated main.js and styles.css with top toolbar docking");
}
