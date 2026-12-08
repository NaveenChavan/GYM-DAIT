import { LogOut } from 'lucide-react';

/** Sticky wizard header with step progress and a sign-out escape hatch. */

export function OnboardingHeader({
  step,
  planReady,
  onSignOut,
}: {
  step: number;
  planReady: boolean;
  onSignOut: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-gym-border bg-gym-bg/95 backdrop-blur">
      <div className="mx-auto w-full max-w-2xl px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-gym-primary" />
            <span className="font-semibold tracking-tight">CoachOS</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gym-text-dim">
              {planReady ? 'Plan ready' : `Step ${step} of 6`}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="btn-ghost h-9 w-9 !p-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        {!planReady ? (
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((index) => (
              <span
                key={index}
                className={`h-1 flex-1 rounded-full ${
                  index <= step ? 'bg-gym-primary' : 'bg-gym-border'
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>
    </header>
  );
}
