const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const mainPath = path.join(root, 'main.js');
const stylesPath = path.join(root, 'styles.css');
const main = fs.readFileSync(mainPath, 'utf8');
const styles = fs.readFileSync(stylesPath, 'utf8');

const helperStart = main.indexOf('function positionNormalToolOverlay');
const helperEnd = main.indexOf('\nvar VC=160', helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart,
  'normal tool overlay geometry helper is missing');
const positionNormalToolOverlay = vm.runInNewContext(
  `(${main.slice(helperStart, helperEnd).trim()})`,
);

assert.match(main, /normalSliderOverlay/,
  'toolbar does not expose a pane-level overlay for normal tool options');
assert.match(main, /positionNormalSliderOverlay\(\)/,
  'toolbar does not position normal tool options relative to their buttons');
assert.match(main, /this\.openInkSlider=this\.openInkSlider===v\?null:v/,
  'active tool tap does not toggle its options panel');
assert.match(main, /this\.host\.toast\(`Handwriting: \$\{v\}`\),this\.openInkSlider=this\.openInkSlider===v\?null:v/,
  'active mouse tool tap does not toggle its options panel');
assert.doesNotMatch(main, /this\.host\.disarmMouseInkQuietly\(\),this\.host\.toast\("Handwriting: cursor"\)/,
  'active tool tap still switches back to the cursor');
assert.match(main, /d\.commandId==="handwriting:inline-tool-eraser"&&d\.isActive\?\.\(this\.host\)\)this\.eraserPopClosed=this\.eraserPopOpen\(\)/,
  'active eraser tap does not toggle its options panel');
assert.match(main, /if\(g&&!this\.host\.penInksHere\(\)\)\{!d\.isActive\?\.\(this\.host\)&&this\.host\.exec\(d\.commandId\)/,
  'empty notes should prepare a newly selected tool without re-toggling an active one');
assert.doesNotMatch(main, /if\(g&&!this\.host\.penInksHere\(\)\)\{\(v==="pen"\|\|!d\.isActive\?\.\(this\.host\)\)/,
  'empty notes still use the old active-pen setup branch');
assert.match(styles, /\.handwriting-normal-slider-overlay\s*\{/,
  'normal tool option overlay styles are missing');
assert.match(styles, /\.handwriting-normal-slider-overlay[^}]*pointer-events:\s*none/s,
  'normal tool overlay does not allow the canvas to receive events outside the panel');
assert.match(styles, /\.handwriting-normal-slider-overlay \.handwriting-slider-pop[^}]*pointer-events:\s*auto/s,
  'normal tool option panels are not interactive');

const pane = { left: 0, top: 0, right: 400, bottom: 600 };
const rootRect = { left: 0, top: 0 };
const below = positionNormalToolOverlay(
  { left: 100, top: 20, width: 32, bottom: 40 }, pane,
  { width: 144, height: 120 }, rootRect,
);
assert.equal(below.left, 44, 'options should centre below the tool');
assert.equal(below.top, 44, 'options should open below the tool when there is room');
assert.equal(below.side, 'below', 'options should report below placement');
assert.equal(
  positionNormalToolOverlay({ left: 370, top: 20, width: 32, bottom: 40 }, pane,
    { width: 144, height: 120 }, rootRect).left,
  248,
  'options should stay inside the right pane inset',
);
const above = positionNormalToolOverlay(
  { left: 100, top: 550, width: 32, bottom: 580 }, pane,
  { width: 144, height: 100 }, rootRect,
);
assert.equal(above.left, 44, 'options should stay centred when flipped above');
assert.equal(above.top, 446, 'options should flip above a tool near the bottom edge');
assert.equal(above.side, 'above', 'options should report above placement');

new vm.Script(main, { filename: mainPath });
console.log('PASS: normal tool options are mounted outside the toolbar and remain interactive');
