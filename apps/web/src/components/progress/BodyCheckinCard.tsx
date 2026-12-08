import { useState } from 'react';
import { Scale } from 'lucide-react';
import type { BodyCheckinSync } from '@coachos/shared';
import type { BodyweightPoint } from '../../lib/apiTypes';
import { SimpleLineChart } from '../SimpleLineChart';
import { flushSyncQueue, saveBodyCheckin } from '../../db/localDb';
import { localIsoDate } from '../../lib/workout';

function shortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : isoDate;
}

/** Bodyweight check-in plus the 7-day rolling-average chart. */

export function BodyCheckinCard({
  userId,
  points,
  onSaved,
}: {
  userId: string;
  points: readonly BodyweightPoint[];
  onSaved: () => void;
}) {
  const [weightInput, setWeightInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const latest = points[points.length - 1] ?? null;

  async function saveCheckin() {
    const weight = Number(weightInput);
    if (!Number.isFinite(weight) || weight < 20 || weight > 400) {
      setMessage('Enter a bodyweight between 20 and 400 kg.');
      return;
    }
    const logDate = localIsoDate();
    const row: BodyCheckinSync = {
      id: `${userId}_${logDate}_checkin`,
      clientId: userId,
      logDate,
      weightKg: weight,
      waistCm: null,
      energyScore: null,
      sleepHours: null,
      notes: null,
      updatedAt: new Date().toISOString(),
    };
    setSaving(true);
    setMessage(null);
    try {
      await saveBodyCheckin(row);
      setWeightInput('');
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setMessage('Check-in saved on this device. It syncs when you reconnect.');
      } else {
        await flushSyncQueue();
        setMessage('Check-in saved. Chart refreshed.');
        onSaved();
      }
    } catch {
      setMessage('Could not save this check-in. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-gym-primary" />
          <h2 className="font-medium">Bodyweight trend</h2>
        </div>
        <span className="badge badge-primary">7-day avg</span>
      </div>

      {latest ? (
        <p className="text-xs text-gym-text-dim">
          Latest {latest.weightKg} kg · rolling {latest.rolling7DayAvg} kg on{' '}
          {shortDate(latest.date)}
        </p>
      ) : (
        <p className="text-xs text-gym-text-dim">
          Log a check-in to smooth out water and cycle fluctuations.
        </p>
      )}

      <SimpleLineChart
        points={points.map((point) => ({
          label: shortDate(point.date),
          value: point.rolling7DayAvg,
        }))}
        ariaLabel="7-day rolling average bodyweight"
        unit="kg"
        emptyLabel="No body check-ins yet."
      />

      <div className="flex items-end gap-2">
        <div className="flex-1 space-y-1.5">
          <label htmlFor="checkin-weight" className="label !mb-0">
            Today&apos;s weight (kg)
          </label>
          <input
            id="checkin-weight"
            type="number"
            inputMode="decimal"
            min={20}
            max={400}
            step={0.1}
            className="input h-11 font-mono"
            value={weightInput}
            onChange={(event) => setWeightInput(event.target.value)}
            placeholder="e.g. 78.4"
          />
        </div>
        <button
          type="button"
          onClick={() => void saveCheckin()}
          disabled={saving}
          className="btn-primary min-h-11"
        >
          {saving ? 'Saving…' : 'Log'}
        </button>
      </div>
      {message ? (
        <p className="text-[11px] text-gym-text-dim">{message}</p>
      ) : null}
    </div>
  );
}
