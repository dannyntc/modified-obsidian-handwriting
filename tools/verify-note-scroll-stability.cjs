const fs = require("node:fs");
const vm = require("node:vm");

const sourcePath = "tools/note-scroll-stability-source.js";
if (!fs.existsSync(sourcePath)) {
  throw new Error("note scroll stability source is missing");
}

const source = fs.readFileSync(sourcePath, "utf8");
const context = { Number, Math };
vm.runInNewContext(
  `${source}\nthis.HandwritingNoteScrollStability=HandwritingNoteScrollStability;`,
  context,
  { filename: sourcePath },
);

const Stability = context.HandwritingNoteScrollStability;
if (!Stability) throw new Error("note scroll stability helper did not load");

if (!Stability.isTransientIdentityGap({
  path: null,
  lastPath: "notes/today.md",
  file: null,
  ownsRoot: true,
})) {
  throw new Error("a transient missing-file editor update was not recognized");
}

for (const state of [
  { path: "notes/today.md", lastPath: "notes/today.md", file: {}, ownsRoot: true },
  { path: "notes/other.md", lastPath: "notes/today.md", file: {}, ownsRoot: true },
  { path: null, lastPath: "notes/today.md", file: null, ownsRoot: false },
  { path: null, lastPath: null, file: null, ownsRoot: true },
]) {
  if (Stability.isTransientIdentityGap(state)) {
    throw new Error(`false positive transient identity gap: ${JSON.stringify(state)}`);
  }
}

const scrollDOM = { clientHeight: 800, scrollLeft: 123, scrollTop: 456 };
const snapshot = Stability.capture("notes/today.md", scrollDOM, 1.5);
if (!snapshot || snapshot.zoom !== 1.5 || snapshot.left !== 123 || snapshot.top !== 456) {
  throw new Error("finite note viewport was not captured");
}

if (Stability.capture("notes/today.md", { clientHeight: 0, scrollLeft: 1, scrollTop: 2 }, 1.5) !== null) {
  throw new Error("zero-height viewport should not be persisted");
}

const main = fs.readFileSync("main.js", "utf8");
const checks = [
  ["helper is bundled", main.includes("HandwritingNoteScrollStability")],
  ["identity gap is guarded", main.includes("isTransientIdentityGap")],
  ["camera save uses stable capture", main.includes("HandwritingNoteScrollStability.capture")],
  ["latest scroll sample is retained", main.includes("lastNoteScroll") && main.includes("viewport:m")],
  ["explicit note switch reset remains available", main.includes("this.view.scrollDOM.scrollTop=0")],
  ["temporary identity guard precedes note reset", (() => {
    const updateStart = main.indexOf("updateInner(e){");
    const updateEnd = main.indexOf("destroy(){", updateStart);
    if (updateStart < 0 || updateEnd < 0) return false;
    const update = main.slice(updateStart, updateEnd);
    const guard = update.indexOf("HandwritingNoteScrollStability.isTransientIdentityGap");
    const reset = update.indexOf("this.view.scrollDOM.scrollTop=0");
    return guard >= 0 && reset > guard;
  })()],
  ["invalid-geometry camera guard was removed", !main.includes("this.pinchPreview||this.scaleGeometryValid===!1)return;let t=this.view.scrollDOM")],
];
const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
if (failures.length) throw new Error(`bundle integration is incomplete: ${failures.join(", ")}`);

console.log("PASS: note scroll stability invariants");
