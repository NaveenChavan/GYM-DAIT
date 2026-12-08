import { MessageCircle, Trash2, UserRound } from 'lucide-react';
import type { ClientInspectorResponse } from '../../lib/coachTypes';
import { unlinkCoachClient } from '../../lib/coachInspector';

const GOAL_LABEL: Record<string, string> = {
  fat_loss: 'Fat loss',
  hypertrophy: 'Hypertrophy',
  recomp: 'Recomp',
  powerlifting_sbd: 'Powerlifting (SBD)',
  general_strength: 'General strength',
};

function lastActivityLabel(date: string | null): string {
  if (!date) {
    return 'No activity yet';
  }
  return `Last activity ${date}`;
}

/** Profile + compliance header for the client inspector. */

export function InspectorHeader({
  inspector,
  onUnlink,
  savingUnlink,
  actionError,
}: {
  inspector: ClientInspectorResponse;
  onUnlink: () => void;
  savingUnlink: boolean;
  actionError: string | null;
}) {
  const profile = inspector.profile;
  const compliance = inspector.compliance;

  const statusStyles = {
    new: 'badge bg-gym-info/20 text-gym-info',
    green: 'badge-success',
    yellow: 'badge-warning',
    red: 'badge-danger',
  } as const;

  const statusLabels = {
    new: 'New',
    green: 'On Track',
    yellow: 'Slipping',
    red: 'Drop-off Risk',
  } as const;

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm text-gym-text-muted">Coach mode</p>
          <h1 className="text-2xl font-semibold truncate">
            {inspector.client.name}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {inspector.whatsappUrl ? (
            <a
              href={inspector.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary min-h-10 shrink-0 !px-3 text-xs"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          ) : null}
          <button
            type="button"
            onClick={onUnlink}
            disabled={savingUnlink}
            className="btn-secondary min-h-10 shrink-0 !px-3 text-xs text-gym-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Unlink
          </button>
        </div>
      </div>

      {actionError ? (
        <p role="alert" className="text-xs text-gym-danger">
          {actionError}
        </p>
      ) : null}

      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserRound className="h-4 w-4 text-gym-primary" />
            <h2 className="font-medium">Profile</h2>
          </div>
          <span className="badge badge-primary">
            {profile?.experienceLevel ?? '—'} · {profile?.daysPerWeek ?? '—'} days/wk
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div>
            <p className="text-gym-text-dim">Goal</p>
            <p className="font-medium">
              {profile ? GOAL_LABEL[profile.goal] ?? profile.goal : '—'}
            </p>
          </div>
          <div>
            <p className="text-gym-text-dim">Session</p>
            <p className="font-medium">
              {profile?.sessionMinutes ?? '—'} min
            </p>
          </div>
          <div>
            <p className="text-gym-text-dim">Meals/day</p>
            <p className="font-medium">
              {profile?.mealsPerDay ?? '—'}
            </p>
          </div>
        </div>
        {profile?.healthConditions.length ? (
          <div className="flex flex-wrap gap-1.5">
            {profile.healthConditions.map((c) => (
              <span key={c} className="badge badge-warning">
                {c}
              </span>
            ))}
          </div>
        ) : null}
        {profile?.injuryFlags.length ? (
          <div className="flex flex-wrap gap-1.5">
            {profile.injuryFlags.map((f) => (
              <span key={f} className="badge badge-danger">
                {f}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="card space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-medium">{inspector.client.name}</p>
            <p className="truncate text-[11px] text-gym-text-dim">
              {profile
                ? `${GOAL_LABEL[profile.goal] ?? profile.goal} · ${profile.experienceLevel} · ${profile.daysPerWeek} days/wk`
                : 'Onboarding not completed'}
            </p>
          </div>
          <span className={statusStyles[compliance.status]}>
            {statusLabels[compliance.status]}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-gym-surface-elevated px-3 py-2">
            <p className="font-mono text-sm font-semibold text-gym-primary">
              {compliance.workoutPercent}%
            </p>
            <p className="text-[11px] text-gym-text-dim">
              workouts · {compliance.workoutsCompleted}/{compliance.workoutsExpected}
            </p>
          </div>
          <div className="rounded-xl bg-gym-surface-elevated px-3 py-2">
            <p className="font-mono text-sm font-semibold text-gym-primary">
              {compliance.mealPercent}%
            </p>
            <p className="text-[11px] text-gym-text-dim">
              meals · {compliance.mealsLogged}/{compliance.mealsExpected}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-gym-text-dim">
            {lastActivityLabel(compliance.lastActivityDate)}
          </p>
          {inspector.whatsappUrl ? (
            <a
              href={inspector.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary min-h-9 shrink-0 !px-3 text-xs"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          ) : (
            <span className="text-[11px] text-gym-text-dim">No WhatsApp number</span>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-gym-text-dim">
          {compliance.reason}
        </p>
      </div>
    </>
  );
}
