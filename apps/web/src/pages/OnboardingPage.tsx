import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cacheActivePlans } from '../db/localDb';
import { sendCoachLinkRequest, submitOnboarding } from '../lib/session';
import { useAppStore } from '../store/useAppStore';
import { ErrorBanner } from '../components/onboarding/Fields';
import { OnboardingHeader } from '../components/onboarding/OnboardingHeader';
import { PlanReveal, type CoachLinkOutcome } from '../components/onboarding/PlanReveal';
import { StepBasics } from '../components/onboarding/StepBasics';
import { StepCoach } from '../components/onboarding/StepCoach';
import { StepDiet } from '../components/onboarding/StepDiet';
import { StepHealth } from '../components/onboarding/StepHealth';
import { StepTracking } from '../components/onboarding/StepTracking';
import { StepTraining } from '../components/onboarding/StepTraining';
import {
  validateDraft,
  validateStep,
} from '../components/onboarding/payload';
import {
  INITIAL_DRAFT,
  STEP_TITLES,
  type OnboardingDraft,
} from '../components/onboarding/types';
import type { OnboardingResponse } from '../lib/apiTypes';

/** 6-step branching onboarding wizard with an instant plan reveal. */

export function OnboardingPage() {
  const user = useAppStore((state) => state.user);
  const setHasProfile = useAppStore((state) => state.setHasProfile);
  const logout = useAppStore((state) => state.logout);
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<OnboardingDraft>(INITIAL_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<OnboardingResponse | null>(null);
  const [coachOutcome, setCoachOutcome] = useState<CoachLinkOutcome | null>(
    null,
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, result]);

  function update<K extends keyof OnboardingDraft>(
    key: K,
    value: OnboardingDraft[K],
  ) {
    setDraft((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit() {
    const checked = validateDraft(draft);
    if (!checked.ok) {
      setError(checked.message);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await submitOnboarding(checked.data);
      let outcome: CoachLinkOutcome | null = null;
      const coachCode = draft.coachCode.trim().toUpperCase();
      if (draft.coachMode === 'coach' && coachCode) {
        try {
          const link = await sendCoachLinkRequest(coachCode);
          outcome = {
            status: 'sent',
            coachName: link.request.coach.name,
          };
        } catch (caught) {
          outcome = {
            status: 'failed',
            message:
              caught instanceof Error
                ? caught.message
                : 'Could not send the request.',
          };
        }
      }
      setCoachOutcome(outcome);
      setResult(response);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not generate your plan. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNext() {
    const problem = validateStep(step, draft, user?.coachCode ?? null);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    if (step < 6) {
      setStep(step + 1);
      return;
    }
    await handleSubmit();
  }

  async function finishOnboarding() {
    if (!result) {
      return;
    }
    try {
      await cacheActivePlans({
        profile: result.profile,
        workoutPlan: {
          id: result.planIds.workoutPlanId,
          version: 1,
          approvalStatus: result.approvalStatus,
          splitName: result.workoutPlan.splitName,
          currentWeek: 1,
          isDeloadWeek: false,
          coachingNotes: result.workoutPlan.safetyBanner || null,
          plan: result.workoutPlan,
        },
        dietPlan:
          result.dietPlan && result.planIds.dietPlanId
            ? {
                id: result.planIds.dietPlanId,
                approvalStatus: result.approvalStatus,
                lowGiMode: result.dietPlan.lowGiMode,
                plan: result.dietPlan,
              }
            : null,
        lastWeightsByExercise: {},
      });
    } catch {
      // The dashboard will hydrate from D1 when IndexedDB is unavailable.
    }
    setHasProfile(true);
    navigate('/', { replace: true });
  }

  async function handleSignOut() {
    await logout();
    // OnboardingRoute redirects to /auth once the session is cleared.
  }

  if (!user) {
    return null;
  }

  const currentUser = user;

  function renderStep() {
    switch (step) {
      case 1:
        return <StepCoach draft={draft} update={update} user={currentUser} />;
      case 2:
        return <StepBasics draft={draft} update={update} user={currentUser} />;
      case 3:
        return <StepHealth draft={draft} update={update} />;
      case 4:
        return <StepTraining draft={draft} update={update} />;
      case 5:
        return <StepTracking draft={draft} update={update} />;
      case 6:
        return <StepDiet draft={draft} update={update} />;
      default:
        return null;
    }
  }

  return (
    <div className="min-h-screen bg-gym-bg text-gym-text">
      <OnboardingHeader
        step={step}
        planReady={result !== null}
        onSignOut={() => void handleSignOut()}
      />

      <main className="mx-auto w-full max-w-2xl px-4 py-5">
        {result ? (
          <PlanReveal
            result={result}
            coachOutcome={coachOutcome}
            onContinue={() => void finishOnboarding()}
          />
        ) : (
          <>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gym-primary">
              {STEP_TITLES[step - 1]}
            </p>
            {renderStep()}
            {error ? (
              <div className="mt-4">
                <ErrorBanner message={error} />
              </div>
            ) : null}
            <div className="mt-6 flex gap-3">
              {step > 1 ? (
                <button
                  type="button"
                  className="btn-secondary min-h-12 px-5"
                  disabled={submitting}
                  onClick={() => {
                    setError(null);
                    setStep(step - 1);
                  }}
                >
                  Back
                </button>
              ) : null}
              <button
                type="button"
                className="btn-primary min-h-12 flex-1 text-base"
                disabled={submitting}
                onClick={() => void handleNext()}
              >
                {submitting
                  ? 'Building your plan…'
                  : step === 6
                    ? 'Generate my plan'
                    : 'Continue'}
              </button>
            </div>
            <p className="mt-4 text-center text-[11px] leading-relaxed text-gym-text-dim">
              General fitness and nutrition guidance only — not medical advice.
              Your data stays on this device until you sync it.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
