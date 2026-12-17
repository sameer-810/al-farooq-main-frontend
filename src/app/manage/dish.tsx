import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { AppButton } from '../../components/AppButton';
import { Chip, EmptyText, ManageScreen, Notice, Panel, goBack } from '../../components/manage/ManageScreen';
import { TextField } from '../../components/manage/TextField';
import { ConfirmDialog } from '../../components/PopCard';
import { Txt } from '../../components/Txt';
import {
  CATEGORIES,
  DEFAULT_VARIANT_LABELS,
  getItem,
  variantsOf,
  type CategoryId,
  type ListPrices,
  type MenuItem,
  type Price,
  type VariantKey,
} from '../../data/menu';
import { newItemId, useMenuItem, useMenuStore, type SavedItem } from '../../store/menuStore';
import { colors } from '../../theme';

/** The four prices of one type, as typed. */
interface PriceForm {
  stdFull: string;
  stdHalf: string;
  acFull: string;
  acHalf: string;
}

const EMPTY: PriceForm = { stdFull: '', stdHalf: '', acFull: '', acHalf: '' };
const TYPES: VariantKey[] = ['veg', 'egg', 'nonveg'];
const LIST = '/manage/menu';

const text = (n?: number) => (n == null ? '' : String(n));

const toForm = (p?: ListPrices): PriceForm =>
  p
    ? { stdFull: text(p.std.full), stdHalf: text(p.std.half), acFull: text(p.ac.full), acHalf: text(p.ac.half) }
    : EMPTY;

const toPrice = (full: string, half: string): Price =>
  half ? { full: Number(full), half: Number(half) } : { full: Number(full) };

function fromForm(f: PriceForm): ListPrices {
  const std = toPrice(f.stdFull, f.stdHalf);
  // No AC price typed: AC tables pay the same.
  return { std, ac: f.acFull ? toPrice(f.acFull, f.acHalf) : std };
}

function priceError(f: PriceForm): string | null {
  if (!(Number(f.stdFull) > 0)) return 'Enter the full price.';
  if (f.acFull && !(Number(f.acFull) > 0)) return 'The AC full price must be more than 0.';
  if (!f.acFull && f.acHalf) return 'Enter the AC full price too.';
  for (const [half, full] of [
    [f.stdHalf, f.stdFull],
    [f.acHalf, f.acFull],
  ]) {
    if (half && !(Number(half) > 0)) return 'A half price must be more than 0. Leave it empty if there is no half plate.';
    if (half && Number(half) >= Number(full)) return 'Half must cost less than full.';
  }
  return null;
}

/** Adds a dish, or with `?id=` changes one. Orders already placed keep the price they were made with. */
export default function DishScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const item = useMenuItem(id ?? '');
  // The dish as it was when the page opened, so it stays on screen while a delete closes the page.
  const [start] = useState(item);
  if (id && !start) {
    return (
      <ManageScreen title="Dish" fallback={LIST}>
        <Panel>
          <EmptyText>This dish is not on the menu.</EmptyText>
        </Panel>
      </ManageScreen>
    );
  }
  return <DishForm item={start} />;
}

