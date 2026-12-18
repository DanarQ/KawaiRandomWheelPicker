import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  contrastTextColor,
  easeOutQuart,
  normalizeAngle,
  segmentIndexAtAngle,
  shortestAngleDelta,
} from "../wheelLogic";

const TWO_PI = Math.PI * 2;
const VELOCITY_WINDOW_MS = 120;
const MIN_FLICK_VELOCITY = 1.2;
const MIN_SLOW_FLICK_VELOCITY = 0.45;
const MIN_SLOW_FLICK_ANGLE = 0.45;
const TICK_THROTTLE_MS = 38;

const WheelCanvas = forwardRef(function WheelCanvas(
  {
    items,
    fontSize,
    textDistance,
    numberedLabels,
    winnerIndex,
    spinning,
    disabled,
    onGestureStart,
    onDragChange,
    onFlickSpin,
    onSegmentTick,
    onSpinComplete,
    children,
  },
  ref,
) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const pointerRef = useRef(null);
  const rotationRef = useRef(0);
  const dragRef = useRef(null);
  const rafRef = useRef(null);
  const glowRafRef = useRef(null);
  const glowIntensityRef = useRef(0);
  const lastSegmentRef = useRef(segmentIndexAtAngle(0, items.length));
  const lastTickTimeRef = useRef(0);
  const pointerTimeoutRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const callbacksRef = useRef({ onGestureStart, onDragChange, onFlickSpin, onSegmentTick, onSpinComplete });
  useEffect(() => {
    callbacksRef.current = { onGestureStart, onDragChange, onFlickSpin, onSegmentTick, onSpinComplete };
  }, [onGestureStart, onDragChange, onFlickSpin, onSegmentTick, onSpinComplete]);

  const triggerPointerKick = useCallback((direction) => {
    const el = pointerRef.current;
    if (!el) return;
    const tilt = direction >= 0 ? -16 : 16;
    el.style.transform = `translateX(-50%) rotate(${tilt}deg)`;
    if (pointerTimeoutRef.current) window.clearTimeout(pointerTimeoutRef.current);
    pointerTimeoutRef.current = window.setTimeout(() => {
      if (pointerRef.current) {
        pointerRef.current.style.transform = "translateX(-50%) rotate(0deg)";
      }
    }, 65);
  }, []);

  const checkSegmentTick = useCallback((rotation, direction) => {
    const currentSegment = segmentIndexAtAngle(rotation, items.length);
    if (currentSegment === lastSegmentRef.current) return;
    lastSegmentRef.current = currentSegment;
    const now = performance.now();
    if (now - lastTickTimeRef.current >= TICK_THROTTLE_MS) {
      lastTickTimeRef.current = now;
      triggerPointerKick(direction);
      callbacksRef.current.onSegmentTick?.();
    }
  }, [items.length, triggerPointerKick]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || items.length === 0) return;

    const rect = container.getBoundingClientRect();
    const cssSize = Math.max(160, Math.round(rect.width));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const targetPixels = Math.round(cssSize * dpr);

    if (canvas.width !== targetPixels || canvas.height !== targetPixels) {
      canvas.width = targetPixels;
      canvas.height = targetPixels;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);

    const cx = cssSize / 2;
    const cy = cssSize / 2;
    const outerBorderWidth = 6;
    const radius = cssSize / 2 - outerBorderWidth - 4;
    const innerRadius = radius * 0.34;
    const sliceAngle = TWO_PI / items.length;
    const rotation = rotationRef.current;

    // Subtle wheel drop shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + outerBorderWidth / 2, 0, TWO_PI);
    ctx.shadowColor = "rgba(133, 80, 155, 0.14)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#f48fb1";
    ctx.fill();
    ctx.restore();

    // Draw slices
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const startAngle = rotation - Math.PI / 2 + i * sliceAngle;
      const endAngle = startAngle + sliceAngle;
      const bgColor = item.style?.backgroundColor || (i % 2 === 0 ? "#ffb3c6" : "#c7ceea");
      const textColor = contrastTextColor(bgColor);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = bgColor;
      ctx.fill();

      // Radius divider line
      ctx.strokeStyle = "#fce4ec";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Winner slice soft highlight glow
      if (i === winnerIndex && !spinning && !dragging && glowIntensityRef.current > 0) {
        const glow = glowIntensityRef.current;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.28 * glow).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 232, 163, ${(0.85 * glow).toFixed(3)})`;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.restore();
      }

      // Slice label
      const midAngle = startAngle + sliceAngle / 2;
      const scaledFont = Math.max(9, Math.round((fontSize * cssSize) / 445));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(midAngle);
      ctx.fillStyle = textColor;
      ctx.font = `800 ${scaledFont}px 'Nunito', 'Segoe UI', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const labelRadius = radius * (textDistance / 100);
      const maxTextWidth = numberedLabels
        ? radius * 0.28
        : Math.max(36, radius - innerRadius - 26);

      let label = item.option;
      if (ctx.measureText(label).width > maxTextWidth) {
        while (label.length > 1 && ctx.measureText(`${label}…`).width > maxTextWidth) {
          label = label.slice(0, -1);
        }
        label = `${label}…`;
      }
      ctx.fillText(label, labelRadius, 0);
      ctx.restore();
    }

    // Outer pastel border
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TWO_PI);
    ctx.strokeStyle = "#f48fb1";
    ctx.lineWidth = outerBorderWidth;
    ctx.stroke();

    // Carnival pastel rim lights (twinkle softly while spinning or dragging)
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const activeLights = (spinning || dragging) && !reducedMotion;
    const bulbCount = Math.max(12, Math.min(24, items.length * 3));
    const bulbPalette = ["#fff3b0", "#ffd6ff", "#caffbf", "#ffffff"];
    const phase = activeLights ? Math.floor(performance.now() / 130) : 0;
    for (let i = 0; i < bulbCount; i++) {
      const pegAngle = rotation - Math.PI / 2 + (i * TWO_PI) / bulbCount;
      const px = cx + Math.cos(pegAngle) * radius;
      const py = cy + Math.sin(pegAngle) * radius;
      const lit = activeLights && (i + phase) % 2 === 0;
      ctx.save();
      if (lit) {
        ctx.shadowColor = bulbPalette[i % bulbPalette.length];
        ctx.shadowBlur = 7;
      }
      ctx.beginPath();
      ctx.arc(px, py, lit ? 3.2 : 2.3, 0, TWO_PI);
      ctx.fillStyle = lit ? bulbPalette[i % bulbPalette.length] : "#fff8fb";
      ctx.fill();
      ctx.restore();
    }

    // Inner hub ring around the center mascot
    ctx.beginPath();
    ctx.arc(cx, cy, innerRadius, 0, TWO_PI);
    ctx.fillStyle = "#fff8fb";
    ctx.fill();
    ctx.strokeStyle = "#f8bbd0";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.restore();
  }, [items, fontSize, textDistance, numberedLabels, winnerIndex, spinning, dragging]);

  useEffect(() => {
    if (glowRafRef.current !== null) {
      cancelAnimationFrame(glowRafRef.current);
      glowRafRef.current = null;
    }
    if (winnerIndex === null || winnerIndex === undefined || spinning || dragging) {
      glowIntensityRef.current = 0;
      return;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      glowIntensityRef.current = 0.65;
      draw();
      return;
    }
    const start = performance.now();
    const duration = 2600;
    const step = (now) => {
      const elapsed = now - start;
      if (elapsed >= duration) {
        glowIntensityRef.current = 0.55;
        glowRafRef.current = null;
        draw();
        return;
      }
      glowIntensityRef.current = 0.45 + 0.55 * Math.sin((elapsed / 260) * Math.PI);
      draw();
      glowRafRef.current = requestAnimationFrame(step);
    };
    glowRafRef.current = requestAnimationFrame(step);
    return () => {
      if (glowRafRef.current !== null) {
        cancelAnimationFrame(glowRafRef.current);
        glowRafRef.current = null;
      }
    };
  }, [winnerIndex, spinning, dragging, draw]);

  useEffect(() => {
    lastSegmentRef.current = segmentIndexAtAngle(rotationRef.current, items.length);
    draw();
  }, [draw, items.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => draw());
    observer.observe(container);
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) draw();
    });

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [draw]);

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (glowRafRef.current !== null) cancelAnimationFrame(glowRafRef.current);
    if (pointerTimeoutRef.current) window.clearTimeout(pointerTimeoutRef.current);
  }, []);

  useImperativeHandle(ref, () => ({
    getRotation: () => rotationRef.current,
    spinTo(finalRotation, durationMs) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const startRotation = rotationRef.current;
      const totalDelta = finalRotation - startRotation;
      const direction = totalDelta >= 0 ? 1 : -1;
      const startTime = performance.now();

      const step = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        const eased = easeOutQuart(progress);
        rotationRef.current = startRotation + totalDelta * eased;
        draw();
        checkSegmentTick(rotationRef.current, direction);

        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          rotationRef.current = normalizeAngle(finalRotation);
          draw();
          callbacksRef.current.onSpinComplete?.();
        }
      };

      rafRef.current = requestAnimationFrame(step);
    },
  }), [checkSegmentTick, draw]);

  const handlePointerDown = (event) => {
    if (disabled || spinning || items.length < 2) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const el = containerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = Math.atan2(event.clientY - cy, event.clientX - cx);

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if synthetic or unsupported pointer capture.
    }

    callbacksRef.current.onGestureStart?.();
    callbacksRef.current.onDragChange?.(true);
    dragRef.current = {
      pointerId: event.pointerId,
      cx,
      cy,
      lastAngle: angle,
      totalDelta: 0,
      samples: [],
    };
    setDragging(true);
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dx = event.clientX - drag.cx;
    const dy = event.clientY - drag.cy;
    // Ignore tiny radius near the hub to prevent 180-degree angle jumps across the center.
    if (dx * dx + dy * dy < 144) return;

    const angle = Math.atan2(dy, dx);
    const delta = shortestAngleDelta(drag.lastAngle, angle);
    if (delta === 0) return;

    const now = performance.now();
    drag.lastAngle = angle;
    drag.totalDelta += delta;
    drag.samples.push({ delta, time: now });
    while (drag.samples.length > 0 && now - drag.samples[0].time > VELOCITY_WINDOW_MS) {
      drag.samples.shift();
    }

    rotationRef.current += delta;
    draw();
    checkSegmentTick(rotationRef.current, delta >= 0 ? 1 : -1);
  };

  const finishDrag = (event, shouldTriggerSpin) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    callbacksRef.current.onDragChange?.(false);

    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore capture release errors.
    }

    if (!shouldTriggerSpin || disabled || spinning || items.length < 2) return;

    const now = performance.now();
    const recent = drag.samples.filter((sample) => now - sample.time <= VELOCITY_WINDOW_MS);
    if (recent.length === 0) return;

    const deltaSum = recent.reduce((sum, sample) => sum + sample.delta, 0);
    const oldestTime = recent[0].time;
    const dtSec = Math.max((now - oldestTime) / 1000, 0.016);
    const velocity = deltaSum / dtSec;

    const fastFlick = Math.abs(velocity) >= MIN_FLICK_VELOCITY;
    const deliberateSwipe = Math.abs(drag.totalDelta) >= MIN_SLOW_FLICK_ANGLE
      && Math.abs(velocity) >= MIN_SLOW_FLICK_VELOCITY;

    if (fastFlick || deliberateSwipe) {
      const direction = velocity !== 0 ? Math.sign(velocity) : Math.sign(drag.totalDelta) || 1;
      callbacksRef.current.onFlickSpin?.({
        rotation: rotationRef.current,
        direction,
        velocity: Math.abs(velocity),
      });
    }
  };

  const interactiveClass = [
    "wheel-interactive",
    dragging ? "is-dragging" : "",
    spinning ? "is-spinning" : "",
    disabled ? "is-disabled" : "",
  ].filter(Boolean).join(" ");

  return (
    <div
      ref={containerRef}
      className={interactiveClass}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, true)}
      onPointerCancel={(e) => finishDrag(e, false)}
      role="application"
      aria-label="Interactive prize wheel. Drag or swipe to spin, or use the Spin the wheel button."
    >
      <div className="wheel-pointer" ref={pointerRef} aria-hidden="true">
        <svg width="34" height="38" viewBox="0 0 34 38" fill="none">
          <path
            d="M17 35L4 12C2.3 9 4.5 5 8 5H26C29.5 5 31.7 9 30 12L17 35Z"
            fill="#86509a"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="17" cy="13" r="4" fill="#ffc8dd" />
        </svg>
      </div>
      <canvas ref={canvasRef} className="wheel-canvas" />
      {children}
    </div>
  );
});

export default WheelCanvas;
