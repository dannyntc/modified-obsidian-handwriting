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

if (main.includes('selectionActionCommands=["cut","copy","duplicate","delete"]')) {
  const pdfJitterBefore = 'if(this.dragFrom){if(this.selected.length===0)return;this.selectionTap&&!this.selectionTap.moved&&Math.hypot(s.x-this.selectionTap.x,s.y-this.selectionTap.y)>=8&&(this.selectionTap.moved=!0);let o=s.x-this.dragFrom.x,a=s.y-this.dragFrom.y;';
  const pdfJitterAfter = 'if(this.dragFrom){if(this.selected.length===0)return;if(this.selectionTap&&!this.selectionTap.moved){if(Math.hypot(s.x-this.selectionTap.x,s.y-this.selectionTap.y)<8)return;this.selectionTap.moved=!0}let o=s.x-this.dragFrom.x,a=s.y-this.dragFrom.y;';
  if (main.includes(pdfJitterBefore)) {
    if (checkOnly) throw new Error("Missing PDF stationary jitter guard");
    main = main.replace(pdfJitterBefore, pdfJitterAfter);
    fs.writeFileSync(mainPath, main);
  }
  ensureMarker(main, 'handwriting:duplicate-selected-ink', "duplicate action command");
  ensureMarker(main, 'if(this.selectionTap&&!this.selectionTap.moved){if(Math.hypot', "PDF stationary jitter guard");
  ensureMarker(styles, ".handwriting-selection-action.is-hidden", "selection action visibility rule");
  new vm.Script(main, { filename: mainPath });
  console.log(checkOnly ? "" : "Selection actions already present");
  process.exit(0);
}

main = replaceOnce(
  main,
  'this.selectionActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-selection-action-pop handwriting-selection-overlay-pop"}),this.selectionStyleAction=this.selectionActionPop.createEl("button",{cls:"handwriting-selection-action",text:"Style",attr:{"aria-label":"Style selected handwriting",type:"button"}}),this.selectionStyleAction.addEventListener("pointerdown",d=>d.preventDefault()),this.selectionStyleAction.addEventListener("click",d=>{d.preventDefault(),this.openSelectionStyle()}),this.grip=',
  'this.selectionActionPop=this.selectionOverlayRoot.createDiv({cls:"handwriting-selection-action-pop handwriting-selection-overlay-pop"}),this.selectionActionCommands=["cut","copy","duplicate","delete"].map(e=>({name:e,commandId:"handwriting:"+e+"-selected-ink",label:e[0].toUpperCase()+e.slice(1)})),this.selectionActionButtons={},this.selectionActionCommands.forEach(e=>{let t=this.selectionActionPop.createEl("button",{cls:"handwriting-selection-action handwriting-selection-action-"+e.name,text:e.label,attr:{"aria-label":e.label+" selected handwriting",type:"button"}});t.addEventListener("pointerdown",n=>n.preventDefault()),t.addEventListener("click",n=>{n.preventDefault(),this.host.exec(e.commandId),this.closeSelectionActions()}),this.selectionActionButtons[e.commandId]=t}),this.selectionStyleAction=this.selectionActionPop.createEl("button",{cls:"handwriting-selection-action",text:"Style",attr:{"aria-label":"Style selected handwriting",type:"button"}}),this.selectionStyleAction.addEventListener("pointerdown",d=>d.preventDefault()),this.selectionStyleAction.addEventListener("click",d=>{d.preventDefault(),this.openSelectionStyle()}),this.grip=',
  "selection action buttons",
);

main = replaceOnce(
  main,
  'selectionActionPop;selectionOverlayRoot;selectionOverlayPop=null;selectionOverlayOriginalParent=null;selectionOverlayOriginalNext=null;selectionStyleAction;selectionActionOpen=!1;',
  'selectionActionPop;selectionOverlayRoot;selectionOverlayPop=null;selectionOverlayOriginalParent=null;selectionOverlayOriginalNext=null;selectionActionButtons={};selectionActionCommands=[];selectionStyleAction;selectionActionOpen=!1;',
  "selection action state fields",
);

main = replaceOnce(
  main,
  'this.selectionActionPop.toggleClass("is-showing",this.selectionActionOpen&&this.host.hasInkSelection()),this.refreshSelectionStyleTabs(),this.scheduleSelectionOverlayLayout()',
  'this.selectionActionPop.toggleClass("is-showing",this.selectionActionOpen&&this.host.hasInkSelection()),this.selectionActionCommands.forEach(e=>{let t=this.selectionActionButtons[e.commandId];t&&(t.disabled=!this.host.hasInkSelection())}),this.selectionStyleAction.toggleClass("is-hidden",!(this.host.supportsSelectionStyle?.()??!1)),this.selectionStyleAction.disabled=!(this.host.supportsSelectionStyle?.()??!1)||!this.host.hasInkSelection(),this.refreshSelectionStyleTabs(),this.scheduleSelectionOverlayLayout()',
  "selection action refresh state",
);

