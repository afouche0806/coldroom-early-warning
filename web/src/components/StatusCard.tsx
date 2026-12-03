import { Activity, AlertTriangle, CheckCircle2, Clock3, Pencil, Thermometer, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { formatAgo, formatDateTime } from '../format';
import type { DeviceState, DeviceStatus, Settings } from '../types';

const stateStyles: Record<DeviceState, { label: string; value: string; badge: string }> = {
  OK: { label: 'NORMAL', value: 'text-emerald-400', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  WARNING: { label: 'HIGH TEMPERATURE', value: 'text-amber-400', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
  CRITICAL: { label: 'CRITICAL', value: 'text-red-400', badge: 'bg-red-500/15 text-red-300 border-red-500/40' },
  OFFLINE: { label: 'POWER FAILURE / OFFLINE', value: 'text-red-400', badge: 'bg-red-500/15 text-red-300 border-red-500/40' },
  'NO DATA': { label: 'WAITING FOR DATA', value: 'text-slate-400', badge: 'bg-slate-500/15 text-slate-300 border-slate-500/40' }
};

interface Props {
  device: DeviceStatus;
  settings: Settings;
  onSave: (settings: Partial<Settings>) => Promise<void>;
}

export default function StatusCard({ device, settings, onSave }: Props) {
  const style = stateStyles[device.state];
  const criticalAt = settings.threshold + settings.criticalOffset;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(settings.threshold));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(String(settings.threshold));
  }, [settings.threshold]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const value = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(value)) {
      setError('Enter a valid temperature.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave({ threshold: value });
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the limit.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card relative overflow-hidden">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Thermometer size={18} className="text-sky-400" />
          {device.name}
        </div>
        <span className={`rounded-full border px-3 py-1 text-[11px] font-bold tracking-wide ${style.badge}`}>
          {style.label}
        </span>
      </div>

      <div className={`mt-6 font-mono text-7xl font-bold tracking-tight ${style.value}`}>
        {device.temperature === null ? '--.-' : device.temperature.toFixed(1)}
        <span className="ml-2 text-3xl text-slate-400">°C</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
        {editing ? (
          <form className="flex items-center gap-2" onSubmit={save}>
            <label className="flex items-center gap-2">
              Warning above
              <input
                type="number"
                step="0.5"
                autoFocus
                className="field !w-24 !py-1"
                value={draft}
                onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft(event.target.value)}
              />
              °C
            </label>
            <button className="btn-primary !px-3 !py-1.5" type="submit" disabled={busy}>Save</button>
            <button className="btn-secondary !px-3 !py-1.5" type="button" onClick={() => setEditing(false)}>Cancel</button>
          </form>
        ) : (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2 py-1 hover:border-sky-500"
            onClick={() => setEditing(true)}
          >
            Warning above <strong className="text-slate-200">{settings.threshold} °C</strong>
            <Pencil size={12} className="text-sky-400" />
          </button>
        )}
        <span>Critical at <strong className="text-slate-200">{criticalAt} °C</strong></span>
        <span>High for <strong className="text-slate-200">{Math.floor(device.highForMinutes)} min</strong></span>
      </div>

      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}

      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-700/60 pt-5 text-sm">
        <div className="flex items-center gap-2 text-slate-400">
          {device.state === 'OFFLINE' ? <WifiOff size={16} className="text-red-400" /> : <Activity size={16} />}
          <span>Last signal</span>
        </div>
        <div className="text-right text-slate-200">{formatAgo(device.minutesSinceSeen)}</div>

        <div className="flex items-center gap-2 text-slate-400">
          <Clock3 size={16} />
          <span>Received at</span>
        </div>
        <div className="text-right text-slate-200">{formatDateTime(device.lastSeen)}</div>
      </div>

      {device.state === 'OFFLINE' && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>No heartbeat for {Math.floor(device.minutesSinceSeen ?? 0)} minutes. Check mains power and the internet connection.</span>
        </div>
      )}

      {device.state === 'OK' && (
        <div className="mt-4 flex items-center gap-2 text-sm text-emerald-300">
          <CheckCircle2 size={17} />
          Temperature is within the safe range.
        </div>
      )}
    </section>
  );
}
