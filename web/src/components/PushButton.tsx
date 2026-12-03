import { Bell, BellOff, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const raw = atob((base64String + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index);
  }
  return bytes;
}

export default function PushButton() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => setEnabled(Boolean(subscription)))
      .catch(() => undefined);
  }, []);

  const enable = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setMessage('Push notifications are not supported by this browser.');
      return;
    }

    setBusy(true);
    setMessage('');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setMessage('Notification permission was not granted.');
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const { publicKey } = await api.getVapidKey();

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey)
        });
      }

      await api.subscribe(subscription.toJSON());
      setEnabled(true);
      setMessage('This phone will receive alerts.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not enable notifications.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-sky-500/15 p-2 text-sky-400">
          {enabled ? <Bell size={20} /> : <BellOff size={20} />}
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-semibold">Phone alerts</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {enabled
              ? 'Push notifications are active on this device.'
              : 'Allow notifications so warnings reach you even when this page is closed.'}
          </p>
          <button className="btn-secondary mt-3" onClick={enable} disabled={busy || enabled}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Bell size={16} />}
            {busy ? 'Enabling...' : enabled ? 'Enabled' : 'Enable notifications'}
          </button>
          {message && <p className="mt-2 text-xs text-slate-400">{message}</p>}
        </div>
      </div>
    </div>
  );
}
