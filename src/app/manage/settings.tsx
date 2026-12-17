import { useState } from 'react';
import { Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppButton } from '../../components/AppButton';
import { Icon } from '../../components/Icon';
import { ManageScreen, Notice, Panel } from '../../components/manage/ManageScreen';
import { TextField } from '../../components/manage/TextField';
import { ConfirmDialog } from '../../components/PopCard';
import { QtyStepper } from '../../components/QtyStepper';
import { Receipt } from '../../components/Receipt';
import { Txt } from '../../components/Txt';
import { RESTAURANT, type RestaurantDetails } from '../../data/menu';
import { AREAS, MAX_TABLES_PER_AREA, areaIn, type Area, type TableSetup } from '../../data/tables';
import { useLayout } from '../../hooks/useLayout';
import { busyTables, useOrderStore, type Order } from '../../store/orderStore';
import { useSettingsStore } from '../../store/settingsStore';
import { colors } from '../../theme';
import { createBackup, readBackup, restoreBackup, type Backup } from '../../utils/backup';
import { toISODay } from '../../utils/dates';
import { pickTextFile, saveTextFile } from '../../utils/files';
import { formatDate, formatTime, plural } from '../../utils/format';

interface Result {
  text: string;
  bad?: boolean;
}

const failed = (e: unknown): Result => ({ bad: true, text: e instanceof Error ? e.message : 'Something went wrong.' });

/** Bill details, number of tables, and a backup file of everything saved on this device. */
export default function SettingsScreen() {
  // A restored backup brings its own bill details: the form starts over with them.
  const [restored, setRestored] = useState(0);
  return (
    <ManageScreen title="Settings" subtitle="Bill, tables and backup">
      <BillDetails key={restored} />
      <Tables />
      <BackupPanel onRestored={() => setRestored((n) => n + 1)} />
    </ManageScreen>
  );
}

/** Stands in for a real bill in the preview. */
const SAMPLE: Order = {
  no: 1,
  type: 'takeaway',
  lines: [
    {
      key: 'sample',
      itemId: 'sample',
      name: 'Fried Rice',
      billName: 'Veg Fried Rice',
      variant: 'veg',
      variantLabel: 'Veg',
      size: 'full',
      sizeLabel: 'Full',
      unitPrice: 200,
      qty: 1,
    },
  ],
  total: 200,
  createdAt: Date.now(),
  status: 'closed',
  paid: true,
};

function BillDetails() {
  const saved = useSettingsStore((s) => s.restaurant);
  const setRestaurant = useSettingsStore((s) => s.setRestaurant);
  const { width } = useWindowDimensions();
  const { gutter } = useLayout();
  const [form, setForm] = useState<RestaurantDetails>(saved);
  const [result, setResult] = useState<Result | null>(null);

  const set = (key: keyof RestaurantDetails) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setResult(null);
  };

  const save = () => {
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as unknown as RestaurantDetails;
    if (!clean.name) {
      setResult({ bad: true, text: 'Enter the restaurant name.' });
      return;
    }
    Keyboard.dismiss();
    setRestaurant(clean);
    setForm(clean);
    setResult({ text: 'Saved. New and reprinted bills use these details.' });
  };

  return (
    <Panel title="Bill details" note="Printed at the top and bottom of every bill.">
      <TextField label="Restaurant name" value={form.name} onChangeText={set('name')} placeholder={RESTAURANT.name} maxLength={40} />
      <TextField label="Line under the name" optional value={form.subtitle} onChangeText={set('subtitle')} placeholder={RESTAURANT.subtitle} maxLength={60} />
      <TextField label="Address" optional value={form.addressLine} onChangeText={set('addressLine')} placeholder="Street, area, city" maxLength={120} />
      <TextField label="Phone" optional value={form.phone} onChangeText={set('phone')} placeholder="98765 43210" keyboardType="phone-pad" maxLength={30} />
      <TextField label="GST number" optional value={form.gstNo} onChangeText={set('gstNo')} placeholder="27AAAAA0000A1Z5" autoCapitalize="characters" autoCorrect={false} maxLength={20} />
      <TextField label="Last line" optional value={form.thankYou} onChangeText={set('thankYou')} placeholder={RESTAURANT.thankYou} maxLength={80} />

      <Txt size={13} weight="semibold">
        Preview
      </Txt>
      <View style={styles.preview}>
        <Receipt order={SAMPLE} details={form} width={Math.min(320, width - gutter * 2 - 64)} />
      </View>

      {result ? <Notice {...result} /> : null}
      <AppButton label="Save bill details" onPress={save} />
    </Panel>
  );
}

