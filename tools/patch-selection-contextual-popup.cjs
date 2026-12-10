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

function ensureMarker(source, marker, label) {
  if (!source.includes(marker)) throw new Error(`Missing ${label}: ${marker}`);
}

if (main.includes('icon:"scissors"') && main.includes("selectionOverlayRect(){") && main.includes("this.host.selectionOverlayRect?.()")) {
  for (const marker of [
    'icon:"scissors"',
    'icon:"copy"',
    'icon:"copy-plus"',
    'icon:"trash-2"',
    'this.selectionStyleAction,"sliders-horizontal"',
    "selectionOverlayRect()",
    "this.host.selectionOverlayRect?.()",
  ]) ensureMarker(main, marker, "contextual popup marker");
  ensureMarker(styles, ".handwriting-selection-action-pop button.handwriting-selection-action", "contextual popup button styles");
  new vm.Script(main, { filename: mainPath });
  console.log(checkOnly ? "" : "Selection contextual popup already present");
  process.exit(0);
}

main = replaceOnce(
  main,
  'function positionSelectionOverlay(paneRect,toolbarRect,popSize,rootRect,corner,gap=4){let e=8,t=corner.startsWith("bottom"),n=paneRect.left+e,r=paneRect.right-e,s=corner.includes("left")?toolbarRect.left:corner.includes("center")?toolbarRect.left+(toolbarRect.width-popSize.width)/2:toolbarRect.right-popSize.width;s=Math.max(n,Math.min(s,r-popSize.width));let o=t?toolbarRect.top-gap-popSize.height:toolbarRect.bottom+gap,a=paneRect.top+e,l=Math.max(a,paneRect.bottom-e-popSize.height);return{left:s-rootRect.left,top:Math.max(a,Math.min(o,l))-rootRect.top,side:t?"above":"below"}}',
  'function positionSelectionOverlay(paneRect,selectionRect,popSize,rootRect,corner,gap=8){if(!selectionRect)return null;let e=8,t=paneRect.left+e,n=paneRect.right-e,r=Math.max(t,Math.min(selectionRect.left+(selectionRect.width-popSize.width)/2,n-popSize.width)),s=paneRect.top+e,o=paneRect.bottom-e-popSize.height,a=selectionRect.top-gap-popSize.height,l=selectionRect.bottom+gap,c=a>=s?"above":l<=o?"below":selectionRect.top-s>=o-selectionRect.bottom?"above":"below",h=c==="above"?a:l;return{left:r-rootRect.left,top:Math.max(s,Math.min(h,o))-rootRect.top,side:c}}',
  "selection popup position helper",
);

