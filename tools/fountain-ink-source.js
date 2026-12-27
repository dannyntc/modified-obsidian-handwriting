/*
 * Fountain ink geometry for the compiled Handwriting bundle.
 *
 * This file is intentionally self-contained. The bundle injector places it
 * after the existing canvas/SVG helpers, while the verification script can
 * execute it in a plain Node VM.
 */
var HandwritingFountainInk = (() => {
  const VERSION = "fountain-v1";
  const VERSION_V2 = "fountain-v2";
  const VERSION_V3 = "fountain-v3";
  const V3_REVISION = 2;
  const TAU = Math.PI * 2;
  const NIB_RATIO = 1.3;
  const DEFAULT_NIB_ANGLE_DEGREES = 0;
  const LEGACY_NIB_ANGLE_DEGREES = 45;
  const V2_PRESSURE_PROFILE = Object.freeze({
    minWidthFactor: 0.2,
    maxWidthFactor: 1.1,
    pressureExponent: 1.15,
  });
  const V3_PRESSURE_PROFILE = Object.freeze({
    ...V2_PRESSURE_PROFILE,
    firmBoostStart: 0.4,
    firmBoost: 0.15,
  });
  const PROFILE = Object.freeze({
    pressureTimeMs: 12,
    minWidthFactor: 0.25,
    pressureExponent: 1.1,
    maxSpeedReduction: 0.15,
    speedK: 0.06,
    maxHalfWidthChangePerDistance: 0.25,
    cornerDegrees: 60,
    flatteningPx: 0.2,
    startFactor: 0.4,
    endFactor: 0.4,
  });
  const PRESSURE_PROFILES = Object.freeze({
    [VERSION]: Object.freeze({
      minWidthFactor: PROFILE.minWidthFactor,
      maxWidthFactor: 1,
      pressureExponent: PROFILE.pressureExponent,
    }),
    [VERSION_V2]: V2_PRESSURE_PROFILE,
    [VERSION_V3]: V3_PRESSURE_PROFILE,
  });

  const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = value => {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const samplePressure = sample => clamp(finite(sample?.pressure, 0.5), 0, 1);
  const sampleTime = (sample, index) => finite(sample?.t, index * 16);
  const normalizeNibAngleDegrees = (value, fallback = DEFAULT_NIB_ANGLE_DEGREES) => {
    if (!Number.isFinite(value)) return fallback;
    const normalized = ((value % 180) + 180) % 180;
    return normalized;
  };
  const nibFactor = (dx, dy, angleRadians, normalizer = 1) => {
    const delta = Math.atan2(dy, dx) - angleRadians;
    const sine = Math.sin(delta);
    const cosine = Math.cos(delta);
    return Math.sqrt(NIB_RATIO * NIB_RATIO * sine * sine + cosine * cosine) / normalizer;
  };

  const isFountain = value => {
    const style = typeof value === "string" ? value : value?.inkStyle;
    return style === VERSION || style === VERSION_V2 || style === VERSION_V3 || style === "fountain";
  };

  const resolveOptions = (strokeOrStyle = {}, overrides = {}) => {
    const source = { ...strokeOrStyle, ...overrides };
    const style = source.inkStyle === VERSION_V3
      ? VERSION_V3
      : source.inkStyle === VERSION_V2
        ? VERSION_V2
        : VERSION;
    const v3Revision = style === VERSION_V3 && Number.isInteger(source.inkV3Revision)
      ? source.inkV3Revision
      : style === VERSION_V3
        ? 1
        : 0;
    const revisedV3 = style === VERSION_V3 && v3Revision >= V3_REVISION;
    const nibAngleDegrees = normalizeNibAngleDegrees(
      source.inkNibAngle,
      revisedV3 ? DEFAULT_NIB_ANGLE_DEGREES : LEGACY_NIB_ANGLE_DEGREES,
    );
    return {
      fountain: isFountain(source),
      width: Math.max(0.05, finite(source.width ?? source.baseWidth, 2.2)),
      pressure: source.pressureSensitivity !== "off" && source.pressureSensitivity !== false,
      smoothing: source.inkSmoothing !== "off" && source.inkSmoothing !== false,
      style,
      pressureProfile: PRESSURE_PROFILES[style],
      directional: style === VERSION_V3 && source.pressureSensitivity !== "off" && source.pressureSensitivity !== false,
      v3Revision,
      revisedV3,
      nibNormalizer: revisedV3 ? 1 : 1.15,
      nibAngleDegrees,
      nibAngleRadians: nibAngleDegrees * Math.PI / 180,
      renderScale: Math.max(1, finite(source.renderScale, 1)),
    };
  };

  const canonical = (sample, index) => ({
    x: finite(sample?.x, 0),
    y: finite(sample?.y, 0),
    pressure: samplePressure(sample),
    t: sampleTime(sample, index),
  });

  const filtered = (state, sample) => {
    const previous = state.lastSample;
    const dt = previous ? Math.max(0, sample.t - previous.t) : 0;
    const filterDt = clamp(dt || 16, 1, 32);
    const alpha = previous && state.options.smoothing
      ? 1 - Math.exp(-filterDt / PROFILE.pressureTimeMs)
      : 1;
    if (!previous) {
      state.pressure = sample.pressure;
      state.speed = 0;
    } else {
      state.pressure += alpha * (sample.pressure - state.pressure);
      const d = distance(previous, sample);
      const speed = dt > 0 ? d / dt : 0;
      state.speed += alpha * (speed - state.speed);
      state.length += d;
      if (state.options.directional && d >= 1e-6) {
        state.directionalFactor = nibFactor(
          sample.x - previous.x,
          sample.y - previous.y,
          state.options.nibAngleRadians,
          state.options.nibNormalizer,
        );
      }
    }
    state.lastSample = sample;
    const basePressureFactor = state.options.pressure
      ? (state.options.pressureProfile.minWidthFactor
        + (state.options.pressureProfile.maxWidthFactor - state.options.pressureProfile.minWidthFactor)
        * Math.pow(state.pressure, state.options.pressureProfile.pressureExponent))
      : 1;
    const firmBoostFactor = state.options.pressure && state.options.revisedV3
      ? 1 + state.options.pressureProfile.firmBoost * smoothstep(
        (state.pressure - state.options.pressureProfile.firmBoostStart)
        / (1 - state.options.pressureProfile.firmBoostStart),
      )
      : 1;
    const pressureFactor = basePressureFactor * firmBoostFactor;
    const speedFactor = state.options.pressure
      ? Math.max(1 - PROFILE.maxSpeedReduction, 1 / (1 + PROFILE.speedK * state.speed))
      : 1;
    const rawHalfWidth = state.options.directional
      ? state.options.width * pressureFactor * speedFactor * state.directionalFactor / 2
      : state.options.width * pressureFactor * speedFactor / 2;
    const previousHalfWidth = state.lastHalfWidth || rawHalfWidth;
    const maxDelta = Math.max(0, (previous ? distance(previous, sample) : 0) * PROFILE.maxHalfWidthChangePerDistance);
    const halfWidth = previous ? clamp(rawHalfWidth, previousHalfWidth - maxDelta, previousHalfWidth + maxDelta) : rawHalfWidth;
    state.lastHalfWidth = Math.max(0.05, halfWidth);
    return { ...sample, hw: state.lastHalfWidth };
  };

  const cornerAt = (points, index) => {
    if (index <= 0 || index >= points.length - 1) return false;
    const a = points[index - 1], b = points[index], c = points[index + 1];
    const abx = b.x - a.x, aby = b.y - a.y;
    const bcx = c.x - b.x, bcy = c.y - b.y;
    const ab = Math.hypot(abx, aby), bc = Math.hypot(bcx, bcy);
    if (ab < 1e-6 || bc < 1e-6) return false;
    const cosine = clamp((abx * bcx + aby * bcy) / (ab * bc), -1, 1);
    return Math.acos(cosine) * 180 / Math.PI >= PROFILE.cornerDegrees;
  };

  const quadratic = (from, control, to, fromHw, toHw, renderScale) => {
    const curvature = Math.abs((control.x - from.x) * (to.y - from.y) - (control.y - from.y) * (to.x - from.x));
    const chord = Math.max(1e-6, distance(from, to));
    const physicalError = PROFILE.flatteningPx / Math.max(1, renderScale);
    const steps = clamp(Math.ceil(Math.sqrt(Math.max(0, curvature) / Math.max(physicalError, 0.05)) + chord / 8), 1, 48);
    const result = [];
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const one = 1 - t;
      result.push({
        x: one * one * from.x + 2 * one * t * control.x + t * t * to.x,
        y: one * one * from.y + 2 * one * t * control.y + t * t * to.y,
        hw: fromHw + (toHw - fromHw) * t,
      });
    }
    return result;
  };

  const append = (state, sample) => {
    const point = filtered(state, sample);
    const before = state.ribbon.length;
    if (!state.previous) {
      state.previous = point;
      state.firstHalfWidth = point.hw;
      const startHw = point.hw * PROFILE.startFactor;
      state.ribbon.push({ x: point.x, y: point.y, hw: startHw });
      return state.ribbon.slice(before);
    }
    if (distance(state.previous, point) < 1e-6) {
      state.previous = point;
      return [];
    }
    const nextMid = midpoint(state.previous, point);
    if (!state.lastMid) {
      state.lastMid = { x: state.previous.x, y: state.previous.y };
    }
    const start = state.lastMid;
    const startHw = state.ribbon[state.ribbon.length - 1]?.hw ?? state.previous.hw;
    const endHw = point.hw;
    const curve = state.options.smoothing
      ? quadratic(start, state.previous, nextMid, startHw, endHw, state.options.renderScale)
      : [{ x: point.x, y: point.y, hw: endHw }];
    state.ribbon.push(...curve);
    state.lastMid = nextMid;
    state.previous = point;
    return state.ribbon.slice(before);
  };

  const eligibleEndTaper = state => {
    if (!state.options.pressure || !state.options.smoothing || state.raw.length < 3 || state.length < state.options.width * 3) return false;
    const maximum = state.raw.reduce((value, point) => Math.max(value, point.pressure), 0);
    const tail = state.raw.slice(-3);
    return maximum > 0 && tail[tail.length - 1].pressure <= maximum * 0.65 && tail.some((point, index) => index > 0 && point.pressure < tail[index - 1].pressure);
  };

  const finish = state => {
    if (state.finished) return [];
    state.finished = true;
    const before = state.ribbon.length;
    if (state.previous && state.lastMid && distance(state.lastMid, state.previous) >= 1e-6) {
      const final = state.options.smoothing
        ? quadratic(state.lastMid, state.previous, state.previous, state.ribbon[state.ribbon.length - 1]?.hw ?? state.previous.hw, state.previous.hw, state.options.renderScale)
        : [{ x: state.previous.x, y: state.previous.y, hw: state.previous.hw }];
      state.ribbon.push(...final);
    }
    if (state.length < state.options.width * 3 && state.ribbon.length > 0) {
      state.ribbon[0].hw = state.firstHalfWidth || state.ribbon[0].hw;
    }
    if (eligibleEndTaper(state)) {
      const taperLength = Math.min(state.options.width * 1.5, state.length * 0.12);
      let travelled = 0;
      for (let i = state.ribbon.length - 1; i > 0 && travelled <= taperLength; i--) {
        const current = state.ribbon[i], prior = state.ribbon[i - 1];
        travelled += distance(prior, current);
        const factor = PROFILE.endFactor + (1 - PROFILE.endFactor) * smoothstep(Math.min(1, travelled / Math.max(1e-6, taperLength)));
        current.hw *= factor;
      }
    }
    return state.ribbon.slice(before);
  };

  const createState = (strokeOrStyle = {}, renderScale = 1) => ({
    options: resolveOptions(strokeOrStyle, { renderScale }),
    raw: [],
    ribbon: [],
    previous: null,
    lastMid: null,
    lastSample: null,
    pressure: 0.5,
    speed: 0,
    length: 0,
    lastHalfWidth: 0,
    directionalFactor: 1,
    firstHalfWidth: 0,
    finished: false,
  });

  const build = (stroke, renderScale = 1) => {
    const state = createState(stroke, renderScale);
    for (let index = 0; index < (stroke?.points?.length ?? 0); index++) {
      const point = canonical(stroke.points[index], index);
      state.raw.push(point);
      append(state, point);
    }
    finish(state);
    return state.ribbon;
  };

  const outline = ribbon => {
    const left = [], right = [];
    for (let index = 0; index < ribbon.length; index++) {
      const point = ribbon[index];
      const before = ribbon[Math.max(0, index - 1)];
      const after = ribbon[Math.min(ribbon.length - 1, index + 1)];
      let dx = after.x - before.x, dy = after.y - before.y;
      const length = Math.hypot(dx, dy) || 1;
      dx /= length; dy /= length;
      const nx = -dy * point.hw, ny = dx * point.hw;
      left.push({ x: point.x + nx, y: point.y + ny });
      right.push({ x: point.x - nx, y: point.y - ny });
    }
    return { left, right };
  };

  const circlePath = (point, radius) => {
    const r = Math.max(0.05, radius);
    return `M ${point.x - r} ${point.y} A ${r} ${r} 0 1 0 ${point.x + r} ${point.y} A ${r} ${r} 0 1 0 ${point.x - r} ${point.y} Z`;
  };

  const geometryFromRibbon = ribbon => {
    const sides = outline(ribbon);
    const discs = ribbon.length === 0 ? [] : [
      { x: ribbon[0].x, y: ribbon[0].y, r: ribbon[0].hw },
      { x: ribbon[ribbon.length - 1].x, y: ribbon[ribbon.length - 1].y, r: ribbon[ribbon.length - 1].hw },
      ...ribbon.slice(1, -1).filter((point, index) => {
        const before = ribbon[index], after = ribbon[index + 2];
        const ax = point.x - before.x, ay = point.y - before.y;
        const bx = after.x - point.x, by = after.y - point.y;
        const al = Math.hypot(ax, ay), bl = Math.hypot(bx, by);
        if (al < 1e-6 || bl < 1e-6) return false;
        return Math.acos(clamp((ax * bx + ay * by) / (al * bl), -1, 1)) * 180 / Math.PI >= PROFILE.cornerDegrees;
      }).map(point => ({ x: point.x, y: point.y, r: point.hw })),
    ];
    return { ribbon, ...sides, discs };
  };

  const pathFromRibbon = ribbon => {
    const shape = geometryFromRibbon(Array.isArray(ribbon) ? ribbon : []);
    if (shape.ribbon.length === 0) return "";
    if (shape.ribbon.length === 1) return circlePath(shape.ribbon[0], shape.ribbon[0].hw);
    let output = `M ${shape.left[0].x} ${shape.left[0].y}`;
    for (const point of shape.left.slice(1)) output += ` L ${point.x} ${point.y}`;
    for (const point of [...shape.right].reverse()) output += ` L ${point.x} ${point.y}`;
    output += " Z";
    for (const disc of shape.discs) output += circlePath(disc, disc.r);
    return output;
  };

  const geometry = (stroke, renderScale = 1) => geometryFromRibbon(build(stroke, renderScale));

  const path = (stroke, renderScale = 4) => pathFromRibbon(build(stroke, renderScale));

  const previewState = state => {
    if (!state || !Array.isArray(state.raw) || !Array.isArray(state.ribbon)) return null;
    return {
      options: state.options,
      raw: state.raw.map(point => ({ ...point })),
      ribbon: state.ribbon.map(point => ({ ...point })),
      previous: state.previous ? { ...state.previous } : null,
      lastMid: state.lastMid ? { ...state.lastMid } : null,
      lastSample: state.lastSample ? { ...state.lastSample } : null,
      pressure: state.pressure,
      speed: state.speed,
      length: state.length,
      lastHalfWidth: state.lastHalfWidth,
      directionalFactor: state.directionalFactor,
      firstHalfWidth: state.firstHalfWidth,
      finished: false,
    };
  };

  const pathFromState = state => {
    const preview = previewState(state);
    if (!preview) return "";
    finish(preview);
    return pathFromRibbon(preview.ribbon);
  };

  const drawCanvas = (context, camera, stroke, _style, _settled = true) => {
    const ribbon = build(stroke, Math.max(1, camera?.zoom ?? 1));
    if (ribbon.length === 0) return;
    context.fillStyle = typeof it === "function" ? it(stroke) : (stroke.color ?? "#2f6de0");
    if (typeof mt === "function") mt(context, camera, ribbon, context.fillStyle, false);
  };

  const pdfGeometry = (stroke, renderScale = 4) => {
    const shape = geometry(stroke, renderScale);
    return { left: shape.left, right: shape.right, discs: shape.discs };
  };

  const recordRaw = (state, sample) => state.raw.push(canonical(sample, state.raw.length));
  const appendLive = (state, sample) => {
    recordRaw(state, sample);
    return append(state, canonical(sample, state.raw.length - 1));
  };

  const head = state => {
    const ribbon = state?.ribbon ?? [];
    if (ribbon.length === 0) return undefined;
    const from = ribbon[Math.max(0, ribbon.length - 2)];
    const to = ribbon[ribbon.length - 1];
    return {
      from: { x: from.x, y: from.y },
      to: { x: to.x, y: to.y },
      pressure: state.pressure,
    };
  };

  return {
    VERSION,
    VERSION_V2,
    VERSION_V3,
    V3_REVISION,
    PROFILE,
    PRESSURE_PROFILES,
    isFountain,
    resolveOptions,
    createState,
    append: appendLive,
    finish,
    build,
    geometry,
    path,
    pathFromState,
    pathFromRibbon,
    drawCanvas,
    pdfGeometry,
    head,
  };
})();
