import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Lock, Search, ShieldAlert } from 'lucide-react';
import { EnterpriseModal, KpiCard, PageHeader, SafetyBadge } from '../components/ui';
import { acknowledgeHandoff, fetchAlerts, releaseSafetyLatch, requestHandoff } from '../services/api';
import { formatTimestamp } from '../utils/time';

export function AlertsPage() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<'ALL' | 'VULNERABLE' | 'HUMAN_REVIEW'>('ALL');
  const [modal, setModal] = useState<{ type: 'handoff' | 'release'; item: any } | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = () => {
    fetchAlerts().then(setAlerts).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleAck = async (sessionId: string) => {
    try {
      await acknowledgeHandoff(sessionId);
      setFeedback({ type: 'ok', text: 'Handoff acknowledged and logged.' });
      load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Acknowledge failed' });
    }
  };

  const openModal = (type: 'handoff' | 'release', item: any) => {
    setReason(
      type === 'handoff'
        ? 'Supervisor requested human review from alerts queue'
        : 'Authorized supervisor verified borrower wellbeing'
    );
    setModal({ type, item });
  };

  const executeModal = async () => {
    if (!modal) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      if (modal.type === 'handoff') {
        await requestHandoff(modal.item.session_id, reason);
        setFeedback({ type: 'ok', text: `Handoff requested for ${modal.item.session_code}.` });
      } else {
        await releaseSafetyLatch(modal.item.session_id, reason);
        setFeedback({ type: 'ok', text: `Safety latch released for ${modal.item.session_code}.` });
      }
      setModal(null);
      load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed' });
      setModal(null);
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alerts.filter((a) => {
      if (stateFilter !== 'ALL' && a.safety_status !== stateFilter) return false;
      if (!q) return true;
      return (
        String(a.session_code || '').toLowerCase().includes(q) ||
        String(a.latch_reason || '').toLowerCase().includes(q)
      );
    });
  }, [alerts, search, stateFilter]);

  const vulnerableCount = alerts.filter((a) => a.safety_status === 'VULNERABLE').length;
  const humanReviewCount = alerts.filter((a) => a.safety_status === 'HUMAN_REVIEW').length;
  const pendingHandoffCount = alerts.filter((a) => a.handoff_status === 'pending').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Safety Alerts & Human-in-the-Loop Queue"
        badge="INTERVENTION"
        subtitle="Sessions flagged as VULNERABLE or HUMAN_REVIEW requiring operator acknowledgement or supervisor release"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Flagged" value={alerts.length} subtitle="Active queue items" icon={<AlertTriangle className="w-5 h-5" />} />
        <KpiCard title="Vulnerable" value={vulnerableCount} subtitle="CONTINUE restricted" icon={<AlertTriangle className="w-5 h-5" />} />
        <KpiCard title="Human Review" value={humanReviewCount} subtitle="Distress latch engaged" icon={<ShieldAlert className="w-5 h-5" />} />
        <KpiCard title="Pending Handoff" value={pendingHandoffCount} subtitle="Awaiting acknowledgement" icon={<Clock className="w-5 h-5" />} />
      </div>

      {feedback && (
        <div
          className={`text-[12.5px] px-4 py-2.5 rounded-xl border font-medium ${
            feedback.type === 'ok'
              ? 'sr-surface-ivory text-[#36261B] border-[#604735]/35'
              : 'sr-surface-espresso text-[#FFFDF8] border-[#FFFDF8]/45'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="sr-surface-beige overflow-hidden">
        <div className="px-6 py-4 border-b border-[#604735]/18 flex flex-wrap items-center justify-between gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#604735] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search session ID or reason..."
              className="pl-8 pr-3 py-1.5 rounded-xl sr-inset-beige text-[12px] text-[#36261B] placeholder-[#604735]/70 focus:outline-none focus:ring-2 focus:ring-[#FFFDF8]/60 w-56"
            />
          </div>
          <div className="flex items-center gap-1 sr-inset-beige p-1 rounded-xl">
            {(['ALL', 'VULNERABLE', 'HUMAN_REVIEW'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStateFilter(tab)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  stateFilter === tab
                    ? 'bg-[#604735] text-[#FFFDF8] shadow-sm'
                    : 'text-[#4A3527] hover:text-[#36261B]'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-[13px] text-[#4A3527]">
            No active safety alerts or pending human handoffs match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#604735] text-[#FFFDF8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3 font-semibold">Session ID</th>
                  <th className="px-5 py-3 font-semibold">Priority</th>
                  <th className="px-5 py-3 font-semibold">Safety State</th>
                  <th className="px-5 py-3 font-semibold">Detection Reason</th>
                  <th className="px-5 py-3 font-semibold">Handoff Status</th>
                  <th className="px-5 py-3 font-semibold">Requested At</th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#604735]/15">
                {filtered.map((a) => {
                  const isCritical = a.safety_status === 'HUMAN_REVIEW';
                  return (
                    <tr key={a.session_id} className="hover:bg-[#FFFDF8]/25 transition-colors">
                      <td className="px-5 py-3 font-mono font-semibold text-[#36261B]">{a.session_code}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`font-accent px-2.5 py-0.5 rounded-md text-[10.5px] font-bold uppercase ${
                            isCritical ? 'bg-[#36261B] text-[#FFFDF8]' : 'bg-[#604735] text-[#FFFDF8]'
                          }`}
                        >
                          {isCritical ? 'Critical' : 'Elevated'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <SafetyBadge state={a.safety_status} />
                      </td>
                      <td className="px-5 py-3 text-[#36261B] font-medium">{a.latch_reason || 'Distress threshold exceeded'}</td>
                      <td className="px-5 py-3 font-mono text-[12px] text-[#4A3527]">
                        {a.handoff_status || 'unassigned'}
                      </td>
                      <td className="px-5 py-3 text-[#4A3527] text-[12px] font-mono whitespace-nowrap">
                        {formatTimestamp(a.requested_at)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {a.handoff_status === 'pending' && (
                            <button
                              onClick={() => handleAck(a.session_id)}
                              className="sr-btn-espresso px-2.5 py-1 text-[11.5px] inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledge
                            </button>
                          )}
                          {!a.handoff_status && (
                            <button
                              onClick={() => openModal('handoff', a)}
                              className="sr-btn-espresso px-2.5 py-1 text-[11.5px]"
                            >
                              Handoff
                            </button>
                          )}
                          {isCritical && (
                            <button
                              onClick={() => openModal('release', a)}
                              className="sr-btn-ivory px-2.5 py-1 text-[11.5px] inline-flex items-center gap-1"
                            >
                              <Lock className="w-3 h-3" /> Release
                            </button>
                          )}
                          <Link
                            to={`/sessions/${a.session_id}`}
                            className="sr-btn-espresso px-2.5 py-1 text-[11.5px] inline-flex items-center gap-1"
                          >
                            Forensics <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EnterpriseModal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.type === 'handoff' ? 'Confirm Human Handoff' : 'Confirm Safety Latch Release'}
        icon={<AlertTriangle className="w-5 h-5 text-[#604735]" />}
      >
        {modal && (
          <>
            <p className="text-[13px] text-[#4A3527]">
              {modal.type === 'handoff'
                ? `Escalate session ${modal.item.session_code} into the human review queue.`
                : `Clear the distress latch for ${modal.item.session_code} (Supervisor/Admin only).`}
            </p>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl sr-inset-beige p-2.5 text-[13px] text-[#36261B] focus:outline-none focus:ring-2 focus:ring-[#604735]/40"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="sr-btn-ivory px-4 py-2 text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !reason.trim()}
                onClick={executeModal}
                className="sr-btn-espresso px-4 py-2 text-[12.5px] disabled:opacity-50"
              >
                {submitting ? 'Applying...' : 'Confirm'}
              </button>
            </div>
          </>
        )}
      </EnterpriseModal>
    </div>
  );
}
