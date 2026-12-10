const fs = require("node:fs");
const vm = require("node:vm");

const bundlePath = "main.js";
const sourcePath = "tools/performance-recorder-source.js";
const source = fs.readFileSync(sourcePath, "utf8").trim();
let bundle = fs.readFileSync(bundlePath, "utf8");

const marker = "/* BEGIN HANDWRITING PERFORMANCE RECORDER */";
const endMarker = "/* END HANDWRITING PERFORMANCE RECORDER */";
const begin = bundle.indexOf(marker);
const end = bundle.indexOf(endMarker);
if ((begin >= 0) !== (end >= 0)) throw new Error("performance recorder bundle markers are unbalanced");
if (begin >= 0) {
  const after = end + endMarker.length;
  bundle = `${bundle.slice(0, begin)}${marker}\n${source}\n${endMarker}${bundle.slice(after)}`;
} else {
  const anchor = "var Bc=class extends S.Plugin{";
  const count = bundle.split(anchor).length - 1;
  if (count !== 1) throw new Error(`performance recorder insertion anchor: expected 1 match, found ${count}`);
  bundle = bundle.replace(anchor, `${marker}\n${source}\n${endMarker}\n${anchor}`);
}

const replaceOnce = (before, after, label) => {
  if (bundle.includes(after)) return;
  const count = bundle.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  bundle = bundle.replace(before, after);
};

if (bundle.includes('HandwritingPerformanceRecorder.sync("save-serialize"') && bundle.includes('HandwritingPerformanceRecorder.sync("save-hash"')) {
  // The serialization and hash calls are already present in an instrumented save body.
} else {
replaceOnce(
  'let u=this.tmpFor(h),p=await this.reconcileInProcess(t,n,r,h),f=ce(p),v=U(f);',
  'let u=this.tmpFor(h),p=await this.reconcileInProcess(t,n,r,h),f=HandwritingPerformanceRecorder.sync("save-serialize",()=>ce(p),{operation:"serialize-sidecar"}),v=HandwritingPerformanceRecorder.sync("save-hash",()=>U(f),{operation:"hash-sidecar"});',
  "save serialization and hashing spans",
);
}

const writeStart = bundle.indexOf("async writeNowInFlight");
const writeEnd = bundle.indexOf("async absorbProvisional", writeStart);
if (writeStart < 0 || writeEnd < 0) throw new Error("save I/O instrumentation boundaries are missing");
let writeBody = bundle.slice(writeStart, writeEnd);
const replaceWrite = (before, after, label) => {
  if (writeBody.includes(after)) return;
  const count = writeBody.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  writeBody = writeBody.replace(before, after);
};
const replaceWriteAll = (before, after, label) => {
  if (writeBody.includes(after)) return;
  const count = writeBody.split(before).length - 1;
  if (count < 1) throw new Error(`${label}: expected at least one match, found ${count}`);
  writeBody = writeBody.split(before).join(after);
};
replaceWrite(
  'async writeNowInFlight(e,t,n,r,s,o){let a=this.app.vault.adapter,',
  'async writeNowInFlight(e,t,n,r,s,o){let wait=(operation,name)=>HandwritingPerformanceRecorder.async("save-file-io",operation,{operation:name}),a=this.app.vault.adapter,',
  "save I/O span helper",
);
replaceWrite('await this.resolveFor(t)', 'await wait(()=>this.resolveFor(t),"resolve-sidecar")', "resolve sidecar I/O");
replaceWrite('await he(a,ve(h))', 'await wait(()=>he(a,ve(h)),"ensure-sidecar-folder")', "sidecar folder I/O");
replaceWrite('await this.reconcileInProcess(t,n,r,h)', 'await wait(()=>this.reconcileInProcess(t,n,r,h),"reconcile-sidecar")', "sidecar reconciliation I/O");
replaceWrite('await a.exists(u)', 'await wait(()=>a.exists(u),"check-temp")', "temporary sidecar check");
replaceWrite('await a.stat(u).catch(()=>null)', 'await wait(()=>a.stat(u).catch(()=>null),"stat-temp")', "temporary sidecar stat");
replaceWriteAll('await this.freeConflictPath(h,w?.mtime??0)', 'await wait(()=>this.freeConflictPath(h,w?.mtime??0),"free-conflict-path")', "conflict path I/O");
replaceWrite('await a.rename(u,x)', 'await wait(()=>a.rename(u,x),"rename-temp-conflict")', "temporary conflict rename");
replaceWrite('await a.write(u,f)', 'await wait(()=>a.write(u,f),"write-temp")', "temporary sidecar write");
replaceWrite('await this.absorbProvisional(t,h)', 'await wait(()=>this.absorbProvisional(t,h),"absorb-provisional")', "provisional sidecar I/O");
replaceWriteAll('await a.exists(h)', 'await wait(()=>a.exists(h),"check-existing-sidecar")', "existing sidecar check");
replaceWriteAll('await a.stat(h).catch(()=>null)', 'await wait(()=>a.stat(h).catch(()=>null),"stat-existing-sidecar")', "existing sidecar stat");
replaceWrite('await a.read(x).catch(()=>null)', 'await wait(()=>a.read(x).catch(()=>null),"read-existing-sidecar")', "existing sidecar read");
replaceWrite('await a.remove(x).catch(k=>{console.error("[handwriting] could not remove the replaced sidecar",x,k)})', 'await wait(()=>a.remove(x).catch(k=>{console.error("[handwriting] could not remove the replaced sidecar",x,k)}),"remove-replaced-sidecar")', "replaced sidecar removal");
replaceWrite('await a.rename(u,h)', 'await wait(()=>a.rename(u,h),"rename-temp-sidecar")', "final sidecar rename");
replaceWrite('await a.remove(this.carrierFor(h)).catch(()=>{})', 'await wait(()=>a.remove(this.carrierFor(h)).catch(()=>{}),"remove-carrier")', "carrier removal");
bundle = `${bundle.slice(0, writeStart)}${writeBody}${bundle.slice(writeEnd)}`;

