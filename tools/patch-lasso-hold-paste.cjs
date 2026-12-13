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

function replaceIfPresent(source, needle, replacement, label) {
  const count = source.split(needle).length - 1;
  if (count === 0) return source;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  if (checkOnly) throw new Error(`Missing ${label}`);
  return source.replace(needle, replacement);
}

const appliedMarker = 'pasteActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-paste-action-pop"})';
if (main.includes(appliedMarker)) {
  if (main.includes('icon:"clipboard-paste",glyph:"V",label:"Lasso: paste",startsGroup:!0,commandId:"handwriting:paste-ink"')) {
    throw new Error("toolbar paste action remains after the lasso hold-paste patch");
  }
  const lifecycleNeedle = 'closePasteAction(){let e=this.pasteActionOpen||this.pasteActionPoint!==null;return this.pasteActionOpen=!1,this.pasteActionPoint=null,this.pasteActionPop?.removeClass("is-showing"),e}';
  if (main.includes(lifecycleNeedle)) {
    if (checkOnly) throw new Error("Missing paste popup dismissal relayout");
    main = main.replace(lifecycleNeedle, 'closePasteAction(){let e=this.pasteActionOpen||this.pasteActionPoint!==null;return this.pasteActionOpen=!1,this.pasteActionPoint=null,this.pasteActionPop?.removeClass("is-showing"),this.scheduleSelectionOverlayLayout(),e}');
  }
  const selectionNeedle = 'openSelectionActions(){if(!this.host.hasInkSelection())return;';
  if (main.includes(selectionNeedle)) {
    if (checkOnly) throw new Error("Missing paste popup selection-action guard");
    main = main.replace(selectionNeedle, 'openSelectionActions(){if(this.pasteActionOpen||!this.host.hasInkSelection())return;');
  }
  main = replaceIfPresent(
    main,
    'function translateStrokesToPoint(i,e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y))return;let t=Ua(i);t&&aw(i,e.x-(t.x+t.width/2),e.y-(t.y+t.height/2))}',
    'function translateStrokesToPoint(i,e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y))return!1;let n=i.filter(r=>r?.bbox&&Array.isArray(r.points));if(n.length!==i.length||n.length===0)return!1;let t=Ua(n.map(r=>r.bbox));if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)||!Number.isFinite(t.width)||!Number.isFinite(t.height))return!1;let r=e.x-(t.x+t.width/2),s=e.y-(t.y+t.height/2);for(let o of n)aw(o,r,s);return!0}',
    "use stroke bboxes for paste placement",
  );
  main = replaceIfPresent(
    main,
    'function translateStrokesToPoint(i,e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y))return!1;let t=Ua(i.filter(n=>n?.bbox).map(n=>n.bbox));if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)||!Number.isFinite(t.width)||!Number.isFinite(t.height))return!1;return aw(i,e.x-(t.x+t.width/2),e.y-(t.y+t.height/2)),!0}',
    'function translateStrokesToPoint(i,e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y))return!1;let n=i.filter(r=>r?.bbox&&Array.isArray(r.points));if(n.length!==i.length||n.length===0)return!1;let t=Ua(n.map(r=>r.bbox));if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)||!Number.isFinite(t.width)||!Number.isFinite(t.height))return!1;let r=e.x-(t.x+t.width/2),s=e.y-(t.y+t.height/2);for(let o of n)aw(o,r,s);return!0}',
    "use each stroke for paste placement",
  );
  main = replaceIfPresent(
    main,
    'pasteInkAtScreen(e){let t=this.container?.getBoundingClientRect();return!t||!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)?0:this.pasteInkHere(this.camera.screenToWorld(e.x-t.left,e.y-t.top))}',
    'pasteInkAtScreen(e){let t=this.view.scrollDOM?.getBoundingClientRect();return!t||!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)?0:this.pasteInkHere(this.camera.screenToWorld(e.x-t.left,e.y-t.top))}',
    'pasteInkAtScreen(e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!this.router?.sampleAt)return 0;this.router.refreshRect?.();let t=this.router.sampleAt({clientX:e.x,clientY:e.y,pointerType:"pen",pressure:0,timeStamp:0,tiltX:0,tiltY:0});return!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)?0:this.pasteInkHere(this.camera.screenToWorld(t.x,t.y))}',
    "align Markdown paste point with lasso router",
  );
  main = replaceIfPresent(
    main,
    'pasteInkAtScreen(e){let t=this.view.scrollDOM?.getBoundingClientRect();return!t||!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)?0:this.pasteInkHere(this.camera.screenToWorld(e.x-t.left,e.y-t.top))}',
    'pasteInkAtScreen(e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!this.router?.sampleAt)return 0;this.router.refreshRect?.();let t=this.router.sampleAt({clientX:e.x,clientY:e.y,pointerType:"pen",pressure:0,timeStamp:0,tiltX:0,tiltY:0});return!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)?0:this.pasteInkHere(this.camera.screenToWorld(t.x,t.y))}',
    "upgrade Markdown paste point to lasso router",
  );
  main = replaceIfPresent(
    main,
    'let t=Za(e,I.fontRefPx(e));if(t.length===0)return 0;i&&translateStrokesToPoint(t,i),I.applyAdd(e,t),',
    'let t=Za(e,I.fontRefPx(e));if(t.length===0)return 0;if(i&&!translateStrokesToPoint(t,i))return 0;I.applyAdd(e,t),',
    "abort invalid Markdown paste placement",
  );
  main = replaceIfPresent(
    main,
    'let s=n.pages.map(o=>({pageNumber:o.pageNumber,leftPx:o.leftPx,topPx:o.topPx,widthPx:o.widthPx,heightPx:o.heightPx})),o=this.toContent(e,r),a=mw(s,o.x,o.y);',
    'let s=n.pages.map(o=>({pageNumber:o.pageNumber,leftPx:o.leftPx,topPx:o.topPx,widthPx:o.widthPx,heightPx:o.heightPx})),f=r.getBoundingClientRect(),v={x:e.x-f.left,y:e.y-f.top},o=this.toContent(v,r),a=mw(s,o.x,o.y);',
    "align PDF paste point with scroller viewport",
  );
  main = replaceIfPresent(
    main,
    'let l=this.pagePoint(a,n.scaleFactor,e,r);',
    'let l=this.pagePoint(a,n.scaleFactor,v,r);',
    "use local PDF paste point",
  );
  main = replaceIfPresent(
    main,
    'translateStrokesToPoint(c,l);if(!this.emit({type:"add",path:t,strokes:c}))return;',
    'if(!translateStrokesToPoint(c,l)||!this.emit({type:"add",path:t,strokes:c}))return;',
    "abort invalid PDF paste placement",
  );
  for (const marker of [
    'let n=i.filter(r=>r?.bbox&&Array.isArray(r.points))',
    'pasteInkAtScreen(e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!this.router?.sampleAt)return 0;',
    'f=r.getBoundingClientRect(),v={x:e.x-f.left,y:e.y-f.top}',
    'if(!translateStrokesToPoint(c,l)||!this.emit({type:"add"',
  ]) {
    if (!main.includes(marker)) throw new Error(`Missing final lasso paste placement marker: ${marker}`);
  }
  new vm.Script(main, { filename: mainPath });
  if (!checkOnly && main !== fs.readFileSync(mainPath, "utf8")) fs.writeFileSync(mainPath, main);
  console.log(checkOnly ? "Lasso hold-paste patch is already applied" : "Lasso hold-paste patch already applied");
  process.exit(0);
}

