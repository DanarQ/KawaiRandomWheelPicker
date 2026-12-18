import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ghost, Cat } from "react-kawaii";
import WheelCanvas from "./WheelCanvas";
import PastelConfetti from "./PastelConfetti";
import useSfx from "../hooks/useSfx";
import { sfxPlayer } from "../sfxPlayback";
import clickSfx from "../assets/sfx/click.mp3";
import spinEndSfx from "../assets/sfx/spin-end.mp3";
import Meowsfx from "../assets/sfx/meow.mp3";
import { computeSpinPlan, computeSpinTarget, optionKey, pickOption } from "../wheelLogic";

function WheelComponent({ data, onSpinningChange, disabled }) {
  const [mustSpin, setMustSpin] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState(null);
  const [winnerIndex, setWinnerIndex] = useState(null);
  const [burstId, setBurstId] = useState(0);
  const [history, setHistory] = useState([]);
  const [noRepeat, setNoRepeat] = useState(false);
  const [used, setUsed] = useState([]);
  const pendingSpin = useRef(null);
  const wheelRef = useRef(null);

  const playClick = useSfx(clickSfx);
  const playSpinEnd = useSfx(spinEndSfx);
  const playMeow = useSfx(Meowsfx);

  useEffect(() => () => {
    if (pendingSpin.current) {
      pendingSpin.current = null;
      onSpinningChange(false);
    }
  }, [onSpinningChange]);

  const prepareAudio = useCallback(() => {
    // Unlock audio during the gesture and preload both delayed winner effects.
    sfxPlayer.prepare([clickSfx, spinEndSfx, Meowsfx]).catch(() => {});
  }, []);

  const beginSpin = useCallback(({ direction = 1, velocity = 9, withClickSound = false } = {}) => {
    if (disabled || pendingSpin.current || data.length < 2 || !wheelRef.current) return;
    prepareAudio();
    if (withClickSound) playClick();

    const selection = pickOption(data, noRepeat ? used : []);
    if (!selection) return;

    const winner = data[selection.index].option;
    const currentRotation = wheelRef.current.getRotation();
    const { extraTurns, durationMs } = computeSpinPlan(velocity);
    const offsetFraction = 0.22 + Math.random() * 0.56;
    const { finalRotation } = computeSpinTarget({
      currentRotation,
      winnerIndex: selection.index,
      count: data.length,
      direction,
      extraTurns,
      offsetFraction,
    });

    // Capture the winner at spin start, independently of the animation callback.
    pendingSpin.current = { index: selection.index, winner, used: selection.used };
    onSpinningChange(true);
    setMustSpin(true);
    setResult(null);
    setWinnerIndex(null);
    wheelRef.current.spinTo(finalRotation, durationMs);
  }, [data, disabled, noRepeat, onSpinningChange, playClick, prepareAudio, used]);

  const handleSpinClick = () => {
    beginSpin({ direction: 1, velocity: 9, withClickSound: true });
  };

  const handleFlickSpin = useCallback(({ direction, velocity }) => {
    beginSpin({ direction, velocity, withClickSound: false });
  }, [beginSpin]);

  const handleSegmentTick = useCallback(() => {
    playClick({ volume: 0.25 });
  }, [playClick]);

  const handleStopSpinning = useCallback(() => {
    const completed = pendingSpin.current;
    if (!completed) return;
    pendingSpin.current = null;
    setMustSpin(false);
    onSpinningChange(false);
    setResult(completed.winner);
    setWinnerIndex(completed.index);
    setBurstId((value) => value + 1);
    setHistory((previous) => [completed.winner, ...previous].slice(0, 20));
    // Existing saved duplicates also count as the same name in no-repeat mode.
    setUsed(data.map((_, index) => index).filter((index) =>
      completed.used.includes(index) || optionKey(data[index].option) === optionKey(completed.winner),
    ));
    playSpinEnd();
    playMeow();
  }, [data, onSpinningChange, playMeow, playSpinEnd]);

  const segments = data.length;
  const maxLen = data.reduce((max, item) => Math.max(max, item.option.length), 0);
  // Score combines text length and segment count (more segments = narrower arc)
  const score = maxLen + segments * 0.8;
  const fontSize = score > 32 ? 10 : score > 24 ? 12 : score > 16 ? 14 : score > 10 ? 15 : 17;
  // Truncate earlier when there are many segments
  const TRUNCATE_AT = segments > 12 ? 10 : segments > 8 ? 13 : segments > 5 ? 16 : 20;
  const numberedLabels = segments > 12 || maxLen > TRUNCATE_AT;
  const wheelData = useMemo(() => data.map((item, index) => ({
    ...item,
    option: numberedLabels ? String(index + 1) : item.option,
  })), [data, numberedLabels]);

  const wheelFontSize = numberedLabels ? (segments <= 12 ? 22 : segments <= 30 ? 18 : 13) : fontSize;
  const catMood = mustSpin ? "shocked" : dragging ? "excited" : result ? "blissful" : "happy";
  const catStateClass = mustSpin
    ? "is-spinning"
    : dragging
      ? "is-dragging"
      : result
        ? "is-celebrating"
        : "is-idle";

  return (
    <div className="wheel-section">
      <PastelConfetti burstId={burstId} />
      <div className="wheel-wrapper">
        {data.length >= 2 ? (
          <WheelCanvas
            ref={wheelRef}
            items={wheelData}
            fontSize={wheelFontSize}
            textDistance={numberedLabels ? 82 : 66}
            numberedLabels={numberedLabels}
            winnerIndex={winnerIndex}
            spinning={mustSpin}
            disabled={disabled}
            onGestureStart={prepareAudio}
            onDragChange={setDragging}
            onFlickSpin={handleFlickSpin}
            onSegmentTick={handleSegmentTick}
            onSpinComplete={handleStopSpinning}
          >
            <div className={`wheel-center ${catStateClass}`}>
              <Cat
                size={130}
                mood={catMood}
                color="#ffc8dd"
              />
            </div>
          </WheelCanvas>
        ) : (
          <div className="wheel-placeholder">
            <Ghost size={120} mood="sad" color="#c7ceea" />
            <p>Add at least 2 options!</p>
          </div>
        )}
      </div>
      {data.length >= 2 && (
        <p className="wheel-hint">Drag or swipe the wheel to spin, or tap the button below</p>
      )}
      <button
        type="button"
        className="spin-btn"
        onClick={handleSpinClick}
        disabled={disabled || mustSpin || data.length < 2}
      >
        {mustSpin ? "Spinning…" : "Spin the wheel"}
      </button>

      {result && (
        <div key={burstId} className="result-card" role="status" aria-live="polite">
          <Cat size={72} mood="blissful" color="#ffc8dd" />
          <div className="result-text">
            <span className="result-label">The wheel chose...</span>
            <span className="result-value">{result}</span>
          </div>
          <span className="result-sparkles" aria-hidden="true">✦</span>
        </div>
      )}
      <div className="wheel-settings">
        <label className="mode-toggle">
          <input type="checkbox" checked={noRepeat} disabled={mustSpin || disabled} onChange={(event) => {
            setNoRepeat(event.target.checked);
            setUsed([]);
          }} />
          <span>No repeats</span>
        </label>
        {noRepeat && <p className="cycle-progress">{new Set(used.map((index) => optionKey(data[index].option))).size} / {new Set(data.map((item) => optionKey(item.option))).size} names picked this cycle</p>}
      </div>
      <details className="spin-history">
        <summary>Recent results <span className="count-badge">{history.length}</span></summary>
        {history.length > 0 ? <>
          <div className="history-header"><span>Newest first</span><button type="button" disabled={mustSpin || disabled} onClick={() => setHistory([])}>Clear</button></div>
          <ol>{history.map((winner, index) => <li key={`${winner}-${index}`}>{winner}</li>)}</ol>
        </> : <p className="wheel-note">Your results will appear here after a spin.</p>}
      </details>
      {numberedLabels && <p className="wheel-note numbered-note">Numbers on the wheel match the names in Options.</p>}
      <details className="wheel-help">
        <summary>How it works</summary>
        <p>Drag or swipe the wheel in either direction, or tap Spin the wheel. Each entry has an equal chance on every spin. Repeated winners are possible.</p>
        <p>Turn on No repeats to pick every name once before a new cycle starts.</p>
        <p>Options save in this browser. Refreshing or editing options (including updates from another tab) resets the result, mode, cycle, and recent results. The last 20 results are kept until then.</p>
      </details>
    </div>
  );
}

export default WheelComponent;
