import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton, PressScale } from '../../components/AppButton';
import { Icon } from '../../components/Icon';
import { EmptyText, Notice, Panel, StatTile, TileRow } from '../../components/manage/ManageScreen';
import { SecretCard, type Secret } from '../../components/manage/SecretCard';
import { TextField } from '../../components/manage/TextField';
import { PlanSheet } from '../../components/platform/PlanSheet';
import { ConfirmDialog } from '../../components/PopCard';
import { Txt } from '../../components/Txt';
import { useLayout } from '../../hooks/useLayout';
import {
  accountStatus,
  backupStatus,
  change,
  dataStatus,
  loginSecret,
  planStatus,
  platformApi,
  platformSignOut,
  restaurantPath,
  usePlatform,
  type Restaurant,
  type Status,
} from '../../store/platformStore';
import { useThemeStore } from '../../store/themeStore';
import { colors, shadow, themedStyles } from '../../theme';

type Ask = { what: 'password' | 'off' | 'remove'; restaurant: Restaurant };

const toneColor = (tone: Status['tone']) => (tone === 'good' ? colors.paid : tone === 'warn' ? colors.amber : colors.red);

/** Start page of the super admin: every restaurant, its owner account, plan, data and backup. */
export default function PlatformScreen() {
  const insets = useSafeAreaInsets();
  const { gutter, maxContent } = useLayout();
  const { restaurants, email, settings, loaded, error, load } = usePlatform();
  const dark = useThemeStore((s) => s.dark);
  const toggleDark = useThemeStore((s) => s.toggle);
  const [search, setSearch] = useState('');
  const [planFor, setPlanFor] = useState<string | null>(null);
  const [asking, setAsking] = useState<Ask | null>(null);
  const [secret, setSecret] = useState<Secret | null>(null);

  useEffect(() => {
    void load();
  }, [load]);

  const working = restaurants.filter((r) => r.active !== false && !r.subscription?.locked).length;
  const pending = restaurants.filter((r) => r.mustChangePassword).length;
  const q = search.trim().toLowerCase();
  const list = restaurants.filter((r) => `${r.name} ${r.ownerName} ${r.email} ${r.phone} ${r.id}`.toLowerCase().includes(q));
  const plan = restaurants.find((r) => r.id === planFor);

  const answer = (a: Ask) => {
    const r = a.restaurant;
    setAsking(null);
    if (a.what === 'remove') {
      void change(() => platformApi(restaurantPath(r), { method: 'DELETE' }), `${r.name} is deleted`);
    } else if (a.what === 'off') {
      void change(() => platformApi(`${restaurantPath(r)}/status`, { method: 'PATCH', body: { active: false } }), `${r.name} is switched off`);
    } else {
      void change(async () => {
        const { temporaryPassword } = await platformApi<{ temporaryPassword: string }>(`${restaurantPath(r)}/reset-password`, {
          method: 'POST',
        });
        setSecret(loginSecret('New password made', r, temporaryPassword));
      });
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 14, paddingHorizontal: gutter, maxWidth: maxContent, paddingBottom: insets.bottom + 32 },
        ]}
      >
        <View style={styles.head}>
          <View style={styles.flex}>
            <Txt size={22} weight="bold" numberOfLines={1}>
              {settings?.name || 'Restaurants'}
            </Txt>
            <Txt size={13} color={colors.muted} numberOfLines={1}>
              Super admin{email ? ` · ${email}` : ''}
            </Txt>
          </View>
          <RoundButton icon={dark ? 'sun' : 'moon'} label="Night mode" onPress={toggleDark} />
          <RoundButton icon="settings" label="Settings" onPress={() => router.push('/platform/settings')} />
          <RoundButton icon="logout" label="Sign out" onPress={() => void platformSignOut()} />
        </View>

        {error ? (
          <>
            <Notice bad text={error} />
            <AppButton label="Try again" variant="outline" onPress={() => void load()} />
          </>
        ) : null}
        {!loaded && !error ? <ActivityIndicator color={colors.red} size="large" /> : null}

        {loaded ? (
          <>
            <TileRow>
              <StatTile label="Restaurants" value={String(restaurants.length)} />
              <StatTile label="Working" value={String(working)} color={colors.paid} />
              <StatTile label="Not signed in yet" value={String(pending)} color={pending ? colors.amber : colors.ink} />
            </TileRow>
            <AppButton label="Add restaurant" onPress={() => router.push('/platform/restaurant')} />
            {restaurants.length > 3 ? (
              <TextField label="Search restaurants" hideLabel icon="search" value={search} onChangeText={setSearch} placeholder="Name, owner, phone or ID" />
            ) : null}
            {list.length === 0 ? (
              <Panel>
                <EmptyText>{restaurants.length ? 'No restaurant matches.' : 'No restaurants yet. Add the first one.'}</EmptyText>
              </Panel>
            ) : null}
          </>
        ) : null}

        {list.map((r) => {
          const status = accountStatus(r);
          return (
            <Panel key={r.id}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Txt size={17} weight="semibold">
                    {r.name}
                  </Txt>
                  <Txt size={13} color={colors.muted}>
                    {r.ownerName} · {r.phone}
                  </Txt>
                </View>
                <Txt size={12} weight="semibold" color={toneColor(status.tone)}>
                  {status.text}
                </Txt>
              </View>
              <View>
                <Txt size={13} color={colors.muted} selectable>
                  ID: {r.id}
                </Txt>
                <Txt size={13} color={colors.muted}>
                  {[r.username, r.email].filter(Boolean).join(' · ')}
                </Txt>
                {[planStatus(r), dataStatus(r), backupStatus(r)].map((s) => (
                  <Txt key={s.text} size={13} weight="medium" color={toneColor(s.tone)}>
                    {s.text}
                  </Txt>
                ))}
              </View>
              <View style={styles.actions}>
                <Action label="Plan" solid onPress={() => setPlanFor(r.id)} />
                <Action label="Edit" onPress={() => router.push({ pathname: '/platform/restaurant', params: { id: r.id } })} />
                <Action label="New password" onPress={() => setAsking({ what: 'password', restaurant: r })} />
                {r.active === false ? (
                  <Action
                    label="Switch on"
                    onPress={() =>
                      void change(
                        () => platformApi(`${restaurantPath(r)}/status`, { method: 'PATCH', body: { active: true } }),
                        `${r.name} is on again`,
                      )
                    }
                  />
                ) : (
                  <Action label="Switch off" onPress={() => setAsking({ what: 'off', restaurant: r })} />
                )}
                <Action label="Delete" onPress={() => setAsking({ what: 'remove', restaurant: r })} />
              </View>
            </Panel>
          );
        })}
      </ScrollView>

      {plan ? <PlanSheet restaurant={plan} onClose={() => setPlanFor(null)} /> : null}
      {asking ? (
        <ConfirmDialog
          {...QUESTION[asking.what](asking.restaurant)}
          cancelLabel="Cancel"
          onConfirm={() => answer(asking)}
          onCancel={() => setAsking(null)}
        />
      ) : null}
      {secret ? <SecretCard secret={secret} onClose={() => setSecret(null)} /> : null}
    </View>
  );
}

