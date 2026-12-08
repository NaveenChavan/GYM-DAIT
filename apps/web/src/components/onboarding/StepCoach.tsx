import { Copy, Link2, UserRound, Users } from 'lucide-react';
import type { AuthUserView } from '../../lib/apiTypes';
import { Field, SectionHeading } from './Fields';import type { StepProps } from './types';

/**
 * Step 1 — solo training, a Coach ID request, or coach-account setup.
 * Coach accounts also complete personal onboarding in Personal Mode.
 */

export function StepCoach({
  draft,
  update,
  user,
}: StepProps & { user: AuthUserView }) {
  if (user.role === 'coach') {
    const code = user.coachCode ?? 'COACH-?????';
    return (
      <div className="space-y-5">
        <SectionHeading
          title="Your coach account is ready"
          description="Share this Coach ID with clients. You can also use CoachOS for your own training in Personal Mode."
        />
        <div className="card-elevated flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-gym-text-dim">
              Your Coach ID
            </p>
            <p className="mt-1 font-mono text-xl font-semibold text-gym-primary">
              {code}
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary !px-3"
            aria-label="Copy Coach ID"
            onClick={() => {
              void navigator.clipboard?.writeText(code);
            }}
          >
            <Copy className="h-4 w-4" />
            Copy
          </button>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-gym-border bg-gym-surface p-3 text-sm text-gym-text-muted">
          <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-gym-primary" />
          <p>
            You will finish the same personal setup so your own workouts and
            diet plan are generated. Coach tools unlock automatically after
            onboarding.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionHeading
        title="How are you training?"
        description="Train solo, or link the Coach ID your coach shared with you."
      />
      <div className="grid gap-3">
        <button
          type="button"
          aria-pressed={draft.coachMode === 'solo'}
          onClick={() => update('coachMode', 'solo')}
          className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
            draft.coachMode === 'solo'
              ? 'border-gym-primary bg-gym-primary/10'
              : 'border-gym-border bg-gym-surface hover:border-gym-text-dim'
          }`}
        >
          <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-gym-primary" />
          <span>
            <span className="block font-medium">Train solo</span>
            <span className="mt-0.5 block text-sm text-gym-text-muted">
              Your plan is generated instantly and you can start today.
            </span>
          </span>
        </button>

        <button
          type="button"
          aria-pressed={draft.coachMode === 'coach'}
          onClick={() => update('coachMode', 'coach')}
          className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors ${
            draft.coachMode === 'coach'
              ? 'border-gym-primary bg-gym-primary/10'
              : 'border-gym-border bg-gym-surface hover:border-gym-text-dim'
          }`}
        >
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-gym-primary" />
          <span>
            <span className="block font-medium">I have a Coach ID</span>
            <span className="mt-0.5 block text-sm text-gym-text-muted">
              Send a link request. Your coach can review and edit your plan.
            </span>
          </span>
        </button>
      </div>

      {draft.coachMode === 'coach' ? (
        <div className="space-y-3">
          <Field
            label="Coach ID"
            htmlFor="coach-code"
            hint="Looks like COACH-7K2QF. Your coach must accept the request."
          >
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gym-text-dim" />
              <input
                id="coach-code"
                type="text"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="input pl-10 font-mono uppercase"
                placeholder="COACH-XXXXX"
                value={draft.coachCode}
                onChange={(event) =>
                  update('coachCode', event.target.value.toUpperCase())
                }
              />
            </div>
          </Field>
          <p className="text-xs leading-relaxed text-gym-text-dim">
            One active coach per client. You can unlink and switch coaches at
            any time from your profile.
          </p>
        </div>
      ) : null}
    </div>
  );
}
