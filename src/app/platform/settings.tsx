import { useState } from 'react';

import { messageOf } from '../../api/client';
import { AppButton } from '../../components/AppButton';
import { ManageScreen, Notice, Panel } from '../../components/manage/ManageScreen';
import { TextField } from '../../components/manage/TextField';
import { useAuthStore } from '../../store/authStore';
import { platformApi, usePlatform, type PlatformSettings } from '../../store/platformStore';
import { showToast } from '../../store/toastStore';

/** The platform's name, the contact restaurants see when their plan ends, and the super admin's password. */
export default function PlatformSettingsScreen() {
  const settings = usePlatform((s) => s.settings);
  return (
    <ManageScreen title="Settings" subtitle="Super admin" fallback="/platform">
      {settings ? <NamePanel settings={settings} /> : <Notice bad text="Not loaded yet. Go back and open this page again." />}
      <PasswordPanel />
    </ManageScreen>
  );
}

function NamePanel({ settings }: { settings: PlatformSettings }) {
  const [name, setName] = useState(settings.name);
  const [contact, setContact] = useState(settings.supportContact ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; bad?: boolean } | null>(null);

  const save = async () => {
    if (busy) return;
    if (!name.trim()) return setResult({ bad: true, text: 'Enter a name.' });
    setBusy(true);
    try {
      // The logo and colours of the first website are sent back as they are.
      const saved = await platformApi<PlatformSettings>('/settings', {
        method: 'PUT',
        body: { ...settings, name: name.trim(), supportContact: contact.trim() },
      });
      usePlatform.setState({ settings: saved });
      setResult({ text: 'Saved.' });
    } catch (e) {
      setResult({ bad: true, text: messageOf(e) });
    }
    setBusy(false);
  };

  return (
    <Panel title="Platform">
      <TextField label="Name" value={name} onChangeText={setName} maxLength={60} />
      <TextField
        label="Contact shown when a plan ends"
        optional
        value={contact}
        onChangeText={setContact}
        placeholder="WhatsApp 98765 43210"
        maxLength={120}
      />
      {result ? <Notice {...result} /> : null}
      <AppButton label={busy ? 'Saving…' : 'Save'} onPress={save} disabled={busy} />
    </Panel>
  );
}

function PasswordPanel() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (busy) return;
    if (!current) return setError('Enter your password of now.');
    if ([...next].length < 12) return setError('Use at least 12 characters.');
    if (next !== again) return setError('The two new passwords are not the same.');
    setBusy(true);
    setError(null);
    try {
      await platformApi('/password', { method: 'POST', body: { currentPassword: current, newPassword: next } });
      showToast('Password changed. Sign in with the new one.');
      useAuthStore.getState().clear();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, kind: 'current-password' | 'new-password') => (
    <TextField label={label} value={value} onChangeText={set} secureTextEntry autoCapitalize="none" autoComplete={kind} maxLength={72} />
  );
  return (
    <Panel title="Password" note="You are signed out everywhere and sign in again with the new one.">
      {field('Password now', current, setCurrent, 'current-password')}
      {field('New password', next, setNext, 'new-password')}
      {field('Type it again', again, setAgain, 'new-password')}
      {error ? <Notice bad text={error} /> : null}
      <AppButton label={busy ? 'Saving…' : 'Change password'} variant="outline" onPress={save} disabled={busy} />
    </Panel>
  );
}
