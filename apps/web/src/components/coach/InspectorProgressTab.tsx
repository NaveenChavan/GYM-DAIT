import { CheckCircle2, Dumbbell, RefreshCw, Scale, ShieldCheck, TrendingUp, WifiOff } from 'lucide-react';
import { EXERCISES } from '@coachos/shared';
import { useState } from 'react';
import { SimpleLineChart } from '../../components/SimpleLineChart';
import { AdherenceCard } from '../../components/progress/AdherenceCard';
import { BodyCheckinCard } from '../../components/progress/BodyCheckinCard';
import { DeloadBanner } from '../../components/progress/DeloadBanner';
import { flushSyncQueue, saveBodyCheckin } from '../../db/localDb';
import { localIsoDate } from '../../lib/workout';
import { useProgress } from '../../hooks/useProgress';
import { useAppStore } from '../../store/useAppStore';

const EXERCISE_NAMES = new Map(
  EXERCISES.map((exercise) => [exercise.id, exercise.name]),
);

function shortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : isoDate;
}

/** Progress tab content for the client inspector. */

export function InspectorProgressTab({ clientId }: { clientId: string }) {
  const { history, progression, loading, error, fromCache, reload } =
    useProgress();
  const [weightInput, setWeightInput] = useState('');
  const [savingCheckin, setSavingCheckin] = useState(false);
  const [checkinMessage, setCheckinMessage] = useState<string | null>(null);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(
    null,
  );

  const bodyweight = history?.bodyweight ?? [];
  const series = history?.e1rmSeries ?? [];
  const selectedSeries =
    series.find((row) => row.exerciseId === selectedExerciseId) ??
    series[0] ??
    null;
  const adherence = history?.adherence ?? null;

  async function saveCheckin() {
    const weight = Number(weightInput);
    if (!Number.isFinite(weight) || weight < 20 || weight > 400) {
      setCheckinMessage('Enter a bodyweight between 20 and 400 kg.');
      return;
    }
    const logDate = localIsoDate();
    const row = {
      id: `${clientId}_${logDate}_checkin`,
      clientId,
      logDate,
      weightKg: weight,
      waistCm: null,
      energyScore: null,
      sleepHours: null,
      notes: null,
      updatedAt: new Date().toISOString(),
    };
    setSavingCheckin(true);
    setCheckinMessage(null);
    try {
      await saveBodyCheckin(row as any);
      setWeightInput('');
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setCheckinMessage('Check-in saved on this device. It syncs when you reconnect.');
      } else {
        await flushSyncQueue();
        setCheckinMessage('Check-in saved. Chart refreshed.');
        reload();
      }
    } catch {
      setCheckinMessage('Could not save this check-in. Try again.');
    } finally {
      setSavingCheckin(false);
    }
  }

  return (
    <div className="space-y-4">
      {fromCache ? (
        <div className="flex items-center gap-2 rounded-xl border border-gym-warning/40 bg-gym-warning/10 px-3 py-2 text-xs text-gym-warning">
          <WifiOff className="h-4 w-4 shrink-0" />
          Offline — showing your last synced progress snapshot.
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <div className="card h-28 animate-pulse bg-gym-surface" />
          <div className="card h-44 animate-pulse bg-gym-surface" />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-danger">{error}</p>
          <button type="button" className="btn-secondary" onClick={reload}>
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : null}

      {!loading && !error && history ? (
        <>
          <DeloadBanner progression={progression} />

          <div className="grid grid-cols-2 gap-3">
            <AdherenceCard
              label="Workouts · 7 days"
              percent={adherence?.workoutPercent ?? null}
              detail={`${adherence?.workoutsCompleted ?? 0} of ${adherence?.workoutsPlanned ?? 0} planned`}
            />
            <AdherenceCard
              label="Meals · 7 days"
              percent={adherence?.dietPercent ?? null}
              detail={`${adherence?.mealsLogged ?? 0} of ${adherence?.mealsPlanned ?? 0} check-ins`}
            />
          </div>

          <BodyCheckinCard
            userId={clientId}
            points={bodyweight}
            onSaved={reload}
          />

          <div className="card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Dumbbell className="h-4 w-4 text-gym-primary" />
                <h2 className="font-medium">E1RM trend</h2>
              </div>
              <TrendingUp className="h-4 w-4 text-gym-success" />
            </div>
            {series.length > 0 ? (
              <>
                <label htmlFor="inspector-e1rm" className="sr-only">
                  Exercise
                </label>
                <select
                  id="inspector-e1rm"
                  className="input h-11"
                  value={selectedSeries?.exerciseId ?? ''}
                  onChange={(event) => setSelectedExerciseId(event.target.value)}
                >
                  {series.map((row) => (
                    <option key={row.exerciseId} value={row.exerciseId}>
                      {EXERCISE_NAMES.get(row.exerciseId) ?? row.exerciseId}
                    </option>
                  ))}
                </select>
                <SimpleLineChart
                  points={(selectedSeries?.points ?? []).map((point) => ({
                    label: shortDate(point.date),
                    value: point.e1rm,
                  }))}
                  ariaLabel="Estimated one-rep max trend"
                  unit="kg"
                />
              </>
            ) : (
              <p className="text-xs text-gym-text-dim">
                Complete a weighted set to start your E1RM trend.
              </p>
            )}
            <p className="text-[11px] text-gym-text-dim">
              {history.sessions.length} session(s) in the last{' '}
              {history.windowDays} days.
            </p>
          </div>
        </>
      ) : null}

      <div className="flex items-start gap-2 rounded-xl border border-gym-border bg-gym-surface px-3 py-2 text-[11px] leading-relaxed text-gym-text-dim">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gym-success" />
        Progress trends are guidance, not medical advice. Weight can fluctuate
        with water, salt and menstrual cycles — judge the 7-day average.
      </div>
    </div>
  );
}