main = replaceOnce(
  main,
  'openSelectionActions(){if(!(this.host.supportsSelectionStyle?.()??!1)||!this.host.hasInkSelection())return;',
  'openSelectionActions(){if(!this.host.hasInkSelection())return;',
  "selection action capability guard",
);

main = replaceOnce(
  main,
  'function tc(i){return i.kind==="cut"?`Handwriting: cut ${i.count} stroke(s)`:i.kind==="empty"?"Handwriting: lasso some ink first":`Handwriting: copied ${i.count} stroke(s) but could not remove them - the lasso has been kept`}',
  'function tc(i){return i.kind==="cut"?`Handwriting: cut ${i.count} stroke(s)`:i.kind==="empty"?"Handwriting: lasso some ink first":`Handwriting: copied ${i.count} stroke(s) but could not remove them - the lasso has been kept`}function dc(i){return i.kind==="duplicated"?`Handwriting: duplicated ${i.count} stroke(s)`:i.kind==="empty"?"Handwriting: lasso some ink first":"Handwriting: could not duplicate the selected ink"}',
  "duplicate notice helper",
);

main = replaceOnce(
  main,
  'else if(s==="handwriting:cut-selected-ink"){let o=this.cutSelectedInk();(V()||!nc(o))&&new W.Notice(tc(o))}else Si(s)||r.executeCommandById(s)',
  'else if(s==="handwriting:cut-selected-ink"){let o=this.cutSelectedInk();(V()||!nc(o))&&new W.Notice(tc(o))}else if(s==="handwriting:duplicate-selected-ink"){let o=this.duplicateSelectedInk();(V()||o.kind!=="duplicated")&&new W.Notice(dc(o))}else Si(s)||r.executeCommandById(s)',
  "note duplicate command route",
);

main = replaceOnce(
  main,
  'cutSelectedInk(){let e=this.copySelectedInk();return e===0?{kind:"empty"}:this.deleteSelectedInk().kind==="deleted"?{kind:"cut",count:e}:{kind:"unmatched",count:e}}pasteInkHere(){',
  'cutSelectedInk(){let e=this.copySelectedInk();return e===0?{kind:"empty"}:this.deleteSelectedInk().kind==="deleted"?{kind:"cut",count:e}:{kind:"unmatched",count:e}}duplicateSelectedInk(){this.commitLiveDrag();let e=this.copySelectedInk();if(e===0)return{kind:"empty"};let t=this.pasteInkHere();return t===e?{kind:"duplicated",count:t}:{kind:"unmatched",count:e}}pasteInkHere(){',
  "note duplicate operation",
);

main = replaceOnce(
  main,
  'dragFrom=null;dragTotal={dx:0,dy:0};editFrame=null;editPaint=null;',
  'dragFrom=null;dragTotal={dx:0,dy:0};selectionTap=null;editFrame=null;editPaint=null;',
  "PDF selection tap state field",
);

main = replaceOnce(
  main,
  'this.editTarget=null,this.editDelta={dx:0,dy:0},this.builder=null,this.frame=null,this.wetFrom=null,this.wetBegun=!1,this.erasing=!1,this.eraseFrom=null,this.dragFrom=null,this.dragTotal={dx:0,dy:0},this.strokePageNumber=0,',
  'this.editTarget=null,this.editDelta={dx:0,dy:0},this.builder=null,this.frame=null,this.wetFrom=null,this.wetBegun=!1,this.erasing=!1,this.eraseFrom=null,this.dragFrom=null,this.dragTotal={dx:0,dy:0},this.selectionTap=null,this.strokePageNumber=0,',
  "PDF selection tap reset",
);

main = replaceOnce(
  main,
  'if(this.showLassoCursor(n),this.selectionGrabbed(e.pageNumber,s,t)){this.dragFrom={x:s.x,y:s.y},this.dragTotal={dx:0,dy:0};return}',
  'if(this.showLassoCursor(n),this.selectionGrabbed(e.pageNumber,s,t)){this.selectionTap={x:s.x,y:s.y,moved:!1},this.dragFrom={x:s.x,y:s.y},this.dragTotal={dx:0,dy:0};return}',
  "PDF stationary tap entry",
);