replaceOnce(
  'onPenMove:(c,h)=>we.recordEvent("move",h,0,!1),',
  'onPenMove:(c,h)=>{we.recordEvent("move",h,0,!1),HandwritingPerformanceRecorder.input("move",{samples:h,mode:this.mode,renderer:this.committedSvgRenderer?.getMode?.()??"canvas"})},',
  "move input diagnostics",
);

const recorderSetup = 'await this.loadSettings(),this.performanceRecorder=this.settings.devDiagnostics?new HandwritingPerformanceRecorder({version:this.manifest.version,window,document,getTargetKey:()=>{let e=this.app.workspace.activeLeaf?.view,t=e?.file,n=e?.containerEl;if(!t||t.extension!=="md"||!n)return null;return[...B].find(r=>{if(r.filePath?.()!==t.path)return!1;let s=r.containerEl?.();return!!s&&(s===n||n.contains?.(s))})?.filePath?.()??null},getTargetMeta:()=>{let e=this.app.workspace.activeLeaf?.view,t=e?.file,n=e?.containerEl;if(!t||t.extension!=="md"||!n)return{};let r=[...B].find(s=>{if(s.filePath?.()!==t.path)return!1;let o=s.containerEl?.();return!!o&&(o===n||n.contains?.(o))});if(!r)return{};let s=I.strokes(t.path)??[];return{mode:r.mode,renderer:r.committedSvgRenderer?.getMode?.()??"canvas",strokes:s.length,points:s.reduce((o,a)=>o+(a.points?.length??0),0),viewport:{width:window.innerWidth,height:window.innerHeight,dpr:window.devicePixelRatio}}}}):null,this.performanceRecorder&&(window.__handwritingPerformanceRecorder=this.performanceRecorder,HandwritingPerformanceRecorder.install({controllerClass:Ep,wetClass:rt,storeClass:xl,snapshotClass:HandwritingPortableSnapshots})),this.attachPdfPendingDeletes(),';
const existingSetup = 'await this.loadSettings(),this.attachPdfPendingDeletes(),';
replaceOnce(existingSetup, recorderSetup, "performance recorder setup");

replaceOnce(
  'this.register(()=>{this.svgRecovery?.destroy(),this.swipeBackGuard?.destroy(),document.body.classList.remove("handwriting-installed"),this.portableSnapshots?.destroy()}),',
  'this.register(()=>{this.performanceRecorder?.destroy(),this.svgRecovery?.destroy(),this.swipeBackGuard?.destroy(),document.body.classList.remove("handwriting-installed"),this.portableSnapshots?.destroy()}),',
  "performance recorder cleanup",
);

const diagnosticCommands = 'this.settings.devDiagnostics&&(this.addCommand({id:"start-ink-performance-recording",name:"Diagnostics: start handwriting performance recording",callback:()=>{let m=this.performanceRecorder?.start();new S.Notice(m?.ok?"Handwriting: performance recording started":`Handwriting: performance recording not started (${m?.reason??"unavailable"})`)}}),this.addCommand({id:"stop-ink-performance-recording",name:"Diagnostics: stop handwriting performance recording",callback:()=>{let m=this.performanceRecorder?.stop("manual");m?.ok?new Xn(this.app,"Handwriting performance report",this.performanceRecorder.reportText()).open():new S.Notice("Handwriting: performance recording is not active")}}),this.addCommand({id:"show-ink-performance-report",name:"Diagnostics: show handwriting performance report",callback:()=>{let m=this.performanceRecorder?.reportText();m?new Xn(this.app,"Handwriting performance report",m).open():new S.Notice("Handwriting: no performance report recorded")}})),';
if (!bundle.includes('id:"start-ink-performance-recording"')) {
  replaceOnce(
    'this.settings.devDiagnostics&&(this.addCommand({id:"start-ink-trace"',
    `${diagnosticCommands}this.settings.devDiagnostics&&(this.addCommand({id:"start-ink-trace"`,
    "performance recorder commands",
  );
}

new vm.Script(bundle, { filename: bundlePath });

if (process.argv.includes("--check")) {
  for (const required of [marker, endMarker, "HandwritingPerformanceRecorder", 'id:"start-ink-performance-recording"', 'id:"stop-ink-performance-recording"', 'id:"show-ink-performance-report"', 'HandwritingPerformanceRecorder.async("save-file-io"']) {
    if (!bundle.includes(required)) throw new Error(`performance recorder bundle is missing ${required}`);
  }
  console.log("PASS: performance recorder bundle injection and hooks are valid");
} else {
  fs.writeFileSync(bundlePath, bundle);
  console.log("Updated main.js with bounded handwriting performance recorder");
}
