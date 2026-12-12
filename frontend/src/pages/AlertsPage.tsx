import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { acknowledgeHandoff, fetchAlerts } from '../services/api';
import { formatTimestamp } from '../utils/time';

export function AlertsPage() {
  const [alerts, setAlerts] = useState<any[]>([]);

  const load = () => {
    fetchAlerts().then(setAlerts).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleAck = async (sessionId: string) => {
    await acknowledgeHandoff(sessionId);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          Safety Alerts & Human-in-the-Loop Queue
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Sessions flagged as VULNERABLE or HUMAN_REVIEW requiring operator acknowledgement or supervisor release
        </p>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        {alerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No active safety alerts or pending human handoffs.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Session</th>
                <th className="px-5 py-3">Safety State</th>
                <th className="px-5 py-3">Reason</th>
                <th className="px-5 py-3">Handoff</th>
                <th className="px-5 py-3">Requested At</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {alerts.map((a) => (
                <tr key={a.session_id} className="hover:bg-slate-800/30">
                  <td className="px-5 py-3 font-mono text-emerald-400 font-medium">{a.session_code}</td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold">
                      {a.safety_status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-300">{a.latch_reason || 'Distress threshold exceeded'}</td>
                  <td className="px-5 py-3 text-slate-400">{a.handoff_status || 'unassigned'}</td>
                  <td className="px-5 py-3 text-slate-400 whitespace-nowrap">{formatTimestamp(a.requested_at)}</td>
                  <td className="px-5 py-3 text-right flex items-center justify-end gap-2">
                    {a.handoff_status === 'pending' && (
                      <button
                        onClick={() => handleAck(a.session_id)}
                        className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledge
                      </button>
                    )}
                    <Link
                      to={`/sessions/${a.session_id}`}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center gap-1"
                    >
                      Forensics <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
