import { useEffect, useRef } from "react";

const PASTEL_COLORS = [
  "#ffb3c6",
  "#ffdac1",
  "#b5ead7",
  "#c7ceea",
  "#ffd6ff",
  "#caffbf",
  "#fdffb6",
  "#a0c4ff",
  "#f48fb1",
];

const SHAPES = ["sparkle", "heart", "circle", "pill"];
const DURATION_MS = 2300;
const PARTICLE_COUNT = 56;

function drawHeart(ctx, size) {
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.4);
  ctx.bezierCurveTo(-s * 1.1, -s * 0.4, -s * 0.5, -s * 1.3, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.5, -s * 1.3, s * 1.1, -s * 0.4, 0, s * 0.4);
  ctx.closePath();
  ctx.fill();
}

function drawSparkle(ctx, size) {
  const outer = size * 0.72;
  const inner = size * 0.24;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 4;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function PastelConfetti({ burstId }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!burstId) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const originX = width * 0.5;
    const originY = Math.min(height * 0.36, 300);

    const particles = Array.from({ length: PARTICLE_COUNT }, (_, index) => {
      const spread = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 220 + Math.random() * 340;
      return {
        x: originX + (Math.random() - 0.5) * 80,
        y: originY + (Math.random() - 0.5) * 30,
        vx: Math.cos(spread) * speed,
        vy: Math.sin(spread) * speed - 60,
        size: 7 + Math.random() * 7,
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 7,
        swayPhase: Math.random() * Math.PI * 2,
        color: PASTEL_COLORS[index % PASTEL_COLORS.length],
        shape: SHAPES[index % SHAPES.length],
      };
    });

    let rafId = null;
    const start = performance.now();
    let lastTime = start;

    const frame = (now) => {
      const elapsed = now - start;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const fade = elapsed > DURATION_MS * 0.65
        ? Math.max(0, 1 - (elapsed - DURATION_MS * 0.65) / (DURATION_MS * 0.35))
        : 1;

      for (const p of particles) {
        p.vy += 520 * dt;
        p.vx *= 1 - 0.8 * dt;
        p.x += (p.vx + Math.sin(elapsed * 0.006 + p.swayPhase) * 28) * dt;
        p.y += p.vy * dt;
        p.rotation += p.vr * dt;

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        if (p.shape === "heart") {
          drawHeart(ctx, p.size);
        } else if (p.shape === "sparkle") {
          drawSparkle(ctx, p.size);
        } else if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.roundRect(-p.size * 0.5, -p.size * 0.24, p.size, p.size * 0.48, p.size * 0.24);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      if (elapsed < DURATION_MS) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        rafId = null;
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [burstId]);

  return <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />;
}

export default PastelConfetti;
