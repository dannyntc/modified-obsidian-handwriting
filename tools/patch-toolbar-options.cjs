#!/usr/bin/env node
const fs = require('node:fs');
const vm = require('node:vm');

const mainPath = 'main.js';
const stylesPath = 'styles.css';
const checkOnly = process.argv.includes('--check');
let main = fs.readFileSync(mainPath, 'utf8');
let styles = fs.readFileSync(stylesPath, 'utf8');

function replaceOnce(source, needle, replacement, label) {
  const count = source.split(needle).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  if (checkOnly) throw new Error(`Missing ${label}`);
  return source.replace(needle, replacement);
}

function ensure(source, marker, label) {
  if (!source.includes(marker)) throw new Error(`Missing ${label}: ${marker}`);
}

const currentEmptyNoteToggle = 'if(g&&!this.host.penInksHere()){(v==="pen"||!d.isActive?.(this.host))&&this.host.exec(d.commandId),qn(),this.host.penInksHere()||this.host.exec(ai),m==="mouse"&&!this.host.mouseInkOn()&&this.host.armMouseInkQuietly(),v&&this.host.prepareFingerInk?.(),this.host.setEditorFocus(!1);let b=v!==null&&m==="touch"&&(this.host.fingerInkAvailable?.()??!1);this.openInkSlider=v,this.sliderFromHover=!1,d.commandId==="handwriting:inline-tool-eraser"&&(this.eraserPopClosed=!1,this.eraserPopFromHover=!1)}';
const improvedEmptyNoteToggle = 'if(g&&!this.host.penInksHere()){!d.isActive?.(this.host)&&this.host.exec(d.commandId),qn(),this.host.penInksHere()||this.host.exec(ai),m==="mouse"&&!this.host.mouseInkOn()&&this.host.armMouseInkQuietly(),v&&this.host.prepareFingerInk?.(),this.host.setEditorFocus(!1);let b=v!==null&&m==="touch"&&(this.host.fingerInkAvailable?.()??!1),h=d.isActive?.(this.host)??!1;this.openInkSlider=v&&h?this.openInkSlider===v?null:v:v,this.sliderFromHover=!1,d.commandId==="handwriting:inline-tool-eraser"&&(this.eraserPopClosed=h?this.eraserPopOpen():!1,this.eraserPopFromHover=!1)}';
function improveEmptyNoteToggle() {
  const count = main.split(currentEmptyNoteToggle).length - 1;
  if (count === 0) return false;
  if (count !== 1) throw new Error(`empty-note tool toggle: expected one match, found ${count}`);
  if (checkOnly) throw new Error('Missing empty-note tool toggle');
  main = main.replace(currentEmptyNoteToggle, improvedEmptyNoteToggle);
  return true;
}

let improvedEmptyNote = improveEmptyNoteToggle();

if (main.includes('positionNormalToolOverlay')) {
  ensure(main, 'normalSliderOverlay', 'normal tool overlay implementation');
  ensure(main, 'positionNormalSliderOverlay()', 'normal tool overlay positioning');
  ensure(main, improvedEmptyNoteToggle, 'empty-note tool toggle');
  ensure(styles, '.handwriting-normal-slider-overlay', 'normal tool overlay styles');
  new vm.Script(main, { filename: mainPath });
  if (improvedEmptyNote && !checkOnly) fs.writeFileSync(mainPath, main);
  console.log(checkOnly ? 'PASS: toolbar options patch is present' : 'Toolbar options patch already present');
  process.exit(0);
}

const positionHelper = 'function positionNormalToolOverlay(buttonRect,paneRect,popSize,rootRect,gap=4,inset=8){let e=paneRect.left+inset,t=paneRect.right-inset-popSize.width,n=Math.max(e,Math.min(buttonRect.left+(buttonRect.width-popSize.width)/2,Math.max(e,t))),r=paneRect.top+inset,s=paneRect.bottom-inset-popSize.height,o=buttonRect.bottom+gap,a=buttonRect.top-gap-popSize.height,l=o+popSize.height<=paneRect.bottom-inset,c=a>=r,h=l?o:c?a:Math.max(r,Math.min(o,Math.max(r,s)));return{left:n-rootRect.left,top:h-rootRect.top,side:h===a&&c?"above":"below"}}\n';
main = replaceOnce(main, '\nvar VC=160,Ba=class', `\n${positionHelper}var VC=160,Ba=class`, 'normal tool overlay position helper');