const QUESTION: Record<Ask['what'], (r: Restaurant) => { title: string; message: string; confirmLabel: string }> = {
  password: (r) => ({
    title: `New password for ${r.name}?`,
    message: `${r.ownerName} is signed out and has to use the new temporary password.`,
    confirmLabel: 'Make a new password',
  }),
  off: (r) => ({
    title: `Switch off ${r.name}?`,
    message: 'Nobody there can sign in until you switch it on again. Their data stays.',
    confirmLabel: 'Switch off',
  }),
  remove: (r) => ({
    title: `Delete ${r.name}?`,
    message: 'The restaurant, its staff and all its orders are deleted for good. This cannot be undone.',
    confirmLabel: 'Delete for good',
  }),
};

function Action({ label, solid, onPress }: { label: string; solid?: boolean; onPress: () => void }) {
  return <AppButton label={label} variant={solid ? 'solid' : 'outline'} height={44} fontSize={14} onPress={onPress} style={styles.action} />;
}

function RoundButton({ icon, label, onPress }: { icon: 'sun' | 'moon' | 'settings' | 'logout'; label: string; onPress: () => void }) {
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={(pressed) => [styles.round, pressed && { backgroundColor: colors.redTint }]}
    >
      <Icon name={icon} size={21} />
    </PressScale>
  );
}

const styles = themedStyles(() => ({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    gap: 14,
  },
  flex: {
    flex: 1,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  round: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadow,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  action: {
    flexGrow: 1,
    flexBasis: '30%',
  },
}));