main = replaceOnce(
  main,
  'this.selectionActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-selection-action-pop handwriting-selection-overlay-pop"}),this.selectionActionCommands=["cut","copy","duplicate","delete"].map(e=>({name:e,commandId:"handwriting:"+e+"-selected-ink",label:e[0].toUpperCase()+e.slice(1)})),this.selectionActionButtons={},this.selectionActionCommands.forEach(e=>{let t=this.selectionActionPop.createEl("button",{cls:"handwriting-selection-action handwriting-selection-action-"+e.name,text:e.label,attr:{"aria-label":e.label+" selected handwriting",type:"button"}});t.addEventListener("pointerdown",n=>n.preventDefault()),t.addEventListener("click",n=>{n.preventDefault(),this.host.exec(e.commandId),this.closeSelectionActions()}),this.selectionActionButtons[e.commandId]=t}),this.selectionStyleAction=this.selectionActionPop.createEl("button",{cls:"handwriting-selection-action",text:"Style",attr:{"aria-label":"Style selected handwriting",type:"button"}}),this.selectionStyleAction.addEventListener("pointerdown",d=>d.preventDefault()),this.selectionStyleAction.addEventListener("click",d=>{d.preventDefault(),this.openSelectionStyle()}),this.grip=',
  'this.selectionActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-selection-action-pop handwriting-selection-overlay-pop"}),this.selectionActionCommands=[{name:"cut",icon:"scissors",glyph:"C",commandId:"handwriting:cut-selected-ink",label:"Cut"},{name:"copy",icon:"copy",glyph:"C",commandId:"handwriting:copy-selected-ink",label:"Copy"},{name:"duplicate",icon:"copy-plus",glyph:"D",commandId:"handwriting:duplicate-selected-ink",label:"Duplicate"},{name:"delete",icon:"trash-2",glyph:"D",commandId:"handwriting:delete-selected-ink",label:"Delete"}],this.selectionActionButtons={},this.selectionActionCommands.forEach(e=>{let t=this.selectionActionPop.createEl("button",{cls:"handwriting-selection-action handwriting-selection-action-"+e.name,attr:{"aria-label":e.label+" selected handwriting",title:e.label+" selected handwriting",type:"button"}});(0,Yt.setIcon)(t,e.icon),t.querySelector("svg")||t.setText(e.glyph),t.addEventListener("pointerdown",n=>n.preventDefault()),t.addEventListener("click",n=>{n.preventDefault(),this.host.exec(e.commandId),this.closeSelectionActions()}),this.selectionActionButtons[e.commandId]=t}),this.selectionStyleAction=this.selectionActionPop.createEl("button",{cls:"handwriting-selection-action handwriting-selection-action-style",attr:{"aria-label":"Style selected handwriting",title:"Style selected handwriting",type:"button"}}),(0,Yt.setIcon)(this.selectionStyleAction,"sliders-horizontal"),this.selectionStyleAction.querySelector("svg")||this.selectionStyleAction.setText("S"),this.selectionStyleAction.addEventListener("pointerdown",d=>d.preventDefault()),this.selectionStyleAction.addEventListener("click",d=>{d.preventDefault(),this.openSelectionStyle()}),this.grip=',
  "contextual icon buttons",
);

main = replaceOnce(
  main,
  'selectionFrameFromBounds(e,t=0){return selectionFrameFromBox(e,t)}selectionFrameForOverlay(e){return this.cornerTransform?.frame??this.resizeFrame??this.selectionFrame??this.selectionFrameFromBounds(e)}',
  'selectionOverlayRect(){let e=this.selectionBounds(),t=this.container;if(!e||!t||!(this.cssScale>0))return null;let n=t.getBoundingClientRect(),r=this.camera.worldToScreen(e.x,e.y),s=this.camera.worldToScreen(e.x+e.width,e.y+e.height),o=Math.min(r.x,s.x),a=Math.min(r.y,s.y),l=Math.max(r.x,s.x),c=Math.max(r.y,s.y);return{left:n.left+ke(o,this.cssScale),top:n.top+ke(a,this.cssScale),right:n.left+ke(l,this.cssScale),bottom:n.top+ke(c,this.cssScale),width:ke(l-o,this.cssScale),height:ke(c-a,this.cssScale)}}selectionFrameFromBounds(e,t=0){return selectionFrameFromBox(e,t)}selectionFrameForOverlay(e){return this.cornerTransform?.frame??this.resizeFrame??this.selectionFrame??this.selectionFrameFromBounds(e)}',
  "Markdown selection popup geometry",
);

main = replaceOnce(
  main,
  'selectionBounds(e){if(e!==this.selectionPage||this.selected.length===0)return null;let t=new Set(this.selected);return Ua(this.strokes(e).filter(n=>t.has(n.id)).map(n=>n.bbox))}',
  'selectionOverlayRect(){let e=this.selectionPage,t=this.selectionBounds(e),n=e?this.frameBox(e):null,r=e&&this.boundScroller?this.pageElement(this.boundScroller,e):null,s=n&&this.cameraFor(n);if(!t||!n||!r||!s)return null;let o=r.getBoundingClientRect();return{left:o.left+t.x*s.zoom,top:o.top+t.y*s.zoom,right:o.left+(t.x+t.width)*s.zoom,bottom:o.top+(t.y+t.height)*s.zoom,width:t.width*s.zoom,height:t.height*s.zoom}}selectionBounds(e){if(e!==this.selectionPage||this.selected.length===0)return null;let t=new Set(this.selected);return Ua(this.strokes(e).filter(n=>t.has(n.id)).map(n=>n.bbox))}',
  "PDF selection popup geometry",
);

