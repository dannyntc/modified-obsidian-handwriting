const fs = require("node:fs");
const vm = require("node:vm");

const path = "main.js";
const checkOnly = process.argv.includes("--check");
let bundle = fs.readFileSync(path, "utf8");

function replaceOnce(label, before, after) {
  if (bundle.includes(after)) return;
  const count = bundle.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, found ${count}`);
  if (checkOnly) throw new Error(`Missing ${label}`);
  bundle = bundle.replace(before, after);
}

function replaceAll(label, before, after, expected) {
  if (bundle.includes(after)) return;
  const count = bundle.split(before).length - 1;
  if (count !== expected) throw new Error(`${label}: expected ${expected} matches, found ${count}`);
  if (checkOnly) throw new Error(`Missing ${label}`);
  bundle = bundle.split(before).join(after);
}

replaceOnce(
  "stroke metadata allow-list",
  'fg=new Set(["id","tool","color","width","createdAt","device","widthMode","pts","ptsd","points","page","pressureProfile","pressureSensitivity","inkStyle","inkSmoothing","inkNibAngle","recoveredGeometry"]);',
  'fg=new Set(["id","tool","color","width","createdAt","device","widthMode","pts","ptsd","points","page","pressureProfile","pressureSensitivity","inkStyle","inkSmoothing","inkNibAngle","inkV3Revision","recoveredGeometry"]);',
);
replaceOnce(
  "sidecar v3 style serialization",
  '...t.inkStyle==="fountain-v1"?{inkStyle:"fountain-v1"}:t.inkStyle==="fountain-v2"?{inkStyle:"fountain-v2"}:t.inkStyle==="fountain-v3"?{inkStyle:"fountain-v3"}:{},...Number.isFinite(t.inkNibAngle)?{inkNibAngle:t.inkNibAngle}:{},...t.inkSmoothing==="on"||t.inkSmoothing==="off"?{inkSmoothing:t.inkSmoothing}:{}',
  '...t.inkStyle==="fountain-v1"?{inkStyle:"fountain-v1"}:t.inkStyle==="fountain-v2"?{inkStyle:"fountain-v2"}:t.inkStyle==="fountain-v3"?{inkStyle:"fountain-v3"}:{},...Number.isFinite(t.inkNibAngle)?{inkNibAngle:t.inkNibAngle}:{},...Number.isInteger(t.inkV3Revision)&&t.inkV3Revision>=1?{inkV3Revision:t.inkV3Revision}:{},...t.inkSmoothing==="on"||t.inkSmoothing==="off"?{inkSmoothing:t.inkSmoothing}:{}',
);
replaceOnce(
  "sidecar v3 style parsing",
  '...l.inkStyle==="fountain-v1"?{inkStyle:"fountain-v1"}:l.inkStyle==="fountain-v2"?{inkStyle:"fountain-v2"}:l.inkStyle==="fountain-v3"?{inkStyle:"fountain-v3"}:{},...Number.isFinite(l.inkNibAngle)&&l.inkNibAngle>=0&&l.inkNibAngle<180?{inkNibAngle:l.inkNibAngle}:{},...l.inkSmoothing==="on"||l.inkSmoothing==="off"?{inkSmoothing:l.inkSmoothing}:{}',
  '...l.inkStyle==="fountain-v1"?{inkStyle:"fountain-v1"}:l.inkStyle==="fountain-v2"?{inkStyle:"fountain-v2"}:l.inkStyle==="fountain-v3"?{inkStyle:"fountain-v3"}:{},...Number.isFinite(l.inkNibAngle)&&l.inkNibAngle>=0&&l.inkNibAngle<180?{inkNibAngle:l.inkNibAngle}:{},...Number.isInteger(l.inkV3Revision)&&l.inkV3Revision>=1?{inkV3Revision:l.inkV3Revision}:{},...l.inkSmoothing==="on"||l.inkSmoothing==="off"?{inkSmoothing:l.inkSmoothing}:{}',
);
replaceOnce(
  "unknown v3 style preservation",
  'l.inkStyle!==void 0&&l.inkStyle!=="fountain-v1"&&l.inkStyle!=="fountain-v2"&&(v.inkStyle=l.inkStyle),',
  'l.inkStyle!==void 0&&l.inkStyle!=="fountain-v1"&&l.inkStyle!=="fountain-v2"&&l.inkStyle!=="fountain-v3"&&(v.inkStyle=l.inkStyle),',
);
replaceOnce(
  "builder v3 style serialization",
  '...this.inkStyle==="fountain-v1"||this.inkStyle==="fountain-v2"||this.inkStyle==="fountain-v3"?{inkStyle:this.inkStyle}:{},...Number.isFinite(this.inkNibAngle)?{inkNibAngle:this.inkNibAngle}:{},...this.pressureSensitivity==="on"||this.pressureSensitivity==="off"?{pressureSensitivity:this.pressureSensitivity}:{}',
  '...this.inkStyle==="fountain-v1"||this.inkStyle==="fountain-v2"||this.inkStyle==="fountain-v3"?{inkStyle:this.inkStyle}:{},...Number.isFinite(this.inkNibAngle)?{inkNibAngle:this.inkNibAngle}:{},...Number.isInteger(this.inkV3Revision)&&this.inkV3Revision>=1?{inkV3Revision:this.inkV3Revision}:{},...this.pressureSensitivity==="on"||this.pressureSensitivity==="off"?{pressureSensitivity:this.pressureSensitivity}:{}',
);
replaceOnce(
  "shape v3 style serialization",
  '...i.inkStyle==="fountain-v1"||i.inkStyle==="fountain-v2"||i.inkStyle==="fountain-v3"?{inkStyle:i.inkStyle}:{},...Number.isFinite(i.inkNibAngle)?{inkNibAngle:i.inkNibAngle}:{},...i.pressureSensitivity==="on"||i.pressureSensitivity==="off"?{pressureSensitivity:i.pressureSensitivity}:{}',
  '...i.inkStyle==="fountain-v1"||i.inkStyle==="fountain-v2"||i.inkStyle==="fountain-v3"?{inkStyle:i.inkStyle}:{},...Number.isFinite(i.inkNibAngle)?{inkNibAngle:i.inkNibAngle}:{},...Number.isInteger(i.inkV3Revision)&&i.inkV3Revision>=1?{inkV3Revision:i.inkV3Revision}:{},...i.pressureSensitivity==="on"||i.pressureSensitivity==="off"?{pressureSensitivity:i.pressureSensitivity}:{}',
);
replaceOnce(
  "committed SVG v3 cache revision",
  'stroke?.width, stroke?.color, stroke?.inkStyle, stroke?.inkNibAngle,',
  'stroke?.width, stroke?.color, stroke?.inkStyle, stroke?.inkNibAngle, stroke?.inkV3Revision,',
);

replaceOnce(
  "v3 default profile",
  'penStyle:"fountain",fountainProfile:"v2",completedInkRenderer:"svg",',
  'penStyle:"fountain",fountainProfile:"v3",fountainDirectionalDefaultMigrated:!1,completedInkRenderer:"svg",',
);
replaceOnce(
  "v3 settings parser",
  'pressureSensitivity:oS(e),pressureChoice:oS(e),inkSmoothing:e?.inkSmoothing!==!1,penStyle:e?.penStyle==="classic"?"classic":"fountain",fountainProfile:e?.fountainProfile==="v1"?"v1":"v2",completedInkRenderer:',
  'pressureSensitivity:oS(e),pressureChoice:oS(e),inkSmoothing:e?.inkSmoothing!==!1,penStyle:e?.penStyle==="classic"?"classic":"fountain",fountainProfile:e?.fountainProfile==="v2"?"v2":"v3",fountainDirectionalDefaultMigrated:e?.fountainDirectionalDefaultMigrated===!0,completedInkRenderer:',
);
replaceOnce(
  "v3 runtime profile",
  'j.inkStyle=this.settings.fountainProfile==="v2"?"fountain-v2":"fountain-v3",j.inkNibAngle=0,j.inkV3Revision=2,j.pressureSensitivity=',
  'j.inkStyle=this.settings.fountainProfile==="v2"?"fountain-v2":"fountain-v3",j.inkNibAngle=this.settings.fountainProfile==="v2"?void 0:0,j.inkV3Revision=this.settings.fountainProfile==="v2"?void 0:2,j.pressureSensitivity=',
);
replaceOnce(
  "primary nib angle capture",
  'this.activeStyle.inkStyle=HandwritingFountainInk.isFountain(j)&&s==="pen"&&t.pointerType==="pen"?j.inkStyle:void 0,this.activeStyle.inkNibAngle=j.inkNibAngle,this.activeStyle.pressureSensitivity=',
  'this.activeStyle.inkStyle=HandwritingFountainInk.isFountain(j)&&s==="pen"&&t.pointerType==="pen"?j.inkStyle:void 0,this.activeStyle.inkNibAngle=j.inkNibAngle,this.activeStyle.inkV3Revision=j.inkV3Revision,this.activeStyle.pressureSensitivity=',
);
replaceOnce(
  "PDF nib angle capture",
  'this.strokeStyle.inkStyle=u==="pen"&&!this.mouseStroke&&HandwritingFountainInk.isFountain(j)?j.inkStyle:void 0,this.strokeStyle.inkNibAngle=j.inkNibAngle,this.builder=',
  'this.strokeStyle.inkStyle=u==="pen"&&!this.mouseStroke&&HandwritingFountainInk.isFountain(j)?j.inkStyle:void 0,this.strokeStyle.inkNibAngle=j.inkNibAngle,this.strokeStyle.inkV3Revision=j.inkV3Revision,this.builder=',
);
replaceOnce(
  "slide nib angle capture",
  'inkStyle:e.tool==="pen"&&HandwritingFountainInk.isFountain(j)?j.inkStyle:void 0,inkNibAngle:e.tool==="pen"&&HandwritingFountainInk.isFountain(j)?j.inkNibAngle:void 0}}',
  'inkStyle:e.tool==="pen"&&HandwritingFountainInk.isFountain(j)?j.inkStyle:void 0,inkNibAngle:e.tool==="pen"&&HandwritingFountainInk.isFountain(j)?j.inkNibAngle:void 0,inkV3Revision:e.tool==="pen"&&HandwritingFountainInk.isFountain(j)?j.inkV3Revision:void 0}}',
);
replaceAll(
  "inline nib angle persistence",
  'this.builder.inkStyle=this.activeStyle.inkStyle,this.builder.inkNibAngle=this.activeStyle.inkNibAngle,this.builder.pressureSensitivity=this.activeStyle.pressureSensitivity,this.builder.inkSmoothing=this.activeStyle.inkSmoothing,this.builder.start',
  'this.builder.inkStyle=this.activeStyle.inkStyle,this.builder.inkNibAngle=this.activeStyle.inkNibAngle,this.builder.inkV3Revision=this.activeStyle.inkV3Revision,this.builder.pressureSensitivity=this.activeStyle.pressureSensitivity,this.builder.inkSmoothing=this.activeStyle.inkSmoothing,this.builder.start',
  2,
);
replaceOnce(
  "PDF nib angle persistence",
  'this.builder.inkStyle=this.strokeStyle.inkStyle,this.builder.inkNibAngle=this.strokeStyle.inkNibAngle,this.builder.pressureSensitivity=this.strokeStyle.pressureSensitivity,this.builder.inkSmoothing=this.strokeStyle.inkSmoothing,this.predReal=[]',
  'this.builder.inkStyle=this.strokeStyle.inkStyle,this.builder.inkNibAngle=this.strokeStyle.inkNibAngle,this.builder.inkV3Revision=this.strokeStyle.inkV3Revision,this.builder.pressureSensitivity=this.strokeStyle.pressureSensitivity,this.builder.inkSmoothing=this.strokeStyle.inkSmoothing,this.predReal=[]',
);

replaceOnce(
  "v3 settings row",
  'name:"Fountain pressure profile",desc:"Choose the pressure response for new Fountain pen strokes. Existing handwriting keeps its saved profile.",control:{type:"dropdown",key:"fountainProfile",options:{v3:"Directional Fountain v3 (+30%)",v2:"Expanded pressure v2"}}',
  'name:"Fountain v3 — Fuller & directional",desc:"Make firm strokes fuller and add stronger directional variation to new Fountain pen strokes. Existing handwriting keeps its saved profile.",control:{type:"dropdown",key:"fountainProfile",options:{v3:"Fountain v3 — Fuller & directional",v2:"Expanded pressure v2"}}',
);
replaceOnce(
  "v3 settings handler",
  'case"fountainProfile":r.fountainProfile=o==="v1"?"v1":"v2",this.plugin.applyRuntimeSettings(),this.rerender();break;',
  'case"fountainProfile":r.fountainProfile=o==="v2"?"v2":"v3",this.plugin.applyRuntimeSettings(),this.rerender();break;',
);

const migrationMethod = 'async migrateFountainProfileDefaults(){if(this.settingsReadFailed||this.settings.fountainDirectionalDefaultMigrated===!0)return;this.settings.fountainDirectionalDefaultMigrated=!0;try{await this.persistSettings()}catch(e){this.settings.fountainDirectionalDefaultMigrated=!1,console.error("[handwriting] Fountain profile default migration could not save settings",e)}}';
if (!bundle.includes(migrationMethod)) {
  const anchor = 'settingsFrom(e){return{';
  const count = bundle.split(anchor).length - 1;
  if (count !== 1) throw new Error(`Fountain profile migration anchor: expected one match, found ${count}`);
  if (checkOnly) throw new Error("Missing Fountain profile default migration");
  bundle = bundle.replace(anchor, migrationMethod + anchor);
}
replaceOnce(
  "Fountain profile migration call",
  'Qm(),Do(this.settings.mouseInk),this.applyRuntimeSettings(),!this.freshInstall&&this.settings.inkFolder===Ne',
  'Qm(),Do(this.settings.mouseInk),this.applyRuntimeSettings(),L(this.migrateFountainProfileDefaults(e),"migrate Fountain profile default"),!this.freshInstall&&this.settings.inkFolder===Ne',
);

replaceOnce(
  "lasso v3 angle rotation",
  'return{...e,points:a,recoveredGeometry:e.recoveredGeometry?this.rotateRecoveredGeometry(e.recoveredGeometry,t,n):e.recoveredGeometry,inkNibAngle:e.inkStyle==="fountain-v3"?((Number.isFinite(e.inkNibAngle)?e.inkNibAngle:45)+n*180/Math.PI+360)%180:e.inkNibAngle,bbox:dt(a,(Number.isFinite(e.width)?e.width:1)*2)}}',
  'return{...e,points:a,recoveredGeometry:e.recoveredGeometry?this.rotateRecoveredGeometry(e.recoveredGeometry,t,n):e.recoveredGeometry,inkNibAngle:e.inkStyle==="fountain-v3"?((Number.isFinite(e.inkNibAngle)?e.inkNibAngle:e.inkV3Revision>=2?0:45)+n*180/Math.PI+360)%180:e.inkNibAngle,bbox:dt(a,(Number.isFinite(e.width)?e.width:1)*2)}}',
);

replaceOnce(
  "SVG recovery style fields",
  'const strokeFromOutline = ({ id, tool = "pen", color = "#000000", width, outline = [], caps = [], subpaths, sourcePath = "", inkStyle, inkNibAngle, pressureSensitivity, inkSmoothing }) => {',
  'const strokeFromOutline = ({ id, tool = "pen", color = "#000000", width, outline = [], caps = [], subpaths, sourcePath = "", inkStyle, inkNibAngle, inkV3Revision, pressureSensitivity, inkSmoothing }) => {',
);
replaceOnce(
  "SVG recovery style result",
  'recoveredGeometry: geometry,\n      bbox: geometry.bbox,\n      createdAt: Date.now(),\n      ...(inkStyle !== void 0 ? { inkStyle } : {}),\n      ...(Number.isFinite(inkNibAngle) ? { inkNibAngle } : {}),\n      ...(pressureSensitivity === "on" || pressureSensitivity === "off" ? { pressureSensitivity } : {}),\n      ...(inkSmoothing === "on" || inkSmoothing === "off" ? { inkSmoothing } : {}),\n    };',
  'recoveredGeometry: geometry,\n      bbox: geometry.bbox,\n      createdAt: Date.now(),\n      ...(inkStyle !== void 0 ? { inkStyle } : {}),\n      ...(Number.isFinite(inkNibAngle) ? { inkNibAngle } : {}),\n      ...(Number.isInteger(inkV3Revision) ? { inkV3Revision } : {}),\n      ...(pressureSensitivity === "on" || pressureSensitivity === "off" ? { pressureSensitivity } : {}),\n      ...(inkSmoothing === "on" || inkSmoothing === "off" ? { inkSmoothing } : {}),\n    };',
);
replaceOnce(
  "SVG recovery split style fields (single point)",
  'sourcePath: source.recoveredGeometry?.sourcePath || "",\n        inkStyle: source.inkStyle,\n        inkNibAngle: source.inkNibAngle,\n        pressureSensitivity: source.pressureSensitivity,\n        inkSmoothing: source.inkSmoothing,\n      });',
  'sourcePath: source.recoveredGeometry?.sourcePath || "",\n        inkStyle: source.inkStyle,\n        inkNibAngle: source.inkNibAngle,\n        inkV3Revision: source.inkV3Revision,\n        pressureSensitivity: source.pressureSensitivity,\n        inkSmoothing: source.inkSmoothing,\n      });',
);
replaceOnce(
  "SVG recovery split style fields (polyline)",
  'sourcePath: source.recoveredGeometry?.sourcePath || "",\n      inkStyle: source.inkStyle,\n      inkNibAngle: source.inkNibAngle,\n      pressureSensitivity: source.pressureSensitivity,\n      inkSmoothing: source.inkSmoothing,\n    });',
  'sourcePath: source.recoveredGeometry?.sourcePath || "",\n      inkStyle: source.inkStyle,\n      inkNibAngle: source.inkNibAngle,\n      inkV3Revision: source.inkV3Revision,\n      pressureSensitivity: source.pressureSensitivity,\n      inkSmoothing: source.inkSmoothing,\n    });',
);
replaceOnce(
  "SVG recovery manager style fields",
  'sourcePath: geometry.sourcePath,\n        });',
  'sourcePath: geometry.sourcePath,\n          inkStyle: raw.inkStyle,\n          inkNibAngle: raw.inkNibAngle,\n          inkV3Revision: raw.inkV3Revision,\n          pressureSensitivity: raw.pressureSensitivity,\n          inkSmoothing: raw.inkSmoothing,\n        });',
);

new vm.Script(bundle, { filename: path });
if (checkOnly) {
  console.log("PASS: Fountain v3 bundle patch is valid");
} else {
  fs.writeFileSync(path, bundle);
  console.log("Updated main.js with Fountain v3 style, metadata, settings, and transforms");
}
