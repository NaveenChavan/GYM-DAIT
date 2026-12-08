import type { WorkoutDay } from '@coachos/shared';

/** Day switcher and session heading for the workout logger. */

export function WorkoutDayHeader({
  days,
  activeDayIndex,
  onSelectDay,
  splitName,
  day,
  currentWeek,
  completed,
}: {
  days: readonly WorkoutDay[];
  activeDayIndex: number;
  onSelectDay: (dayIndex: number) => void;
  splitName: string;
  day: WorkoutDay;
  currentWeek: number;
  completed: boolean;
}) {
  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {days.map((planDay) => {
          const active = planDay.dayIndex === activeDayIndex;
          return (
            <button
              key={planDay.dayIndex}
              type="button"
              onClick={() => onSelectDay(planDay.dayIndex)}
              aria-pressed={active}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${
                active
                  ? 'border-gym-primary bg-gym-primary/15 text-gym-primary'
                  : 'border-gym-border bg-gym-surface text-gym-text-muted'
              }`}
            >
              Day {planDay.dayIndex}
            </button>
          );
        })}
      </div>

      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-gym-text-dim">{splitName}</p>
          <h2 className="text-lg font-semibold leading-snug">{day.dayTitle}</h2>
          <p className="text-xs text-gym-text-dim">
            ~{day.estimatedMinutes} min · {day.exercises.length} exercises ·
            Week {currentWeek}
          </p>
        </div>
        <span className={`badge ${completed ? 'badge-success' : 'badge-primary'}`}>
          {completed ? 'Completed' : 'Offline ready'}
        </span>
      </div>
    </>
  );
}
