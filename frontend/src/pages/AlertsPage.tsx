import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { acknowledgeHandoff, fetchAlerts } from '../services/api';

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
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-amber-300 font-semibold text-lg">
        <AlertTriangle className="w-5 h-5" />
        <h1>Flagged Sessions & Human Review Queue</h1>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
        {alerts.length === 0 ? (
          <p className="text-sm text-slate-400">No active alerts or pending handoffs.</p>
        ) : (
          alerts.map((a) => (
            <div
              key={a.session_id}
              className="flex items-center justify-between border-b border-slate-800 pb-3 text-sm"
            >
              <div>
                <Link to={`/sessions/${a.session_id}`} className="font-mono text-emerald-400 hover:underline">
                  {a.session_code}
                </Link>
                <p className="text-xs text-slate-400">{a.latch_reason || a.safety_status}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-amber-300">{a.safety_status}</span>
                {a.handoff_status === 'pending' && (
                  <button
                    onClick={() => handleAck(a.session_id)}
                    className="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500 text-xs text-white"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