main = replaceOnce(
  main,
  '},{icon:"clipboard-paste",glyph:"V",label:"Lasso: paste",startsGroup:!0,commandId:"handwriting:paste-ink",isEnabled:i=>i.canPasteInk()},{icon:"undo-2"',
  '},{icon:"undo-2"',
  "remove toolbar paste action",
);
main = replaceOnce(
  main,
  'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:paste-ink","handwriting:inline-tool-space"]',
  'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:inline-tool-space"]',
  "remove toolbar paste fold-order entry",
);

main = replaceOnce(
  main,
  'function positionSelectionOverlay(paneRect,selectionRect,popSize,rootRect,corner,gap=8){if(!selectionRect)return null;let e=8,t=paneRect.left+e,n=paneRect.right-e,r=Math.max(t,Math.min(selectionRect.left+(selectionRect.width-popSize.width)/2,n-popSize.width)),s=paneRect.top+e,o=paneRect.bottom-e-popSize.height,a=selectionRect.top-gap-popSize.height,l=selectionRect.bottom+gap,c=a>=s?"above":l<=o?"below":selectionRect.top-s>=o-selectionRect.bottom?"above":"below",h=c==="above"?a:l;return{left:r-rootRect.left,top:Math.max(s,Math.min(h,o))-rootRect.top,side:c}}',
  'function positionSelectionOverlay(paneRect,selectionRect,popSize,rootRect,corner,gap=8){if(!selectionRect)return null;let e=8,t=paneRect.left+e,n=paneRect.right-e,r=Math.max(t,Math.min(selectionRect.left+(selectionRect.width-popSize.width)/2,n-popSize.width)),s=paneRect.top+e,o=paneRect.bottom-e-popSize.height,a=selectionRect.top-gap-popSize.height,l=selectionRect.bottom+gap,c=a>=s?"above":l<=o?"below":selectionRect.top-s>=o-selectionRect.bottom?"above":"below",h=c==="above"?a:l;return{left:r-rootRect.left,top:Math.max(s,Math.min(h,o))-rootRect.top,side:c}}\nfunction positionPointOverlay(paneRect,point,popSize,rootRect,gap=8){if(!point)return null;let e=8,t=paneRect.left+e,n=paneRect.right-e,r=Math.max(t,Math.min(point.x-popSize.width/2,n-popSize.width)),s=paneRect.top+e,o=paneRect.bottom-e-popSize.height,a=point.y-gap-popSize.height,l=point.y+gap,c=a>=s?"above":l<=o?"below":point.y-s>=o-point.y?"above":"below",h=c==="above"?a:l;return{left:r-rootRect.left,top:Math.max(s,Math.min(h,o))-rootRect.top,side:c}}',
  "add point popup positioning helper",
);