const rangeText = (from: number, count: number) =>
  count === 0 ? 'None' : count === 1 ? `Table ${from}` : `Tables ${from} to ${from + count - 1}`;

function Tables() {
  const setup = useSettingsStore((s) => s.tables);
  const setTables = useSettingsStore((s) => s.setTables);
  const orders = useOrderStore((s) => s.orders);
  const [error, setError] = useState<string | null>(null);

  const change = (area: Area, by: number) => {
    const next: TableSetup = { ...setup, [area]: setup[area] + by };
    if (next.nonac + next.ac === 0) {
      setError('Keep at least one table.');
      return;
    }
    // A table with an open order must stay, and stay in its room: the room decides its prices.
    const stuck = [...busyTables(orders)].filter((t) => areaIn(setup, t) !== areaIn(next, t)).sort((a, b) => a - b);
    if (stuck.length) {
      setError(
        `${stuck.length === 1 ? 'Table' : 'Tables'} ${stuck.join(', ')} would change or go away, but still ${
          stuck.length === 1 ? 'has' : 'have'
        } an open order. Check it out first.`,
      );
      return;
    }
    setError(null);
    setTables(next);
  };

  return (
    <Panel title="Tables" note="AC tables are numbered after the Non-AC ones and use the AC prices. Changes save at once.">
      {AREAS.map((a) => (
        <View key={a.id} style={styles.tableRow}>
          <View style={styles.flex}>
            <Txt size={15} weight="semibold">
              {a.label}
            </Txt>
            <Txt size={13} color={colors.muted} tabular>
              {rangeText(a.id === 'nonac' ? 1 : setup.nonac + 1, setup[a.id])}
            </Txt>
          </View>
          <QtyStepper
            value={setup[a.id]}
            max={MAX_TABLES_PER_AREA}
            size={46}
            label={`${a.label} tables`}
            onDecrement={() => change(a.id, -1)}
            onIncrement={() => change(a.id, 1)}
          />
        </View>
      ))}
      {error ? <Notice bad text={error} /> : null}
    </Panel>
  );
}

function BackupPanel({ onRestored }: { onRestored: () => void }) {
  const orderCount = useOrderStore((s) => s.orders.length);
  const [result, setResult] = useState<Result | null>(null);
  const [found, setFound] = useState<Backup | null>(null);

  const save = async () => {
    setResult(null);
    try {
      await saveTextFile(`alfarooq-backup-${toISODay(Date.now())}.json`, createBackup(), 'application/json');
    } catch (e) {
      setResult(failed(e));
    }
  };

  const choose = async () => {
    setResult(null);
    try {
      const text = await pickTextFile();
      if (text != null) setFound(readBackup(text));
    } catch (e) {
      setResult(failed(e));
    }
  };

  const restore = (b: Backup) => {
    restoreBackup(b);
    setFound(null);
    setResult({ text: `Restored ${plural(b.orders.length, 'order')} from ${formatDate(b.savedAt)}.` });
    onRestored();
  };

  return (
    <Panel
      title="Backup"
      note="Orders, cash entries, menu changes and settings are saved only on this device. Keep a copy somewhere else, such as Google Drive."
    >
      <AppButton label="Save a backup file" onPress={save} left={<Icon name="download" size={20} color="#FFFFFF" />} />
      <AppButton
        label="Restore from a backup"
        variant="outline"
        onPress={choose}
        left={<Icon name="upload" size={20} color={colors.red} />}
      />
      {result ? <Notice {...result} /> : null}
      {found ? (
        <ConfirmDialog
          title="Replace everything on this device?"
          message={`The backup is from ${formatDate(found.savedAt)}, ${formatTime(found.savedAt)} and has ${plural(
            found.orders.length,
            'order',
          )}. The ${plural(orderCount, 'order')} here now, with the cash entries, menu changes and settings, will be replaced. This cannot be undone.`}
          confirmLabel="Replace with backup"
          cancelLabel="Keep what is here"
          onConfirm={() => restore(found)}
          onCancel={() => setFound(null)}
        />
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  preview: {
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingVertical: 16,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
