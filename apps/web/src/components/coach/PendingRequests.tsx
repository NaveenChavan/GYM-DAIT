import { Check, Clock, X } from 'lucide-react';
import type { PendingCoachRequest } from '../../lib/coachTypes';

/** Pending client link requests with Accept / Reject decisions. */

export function PendingRequests({
  requests,
  respondingId,
  onRespond,
}: {
  requests: readonly PendingCoachRequest[];
  respondingId: string | null;
  onRespond: (requestId: string, action: 'accept' | 'reject') => void;
}) {
  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-gym-primary" />
          <h2 className="font-medium">Pending requests</h2>
        </div>
        <span className="badge badge-primary">{requests.length}</span>
      </div>

      {requests.length === 0 ? (
        <p className="text-xs text-gym-text-dim">
          No pending requests. Share your Coach ID to invite a client.
        </p>
      ) : (
        <div className="space-y-2">
          {requests.map((request) => (
            <div
              key={request.id}
              className="rounded-xl border border-gym-border bg-gym-surface-elevated p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {request.client.name}
                  </p>
                  <p className="truncate text-[11px] text-gym-text-dim">
                    {request.client.email}
                  </p>
                </div>
                <span
                  className={`badge ${
                    request.hasProfile ? 'badge-success' : 'badge-warning'
                  }`}
                >
                  {request.hasProfile ? 'Plan ready' : 'Onboarding'}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={respondingId === request.id}
                  onClick={() => onRespond(request.id, 'accept')}
                  className="btn-primary min-h-10 text-xs"
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept
                </button>
                <button
                  type="button"
                  disabled={respondingId === request.id}
                  onClick={() => onRespond(request.id, 'reject')}
                  className="btn-secondary min-h-10 text-xs"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
