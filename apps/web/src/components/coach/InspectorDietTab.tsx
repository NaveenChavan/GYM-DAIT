import { ShieldCheck, Trash2, Utensils } from 'lucide-react';
import { useState } from 'react';
import { DietPlanEditorDrawer } from './DietPlanEditorDrawer';
import { pushCoachDietPlan } from '../../lib/coachInspector';
import type { DietPlanJSON } from '@coachos/shared';

/** Diet plan tab for the client inspector. */

export function InspectorDietTab({
  dietPlan,
  clientId,
}: {
  dietPlan: any;
  clientId: string;
}) {
  const [dietEditorOpen, setDietEditorOpen] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleSaveDiet = async (plan: DietPlanJSON) => {
    setSavingPlan(true);
    setActionError(null);
    try {
      await pushCoachDietPlan(clientId, plan);
      setDietEditorOpen(false);
    } catch (caught) {
      setActionError(
        caught instanceof Error
          ? caught.message
          : 'Could not push the diet plan.',
      );
    } finally {
      setSavingPlan(false);
    }
  };

  if (!dietPlan) {
    return (
      <div className="card">
        <p className="text-sm text-gym-text-muted">No active diet plan.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-gym-primary" />
            <h2 className="font-medium">Active diet plan</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${
              dietPlan.approvalStatus === 'coach_approved'
                ? 'badge-success'
                : 'badge-warning'
            }`}>
              {dietPlan.approvalStatus === 'coach_approved'
                ? 'Coach approved'
                : 'Auto-active'}
            </span>
            {dietPlan.lowGiMode && (
              <span className="badge badge-primary">Low-GI</span>
            )}
            <button
              type="button"
              onClick={() => setDietEditorOpen(true)}
              disabled={savingPlan}
              className="btn-secondary min-h-10 shrink-0 !px-3 text-xs"
            >
              Edit & Push
            </button>
          </div>
        </div>
        <p className="text-xs text-gym-text-dim">
          {dietPlan.plan.dailyTarget.calories} kcal ·{' '}
          {dietPlan.plan.dailyTarget.proteinG}g protein ·{' '}
          {dietPlan.plan.coachingSummary}
        </p>
        <div className="space-y-1.5">
          {dietPlan.plan.meals.map((meal: any) => (
            <div
              key={meal.mealSlot}
              className="flex items-center justify-between gap-2 text-sm px-2 py-1.5"
            >
              <span className="min-w-0 truncate">
                {meal.slotLabel}: {meal.primary.label}
              </span>
              <span className="shrink-0 font-mono text-xs text-gym-text-dim">
                {meal.primary.calories} kcal · {meal.primary.proteinG}g P
              </span>
            </div>
          ))}
        </div>
      </div>

      {actionError ? (
        <p role="alert" className="text-xs text-gym-danger">
          {actionError}
        </p>
      ) : null}

      <DietPlanEditorDrawer
        plan={dietPlan.plan}
        open={dietEditorOpen}
        onClose={() => setDietEditorOpen(false)}
        onSave={handleSaveDiet}
        saving={savingPlan}
      />
    </div>
  );
}