main = replaceOnce(
  main,
  'this.selectionOverlayRoot=e.createDiv({cls:"handwriting-selection-overlay-root"}),this.selectionOverlayRoot.dataset.ignoreSwipe="true",this.selectionActionPop=',
  'this.selectionOverlayRoot=e.createDiv({cls:"handwriting-selection-overlay-root"}),this.selectionOverlayRoot.dataset.ignoreSwipe="true",this.normalSliderOverlay=this.selectionOverlayRoot.createDiv({cls:"handwriting-normal-slider-overlay"}),this.selectionActionPop=',
  'normal tool overlay creation',
);

main = replaceOnce(
  main,
  'this.el.createDiv({cls:"handwriting-slider-pop"})',
  'this.normalSliderOverlay.createDiv({cls:"handwriting-slider-pop"})',
  'normal tool popover parent',
);

main = replaceOnce(
  main,
  'selectionActionPop;selectionOverlayRoot;selectionOverlayPop=null;',
  'selectionActionPop;selectionOverlayRoot;normalSliderOverlay;selectionOverlayPop=null;',
  'normal tool overlay field',
);

main = replaceOnce(
  main,
  'e.ownerDocument.addEventListener("click",this.traceClick,{capture:!0}),this.el=e.createDiv',
  'e.ownerDocument.addEventListener("click",this.traceClick,{capture:!0}),e.ownerDocument.addEventListener("scroll",this.normalSliderScroll,{capture:!0,passive:!0}),this.el=e.createDiv',
  'normal tool overlay scroll tracking',
);

main = replaceOnce(
  main,
  'let d=new h(()=>{this.layoutOverflow(),this.docked&&this.onDockResize?.(),r||this.applyHeaderClearance()});',
  'let d=new h(()=>{this.layoutOverflow(),this.docked&&this.onDockResize?.(),this.positionNormalSliderOverlay(),r||this.applyHeaderClearance()});',
  'normal tool overlay resize tracking',
);

main = replaceOnce(
  main,
  'selectionStyleTool=null;selectionPenTabs;',
  'selectionStyleTool=null;normalSliderScroll=()=>this.positionNormalSliderOverlay();selectionPenTabs;',
  'normal tool overlay scroll handler field',
);

main = replaceOnce(
  main,
  'this.openInkSlider=b?null:v',
  'this.openInkSlider=v',
  'touch tool option opening',
);

main = replaceOnce(
  main,
  'else if(v&&m==="touch"&&(this.host.fingerInkAvailable?.()??!1)&&!(d.isLit??d.isActive)?.(this.host))this.host.exec(d.commandId),dn(!0),this.host.prepareFingerInk?.(),this.host.setEditorFocus(!1),this.openInkSlider=null,this.sliderFromHover=!1;',
  'else if(v&&m==="touch"&&(this.host.fingerInkAvailable?.()??!1)&&!(d.isLit??d.isActive)?.(this.host))this.host.exec(d.commandId),dn(!0),this.host.prepareFingerInk?.(),this.host.setEditorFocus(!1),this.openInkSlider=v,this.sliderFromHover=!1;',
  'finger tool option opening',
);

main = replaceOnce(
  main,
  'else if(v&&d.isActive?.(this.host)&&m==="mouse"&&Wd(this.host))this.host.disarmMouseInkQuietly(),this.host.toast("Handwriting: cursor"),this.openInkSlider=null;',
  'else if(v&&d.isActive?.(this.host)&&m==="mouse"&&Wd(this.host))this.host.armMouseInkQuietly(),qn(),this.host.toast(`Handwriting: ${v}`),this.openInkSlider=this.openInkSlider===v?null:v,this.sliderFromHover=!1;',
  'active mouse tool option toggle',
);

main = replaceOnce(
  main,
  'else if(v&&d.isActive?.(this.host)&&m==="mouse")this.host.armMouseInkQuietly(),qn(),this.host.toast(`Handwriting: ${v}`),this.openInkSlider=v,this.sliderFromHover=!1;',
  'else if(v&&d.isActive?.(this.host)&&m==="mouse")this.host.armMouseInkQuietly(),qn(),this.host.toast(`Handwriting: ${v}`),this.openInkSlider=this.openInkSlider===v?null:v,this.sliderFromHover=!1;',
  'mouse tool option toggle',
);

main = replaceOnce(
  main,
  'else if(v&&d.isActive?.(this.host))this.sliderFromHover=!1,this.openInkSlider=v;',
  'else if(v&&d.isActive?.(this.host))this.sliderFromHover=!1,this.openInkSlider=this.openInkSlider===v?null:v;',
  'generic tool option toggle',
);

