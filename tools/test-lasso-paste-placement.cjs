#!/usr/bin/env node
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const main = fs.readFileSync("main.js", "utf8");

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `missing ${name} helper`);
  const bodyStart = source.indexOf("{", start);
  let depth = 1;
  let end = bodyStart + 1;
  for (; depth > 0 && end < source.length; end += 1) {
    if (source[end] === "{") depth += 1;
    if (source[end] === "}") depth -= 1;
  }
  assert.equal(depth, 0, `${name} helper must have balanced braces`);
  return source.slice(start, end);
}

function extractMethod(source, signature) {
  const start = source.indexOf(signature);
  assert.notEqual(start, -1, `missing ${signature} method`);
  const bodyStart = source.indexOf("{", start);
  let depth = 1;
  let end = bodyStart + 1;
  for (; depth > 0 && end < source.length; end += 1) {
    if (source[end] === "{") depth += 1;
    if (source[end] === "}") depth -= 1;
  }
  assert.equal(depth, 0, `${signature} method must have balanced braces`);
  return source.slice(start, end);
}

const placementContext = { dh: () => {} };
vm.createContext(placementContext);
vm.runInContext(
  ["Ua", "aw", "translateStrokesToPoint"].map((name) => extractFunction(main, name)).join("\n"),
  placementContext,
  { filename: "main.js" },
);

function stroke(x, y) {
  return {
    points: [{ x, y }, { x: x + 20, y: y + 10 }],
    bbox: { x, y, width: 20, height: 10 },
  };
}

for (const count of [1, 3]) {
  const strokes = Array.from({ length: count }, (_, index) => stroke(10 + index * 40, 20));
  const originalGap = strokes[1]?.points[0].x - strokes[0].points[0].x;
  assert.equal(
    placementContext.translateStrokesToPoint(strokes, { x: 100, y: 100 }),
    true,
    `translateStrokesToPoint should accept ${count} stroke(s)`,
  );
  const bounds = placementContext.Ua(strokes.map(({ bbox }) => bbox));
  assert.equal(bounds.x + bounds.width / 2, 100, `${count} stroke(s) should center on the held x position`);
  assert.equal(bounds.y + bounds.height / 2, 100, `${count} stroke(s) should center on the held y position`);
  if (count > 1) {
    assert.equal(
      strokes[1].points[0].x - strokes[0].points[0].x,
      originalGap,
      "paste must preserve the relative spacing between strokes",
    );
  }
}

assert.equal(placementContext.translateStrokesToPoint([], { x: 100, y: 100 }), false);
assert.equal(placementContext.translateStrokesToPoint([stroke(10, 20)], { x: NaN, y: 100 }), false);

const pasteAtScreen = vm.runInNewContext(`({${extractMethod(main, "pasteInkAtScreen(e){")}})`).pasteInkAtScreen;
let refreshed = 0;
let pastedPoint = null;
const pasteHost = {
  router: {
    refreshRect() {
      refreshed += 1;
    },
    sampleAt(event) {
      assert.deepEqual(
        { clientX: event.clientX, clientY: event.clientY, pointerType: event.pointerType },
        { clientX: 250, clientY: 400, pointerType: "pen" },
        "paste must pass the held client point through the pointer router",
      );
      return { x: 40, y: 60 };
    },
  },
  camera: {
    screenToWorld(x, y) {
      return { x: x + 10, y: y + 20 };
    },
  },
  pasteInkHere(point) {
    pastedPoint = point;
    return 1;
  },
};
assert.equal(pasteAtScreen.call(pasteHost, { x: 250, y: 400 }), 1);
assert.equal(refreshed, 1, "paste must refresh the router rect before sampling");
assert.deepEqual(pastedPoint, { x: 50, y: 80 }, "paste must use the router and camera converted point");

assert.match(
  main,
  /pasteInkAtScreen\(e\)\{if\(!e\|\|!Number\.isFinite\(e\.x\)\|\|!Number\.isFinite\(e\.y\)\|\|!this\.router\?\.sampleAt\)return 0;/,
  "Markdown paste must validate the held point and use the lasso input router",
);
assert.match(
  main,
  /getBoundingClientRect\(\),v=\{x:e\.x-f\.left,y:e\.y-f\.top\},o=this\.toContent\(v,r\)/,
  "PDF paste must convert the screen point into scroller-local coordinates",
);
assert.match(
  main,
  /if\(!translateStrokesToPoint\(c,l\)\|\|!this\.emit\(\{type:"add"/,
  "PDF paste must abort before emitting invalid translated strokes",
);

console.log("Lasso paste placement regression test passed");
