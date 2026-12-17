import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { messageOf } from '../../api/client';
import { AppButton } from '../../components/AppButton';
import { CheckRow } from '../../components/manage/CheckRow';
import { Chip, ManageScreen, Notice, Panel, goBack } from '../../components/manage/ManageScreen';
import { SecretCard, type Secret } from '../../components/manage/SecretCard';
import { TextField } from '../../components/manage/TextField';
import { Txt } from '../../components/Txt';
import {
  BUSINESS_TYPES,
  FEATURES,
  loginSecret,
  platformApi,
  restaurantPath,
  usePlatform,
  type Restaurant,
} from '../../store/platformStore';
import { showToast } from '../../store/toastStore';
import { themedStyles } from '../../theme';

const HOME = '/platform';

const startForm = (r?: Restaurant) => ({
  name: r?.name ?? '',
  businessType: r?.businessType || 'restaurant',
  website: r?.website ?? '',
  phone: r?.phone ?? '',
  address: r?.address ?? '',
  gstin: r?.gstin ?? '',
  taxRate: String(r?.taxRate ?? 0),
  trialDays: '4',
  ownerName: r?.ownerName ?? '',
  email: r?.email ?? '',
  username: r?.username ?? '',
});

/** Adds a restaurant with its owner account, or with `?id=` changes one. */
export default function RestaurantScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const restaurant = usePlatform((s) => s.restaurants.find((r) => r.id === id));
  // The key fills in the form once the list has loaded, when this page is opened directly.
  return <RestaurantForm key={restaurant?.id ?? 'new'} id={id} restaurant={restaurant} />;
}

function RestaurantForm({ id, restaurant }: { id?: string; restaurant?: Restaurant }) {
  const [form, setForm] = useState(() => startForm(restaurant));
  const [features, setFeatures] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(FEATURES.map((f) => [f.key, f.always || restaurant?.features?.[f.key] !== false])),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<Secret | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    if (busy) return;
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as typeof form;
    if (![clean.name, clean.ownerName, clean.email, clean.username, clean.phone, clean.address].every(Boolean)) {
      return setError('Name, phone, address, and the owner’s name, email and username are needed.');
    }
    setBusy(true);
    setError(null);
    try {
      const { trialDays, ...rest } = clean;
      if (restaurant) {
        await platformApi(restaurantPath(restaurant), { method: 'PUT', body: { ...rest, features } });
        showToast(`${clean.name} is saved`);
      } else {
        const r = await platformApi<{ restaurant: Restaurant & { temporaryPassword: string } }>('/restaurants', {
          method: 'POST',
          body: { ...rest, trialDays, features },
        });
        setSecret(loginSecret('Restaurant added', r.restaurant, r.restaurant.temporaryPassword));
      }
      await usePlatform.getState().loadRestaurants().catch(() => {});
      if (restaurant) goBack(HOME);
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };

  if (id && !restaurant) {
    return (
      <ManageScreen title="Restaurant" fallback={HOME}>
        <Notice bad text="This restaurant is not in the list. Go back and open it from there." />
      </ManageScreen>
    );
  }

  return (
    <ManageScreen title={restaurant ? 'Edit restaurant' : 'Add restaurant'} subtitle={restaurant?.name} fallback={HOME}>
      <Panel title="Restaurant">
        <TextField label="Name" value={form.name} onChangeText={set('name')} maxLength={80} autoCapitalize="words" />
        <Txt size={13} weight="semibold">
          Kind
        </Txt>
        <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Kind">
          {BUSINESS_TYPES.map((t) => (
            <Chip key={t.key} label={t.label} selected={form.businessType === t.key} onPress={() => set('businessType')(t.key)} />
          ))}
        </View>
        <TextField label="Phone" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={30} />
        <TextField label="Address" value={form.address} onChangeText={set('address')} maxLength={200} />
        <TextField label="Website" optional value={form.website} onChangeText={set('website')} placeholder="example.com" autoCapitalize="none" keyboardType="url" />
        <TextField label="GST number" optional value={form.gstin} onChangeText={set('gstin')} autoCapitalize="characters" maxLength={15} />
        {restaurant ? null : (
          <TextField
            label="Free trial days (0 = lifetime plan)"
            value={form.trialDays}
            onChangeText={(t) => set('trialDays')(t.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={4}
          />
        )}
      </Panel>

      <Panel title="Owner" note={restaurant ? undefined : 'The owner gets a temporary password that you pass on.'}>
        <TextField label="Full name" value={form.ownerName} onChangeText={set('ownerName')} maxLength={80} autoCapitalize="words" />
        <TextField label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" maxLength={120} />
        <TextField label="Username" value={form.username} onChangeText={set('username')} autoCapitalize="none" autoCorrect={false} maxLength={32} />
      </Panel>

      <Panel title="What they can use" note="Untick a part to hide it for this restaurant.">
        <View>
          {FEATURES.filter((f) => !f.always).map((f) => (
            <CheckRow key={f.key} label={f.label} checked={features[f.key]} onChange={(on) => setFeatures((s) => ({ ...s, [f.key]: on }))} />
          ))}
        </View>
      </Panel>

      {error ? <Notice bad text={error} /> : null}
      <AppButton label={busy ? 'Saving…' : restaurant ? 'Save changes' : 'Add restaurant'} onPress={save} disabled={busy} height={56} />
      {secret ? (
        <SecretCard
          secret={secret}
          onClose={() => {
            setSecret(null);
            goBack(HOME);
          }}
        />
      ) : null}
    </ManageScreen>
  );
}

const styles = themedStyles(() => ({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
}));