function DishForm({ item }: { item?: MenuItem }) {
  const saveItem = useMenuStore((s) => s.saveItem);
  const removeItem = useMenuStore((s) => s.removeItem);
  const resetItem = useMenuStore((s) => s.resetItem);
  const isEdited = useMenuStore((s) => item != null && s.edited[item.id] != null);

  const [name, setName] = useState(item?.name ?? '');
  const [category, setCategory] = useState<CategoryId>(item?.category ?? 'rice');
  const [types, setTypes] = useState<VariantKey[]>(() => (item ? variantsOf(item).filter((v) => v !== 'regular') : []));
  const [prices, setPrices] = useState<Record<VariantKey, PriceForm>>(() => ({
    veg: toForm(item?.prices.veg),
    egg: toForm(item?.prices.egg),
    nonveg: toForm(item?.prices.nonveg),
    regular: toForm(item?.prices.regular),
  }));
  const [dryGravy, setDryGravy] = useState(item?.styles ?? false);
  const [tried, setTried] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const labelOf = (v: VariantKey) => item?.labels?.[v] ?? DEFAULT_VARIANT_LABELS[v];
  // No type chosen: the dish has one price.
  const priced: VariantKey[] = types.length ? TYPES.filter((t) => types.includes(t)) : ['regular'];
  const nameError = name.trim() ? null : 'Enter the dish name.';
  const ready = !nameError && priced.every((v) => !priceError(prices[v]));

  const save = () => {
    if (!ready) {
      setTried(true);
      return;
    }
    Keyboard.dismiss();
    const saved: SavedItem = {
      id: item?.id ?? newItemId(),
      name: name.trim(),
      category,
      prices: Object.fromEntries(priced.map((v) => [v, fromForm(prices[v])])),
    };
    if (item?.labels) saved.labels = item.labels;
    if (item?.priceTitle) saved.priceTitle = true;
    // The short bill name follows a new name.
    if (item?.billName) saved.billName = item.billName === item.name ? saved.name : item.billName;
    if (dryGravy) saved.styles = true;
    saveItem(saved);
    goBack(LIST);
  };

  return (
    <ManageScreen title={item ? 'Edit dish' : 'Add dish'} subtitle={item?.name} fallback={LIST}>
      <Panel title="Dish">
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="Fried Rice"
          maxLength={50}
          autoCapitalize="words"
          error={tried ? nameError : null}
        />
        <Txt size={13} weight="semibold">
          Section
        </Txt>
        <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Section">
          {CATEGORIES.map((c) => (
            <Chip key={c.id} label={c.label} selected={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </View>
      </Panel>

      <Panel title="Types" note="Choose every type this dish comes in. Choose none if it has one price.">
        <View style={styles.wrap}>
          {TYPES.map((t) => (
            <Chip
              key={t}
              role="checkbox"
              label={labelOf(t)}
              selected={types.includes(t)}
              onPress={() => setTypes((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))}
            />
          ))}
        </View>
        <Txt size={13} weight="semibold">
          Extra choice
        </Txt>
        <View style={styles.wrap}>
          <Chip role="checkbox" label="Dry or gravy" selected={dryGravy} onPress={() => setDryGravy((v) => !v)} />
        </View>
      </Panel>

      {priced.map((v) => (
        <PricePanel
          key={v}
          title={v === 'regular' ? 'Price' : `${labelOf(v)} price`}
          value={prices[v]}
          onChange={(next) => setPrices((p) => ({ ...p, [v]: next }))}
          error={tried ? priceError(prices[v]) : null}
        />
      ))}

      {tried && !ready ? <Notice bad text="Not saved yet. Fix the fields marked in red." /> : null}
      <AppButton label={item ? 'Save changes' : 'Add to menu'} onPress={save} height={56} />

      {item && isEdited && getItem(item.id) ? (
        <AppButton
          label="Go back to the original dish"
          variant="outline"
          fontSize={15}
          onPress={() => {
            resetItem(item.id);
            goBack(LIST);
          }}
        />
      ) : null}
      {item ? (
        <AppButton label="Delete dish" variant="outline" fontSize={15} onPress={() => setDeleting(true)} />
      ) : null}

      {item && deleting ? (
        <ConfirmDialog
          title={`Delete ${item.name}?`}
          message={
            getItem(item.id)
              ? 'It leaves the menu. You can bring it back from the bottom of Menu & prices. To hide it for today only, mark it sold out instead.'
              : 'It leaves the menu for good. To stop selling it for today only, mark it sold out instead.'
          }
          confirmLabel="Delete dish"
          cancelLabel="Keep dish"
          onConfirm={() => {
            removeItem(item.id);
            goBack(LIST);
          }}
          onCancel={() => setDeleting(false)}
        />
      ) : null}
    </ManageScreen>
  );
}

function PricePanel({
  title,
  value,
  onChange,
  error,
}: {
  title: string;
  value: PriceForm;
  onChange: (next: PriceForm) => void;
  error: string | null;
}) {
  const field = (key: keyof PriceForm, label: string, hint: string) => (
    <TextField
      label={label}
      prefix="₹"
      value={value[key]}
      onChangeText={(t) => onChange({ ...value, [key]: t.replace(/\D/g, '') })}
      keyboardType="number-pad"
      maxLength={6}
      placeholder={hint}
      accessibilityLabel={`${title}, ${label}`}
      style={styles.flex}
    />
  );
  return (
    <Panel title={title} note="Leave Half empty if there is no half plate. Leave both AC prices empty if AC tables pay the same.">
      <View style={styles.row}>
        {field('stdFull', 'Full', '0')}
        {field('stdHalf', 'Half', 'None')}
      </View>
      <View style={styles.row}>
        {field('acFull', 'AC full', 'Same')}
        {field('acHalf', 'AC half', value.acFull ? 'None' : 'Same')}
      </View>
      {error ? (
        <Txt size={13} weight="medium" color={colors.red}>
          {error}
        </Txt>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
});
