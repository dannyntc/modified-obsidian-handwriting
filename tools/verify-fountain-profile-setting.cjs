const fs = require("node:fs");

const main = fs.readFileSync("main.js", "utf8");
const required = [
  'penStyle:"fountain",fountainProfile:"v3",fountainDirectionalDefaultMigrated:!1,completedInkRenderer:"svg"',
  'penStyle:e?.penStyle==="classic"?"classic":"fountain",fountainProfile:e?.fountainProfile==="v2"?"v2":"v3",fountainDirectionalDefaultMigrated:e?.fountainDirectionalDefaultMigrated===!0,completedInkRenderer:e?.completedInkRenderer==="canvas"?"canvas":"svg"',
  'j.inkStyle=this.settings.fountainProfile==="v2"?"fountain-v2":"fountain-v3"',
  'j.inkNibAngle=this.settings.fountainProfile==="v2"?void 0:0,j.inkV3Revision=this.settings.fountainProfile==="v2"?void 0:2',
  'async migrateFountainProfileDefaults()',
  'L(this.migrateFountainProfileDefaults(e),"migrate Fountain profile default")',
  'name:"Fountain v3 — Fuller & directional"',
  'control:{type:"dropdown",key:"fountainProfile",options:{v3:"Fountain v3 — Fuller & directional",v2:"Expanded pressure v2"}}',
  'case"fountainProfile":r.fountainProfile=o==="v2"?"v2":"v3",this.plugin.applyRuntimeSettings(),this.rerender();break;',
  'this.activeStyle.inkStyle=HandwritingFountainInk.isFountain(j)&&s==="pen"&&t.pointerType==="pen"?j.inkStyle:void 0',
  'this.strokeStyle.inkStyle=u==="pen"&&!this.mouseStroke&&HandwritingFountainInk.isFountain(j)?j.inkStyle:void 0',
  'inkStyle:e.tool==="pen"&&HandwritingFountainInk.isFountain(j)?j.inkStyle:void 0',
];
for (const fragment of required) {
  if (!main.includes(fragment)) throw new Error(`fountain profile setting is missing: ${fragment}`);
}
if (main.split('name:"Fountain v3 — Fuller & directional"').length - 1 !== 1) {
  throw new Error("fountain profile setting row was duplicated");
}
if (main.split('case"fountainProfile":').length - 1 !== 1) {
  throw new Error("fountain profile setting handler was duplicated");
}
if (main.includes('name:"Pen style"') || main.includes('key:"penStyle"') || main.includes('case"penStyle":')) {
  throw new Error("Classic pen-style controls were not removed");
}

console.log("PASS: fountain profile setting, normalization, UI, and runtime propagation");