main = replaceOnce(
  main,
  'if(this.dragFrom){if(this.selected.length===0)return;let o=s.x-this.dragFrom.x,a=s.y-this.dragFrom.y;this.dragFrom={x:s.x,y:s.y},',
  'if(this.dragFrom){if(this.selected.length===0)return;this.selectionTap&&!this.selectionTap.moved&&Math.hypot(s.x-this.selectionTap.x,s.y-this.selectionTap.y)>=8&&(this.selectionTap.moved=!0);let o=s.x-this.dragFrom.x,a=s.y-this.dragFrom.y;this.dragFrom={x:s.x,y:s.y},',
  "PDF stationary tap threshold",
);

main = replaceOnce(
  main,
  'this.dragFrom){this.hideLassoCursor(),this.dragFrom=null;let{dx:u,dy:p}=this.dragTotal;o&&t?.path===o&&(u!==0||p!==0)&&t.strokeIds.length>0&&this.recordOp({type:"move",path:o,strokeIds:t.strokeIds,dx:u,dy:p}),this.persistLive();let f=this.frameBox(s);f&&this.drawLasso(f);return}',
  'this.dragFrom){this.hideLassoCursor(),this.dragFrom=null;let{dx:u,dy:p}=this.dragTotal,c=this.selectionTap&&!this.selectionTap.moved&&this.selected.length>0;this.selectionTap=null;o&&t?.path===o&&(u!==0||p!==0)&&t.strokeIds.length>0&&this.recordOp({type:"move",path:o,strokeIds:t.strokeIds,dx:u,dy:p}),this.persistLive();let f=this.frameBox(s);f&&this.drawLasso(f),c&&this.tools?.openSelectionActions();return}',
  "PDF stationary tap action",
);

main = replaceOnce(
  main,
  'if(e==="handwriting:cut-selected-ink"){this.cutSelectionCommand();return}if(e==="handwriting:paste-ink")',
  'if(e==="handwriting:cut-selected-ink"){this.cutSelectionCommand();return}if(e==="handwriting:duplicate-selected-ink"){this.duplicateSelectionCommand();return}if(e==="handwriting:paste-ink")',
  "PDF duplicate command route",
);

main = replaceOnce(
  main,
  'cutSelectionCommand(){if(!this.identified){this.notifyUnidentified();return}let e=this.cutSelection();this.notify(e>0?`Handwriting: cut ${e} stroke(s)`:"Handwriting: lasso some ink first")}get identified',
  'cutSelectionCommand(){if(!this.identified){this.notifyUnidentified();return}let e=this.cutSelection();this.notify(e>0?`Handwriting: cut ${e} stroke(s)`:"Handwriting: lasso some ink first")}duplicateSelectionCommand(){if(!this.identified){this.notifyUnidentified();return}let e=this.documentId(),t=this.copyToClipboard();if(t===0){this.notify("Handwriting: lasso some ink first");return}let n=Za(e);if(n.length===0||!this.emit({type:"add",path:e,strokes:n})){this.notify("Handwriting: could not duplicate the selected ink");return}this.selected=n.map(r=>r.id),this.refresh(),this.notify(`Handwriting: duplicated ${n.length} stroke(s)`)}get identified',
  "PDF duplicate operation",
);

styles = replaceOnce(
  styles,
  '\ttouch-action: manipulation;\n}\n\n.handwriting-selection-action-pop.is-showing',
  '\ttouch-action: manipulation;\n\tmax-height: min(60vh, 260px);\n\toverflow-y: auto;\n}\n\n.handwriting-selection-action-pop.is-showing',
  "selection action popup bounds",
);

styles = replaceOnce(
  styles,
  '.handwriting-selection-action-pop.is-showing {\n\tdisplay: flex;\n}\n',
  '.handwriting-selection-action-pop.is-showing {\n\tdisplay: flex;\n}\n\n.handwriting-selection-action.is-hidden {\n\tdisplay: none;\n}\n',
  "selection Style visibility rule",
);

for (const marker of [
  'handwriting-selection-action-"+e.name',
  'handwriting:duplicate-selected-ink',
  'duplicateSelectedInk()',
  'duplicateSelectionCommand()',
  'this.tools?.openSelectionActions()',
]) ensureMarker(main, marker, "final selection action marker");
ensureMarker(styles, ".handwriting-selection-action.is-hidden", "final selection action style");

new vm.Script(main, { filename: mainPath });

if (!checkOnly) {
  fs.writeFileSync(mainPath, main);
  fs.writeFileSync(stylesPath, styles);
  console.log("Updated main.js and styles.css with lasso selection actions");
}