main = replaceOnce(
  main,
  'function or(i,e){for(let t of i.points)t.x*=e,t.y*=e;',
  'function translateStrokesToPoint(i,e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y))return!1;let n=i.filter(r=>r?.bbox&&Array.isArray(r.points));if(n.length!==i.length||n.length===0)return!1;let t=Ua(n.map(r=>r.bbox));if(!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)||!Number.isFinite(t.width)||!Number.isFinite(t.height))return!1;let r=e.x-(t.x+t.width/2),s=e.y-(t.y+t.height/2);for(let o of n)aw(o,r,s);return!0}\nfunction or(i,e){for(let t of i.points)t.x*=e,t.y*=e;',
  "add clipboard placement translation helper",
);

main = replaceOnce(
  main,
  'e.ownerDocument.addEventListener("pointerdown",this.outsideTap,{capture:!0}),e.ownerDocument.addEventListener("keydown",this.escapeKey,{capture:!0})',
  'e.ownerDocument.addEventListener("pointerdown",this.outsideTap,{capture:!0}),e.ownerDocument.addEventListener("pointerdown",this.pasteHoldDown,{capture:!0}),e.ownerDocument.addEventListener("keydown",this.escapeKey,{capture:!0})',
  "listen for lasso paste hold",
);
main = replaceOnce(
  main,
  'e.ownerDocument.addEventListener("pointercancel",this.endDrag,{capture:!0}),e.ownerDocument.addEventListener("click",this.traceClick,{capture:!0})',
  'e.ownerDocument.addEventListener("pointercancel",this.endDrag,{capture:!0}),e.ownerDocument.addEventListener("pointermove",this.pasteHoldMove,{capture:!0}),e.ownerDocument.addEventListener("pointerup",this.pasteHoldEnd,{capture:!0}),e.ownerDocument.addEventListener("pointercancel",this.pasteHoldEnd,{capture:!0}),e.ownerDocument.addEventListener("click",this.traceClick,{capture:!0})',
  "listen for lasso paste hold cancellation",
);

