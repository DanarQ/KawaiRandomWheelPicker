import assert from "node:assert/strict";
import test from "node:test";
import {
  computeSpinPlan,
  computeSpinTarget,
  contrastTextColor,
  easeOutQuart,
  optionKey,
  pickOption,
  segmentIndexAtAngle,
  shortestAngleDelta,
} from "../src/wheelLogic.js";

const data = ["Pizza", "Burger", "Ramen", "Nasi Goreng"].map((option) => ({ option }));

test("duplicate comparison ignores case, repeated spaces and Unicode presentation", () => {
  assert.equal(optionKey("  NASI   Goreng "), optionKey("Nasi Goreng"));
  assert.equal(optionKey("Ｐｉｚｚａ"), optionKey("pizza"));
  assert.notEqual(optionKey("Pizza"), optionKey("Pizza cheese"));
});

test("every entry occupies an equal interval, including first and last", () => {
  const counts = [0, 0, 0, 0];
  for (let index = 0; index < 1000; index++) {
    counts[pickOption(data, [], () => index / 1000).index]++;
  }
  assert.deepEqual(counts, [250, 250, 250, 250]);
  assert.equal(pickOption(data, [], () => 0).index, 0);
  assert.equal(pickOption(data, [], () => 0.999999).index, 3);
});

test("no-repeat cycles contain every entry once and restart after exhaustion", () => {
  let used = [];
  for (let cycle = 0; cycle < 3; cycle++) {
    const winners = [];
    for (let spin = 0; spin < data.length; spin++) {
      const next = pickOption(data, used, () => 0.7);
      used = next.used;
      winners.push(next.index);
    }
    assert.equal(new Set(winners).size, data.length);
  }
});

test("ordinary mode allows repeated winners and small lists cannot spin", () => {
  assert.equal(pickOption(data, [], () => 0).index, pickOption(data, [], () => 0).index);
  assert.equal(pickOption([]), null);
  assert.equal(pickOption(data.slice(0, 1)), null);
});

test("segmentIndexAtAngle maps clockwise and counter-clockwise rotations accurately", () => {
  assert.equal(segmentIndexAtAngle(0, 4), 0);
  assert.equal(segmentIndexAtAngle(Math.PI / 4, 4), 3);
  assert.equal(segmentIndexAtAngle(-Math.PI / 4, 4), 0);
  assert.equal(segmentIndexAtAngle(-Math.PI * 0.75, 4), 1);
  assert.equal(segmentIndexAtAngle(Math.PI * 2, 4), 0);
  assert.equal(segmentIndexAtAngle(0, 0), -1);
});

test("computeSpinTarget always lands on the requested winner in both directions", () => {
  const startAngles = [0, 0.7, -1.9, Math.PI, Math.PI * 5.3];
  for (const count of [2, 4, 7, 15]) {
    for (const currentRotation of startAngles) {
      for (const direction of [1, -1]) {
        for (let winnerIndex = 0; winnerIndex < count; winnerIndex++) {
          const { finalRotation, totalDelta } = computeSpinTarget({
            currentRotation,
            winnerIndex,
            count,
            direction,
            extraTurns: 4,
            offsetFraction: 0.5,
          });
          assert.equal(Math.sign(totalDelta), direction);
          assert.ok(Math.abs(totalDelta) >= 4 * Math.PI * 2);
          assert.equal(segmentIndexAtAngle(finalRotation, count), winnerIndex);
        }
      }
    }
  }
});

test("shortestAngleDelta wraps cleanly across the +-pi boundary", () => {
  const delta = shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1);
  assert.ok(Math.abs(delta - 0.2) < 1e-9);
  const reverse = shortestAngleDelta(-Math.PI + 0.1, Math.PI - 0.1);
  assert.ok(Math.abs(reverse + 0.2) < 1e-9);
});

test("computeSpinPlan and easeOutQuart stay within smooth bounds", () => {
  const slow = computeSpinPlan(1);
  const fast = computeSpinPlan(25);
  assert.ok(fast.extraTurns > slow.extraTurns);
  assert.ok(fast.durationMs > slow.durationMs);
  assert.equal(easeOutQuart(0), 0);
  assert.equal(easeOutQuart(1), 1);
  assert.ok(easeOutQuart(0.5) > 0.5 && easeOutQuart(0.5) < 1);
});

test("contrastTextColor picks light text on dark slices and dark text on pastels", () => {
  assert.equal(contrastTextColor("#ffb3c6"), "#5c3d5e");
  assert.equal(contrastTextColor("#b5ead7"), "#5c3d5e");
  assert.equal(contrastTextColor("#000000"), "#ffffff");
  assert.equal(contrastTextColor("#1a1a2e"), "#ffffff");
  assert.equal(contrastTextColor("#111"), "#ffffff");
  assert.equal(contrastTextColor("#fff"), "#5c3d5e");
  assert.equal(contrastTextColor("invalid"), "#5c3d5e");
});
