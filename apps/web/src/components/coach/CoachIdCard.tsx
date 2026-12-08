import { useState } from 'react';
import { Check, Copy, Users } from 'lucide-react';
import type { CoachDashboardResponse } from '../../lib/coachTypes';

const TIER_LABEL: Record<string, string> = {
  coach_free: 'Free beta',
  coach_pro: 'Coach Pro',
  coach_studio: 'Studio',
};

/** Coach ID with one-tap copy and capacity summary. */

export function CoachIdCard({
  coachCode,
  coach,
}: {
  coachCode: string | null;
  coach: CoachDashboardResponse['coach'];
}) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    if (!coachCode) {
      return;
    }
    try {
      await navigator.clipboard.writeText(coachCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="card space-y-3 border-gym-primary/30 bg-gym-primary/5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-gym-primary" />
          <h2 className="font-medium">Your Coach ID</h2>
        </div>
        <span className="badge badge-primary">
          {TIER_LABEL[coach.tier] ?? coach.tier}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate rounded-xl border border-gym-border bg-gym-surface px-3 py-2 font-mono text-lg font-semibold tracking-wide text-gym-primary">
          {coachCode ?? '—'}
        </p>
        <button
          type="button"
          onClick={() => void copyCode()}
          disabled={!coachCode}
          className="btn-secondary min-h-11 shrink-0 !px-3 text-xs"
          aria-label="Copy Coach ID"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <p className="text-[11px] leading-relaxed text-gym-text-dim">
        Share this ID with a client so they can request you from their app.
        {coach.activeClientCount}/{coach.maxClients ?? '∞'} active clients
        {coach.betaFreeUnlock ? ' · beta free unlock active' : ''}
      </p>
    </div>
  );
}
