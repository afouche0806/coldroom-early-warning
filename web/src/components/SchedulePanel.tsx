import { Clock3, Moon, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { Settings } from '../types';

interface Draft {
  scheduleEnabled: boolean;
  weekdayStart: string;
  weekdayEnd: string;
  saturdayAllDay: boolean;
  sundayAllDay: boolean;
}

interface Props {
  settings: Settings;
  alertsActive: boolean;
  timeZone: string;
  onSave: (settings: Partial<Settings>) => Promise<void>;
}

function toDraft(settings: Settings): Draft {
  return {
    scheduleEnabled: settings.scheduleEnabled,
    weekdayStart: settings.weekdayStart,
    weekdayEnd: settings.weekdayEnd,
    saturdayAllDay: settings.saturdayAllDay,
    sundayAllDay: settings.sundayAllDay
  };
}

export default function SchedulePanel({ settings, alertsActive, timeZone, onSave }: Props) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setDraft(toDraft(settings));
  }, [settings.scheduleEnabled, settings.weekdayStart, settings.weekdayEnd, settings.saturdayAllDay, settings.sundayAllDay]);

  const toggle = (key: 'scheduleEnabled' | 'saturdayAllDay' | 'sundayAllDay') =>
    (event: ChangeEvent<HTMLInputElement>) => {
      setDraft((current) => ({ ...current, [key]: event.target.checked }));
    };

  const setTime = (key: 'weekdayStart' | 'weekdayEnd') => (event: ChangeEvent<HTMLInputElement>) => {
    setDraft((current) => ({ ...current, [key]: event.target.value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await onSave(draft);
      setMessage('Saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save schedule.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <div className="mb-4 flex items-center gap-2">
        <Moon size={18} className="text-sky-400" />
        <h2 className="text-base font-semibold">Closed-hours alerts</h2>
        <span className={`ml-auto rounded-full border px-2 py-1 text-[10px] font-bold uppercase ${
          alertsActive
            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            : 'border-slate-600 bg-slate-700/20 text-slate-400'
        }`}>
          {alertsActive ? 'Alerts on' : 'Silenced'}
        </span>
      </div>

      <label className="mb-4 flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-950/50 p-3">
        <input type="checkbox" className="h-4 w-4 accent-sky-500" checked={draft.scheduleEnabled} onChange={toggle('scheduleEnabled')} />
        <span className="text-sm">Only warn when the shop is closed</span>
      </label>

      <div className={`grid grid-cols-2 gap-4 ${draft.scheduleEnabled ? '' : 'opacity-50'}`}>
        <label>
          <span className="label">Weekday from</span>
          <input className="field" type="time" value={draft.weekdayStart} onChange={setTime('weekdayStart')} disabled={!draft.scheduleEnabled} />
        </label>
        <label>
          <span className="label">Weekday until</span>
          <input className="field" type="time" value={draft.weekdayEnd} onChange={setTime('weekdayEnd')} disabled={!draft.scheduleEnabled} />
        </label>
        <label className="col-span-2 flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-950/50 p-3">
          <input type="checkbox" className="h-4 w-4 accent-sky-500" checked={draft.saturdayAllDay} onChange={toggle('saturdayAllDay')} disabled={!draft.scheduleEnabled} />
          <span className="text-sm">Saturday — all day</span>
        </label>
        <label className="col-span-2 flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-950/50 p-3">
          <input type="checkbox" className="h-4 w-4 accent-sky-500" checked={draft.sundayAllDay} onChange={toggle('sundayAllDay')} disabled={!draft.scheduleEnabled} />
          <span className="text-sm">Sunday — all day</span>
        </label>
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
        <Clock3 size={14} className="mt-0.5 shrink-0" />
        Times are in {timeZone}. Readings are always recorded; only push and email alerts are silenced while the shop is open.
      </p>

      <div className="mt-4 flex items-center gap-3">
        <button className="btn-primary" type="submit" disabled={busy}>
          <Save size={16} />
          {busy ? 'Saving...' : 'Save schedule'}
        </button>
        {message && <span className="text-xs text-slate-400">{message}</span>}
      </div>
    </form>
  );
}