main = replaceOnce(
  main,
  'hasInkSelection:()=>!this.selection.isEmpty,supportsSelectionStyle:()=>!0,',
  'hasInkSelection:()=>!this.selection.isEmpty,selectionOverlayRect:()=>this.selectionOverlayRect(),supportsSelectionStyle:()=>!0,',
  "Markdown selection geometry host callback",
);

main = replaceOnce(
  main,
  'hasInkSelection:()=>this.hasSelection,paletteFor:e=>Me(e),',
  'hasInkSelection:()=>this.hasSelection,selectionOverlayRect:()=>this.selectionOverlayRect(),paletteFor:e=>Me(e),',
  "PDF selection geometry host callback",
);

main = replaceOnce(
  main,
  'onScroll=()=>{let e=this.boundScroller;if(!e)return;let t=M(),',
  'onScroll=()=>{let e=this.boundScroller;if(!e)return;this.tools?.scheduleSelectionOverlayLayout?.();let t=M(),',
  "PDF popup scroll tracking",
);

main = replaceOnce(
  main,
  'this.scrollFn=()=>{this.clearSnapPreview();let c=this.router?.isStroking??!1;',
  'this.scrollFn=()=>{this.clearSnapPreview(),this.mobileTools?.scheduleSelectionOverlayLayout?.();let c=this.router?.isStroking??!1;',
  "Markdown popup scroll tracking",
);

main = replaceOnce(
  main,
  'positionSelectionOverlay(){let e=this.selectionStyleMode?this.selectionOverlayPop:this.selectionActionOpen?this.selectionActionPop:null;if(!e||!this.selectionOverlayRoot)return;let n=this.el.classList.contains("is-collapsed")?this.pill:this.el,t=positionSelectionOverlay(this.pane.getBoundingClientRect(),n.getBoundingClientRect(),{width:e.offsetWidth,height:e.offsetHeight},this.selectionOverlayRoot.getBoundingClientRect(),this.corner);e.setCssStyles({left:`${t.left}px`,top:`${t.top}px`,right:"auto",bottom:"auto",marginTop:"0px",marginBottom:"0px"}),e.toggleClass("is-overlay-above",t.side==="above"),e.toggleClass("is-overlay-below",t.side==="below")}',
  'positionSelectionOverlay(){let e=this.selectionStyleMode?this.selectionOverlayPop:this.selectionActionOpen?this.selectionActionPop:null;if(!e||!this.selectionOverlayRoot)return;let t=positionSelectionOverlay(this.pane.getBoundingClientRect(),this.host.selectionOverlayRect?.(),{width:e.offsetWidth,height:e.offsetHeight},this.selectionOverlayRoot.getBoundingClientRect(),this.corner);if(!t)return;e.setCssStyles({left:`${t.left}px`,top:`${t.top}px`,right:"auto",bottom:"auto",marginTop:"0px",marginBottom:"0px"}),e.toggleClass("is-overlay-above",t.side==="above"),e.toggleClass("is-overlay-below",t.side==="below")}',
  "selection-based popup positioning",
);

main = replaceOnce(
  main,
  'let r=this.el.classList.contains("is-collapsed")?this.pill:this.el;if(n){let s=layoutHandwritingOverlayStack(this.pane.getBoundingClientRect(),r.getBoundingClientRect(),n.element.getBoundingClientRect(),this.corner);this.selectionOverlayOffset={x:0,y:s.toolbarDy},n.setSelectionOverlayTransform(s.zoomDx,s.zoomDy,!0)}else this.selectionOverlayOffset={x:0,y:0};',
  'n?.setSelectionOverlayTransform(0,0,!1),this.selectionOverlayOffset={x:0,y:0};',
  "remove toolbar stack transform",
);