main = replaceOnce(
  main,
  'this.selectionStyleAction.addEventListener("click",d=>{d.preventDefault(),this.openSelectionStyle()}),this.grip=',
  'this.selectionStyleAction.addEventListener("click",d=>{d.preventDefault(),this.openSelectionStyle()}),this.pasteActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-paste-action-pop"}),this.pasteActionButton=this.pasteActionPop.createEl("button",{cls:"handwriting-paste-action",attr:{"aria-label":"Paste copied handwriting",title:"Paste copied handwriting",type:"button"}}),(0,Yt.setIcon)(this.pasteActionButton,"clipboard-paste"),this.pasteActionButton.querySelector("svg")||this.pasteActionButton.setText("V"),this.pasteActionButton.addEventListener("pointerdown",d=>d.preventDefault()),this.pasteActionButton.addEventListener("click",d=>{d.preventDefault();let u=this.pasteActionPoint;this.closePasteAction(),u&&this.host.pasteInkAtScreen?.(u)}),this.grip=',
  "create contextual paste button",
);

main = replaceOnce(
  main,
  'selectionActionPop;selectionOverlayRoot;selectionOverlayPop=null;selectionOverlayOriginalParent=null;selectionOverlayOriginalNext=null;selectionActionButtons={};selectionActionCommands=[];selectionStyleAction;selectionActionOpen=!1;selectionStyleMode=!1;',
  'selectionActionPop;selectionOverlayRoot;selectionOverlayPop=null;selectionOverlayOriginalParent=null;selectionOverlayOriginalNext=null;selectionActionButtons={};selectionActionCommands=[];selectionStyleAction;pasteActionPop;pasteActionButton;pasteActionOpen=!1;pasteActionPoint=null;pasteHold=null;selectionActionOpen=!1;selectionStyleMode=!1;',
  "add paste popup state",
);
main = replaceOnce(
  main,
  'hasOpenPop(){return this.openInkSlider!==null||this.eraserPopOpen()||this.selectionActionOpen}',
  'hasOpenPop(){return this.openInkSlider!==null||this.eraserPopOpen()||this.selectionActionOpen||this.pasteActionOpen}',
  "include paste popup in open state",
);

main = replaceOnce(
  main,
  'outsideTap=e=>{let t=e.target;t&&(this.el.contains(t)||this.pill.contains(t)||this.selectionOverlayRoot?.contains(t)||(this.isPreview||this.setMoreOpen(!1),this.closeInkSliders(!0)))};traceClick=',
  'outsideTap=e=>{let t=e.target;t&&(this.el.contains(t)||this.pill.contains(t)||this.selectionOverlayRoot?.contains(t)||(this.isPreview||this.setMoreOpen(!1),this.closeInkSliders(!0)))};pasteHoldDown=e=>{if(!e||e.pointerType!=="pen"||(e.button??0)!==0||e.isPrimary===!1||typeof this.host.lassoOn!=="function"||!this.host.lassoOn()||!this.pane.contains(e.target)||this.el.contains(e.target)||this.pill.contains(e.target)||this.selectionOverlayRoot?.contains(e.target))return;e.preventDefault(),this.cancelPasteHold(),this.closePasteAction();let t={pointerId:e.pointerId,x:e.clientX,y:e.clientY,moved:!1,shown:!1,timer:null};this.pasteHold=t,this.host.canPasteInk?.()&&(t.timer=(this.el.ownerDocument.defaultView??window).setTimeout(()=>{this.pasteHold===t&&!t.moved&&(t.shown=!0,this.openPasteAt({x:t.x,y:t.y}))},500))};pasteHoldMove=e=>{let t=this.pasteHold;if(!t||e.pointerId!==t.pointerId)return;Math.hypot(e.clientX-t.x,e.clientY-t.y)>8&&(this.cancelPasteHold(),this.closePasteAction())};pasteHoldEnd=e=>{let t=this.pasteHold;if(!t||e.pointerId!==t.pointerId)return;let n=t.shown;this.cancelPasteHold(),n||this.closePasteAction()};cancelPasteHold(){let e=this.pasteHold;e&&(e.timer!==null&&(this.el.ownerDocument.defaultView??window).clearTimeout(e.timer),this.pasteHold=null)}closePasteAction(){let e=this.pasteActionOpen||this.pasteActionPoint!==null;return this.pasteActionOpen=!1,this.pasteActionPoint=null,this.pasteActionPop?.removeClass("is-showing"),e}openPasteAt(e){if(!e||typeof this.host.lassoOn!=="function"||!this.host.lassoOn()||!this.host.canPasteInk?.())return;this.selectionStyleMode&&this.host.finishSelectionStyle?.(!1),this.selectionStyleMode=!1,this.selectionStyleTool=null,this.selectionActionOpen=!1,this.restoreSelectionOverlayPop(),this.pasteActionPoint={x:e.x,y:e.y},this.pasteActionOpen=!0,this.pasteActionPop?.addClass("is-showing"),this.refresh()};traceClick=',
  "add Apple Pencil hold state machine",
);

