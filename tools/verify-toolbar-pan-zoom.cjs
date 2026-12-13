const assert = require("node:assert/strict");
const fs = require("node:fs");

const main = fs.readFileSync("main.js", "utf8");

assert.doesNotMatch(
  main,
  /\{icon:"hand",glyph:"M",label:"Pan",commandId:"handwriting:inline-tool-pan"/,
  "the Pan toolbar button is still present",
);
assert.doesNotMatch(
  main,
  /ir=\[[^\]]*"handwriting:inline-tool-pan"/,
  "the Pan toolbar order entry is still present",
);
assert.match(
  main,
  /TS=\[[^\]]*id:"inline-tool-pan"/,
  "the Pan command registration was removed with the toolbar button",
);
assert.match(
  main,
  /title:"Set note zoom to 150%"/,
  "the zoom readout still has the old action label",
);
assert.match(
  main,
  /n\.zoomNoteTo\(1\.5\)/,
  "the zoom readout does not target 150%",
);
assert.match(
  main,
  /zoomNoteTo\(e\)\{[^}]*Math\.min\(mn,e\)/,
  "the absolute zoom setter is missing the 150% ceiling",
);
assert.match(
  main,
  /var mn=1\.5,DEFAULT_NOTE_ZOOM=1\.5,/,
  "the default note zoom is not defined as 150%",
);
assert.equal(
  (main.match(/pinchScaleNow=DEFAULT_NOTE_ZOOM/g) || []).length,
  3,
  "note zoom initialization/reset paths do not use the 150% default",
);
assert.match(
  main,
  /this\.pinchScaleNow!==DEFAULT_NOTE_ZOOM/,
  "saved camera restoration does not recognize the 150% default baseline",
);

console.log("PASS: Pan toolbar removal and 150% zoom target are present");
