import { AlertCircle, BellRing, CheckCircle2, Power, ThermometerSun } from 'lucide-react';
import { formatDateTime } from '../format';
import type { AlertRecord } from '../types';

interface Props {
  alerts: AlertRecord[];
}

const kindIcon = {
  high_temp: ThermometerSun,
  power_failure: Power
};

export default function AlertList({ alerts }: Props) {
  return (
    <section className="card">
      <div className="mb-4 flex items-center gap-2">
        <BellRing size={18} className="text-sky-400" />
        <h2 className="text-base font-semibold">Alert history</h2>
        <span className="ml-auto text-xs text-slate-500">last {alerts.length}</span>
      </div>

      {alerts.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-500">No alerts yet. Everything is quiet.</p>
      )}

      <div className="space-y-2">
        {alerts.map((alert) => {
          const Icon = alert.status === 'open' ? kindIcon[alert.kind] : CheckCircle2;
          const tone = alert.status === 'open'
            ? alert.severity === 'critical' ? 'text-red-400' : 'text-amber-400'
            : 'text-emerald-400';

          return (
            <div key={alert.id} className="flex gap-3 rounded-xl border border-slate-700/60 bg-slate-950/40 p-3">
              <Icon size={18} className={`mt-0.5 shrink-0 ${tone}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-100">
                    {alert.kind === 'power_failure' ? 'Power failure / offline' : 'High temperature'}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${alert.status === 'open'
                    ? 'border-red-500/40 bg-red-500/10 text-red-300'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'}`}>
                    {alert.status}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{alert.message}</p>
                <p className="mt-1 text-[11px] text-slate-500">{formatDateTime(alert.createdAt)}</p>
              </div>
              {alert.status === 'open' && <AlertCircle size={15} className={`mt-0.5 shrink-0 ${tone}`} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