main = replaceOnce(
  main,
  'closeInkSliders(e=!0){let t=this.hasOpenPop()||this.selectionStyleMode||this.selectionActionOpen;if(!t)return!1;this.selectionStyleMode&&this.host.finishSelectionStyle?.(e),this.selectionStyleMode=!1,this.selectionStyleTool=null,this.selectionActionOpen=!1,this.openInkSlider=null,this.eraserPopClosed=!0,this.cancelSliderClose(),this.restoreSelectionOverlayPop(),this.refresh(),!0}',
  'closeInkSliders(e=!0){let t=this.hasOpenPop()||this.selectionStyleMode||this.selectionActionOpen;if(!t)return!1;this.selectionStyleMode&&this.host.finishSelectionStyle?.(e),this.selectionStyleMode=!1,this.selectionStyleTool=null,this.selectionActionOpen=!1,this.openInkSlider=null,this.eraserPopClosed=!0,this.cancelSliderClose(),this.cancelPasteHold(),this.closePasteAction(),this.restoreSelectionOverlayPop(),this.refresh(),!0}',
  "dismiss paste popup with other popovers",
);

main = replaceOnce(
  main,
  'refresh(){this.refreshActiveStates(),this.refreshQueued||(',
  'refresh(){((typeof this.host.lassoOn==="function"&&!this.host.lassoOn())||(this.pasteActionOpen&&typeof this.host.canPasteInk==="function"&&!this.host.canPasteInk()))&&(this.cancelPasteHold(),this.closePasteAction()),this.refreshActiveStates(),this.refreshQueued||(',
  "dismiss paste popup when lasso or clipboard is unavailable",
);

