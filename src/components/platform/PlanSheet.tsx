import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { messageOf } from '../../api/client';
import { change, planStatus, platformApi, restaurantPath, usePlatform, type Restaurant } from '../../store/platformStore';
import { colors, themedStyles } from '../../theme';
import { AppButton } from '../AppButton';
import { Chip, Notice } from '../manage/ManageScreen';
import { SecretCard, type Secret } from '../manage/SecretCard';
import { TextField } from '../manage/TextField';
import { PopCard } from '../PopCard';
import { Txt } from '../Txt';

const PERIODS = [
  { days: 30, label: '1 month' },
  { days: 90, label: '3 months' },
  { days: 180, label: '6 months' },
  { days: 365, label: '1 year' },
];

type Doing = 'paid' | 'full' | 'extend' | 'block' | 'code';

const DONE: Record<Exclude<Doing, 'code'>, string> = {
  paid: 'Subscription given',
  full: 'Lifetime plan given',
  extend: 'Free trial made longer',
  block: 'Restaurant blocked',
};

/** Gives a restaurant days, a lifetime plan or a code, or blocks it. */
export function PlanSheet({ restaurant, onClose }: { restaurant: Restaurant; onClose: () => void }) {
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);
  const status = planStatus(restaurant);
  const n = Number(days);
  const path = restaurantPath(restaurant);

  const run = async (what: Doing) => {
    if (busy) return;
    const needsDays = what === 'paid' || what === 'extend' || what === 'code';
    if (needsDays && !(Number.isInteger(n) && n >= 1 && n <= 3650)) return setError('Enter the number of days, 1 to 3650.');
    setError(null);
    setBusy(true);
    if (what === 'code') {
      try {
        const r = await platformApi<{ code: string; days: number }>(`${path}/activation-code`, { method: 'POST', body: { days: n } });
        setSecret({
          title: 'Activation code',
          lines: [restaurant.name, `Works once, for ${n} days`],
          label: 'Code',
          value: r.code,
          note: 'The owner types it on the lock screen. A new code replaces this one.',
          message: `Activation code for ${restaurant.name}: ${r.code}`,
        });
        void usePlatform.getState().loadRestaurants().catch(() => {});
      } catch (e) {
        setError(messageOf(e));
      }
    } else {
      const ok = await change(
        () => platformApi(`${path}/subscription`, { method: 'PATCH', body: needsDays ? { action: what, days: n } : { action: what } }),
        DONE[what],
      );
      if (ok) return onClose();
    }
    setBusy(false);
  };

  return (
    <>
      <PopCard modal onDismiss={onClose} maxWidth={440}>
        {(close) => (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            <View>
              <Txt size={18} weight="semibold">
                Plan of {restaurant.name}
              </Txt>
              <Txt size={14} color={colors.muted}>
                Now: {status.text}
              </Txt>
            </View>
            <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Length">
              {PERIODS.map((p) => (
                <Chip key={p.days} label={p.label} selected={n === p.days} onPress={() => setDays(String(p.days))} />
              ))}
            </View>
            <TextField label="Days" value={days} onChangeText={(t) => setDays(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={4} />
            {error ? <Notice bad text={error} /> : null}
            <AppButton label={`Give ${n || 0} paid days`} onPress={() => void run('paid')} disabled={busy} />
            <AppButton label={`Make a code for ${n || 0} days`} variant="outline" onPress={() => void run('code')} disabled={busy} />
            <AppButton label={`Add ${n || 0} free trial days`} variant="outline" onPress={() => void run('extend')} disabled={busy} />
            <AppButton label="Give a lifetime plan" variant="outline" onPress={() => void run('full')} disabled={busy} />
            <View style={styles.line} />
            <Txt size={13} color={colors.muted}>
              {blocking
                ? `The app and website of ${restaurant.name} stop working at once. Their data is kept. Giving days or a plan opens them again.`
                : 'Paid days are added after the period that runs now.'}
            </Txt>
            <AppButton
              label={blocking ? 'Yes, block it now' : 'Block this restaurant'}
              variant={blocking ? 'solid' : 'light'}
              onPress={() => (blocking ? void run('block') : setBlocking(true))}
              disabled={busy}
            />
            <AppButton label="Close" variant="light" onPress={() => close(onClose)} height={48} fontSize={15} />
          </ScrollView>
        )}
      </PopCard>
      {secret ? (
        <SecretCard
          secret={secret}
          onClose={() => {
            setSecret(null);
            onClose();
          }}
        />
      ) : null}
    </>
  );
}

const styles = themedStyles(() => ({
  body: {
    padding: 20,
    gap: 12,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  line: {
    height: 1,
    backgroundColor: colors.line,
  },
}));
