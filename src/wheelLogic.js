const TWO_PI = Math.PI * 2;

export function optionKey(label) {
  return label.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

// Pick uniformly from eligible entries; an exhausted cycle starts a fresh one.
export function pickOption(data, used = [], random = Math.random) {
  if (data.length < 2) return null;
  let candidates = data.map((_, index) => index).filter((index) => !used.includes(index));
  if (candidates.length === 0) candidates = data.map((_, index) => index);
  const index = candidates[Math.floor(random() * candidates.length)];
  return { index, used: [...(used.length === data.length ? [] : used), index] };
}

export function normalizeAngle(angle) {
  return ((angle % TWO_PI) + TWO_PI) % TWO_PI;
}

export function shortestAngleDelta(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// Segment 0 starts at the top pointer (-pi/2) and proceeds clockwise.
export function segmentIndexAtAngle(rotation, count) {
  if (count <= 0) return -1;
  const sliceAngle = TWO_PI / count;
  const pointerLocal = normalizeAngle(-rotation);
  return Math.floor(pointerLocal / sliceAngle) % count;
}

// Compute a final rotation that lands inside winnerIndex in the chosen direction.
export function computeSpinTarget({
  currentRotation,
  winnerIndex,
  count,
  direction = 1,
  extraTurns = 5,
  offsetFraction = 0.5,
}) {
  const dir = direction < 0 ? -1 : 1;
  const turns = Math.max(1, Math.floor(extraTurns));
  const clampedOffset = Math.max(0.18, Math.min(0.82, offsetFraction));
  const sliceAngle = TWO_PI / count;
  const targetLocal = (winnerIndex + clampedOffset) * sliceAngle;
  const targetMod = normalizeAngle(-targetLocal);
  const currentMod = normalizeAngle(currentRotation);

  const deltaToTarget = dir > 0
    ? normalizeAngle(targetMod - currentMod)
    : normalizeAngle(currentMod - targetMod);
  const totalDelta = dir * (turns * TWO_PI + deltaToTarget);
  return {
    finalRotation: currentRotation + totalDelta,
    totalDelta,
  };
}

export function computeSpinPlan(velocityRadPerSec) {
  const speed = Math.abs(velocityRadPerSec);
  const clampedSpeed = Math.max(2, Math.min(28, speed));
  const extraTurns = Math.round(4 + ((clampedSpeed - 2) / 26) * 5);
  const durationMs = Math.round(3500 + ((clampedSpeed - 2) / 26) * 1600);
  return { extraTurns, durationMs };
}

export function easeOutQuart(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 4;
}

// Choose readable foreground text color for any hex slice background.
export function contrastTextColor(hexColor, lightText = "#ffffff", darkText = "#5c3d5e") {
  if (typeof hexColor !== "string") return darkText;
  const cleaned = hexColor.trim().replace(/^#/, "");
  let r;
  let g;
  let b;
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    r = parseInt(cleaned[0] + cleaned[0], 16);
    g = parseInt(cleaned[1] + cleaned[1], 16);
    b = parseInt(cleaned[2] + cleaned[2], 16);
  } else if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
  } else {
    return darkText;
  }
  const linear = [r, g, b].map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminance < 0.35 ? lightText : darkText;
}