styles = replaceOnce(
  styles,
  `.handwriting-selection-action-pop {
\tdisplay: none;
\tposition: absolute;
\tz-index: 3;
\ttop: 100%;
\tright: 4px;
\tmargin-top: 4px;
\tflex-direction: column;
\tgap: 4px;
\tmin-width: 108px;
\tpadding: 6px;
\tbox-sizing: border-box;
\tbackground: var(--background-secondary);
\tborder: 1px solid var(--background-modifier-border);
\tborder-radius: 10px;
\tbox-shadow: var(--shadow-s, 0 2px 8px rgba(0, 0, 0, 0.15));
\ttouch-action: manipulation;
\tmax-height: min(60vh, 260px);
\toverflow-y: auto;
}
`,
  `.handwriting-selection-action-pop {
\tdisplay: none;
\tposition: absolute;
\tz-index: 3;
\tflex-direction: row;
\talign-items: center;
\tjustify-content: center;
\tgap: 4px;
\twidth: max-content;
\tmax-width: calc(100vw - 16px);
\tpadding: 4px;
\tbox-sizing: border-box;
\tbackground: var(--background-secondary);
\tborder: 1px solid var(--background-modifier-border);
\tborder-radius: 10px;
\tbox-shadow: var(--shadow-s, 0 2px 8px rgba(0, 0, 0, 0.15));
\ttouch-action: manipulation;
\toverflow-x: auto;
}
`,
  "horizontal contextual popup",
);

styles = replaceOnce(
  styles,
  `.handwriting-selection-action-pop button.handwriting-selection-action {
\twidth: 100%;
\theight: auto;
\tmin-height: 30px;
\tpadding: 6px 12px;
\tborder: 1px solid var(--background-modifier-border);
\tborder-radius: 7px;
\tbackground: transparent;
\tcolor: var(--text-normal);
\tcursor: pointer;
\tfont-size: 12px;
\tfont-weight: 600;
}
`,
  `.handwriting-selection-action-pop button.handwriting-selection-action {
\tflex: 0 0 40px;
\twidth: 40px;
\theight: 40px;
\tmin-width: 40px;
\tmin-height: 40px;
\tdisplay: inline-flex;
\talign-items: center;
\tjustify-content: center;
\tpadding: 0;
\tborder: 1px solid var(--background-modifier-border);
\tborder-radius: 8px;
\tbackground: transparent;
\tcolor: var(--text-normal);
\tcursor: pointer;
\tfont-size: 0;
\tfont-weight: 600;
}

.handwriting-selection-action-pop button.handwriting-selection-action svg {
\twidth: 18px;
\theight: 18px;
}
`,
  "icon action button styles",
);

styles = replaceOnce(
  styles,
  `.handwriting-mobile-tools.handwriting-corner-bottom-right .handwriting-selection-action-pop,
.handwriting-mobile-tools.handwriting-corner-bottom-left .handwriting-selection-action-pop,
.handwriting-mobile-tools.handwriting-corner-bottom-center .handwriting-selection-action-pop {
\ttop: auto;
\tbottom: 100%;
\tmargin-top: 0;
\tmargin-bottom: 4px;
}
`,
  `/* Contextual selection popups are positioned from the selected ink, not the toolbar corner. */
`,
  "toolbar-corner popup overrides",
);

for (const marker of [
  'icon:"scissors"',
  'icon:"copy-plus"',
  'this.selectionStyleAction,"sliders-horizontal"',
  "selectionOverlayRect()",
  "this.host.selectionOverlayRect?.()",
  "positionSelectionOverlay(this.pane.getBoundingClientRect()",
]) ensureMarker(main, marker, "final contextual popup marker");
ensureMarker(styles, ".handwriting-selection-action-pop button.handwriting-selection-action svg", "final icon styling");
new vm.Script(main, { filename: mainPath });

if (!checkOnly) {
  fs.writeFileSync(mainPath, main);
  fs.writeFileSync(stylesPath, styles);
  console.log("Updated main.js and styles.css with contextual icon popup positioning");
}