main = replaceOnce(
  main,
  'else if(d.commandId==="handwriting:inline-tool-eraser"&&d.isActive?.(this.host)&&m!=="mouse"&&!this.eraserPopOpen())this.eraserPopClosed=!1,this.eraserPopFromHover=!1;',
  'else if(d.commandId==="handwriting:inline-tool-eraser"&&d.isActive?.(this.host))this.eraserPopClosed=this.eraserPopOpen(),this.eraserPopFromHover=!1;',
  'active eraser option toggle',
);

main = replaceOnce(
  main,
  'else{this.openInkSlider=v,this.sliderFromHover=!1;let b=d.isActive?.(this.host)??!1,',
  'else{this.openInkSlider=v,this.sliderFromHover=!1,d.commandId==="handwriting:inline-tool-eraser"&&(this.eraserPopClosed=!1);let b=d.isActive?.(this.host)??!1,',
  'initial eraser option opening',
);

improvedEmptyNote = improveEmptyNoteToggle() || improvedEmptyNote;

main = replaceOnce(
  main,
  'this.selectionStyleAction.disabled=!(this.host.supportsSelectionStyle?.()??!1)||!this.host.hasInkSelection(),this.refreshSelectionStyleTabs(),this.scheduleSelectionOverlayLayout()',
  'this.selectionStyleAction.disabled=!(this.host.supportsSelectionStyle?.()??!1)||!this.host.hasInkSelection(),this.refreshSelectionStyleTabs(),this.positionNormalSliderOverlay(),this.scheduleSelectionOverlayLayout()',
  'normal tool overlay refresh positioning',
);

const positioningMethod = 'positionNormalSliderOverlay(){let e=this.eraserPopOpen()?this.slider:this.openInkSlider==="pen"?this.penSlider:this.openInkSlider==="highlighter"?this.hlSlider:null;if(!e?.pop||e.pop.parentElement!==this.normalSliderOverlay||!e.pop.classList.contains("is-showing"))return;let t=e===this.slider?"handwriting:inline-tool-eraser":e===this.penSlider?"handwriting:inline-tool-pen":"handwriting:inline-tool-highlighter",n=this.buttons.find(r=>r.spec.commandId===t)?.el;if(!n)return;let r=positionNormalToolOverlay(n.getBoundingClientRect(),this.pane.getBoundingClientRect(),{width:e.pop.offsetWidth,height:e.pop.offsetHeight},this.normalSliderOverlay.getBoundingClientRect());e.pop.setCssStyles({left:`${r.left}px`,top:`${r.top}px`,right:"auto",bottom:"auto",marginTop:"0px",marginBottom:"0px"}),e.pop.toggleClass("is-overlay-above",r.side==="above"),e.pop.toggleClass("is-overlay-below",r.side==="below")}';
main = replaceOnce(main, 'positionSelectionOverlay(){', positioningMethod + 'positionSelectionOverlay(){', 'normal tool overlay positioning method');

main = replaceOnce(
  main,
  'this.el.ownerDocument.removeEventListener("click",this.traceClick,{capture:!0}),this.heldSlider=null,',
  'this.el.ownerDocument.removeEventListener("click",this.traceClick,{capture:!0}),this.el.ownerDocument.removeEventListener("scroll",this.normalSliderScroll,{capture:!0}),this.heldSlider=null,',
  'normal tool overlay scroll cleanup',
);

const normalOverlayCss = `

/* Normal Pen, Highlighter and Eraser options live in the pane overlay so the
   horizontally scrolling header cannot clip their palettes or sliders. */
.handwriting-normal-slider-overlay {
	position: absolute;
	inset: 0;
	overflow: visible;
	pointer-events: none;
	z-index: 2;
}
.handwriting-normal-slider-overlay .handwriting-slider-pop {
	pointer-events: auto;
	z-index: 2;
	max-width: calc(100% - 16px);
}
`;

if (styles.includes('.handwriting-normal-slider-overlay')) {
  throw new Error('Normal tool overlay styles already exist without the corresponding main.js patch');
}
if (checkOnly) throw new Error('Missing normal tool overlay styles');
styles += normalOverlayCss;

for (const marker of [
  'positionNormalToolOverlay',
  'normalSliderOverlay',
  'positionNormalSliderOverlay()',
  'this.openInkSlider=v',
  'this.openInkSlider=this.openInkSlider===v?null:v',
]) ensure(main, marker, 'final toolbar options implementation');
ensure(styles, '.handwriting-normal-slider-overlay', 'final toolbar options styles');
new vm.Script(main, { filename: mainPath });

if (!checkOnly) {
  fs.writeFileSync(mainPath, main);
  fs.writeFileSync(stylesPath, styles);
  console.log('Updated main.js and styles.css with pane-level normal tool options');
}