main = replaceOnce(
  main,
  'positionSelectionOverlay(){let e=this.selectionStyleMode?this.selectionOverlayPop:this.selectionActionOpen?this.selectionActionPop:null;if(!e||!this.selectionOverlayRoot)return;let t=positionSelectionOverlay(this.pane.getBoundingClientRect(),this.host.selectionOverlayRect?.(),{width:e.offsetWidth,height:e.offsetHeight},this.selectionOverlayRoot.getBoundingClientRect(),this.corner);if(!t)return;e.setCssStyles({left:`${t.left}px`,top:`${t.top}px`,right:"auto",bottom:"auto",marginTop:"0px",marginBottom:"0px"}),e.toggleClass("is-overlay-above",t.side==="above"),e.toggleClass("is-overlay-below",t.side==="below")}selectionOverlayIsOpen(){return this.selectionActionOpen||this.selectionStyleMode}',
  'positionSelectionOverlay(){let e=this.selectionStyleMode?this.selectionOverlayPop:this.selectionActionOpen?this.selectionActionPop:null;if(!e||!this.selectionOverlayRoot)return;let t=positionSelectionOverlay(this.pane.getBoundingClientRect(),this.host.selectionOverlayRect?.(),{width:e.offsetWidth,height:e.offsetHeight},this.selectionOverlayRoot.getBoundingClientRect(),this.corner);if(!t)return;e.setCssStyles({left:`${t.left}px`,top:`${t.top}px`,right:"auto",bottom:"auto",marginTop:"0px",marginBottom:"0px"}),e.toggleClass("is-overlay-above",t.side==="above"),e.toggleClass("is-overlay-below",t.side==="below")}positionPasteActionOverlay(){let e=this.pasteActionPop;if(!e||!this.selectionOverlayRoot||!this.pasteActionPoint)return;let t=positionPointOverlay(this.pane.getBoundingClientRect(),this.pasteActionPoint,{width:e.offsetWidth,height:e.offsetHeight},this.selectionOverlayRoot.getBoundingClientRect());if(!t)return;e.setCssStyles({left:`${t.left}px`,top:`${t.top}px`,right:"auto",bottom:"auto",marginTop:"0px",marginBottom:"0px"}),e.toggleClass("is-overlay-above",t.side==="above"),e.toggleClass("is-overlay-below",t.side==="below")}selectionOverlayIsOpen(){return this.selectionActionOpen||this.selectionStyleMode||this.pasteActionOpen}',
  "position paste popup near hold point",
);
main = replaceOnce(
  main,
  'this.selectionOverlayOpen=!0,this.paintTransform(),this.positionSelectionOverlay()})}',
  'this.selectionOverlayOpen=!0,this.paintTransform(),this.pasteActionOpen?this.positionPasteActionOverlay():this.positionSelectionOverlay()})}',
  "layout paste popup",
);

main = replaceOnce(
  main,
  'this.cancelPresetHold(),this.cancelTipTimer(),this.cancelDrag(!1),this.endAnchorFlight()',
  'this.cancelPresetHold(),this.cancelTipTimer(),this.cancelPasteHold(),this.closePasteAction(),this.cancelDrag(!1),this.endAnchorFlight()',
  "destroy paste hold state",
);
main = replaceOnce(
  main,
  'this.el.ownerDocument.removeEventListener("pointerdown",this.outsideTap,{capture:!0}),this.el.ownerDocument.removeEventListener("keydown",this.escapeKey,{capture:!0})',
  'this.el.ownerDocument.removeEventListener("pointerdown",this.outsideTap,{capture:!0}),this.el.ownerDocument.removeEventListener("pointerdown",this.pasteHoldDown,{capture:!0}),this.el.ownerDocument.removeEventListener("keydown",this.escapeKey,{capture:!0})',
  "remove paste hold pointerdown listener",
);
main = replaceOnce(
  main,
  'this.el.ownerDocument.removeEventListener("pointercancel",this.endDrag,{capture:!0}),this.el.ownerDocument.removeEventListener("click",this.traceClick,{capture:!0})',
  'this.el.ownerDocument.removeEventListener("pointercancel",this.endDrag,{capture:!0}),this.el.ownerDocument.removeEventListener("pointermove",this.pasteHoldMove,{capture:!0}),this.el.ownerDocument.removeEventListener("pointerup",this.pasteHoldEnd,{capture:!0}),this.el.ownerDocument.removeEventListener("pointercancel",this.pasteHoldEnd,{capture:!0}),this.el.ownerDocument.removeEventListener("click",this.traceClick,{capture:!0})',
  "remove paste hold cancellation listeners",
);

main = replaceOnce(
  main,
  'duplicateSelectedInk(){this.commitLiveDrag();let e=this.copySelectedInk();if(e===0)return{kind:"empty"};let t=this.pasteInkHere();return t===e?{kind:"duplicated",count:t}:{kind:"unmatched",count:e}}pasteInkHere(){',
  'duplicateSelectedInk(){this.commitLiveDrag();let e=this.copySelectedInk();if(e===0)return{kind:"empty"};let t=this.pasteInkHere();return t===e?{kind:"duplicated",count:t}:{kind:"unmatched",count:e}}pasteInkAtScreen(e){if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!this.router?.sampleAt)return 0;this.router.refreshRect?.();let t=this.router.sampleAt({clientX:e.x,clientY:e.y,pointerType:"pen",pressure:0,timeStamp:0,tiltX:0,tiltY:0});return!t||!Number.isFinite(t.x)||!Number.isFinite(t.y)?0:this.pasteInkHere(this.camera.screenToWorld(t.x,t.y))}pasteInkHere(i=null){',
  "add Markdown paste-at-point entry point",
);
main = replaceOnce(
  main,
  'let t=Za(e,I.fontRefPx(e));if(t.length===0)return 0;I.applyAdd(e,t),',
  'let t=Za(e,I.fontRefPx(e));if(t.length===0)return 0;i&&translateStrokesToPoint(t,i),I.applyAdd(e,t),',
  "translate Markdown paste to hold point",
);

