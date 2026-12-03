import { Save, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { Settings } from '../types';

type Draft = {
  threshold: string;
  criticalOffset: string;
  warningMinutes: string;
  offlineMinutes: string;
  cooldownMinutes: string;
  emails: string;
};

function toDraft(settings: Settings): Draft {
  return {
    threshold: String(settings.threshold),
    criticalOffset: String(settings.criticalOffset),
    warningMinutes: String(settings.warningMinutes),
    offlineMinutes: String(settings.offlineMinutes),
    cooldownMinutes: String(settings.cooldownMinutes),
    emails: settings.emails
  };
}

interface Props {
  settings: Settings;
  onSave: (settings: Partial<Settings>) => Promise<void>;
}

export default function SettingsPanel({ settings, onSave }: Props) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setDraft(toDraft(settings));
  }, [settings.threshold, settings.criticalOffset, settings.warningMinutes, settings.offlineMinutes, settings.cooldownMinutes, settings.emails]);

  const set = (key: keyof Draft) => (event: ChangeEvent<HTMLInputElement>) => {
    setDraft((current) => ({ ...current, [key]: event.target.value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const numbers = ['threshold', 'criticalOffset', 'warningMinutes', 'offlineMinutes', 'cooldownMinutes'] as const;

    for (const key of numbers) {
      if (!Number.isFinite(Number(draft[key])) || draft[key].trim() === '') {
        setMessage(`Please enter a valid number for ${key}.`);
        return;
      }
    }

    setBusy(true);
    setMessage('');
    try {
      await onSave({
        threshold: Number(draft.threshold),
        criticalOffset: Number(draft.criticalOffset),
        warningMinutes: Number(draft.warningMinutes),
        offlineMinutes: Number(draft.offlineMinutes),
        cooldownMinutes: Number(draft.cooldownMinutes),
        emails: draft.emails.trim()
      });
      setMessage('Saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <div className="mb-5 flex items-center gap-2">
        <SlidersHorizontal size={18} className="text-sky-400" />
        <h2 className="text-base font-semibold">Alert settings</h2>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <label>
          <span className="label">Warning above (°C)</span>
          <input className="field" type="number" step="0.5" value={draft.threshold} onChange={set('threshold')} />
        </label>
        <label>
          <span className="label">Critical offset (°C)</span>
          <input className="field" type="number" step="0.5" min="0" value={draft.criticalOffset} onChange={set('criticalOffset')} />
        </label>
        <label>
          <span className="label">High for (min)</span>
          <input className="field" type="number" min="1" value={draft.warningMinutes} onChange={set('warningMinutes')} />
        </label>
        <label>
          <span className="label">Offline after (min)</span>
          <input className="field" type="number" min="1" value={draft.offlineMinutes} onChange={set('offlineMinutes')} />
        </label>
        <label className="col-span-2">
          <span className="label">Repeat alerts after (min)</span>
          <input className="field" type="number" min="1" value={draft.cooldownMinutes} onChange={set('cooldownMinutes')} />
        </label>
        <label className="col-span-2">
          <span className="label">Alert emails (comma separated)</span>
          <input className="field" type="text" placeholder="name@example.com" value={draft.emails} onChange={set('emails')} />
        </label>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button className="btn-primary" type="submit" disabled={busy}>
          <Save size={16} />
          {busy ? 'Saving...' : 'Save settings'}
        </button>
        {message && <span className="text-xs text-slate-400">{message}</span>}
      </div>
    </form>
  );
}
