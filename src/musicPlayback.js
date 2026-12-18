export const MUSIC_STORAGE_KEY = "kawai-wheel-music-v1";

export function loadMusicPreferences(storage) {
  try {
    const saved = JSON.parse(storage.getItem(MUSIC_STORAGE_KEY));
    return {
      enabled: typeof saved?.enabled === "boolean" ? saved.enabled : true,
      volume: Number.isFinite(saved?.volume) && saved.volume >= 0 && saved.volume <= 1 ? saved.volume : 0.5,
    };
  } catch {
    return { enabled: true, volume: 0.5 };
  }
}

const RETRY_EVENTS = ["pointerdown", "touchstart", "touchend", "pointerup", "click", "keydown"];

export function startMusicPlayback(audio, events, initial, onPreferences) {
  let preferences = { ...initial };
  let disposed = false;
  let retryPending = false;

  const removeRetry = () => {
    for (const type of RETRY_EVENTS) {
      events.removeEventListener(type, retry, true);
    }
  };
  const play = (fromRetry = false) => {
    if (disposed || !preferences.enabled) return;
    if (fromRetry) retryPending = true;
    // A blocked or unsupported player stays paused, without changing preference.
    try {
      const attempt = audio.play();
      if (attempt && typeof attempt.then === "function") {
        attempt.then(
          () => {
            if (fromRetry) retryPending = false;
            if (!disposed && preferences.enabled) removeRetry();
          },
          () => {
            if (fromRetry) retryPending = false;
          },
        );
      } else if (fromRetry) {
        retryPending = false;
      }
    } catch {
      if (fromRetry) retryPending = false;
      /* Playback is best effort. */
    }
  };
  const retry = (event) => {
    if (disposed || !preferences.enabled) return;
    if (!event.isTrusted || event.target?.closest?.("[data-music-toggle]")) return;
    if (event.type === "keydown" && ["Tab", "Escape", "Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
    if (!audio.paused) {
      removeRetry();
      return;
    }
    if (retryPending) return;
    play(true);
  };
  const handlePlaying = () => {
    if (disposed || !preferences.enabled) audio.pause();
    else removeRetry();
  };
  const applyVolume = () => {
    audio.volume = preferences.volume;
    audio.muted = preferences.volume === 0;
  };

  applyVolume();
  audio.addEventListener("playing", handlePlaying);
  if (preferences.enabled) {
    for (const type of RETRY_EVENTS) {
      events.addEventListener(type, retry, true);
    }
    play(false);
  }

  return {
    toggle() {
      removeRetry();
      preferences = { ...preferences, enabled: audio.paused };
      onPreferences(preferences);
      if (preferences.enabled) play();
      else audio.pause();
    },
    setVolume(volume) {
      preferences = { ...preferences, volume };
      applyVolume();
      onPreferences(preferences);
    },
    destroy() {
      disposed = true;
      removeRetry();
      audio.removeEventListener("playing", handlePlaying);
      audio.pause();
    },
  };
}