main = replaceOnce(
  main,
  'cutSelection(){let e=this.copyToClipboard();return e>0&&this.deleteSelection(),this.refreshStrip(),e}pasteFromClipboard(){',
  'cutSelection(){let e=this.copyToClipboard();return e>0&&this.deleteSelection(),this.refreshStrip(),e}pasteFromClipboardAtScreen(e){let t=this.documentId();if(!t){this.notifyUnidentified();return}if(yn()===0)return;let n=this.probe(),r=n?.scroller;if(!n||n.scaleFactor===null||!r)return;let s=n.pages.map(o=>({pageNumber:o.pageNumber,leftPx:o.leftPx,topPx:o.topPx,widthPx:o.widthPx,heightPx:o.heightPx})),o=this.toContent(e,r),a=mw(s,o.x,o.y);if(!a){this.notify("Handwriting: hold on a PDF page to paste ink.");return}let l=this.pagePoint(a,n.scaleFactor,e,r);if(!l)return;let c=Za(t);if(c.some(h=>h.page===void 0)){this.notify("Handwriting: that ink was copied from a note - paste it on a note.");return}let h=n.pages.length,d=Math.max(...c.map(u=>u.page));if(h>0&&d>h){this.notify(`Handwriting: that ink is on page ${d}, and this PDF has ${h} - nothing was pasted.`);return}translateStrokesToPoint(c,l);if(!this.emit({type:"add",path:t,strokes:c}))return;this.selected=c.map(u=>u.id),this.selectionPage=a.pageNumber,this.refresh();let m=c.length;this.notify(m===1?"Handwriting: pasted 1 stroke":`Handwriting: pasted ${m} strokes`)}pasteFromClipboard(){',
  "add PDF paste-at-point entry point",
);

main = replaceOnce(
  main,
  'canPasteInk:()=>yn()>0,recordingOn:()=>M()',
  'canPasteInk:()=>yn()>0,pasteInkAtScreen:e=>this.pasteInkAtScreen(e),recordingOn:()=>M()',
  "connect Markdown paste popup action",
);
main = replaceOnce(
  main,
  'canPasteInk:()=>yn()>0&&this.documentId()!==null,hasInkSelection:()=>this.hasSelection',
  'canPasteInk:()=>yn()>0&&this.documentId()!==null,pasteInkAtScreen:e=>this.pasteFromClipboardAtScreen(e),hasInkSelection:()=>this.hasSelection',
  "connect PDF paste popup action",
);

for (const marker of [
  'icon:"clipboard-paste",glyph:"V",label:"Lasso: paste",startsGroup:!0,commandId:"handwriting:paste-ink"',
  'ir=["editor:redo","handwriting:inline-tool-pan",ai,"handwriting:paste-ink","handwriting:inline-tool-space"]',
]) {
  if (main.includes(marker)) throw new Error(`Legacy toolbar paste marker remains: ${marker}`);
}
for (const marker of [
  'pasteActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-paste-action-pop"})',
  'pasteHoldDown=e=>',
  'positionPointOverlay(',
  'translateStrokesToPoint(',
  'pasteFromClipboardAtScreen(e)',
]) {
  if (!main.includes(marker)) throw new Error(`Missing lasso hold paste marker: ${marker}`);
}

new vm.Script(main, { filename: mainPath });

if (!checkOnly && main !== fs.readFileSync(mainPath, "utf8")) {
  fs.writeFileSync(mainPath, main);
  console.log("Moved lasso paste to the Apple Pencil hold popup");
}
