# Kawaii Random Wheel Picker — Agent Guide

Pastel random wheel picker built with React 18, Vite 8, HTML5 Canvas, and Web Audio. Deployed to GitHub Pages at `/KawaiRandomWheelPicker/`.

## Project Map

- `src/App.jsx` — Top-level layout (`MusicPlayer`, `WheelComponent`, `OptionForm`) wired to `useStoredOptions`.
- `src/component/WheelCanvas.jsx` — High-DPI interactive HTML5 Canvas wheel with Pointer Events drag/swipe physics, top pointer bounce, and `requestAnimationFrame` deceleration.
- `src/component/WheelComponent.jsx` — Spin orchestration, winner capture, no-repeat cycle tracking, recent history, and SFX triggers.
- `src/component/OptionForm.jsx` — Add/remove options, preset/custom color picker, duplicate validation, and save-status banner.
- `src/component/MusicPlayer.jsx` — Background music controls and accessible volume popover.
- `src/wheelLogic.js` — Pure, unit-tested helpers: `optionKey`, `pickOption`, `segmentIndexAtAngle`, `computeSpinTarget`, `computeSpinPlan`, `easeOutQuart`, `shortestAngleDelta`, `contrastTextColor`.
- `src/optionStorage.js` + `src/hooks/useStoredOptions.js` — `localStorage` persistence with Web Locks (`navigator.locks`) cross-tab conflict detection and corrupt-data protection.
- `src/sfxPlayback.js` + `src/hooks/useSfx.js` — Shared Web Audio context for low-latency SFX (`click.mp3`, `spin-end.mp3`, `meow.mp3`) with optional per-call gain.
- `src/musicPlayback.js` — Background music autoplay retry (`click`, `pointerup`, `keydown`) and preference storage.
- `tests/*.test.js` — Node built-in test runner (`node --test`) covering pure modules without a DOM harness.

## Commands

```bash
npm test         # Run unit tests (node --test)
npm run lint     # ESLint check
npm run build    # Production Vite build (base: /KawaiRandomWheelPicker/)
npm run dev      # Local dev server
npm run preview  # Preview production build
npm run deploy   # Build and publish dist/ to gh-pages branch
```

## Rules & Invariants That Break Things

- **Keep pure logic in `src/*.js`**: `tests/*.test.js` imports `src/*.js` directly under Node ESM without JSDOM. Do not import browser-only globals at module top level in `src/wheelLogic.js`, `src/optionStorage.js`, `src/musicPlayback.js`, or `src/sfxPlayback.js` (keep `window` access inside runtime callbacks/default adapters).
- **Fairness & drag-to-spin**: Flicking the wheel via mouse drag or touch swipe must still select the winner uniformly via `pickOption` (respecting `No repeats`) and compute the landing angle via `computeSpinTarget`. Never let drag physics bypass `No repeats` or allow steering to a specific slice.
- **Mobile touch & iOS Safari audio**:
  - Keep `touch-action: none` on `.wheel-interactive` so Android/iOS swipes rotate the wheel instead of scrolling the page.
  - Call `sfxPlayer.prepare(...)` synchronously inside the user gesture (`pointerdown` or button `click`) before any `await`, so iOS Safari unlocks the shared `AudioContext` before the delayed winner callback runs.
- **Storage safety**: Never overwrite unreadable/corrupt `localStorage` data (`unreadableRef` in `useStoredOptions.js`), and always guard `localStorage` writes with `navigator.locks` via `saveOptions`.
- **Vite base path**: `vite.config.js` sets `base: "/KawaiRandomWheelPicker/"`. Reference files in `public/` with relative paths (e.g. `images.png`, never `/public/images.png`).
- **Accessibility & reduced motion**: Keep touch targets `>= 44px`, maintain readable text contrast (`contrastTextColor`) for custom slice colors, and disable decorative transitions/animations under `prefers-reduced-motion: reduce` while keeping the wheel spin functional.

## Verification

Before finishing any change:
1. Run `npm test`, `npm run lint`, and `npm run build` — all must exit 0.
2. When modifying wheel rendering, pointer gestures, or layout, verify interactively in a browser (desktop mouse drag + mobile viewport touch drag, spin button, and console errors).
