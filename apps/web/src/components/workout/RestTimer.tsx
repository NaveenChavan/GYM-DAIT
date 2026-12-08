import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';

function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Lightweight manual rest countdown. Starts automatically after a set is
 * logged, but can be paused or reset at any time.
 */

export function RestTimer({
  seconds,
  resetKey,
}: {
  seconds: number;
  resetKey: number;
}) {
  const safeSeconds = Math.max(0, Math.min(600, seconds));
  const [remaining, setRemaining] = useState(safeSeconds);
  const [running, setRunning] = useState(false);
  const lastReset = useRef(resetKey);

  useEffect(() => {
    if (lastReset.current === resetKey) {
      return;
    }
    lastReset.current = resetKey;
    setRemaining(safeSeconds);
    setRunning(safeSeconds > 0);
  }, [resetKey, safeSeconds]);

  useEffect(() => {
    if (!running) {
      return;
    }
    if (remaining <= 0) {
      setRunning(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setRemaining((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [running, remaining]);

  function reset() {
    setRemaining(safeSeconds);
    setRunning(false);
  }

  return (
    <div className="flex items-center gap-2 rounded-xl border border-gym-border bg-gym-surface px-3 py-2">
      <Timer className="h-4 w-4 shrink-0 text-gym-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wide text-gym-text-dim">
          Rest timer
        </p>
        <p
          className={`font-mono text-lg font-semibold ${
            remaining === 0 ? 'text-gym-success' : 'text-gym-text'
          }`}
          aria-live="polite"
        >
          {formatSeconds(remaining)}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setRunning((value) => !value)}
        disabled={remaining === 0}
        className="btn-secondary h-11 w-11 !p-0"
        aria-label={running ? 'Pause rest timer' : 'Start rest timer'}
      >
        {running ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
      </button>
      <button
        type="button"
        onClick={reset}
        className="btn-secondary h-11 w-11 !p-0"
        aria-label="Reset rest timer"
      >
        <RotateCcw className="h-4 w-4" />
      </button>
    </div>
  );
}
