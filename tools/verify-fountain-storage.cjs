const fs = require("node:fs");

const main = fs.readFileSync("main.js", "utf8");
const required = [
  '"inkStyle"',
  't.inkStyle==="fountain-v1"',
  't.inkStyle==="fountain-v2"',
  't.inkStyle==="fountain-v3"',
  'l.inkStyle==="fountain-v1"',
  'l.inkStyle==="fountain-v2"',
  'l.inkStyle==="fountain-v3"',
  'l.inkStyle!==void 0&&l.inkStyle!=="fountain-v1"&&l.inkStyle!=="fountain-v2"&&l.inkStyle!=="fountain-v3"',
  't.inkNibAngle',
  'l.inkNibAngle',
  't.inkV3Revision',
  'l.inkV3Revision',
  't.inkSmoothing==="on"||t.inkSmoothing==="off"',
  'l.inkSmoothing==="on"||l.inkSmoothing==="off"',
  'l.inkSmoothing!==void 0&&l.inkSmoothing!=="on"&&l.inkSmoothing!=="off"',
  'this.builder.pressureSensitivity=this.activeStyle.pressureSensitivity',
  'this.builder.inkSmoothing=this.activeStyle.inkSmoothing',
  'this.builder.inkNibAngle=this.activeStyle.inkNibAngle',
  'this.inkStyle==="fountain-v1"',
  'this.inkStyle==="fountain-v3"',
  'penStyle:"fountain"',
  'e?.penStyle==="classic"?"classic":"fountain"',
];
for (const fragment of required) {
  if (!main.includes(fragment)) throw new Error(`storage/settings integration is missing: ${fragment}`);
}

const serialised = main.slice(main.indexOf("strokes:i.strokes.map"), main.indexOf("function tI()"));
if (!serialised.includes('t.inkStyle==="fountain-v1"?{inkStyle:"fountain-v1"}:t.inkStyle==="fountain-v2"?{inkStyle:"fountain-v2"}:t.inkStyle==="fountain-v3"?{inkStyle:"fountain-v3"}:{}')) {
  throw new Error("sidecar serializer does not emit the fountain style");
}
if (!serialised.includes('Number.isFinite(t.inkNibAngle)?{inkNibAngle:t.inkNibAngle}:{}')) {
  throw new Error("sidecar serializer does not emit the fountain nib angle");
}
if (!serialised.includes('Number.isInteger(t.inkV3Revision)&&t.inkV3Revision>=1?{inkV3Revision:t.inkV3Revision}:{}')) {
  throw new Error("sidecar serializer does not emit the Fountain v3 revision");
}
const parsed = main.slice(main.indexOf("n.strokes.push"), main.indexOf("function sI()"));
if (!parsed.includes('l.inkStyle==="fountain-v1"?{inkStyle:"fountain-v1"}:l.inkStyle==="fountain-v2"?{inkStyle:"fountain-v2"}:l.inkStyle==="fountain-v3"?{inkStyle:"fountain-v3"}:{}')) {
  throw new Error("sidecar parser does not restore the fountain style");
}
if (!parsed.includes('Number.isFinite(l.inkNibAngle)&&l.inkNibAngle>=0&&l.inkNibAngle<180?{inkNibAngle:l.inkNibAngle}:{}')) {
  throw new Error("sidecar parser does not restore the fountain nib angle");
}
if (!parsed.includes('Number.isInteger(l.inkV3Revision)&&l.inkV3Revision>=1?{inkV3Revision:l.inkV3Revision}:{}')) {
  throw new Error("sidecar parser does not restore the Fountain v3 revision");
}
if (!parsed.includes('l.inkStyle!==void 0&&l.inkStyle!=="fountain-v1"&&l.inkStyle!=="fountain-v2"&&l.inkStyle!=="fountain-v3"')) {
  throw new Error("unknown ink styles are not preserved");
}

console.log("PASS: fountain stroke storage and settings metadata");
