import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { InspectorHeader } from '../components/coach/InspectorHeader';
import { InspectorProgressTab } from '../components/coach/InspectorProgressTab';
import { InspectorWorkoutTab } from '../components/coach/InspectorWorkoutTab';
import { InspectorDietTab } from '../components/coach/InspectorDietTab';
import { useClientInspector } from '../hooks/useClientInspector';
import { unlinkCoachClient } from '../lib/coachInspector';
import type { ClientInspectorResponse } from '../lib/coachTypes';
import { useAppStore } from '../store/useAppStore';

/** Client inspector + 60-second plan editor + unlink. */

export function CoachClientDetailPage() {
  const user = useAppStore((state) => state.user);
  const searchParams = new URLSearchParams(window.location.search);
  const clientId = searchParams.get('clientId');
  const { data, loading, error, reload } = useClientInspector(clientId);

  const [activeTab, setActiveTab] = useState<'progress' | 'workout' | 'diet'>('progress');
  const [savingUnlink, setSavingUnlink] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!clientId || !user || user.role !== 'coach') {
    return (
      <section className="space-y-4">
        <div>
          <p className="text-sm text-gym-text-muted">Coach mode</p>
          <h1 className="text-2xl font-semibold">Client detail</h1>
        </div>
        <div className="card">
          <p className="text-sm text-gym-text-muted">
            Select a client from the coach dashboard.
          </p>
        </div>
      </section>
    );
  }

  const inspector = data as ClientInspectorResponse | null;

  if (loading && !inspector) {
    return (
      <section className="space-y-4">
        <div>
          <p className="text-sm text-gym-text-muted">Coach mode</p>
          <h1 className="text-2xl font-semibold">Client detail</h1>
        </div>
        <div className="space-y-3">
          <div className="card h-28 animate-pulse bg-gym-surface" />
          <div className="card h-44 animate-pulse bg-gym-surface" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="space-y-4">
        <div>
          <p className="text-sm text-gym-text-muted">Coach mode</p>
          <h1 className="text-2xl font-semibold">Client detail</h1>
        </div>
        <div className="card space-y-3">
          <p className="text-sm text-gym-danger">{error}</p>
          <button type="button" className="btn-secondary" onClick={() => void reload()}>
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (!inspector) {
    return (
      <section className="space-y-4">
        <div>
          <p className="text-sm text-gym-text-muted">Coach mode</p>
          <h1 className="text-2xl font-semibold">Client detail</h1>
        </div>
        <div className="card">
          <p className="text-sm text-gym-text-muted">Client not found.</p>
        </div>
      </section>
    );
  }

  const handleUnlink = async () => {
    if (
      !window.confirm(
        'Unlink this client? Their plan reverts to auto-active and you lose coach access.',
      )
    ) {
      return;
    }
    setSavingUnlink(true);
    setActionError(null);
    try {
      await unlinkCoachClient(clientId);
      window.location.href = '/coach';
    } catch (caught) {
      setActionError(
        caught instanceof Error
          ? caught.message
          : 'Could not unlink the client.',
      );
      setSavingUnlink(false);
    }
  };

  return (
    <section className="space-y-4">
      <InspectorHeader
        inspector={inspector}
        onUnlink={handleUnlink}
        savingUnlink={savingUnlink}
        actionError={actionError}
      />

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['progress', 'workout', 'diet'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors ${
              activeTab === tab
                ? 'border-gym-primary bg-gym-primary/15 text-gym-primary'
                : 'border-gym-border bg-gym-surface text-gym-text-muted'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {activeTab === 'progress' && (
        <InspectorProgressTab clientId={inspector.client.id} />
      )}
      {activeTab === 'workout' && (
        <InspectorWorkoutTab workoutPlan={inspector.workoutPlan} clientId={inspector.client.id} />
      )}
      {activeTab === 'diet' && (
        <InspectorDietTab dietPlan={inspector.dietPlan} clientId={inspector.client.id} />
      )}
    </section>
  );
}
