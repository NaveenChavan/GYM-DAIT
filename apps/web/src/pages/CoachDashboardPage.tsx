import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CoachClientCard } from '../components/coach/CoachClientCard';
import { CoachIdCard } from '../components/coach/CoachIdCard';
import { PendingRequests } from '../components/coach/PendingRequests';
import { useCoachDashboard } from '../hooks/useCoachDashboard';
import type { ComplianceStatus } from '../lib/coachTypes';
import { useAppStore } from '../store/useAppStore';
import { useNavigate } from 'react-router-dom';

type Filter = 'all' | ComplianceStatus;

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'green', label: 'Green' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'red', label: 'Red' },
];

const RISK_ORDER: Record<ComplianceStatus, number> = {
  red: 0,
  yellow: 1,
  new: 2,
  green: 3,
};

/** Coach dashboard: Coach ID, request queue and traffic-light board. */

export function CoachDashboardPage() {
  const user = useAppStore((state) => state.user);
  const navigate = useNavigate();
  const { data, loading, error, respondingId, actionError, reload, respond } =
    useCoachDashboard();
  const [filter, setFilter] = useState<Filter>('all');

  if (!user || user.role !== 'coach') {
    return (
      <section className="space-y-4">
        <div>
          <p className="text-sm text-gym-text-muted">Coach mode</p>
          <h1 className="text-2xl font-semibold">Clients</h1>
        </div>
        <div className="card">
          <p className="text-sm text-gym-text-muted">
            Coach mode is only available for coach accounts. Register a coach
            account to manage clients.
          </p>
        </div>
      </section>
    );
  }

  const clients = data?.activeClients ?? [];
  const counts: Record<Filter, number> = {
    all: clients.length,
    new: clients.filter((row) => row.compliance.status === 'new').length,
    green: clients.filter((row) => row.compliance.status === 'green').length,
    yellow: clients.filter((row) => row.compliance.status === 'yellow').length,
    red: clients.filter((row) => row.compliance.status === 'red').length,
  };
  const visible = clients
    .filter((row) => filter === 'all' || row.compliance.status === filter)
    .sort(
      (left, right) =>
        RISK_ORDER[left.compliance.status] -
          RISK_ORDER[right.compliance.status] ||
        left.client.name.localeCompare(right.client.name),
    );

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm text-gym-text-muted">Coach mode</p>
          <h1 className="text-2xl font-semibold">Clients</h1>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          disabled={loading}
          className="btn-ghost h-9 w-9 !p-0"
          aria-label="Refresh clients"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          <div className="card h-28 animate-pulse bg-gym-surface" />
          <div className="card h-40 animate-pulse bg-gym-surface" />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="card space-y-3">
          <p className="text-sm text-gym-danger">{error}</p>
          <button type="button" className="btn-secondary" onClick={() => void reload()}>
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      ) : null}

      {data ? (
        <>
          <CoachIdCard coachCode={user.coachCode} coach={data.coach} />

          <PendingRequests
            requests={data.pendingRequests}
            respondingId={respondingId}
            onRespond={(requestId, action) => {
              void respond(requestId, action);
            }}
          />

          {actionError ? (
            <p role="alert" className="text-xs text-gym-danger">
              {actionError}
            </p>
          ) : null}

          <div className="flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(option.value)}
                  className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'border-gym-primary bg-gym-primary/15 text-gym-primary'
                      : 'border-gym-border bg-gym-surface text-gym-text-muted'
                  }`}
                >
                  {option.label} ({counts[option.value]})
                </button>
              );
            })}
          </div>

          {visible.length === 0 ? (
            <div className="card">
              <p className="text-sm text-gym-text-muted">
                {clients.length === 0
                  ? 'No active clients yet. Accept a pending request to get started.'
                  : 'No clients match this filter.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((client) => (
                <CoachClientCard
                  key={client.linkId}
                  client={client}
                  onClick={() => navigate(`/coach/clients/${client.client.id}?clientId=${client.client.id}`)}
                />
              ))}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
