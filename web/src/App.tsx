import { AlertTriangle, RefreshCw, Snowflake } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import AlertList from './components/AlertList';
import PushButton from './components/PushButton';
import SchedulePanel from './components/SchedulePanel';
import SettingsPanel from './components/SettingsPanel';
import StatusCard from './components/StatusCard';
import { formatDateTime } from './format';
import type { AlertRecord, Settings, StatusResponse } from './types';

export default function App() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [nextStatus, nextAlerts] = await Promise.all([api.getStatus(), api.getAlerts()]);
      setStatus(nextStatus);
      setAlerts(nextAlerts.alerts);
      setError('');
      setUpdatedAt(new Date());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Cannot reach the server.');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const saveSettings = async (settings: Partial<Settings>) => {
    await api.saveSettings(settings);
    await refresh();
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-sky-500/15 p-3 text-sky-400">
            <Snowflake size={26} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Coldroom Early Warning</h1>
            <p className="text-xs text-slate-400">Temperature &amp; power failure monitor · Phase 1</p>
          </div>
        </div>
        <button className="btn-secondary" onClick={() => void refresh()}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {status && status.openAlerts > 0 && (
        <a href="#alerts" className="mb-5 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle size={18} />
          <span>{status.openAlerts} active alert{status.openAlerts === 1 ? '' : 's'} — tap to review history.</span>
        </a>
      )}

      {!status ? (
        <div className="card text-center text-sm text-slate-400">Connecting to the monitoring server...</div>
      ) : (
        <main className="grid gap-5 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <StatusCard device={status.device} settings={status.settings} onSave={saveSettings} />
          </div>
          <div className="space-y-5 lg:col-span-2">
            <PushButton />
            <SchedulePanel
              settings={status.settings}
              alertsActive={status.alertsActive}
              timeZone={status.timeZone}
              onSave={saveSettings}
            />
            <SettingsPanel settings={status.settings} onSave={saveSettings} />
          </div>
          <div className="lg:col-span-5" id="alerts">
            <AlertList alerts={alerts} />
          </div>
        </main>
      )}

      <footer className="mt-8 text-center text-[11px] text-slate-600">
        Last updated {formatDateTime(updatedAt?.toISOString() ?? null)} · checks every 10 seconds
      </footer>
    </div>
  );
}
