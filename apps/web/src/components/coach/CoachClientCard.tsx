import { MessageCircle } from 'lucide-react';
import type { CoachClientSummary } from '../../lib/coachTypes';
import { ComplianceBadge } from '../ComplianceBadge';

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

/** One client row on the traffic-light compliance board. */

export function CoachClientCard({
  client,
  onClick,
}: {
  client: CoachClientSummary;
  onClick?: () => void;
}) {
  const profile = client.profile;
  const compliance = client.compliance;

  const cursor = onClick ? 'cursor-pointer' : '';

  return (
    <article
      className={`card space-y-3 ${cursor}`}
      onClick={onClick}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{client.client.name}</p>
          <p className="truncate text-[11px] text-gym-text-dim">
            {profile
              ? `${GOAL_LABEL[profile.goal] ?? profile.goal} · ${profile.experienceLevel} · ${profile.daysPerWeek} days/wk`
              : 'Onboarding not completed'}
          </p>
        </div>
        <ComplianceBadge status={compliance.status} reason={compliance.reason} />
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
        {client.whatsappUrl ? (
          <a
            href={client.whatsappUrl}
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
    </article>
  );
}
