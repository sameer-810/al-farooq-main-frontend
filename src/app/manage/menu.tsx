import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '../../components/AppButton';
import { FoodMark } from '../../components/FoodMark';
import { Icon } from '../../components/Icon';
import { Chip, ChipRow, EmptyText, goBack } from '../../components/manage/ManageScreen';
import { TextField } from '../../components/manage/TextField';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Txt } from '../../components/Txt';
import { CATEGORIES, startingPrice, variantsOf, type CategoryId, type MenuItem } from '../../data/menu';
import { useLayout } from '../../hooks/useLayout';
import { useMenuItems, useMenuStore } from '../../store/menuStore';
import { colors, radius, shadow } from '../../theme';
import { formatRupees, plural } from '../../utils/format';

type Filter = 'all' | 'soldout' | CategoryId;

/** Every dish: mark it sold out here, or tap it to change its name and prices. */
export default function ManageMenuScreen() {
  const insets = useSafeAreaInsets();
  const { gutter, maxContent } = useLayout();
  const menu = useMenuItems();
  const soldOut = useMenuStore((s) => s.soldOut);
  const removed = useMenuStore((s) => s.removed);
  const restoreRemoved = useMenuStore((s) => s.restoreRemoved);
  const toggleSoldOut = useMenuStore((s) => s.toggleSoldOut);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rank = (m: MenuItem) => CATEGORIES.findIndex((c) => c.id === m.category);
    return menu
      .filter((m) => filter === 'all' || (filter === 'soldout' ? soldOut.includes(m.id) : m.category === filter))
      .filter((m) => m.name.toLowerCase().includes(q))
      .sort((a, b) => rank(a) - rank(b));
  }, [menu, soldOut, filter, search]);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Menu & prices"
        subtitle={`${plural(menu.length, 'dish', 'dishes')}${soldOut.length ? ` · ${soldOut.length} sold out` : ''}`}
        onBack={() => goBack()}
        right={
          <AppButton
            label="Add dish"
            height={44}
            fontSize={14}
            onPress={() => router.push('/manage/dish')}
            style={styles.add}
          />
        }
      />
      <FlatList
        data={list}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.list,
          { paddingHorizontal: gutter, maxWidth: maxContent, paddingBottom: insets.bottom + 24 },
        ]}
        ListHeaderComponent={
          <View style={styles.head}>
            <TextField
              label="Search dishes"
              hideLabel
              icon="search"
              value={search}
              onChangeText={setSearch}
              placeholder="Search dishes"
              autoCorrect={false}
            />
            <ChipRow label="Show">
              <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
              <Chip label="Sold out" selected={filter === 'soldout'} onPress={() => setFilter('soldout')} />
              {CATEGORIES.map((c) => (
                <Chip key={c.id} label={c.label} selected={filter === c.id} onPress={() => setFilter(c.id)} />
              ))}
            </ChipRow>
          </View>
        }
        ListEmptyComponent={<EmptyText>No dishes match.</EmptyText>}
        ListFooterComponent={
          removed.length ? (
            <AppButton
              label={`Bring back ${plural(removed.length, 'deleted dish', 'deleted dishes')}`}
              variant="outline"
              fontSize={14}
              onPress={restoreRemoved}
              left={<Icon name="resume" size={18} color={colors.red} />}
              style={styles.restore}
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <DishRow item={item} soldOut={soldOut.includes(item.id)} onToggle={() => toggleSoldOut(item.id)} />
        )}
      />
    </View>
  );
}

function DishRow({ item, soldOut, onToggle }: { item: MenuItem; soldOut: boolean; onToggle: () => void }) {
  const std = startingPrice(item, 'std');
  const ac = startingPrice(item, 'ac');
  const marks = variantsOf(item).filter((v) => v !== 'regular');
  const name = item.priceTitle ? `${item.name} ${formatRupees(std)}` : item.name;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.push({ pathname: '/manage/dish', params: { id: item.id } })}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${name}`}
        style={({ pressed }) => [styles.rowMain, pressed && { backgroundColor: colors.redTint }]}
      >
        <Txt size={15} weight="semibold" color={soldOut ? colors.faint : colors.ink}>
          {name}
        </Txt>
        <View style={styles.meta}>
          {marks.map((v) => (
            <FoodMark key={v} variant={v} size={13} />
          ))}
          <Txt size={13} color={colors.muted} tabular>
            from {formatRupees(std)}
            {ac !== std ? ` · AC ${formatRupees(ac)}` : ''}
          </Txt>
        </View>
      </Pressable>
      <Pressable
        onPress={onToggle}
        accessibilityRole="switch"
        accessibilityState={{ checked: !soldOut }}
        accessibilityLabel={`${name} available`}
        style={({ pressed }) => [styles.toggle, soldOut ? styles.toggleOff : styles.toggleOn, pressed && { opacity: 0.7 }]}
      >
        <Txt size={13} weight="semibold" color={soldOut ? colors.red : colors.paid}>
          {soldOut ? 'Sold out' : 'Available'}
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  add: {
    marginRight: 8,
  },
  list: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: 14,
    gap: 8,
  },
  head: {
    gap: 12,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingRight: 10,
    ...shadow,
  },
  rowMain: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 64,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 10,
    borderTopLeftRadius: radius.card,
    borderBottomLeftRadius: radius.card,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggle: {
    minWidth: 92,
    height: 44,
    borderRadius: radius.button,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleOn: {
    backgroundColor: colors.paidTint,
  },
  toggleOff: {
    backgroundColor: colors.redTint,
  },
  restore: {
    marginTop: 12,
  },
});
