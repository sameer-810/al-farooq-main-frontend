import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton, PressScale } from '../components/AppButton';
import { HomeMenu, type HomeMenuItem } from '../components/HomeMenu';
import { Icon, orderTypeIcon, type IconName } from '../components/Icon';
import { NewOrderChooser } from '../components/NewOrderChooser';
import { Txt } from '../components/Txt';
import { useLayout } from '../hooks/useLayout';
import { useNow } from '../hooks/useNow';
import {
  ORDER_TYPE_LABEL,
  useActiveCount,
  useBusyTableCount,
  useCartCount,
  useCartTotal,
  useClosedTodayCount,
  useOrderStore,
  type OrderType,
} from '../store/orderStore';
import { useRestaurant } from '../store/settingsStore';
import { colors, shadow } from '../theme';
import { formatDayHeading, formatRupees, plural } from '../utils/format';

/** The menu button's list, top right. */
const MENU_ITEMS: HomeMenuItem[] = [
  { label: 'Reports', icon: 'chart', onPress: () => router.push('/manage/reports') },
  { label: 'Cash flow', icon: 'cash', onPress: () => router.push('/manage/cashflow') },
  { label: 'Menu & prices', icon: 'book', onPress: () => router.push('/manage/menu') },
  { label: 'Customers', icon: 'person', onPress: () => router.push('/manage/customers') },
  { label: 'Settings', icon: 'settings', onPress: () => router.push('/manage/settings') },
];

/** The live sections on Home, top to bottom, with how their count reads. */
const MODES: { type: OrderType; one: string; many: string }[] = [
  { type: 'dinein', one: 'table busy', many: 'tables busy' },
  { type: 'takeaway', one: 'order waiting', many: 'orders waiting' },
  { type: 'delivery', one: 'order to deliver', many: 'orders to deliver' },
];

/**
 * Screen 1: Dine In, Takeaway and Delivery (live counts), a big NEW ORDER button, then Closed orders
 * (completed today), all one width. The menu button (top right)
 * opens Reports, Cash flow, Menu & prices, Customers and Settings.
 */
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { isTablet, gutter } = useLayout();
  const startNewOrder = useOrderStore((s) => s.startNewOrder);
  const setHub = useOrderStore((s) => s.setHub);
  const cartType = useOrderStore((s) => s.cartType);
  const now = useNow();
  const restaurant = useRestaurant();
  const busyTables = useBusyTableCount();
  const activeTakeaway = useActiveCount('takeaway');
  const activeDelivery = useActiveCount('delivery');
  const closedToday = useClosedTodayCount(now);
  const cartCount = useCartCount();
  const cartTotal = useCartTotal();
  const [choosing, setChoosing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const columnWidth = isTablet ? 460 : 340;

  const openOrders = (type: OrderType) => {
    setHub(type);
    router.push('/orders');
  };

  const choose = (type: OrderType) => {
    // Move on at once: the choice is the answer, no need to watch the card leave.
    setChoosing(false);
    if (type === 'dinein') {
      openOrders('dinein');
    } else {
      startNewOrder(type);
      router.push('/menu');
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20, paddingHorizontal: gutter },
        ]}
      >
        <View style={styles.brandRow}>
          <View style={styles.logo}>
            <Txt size={isTablet ? 24 : 20} weight="bold" color="#FFFFFF">
              {restaurant.name
                .split(/[\s-]+/)
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={isTablet ? 24 : 20} weight="bold">
              {restaurant.name}
            </Txt>
            <Txt size={13} color={colors.muted}>
              {[restaurant.subtitle, formatDayHeading(now)].filter(Boolean).join(' · ')}
            </Txt>
          </View>
          <PressScale
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Menu"
            hitSlop={6}
            style={(pressed) => [styles.menuBtn, pressed && { backgroundColor: colors.redTint }]}
          >
            <Icon name="menu" size={26} />
          </PressScale>
        </View>

        <View style={[styles.column, { maxWidth: columnWidth }]}>
          {MODES.map((m) => {
            const count = m.type === 'dinein' ? busyTables : m.type === 'takeaway' ? activeTakeaway : activeDelivery;
            return (
              <ModeCard
                key={m.type}
                icon={orderTypeIcon(m.type)}
                label={ORDER_TYPE_LABEL[m.type]}
                count={count}
                unit={count === 1 ? m.one : m.many}
                big={isTablet}
                onPress={() => openOrders(m.type)}
              />
            );
          })}

          <PressScale
            onPress={() => setChoosing(true)}
            accessibilityRole="button"
            accessibilityLabel="New order. Choose Dine In, Takeaway or Delivery"
            scaleTo={0.96}
            outerStyle={styles.fullWidth}
            style={(pressed) => [
              styles.newOrder,
              { height: isTablet ? 200 : 160 },
              pressed && { backgroundColor: colors.redPressed },
            ]}
          >
            <View style={styles.plusRing}>
              <Icon name="plus" size={isTablet ? 40 : 34} color={colors.red} strokeWidth={3} />
            </View>
            <Txt size={isTablet ? 30 : 26} weight="bold" color="#FFFFFF" style={styles.newOrderText}>
              NEW ORDER
            </Txt>
            <Txt size={13} color="#FFFFFF" style={{ opacity: 0.85 }}>
              Dine In, Takeaway or Delivery
            </Txt>
          </PressScale>

          {cartCount > 0 ? (
            <AppButton
              variant="outline"
              label={`Continue ${ORDER_TYPE_LABEL[cartType].toLowerCase()} · ${plural(cartCount, 'item')} · ${formatRupees(cartTotal)}`}
              onPress={() => router.push('/cart')}
              height={isTablet ? 56 : 50}
              fontSize={14}
              style={styles.fullWidth}
            />
          ) : null}

          <ModeCard
            icon="archive"
            label="Closed orders"
            count={closedToday}
            unit="completed today"
            big={isTablet}
            onPress={() => router.push('/closed')}
          />
        </View>
      </ScrollView>

      {choosing ? (
        <NewOrderChooser big={isTablet} onChoose={choose} onCancel={() => setChoosing(false)} />
      ) : null}
      {menuOpen ? <HomeMenu top={insets.top + 12} right={gutter} items={MENU_ITEMS} onClose={() => setMenuOpen(false)} /> : null}
    </View>
  );
}

/** Wide capsule: big icon on the left, label, and the live count on the right. */
function ModeCard({
  icon,
  label,
  count,
  unit,
  big,
  onPress,
}: {
  icon: IconName;
  label: string;
  count: number;
  unit: string;
  big: boolean;
  onPress: () => void;
}) {
  // Phone: a little shorter, so four capsules and NEW ORDER fit without scrolling.
  const height = big ? 120 : 96;
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count} ${unit}`}
      outerStyle={styles.fullWidth}
      style={(pressed) => [
        styles.modeCard,
        { height, borderRadius: height / 2, paddingLeft: big ? 14 : 10 },
        pressed && { backgroundColor: colors.redTint },
      ]}
    >
      <View style={[styles.modeIcon, big && styles.modeIconBig]}>
        <Icon name={icon} size={big ? 46 : 38} color={colors.red} strokeWidth={2.2} />
      </View>
      <View style={styles.modeText}>
        <Txt size={big ? 22 : 19} weight="bold" numberOfLines={1}>
          {label}
        </Txt>
        <Txt size={big ? 14 : 13} color={colors.muted} numberOfLines={1}>
          {unit}
        </Txt>
      </View>
      <Txt size={big ? 50 : 44} weight="bold" color={count > 0 ? colors.red : colors.faint} tabular style={styles.modeCount}>
        {count}
      </Txt>
      <Icon name="chevron-right" size={20} color={colors.faint} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flexGrow: 1,
    gap: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  column: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 8,
  },
  fullWidth: {
    width: '100%',
  },
  modeCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingRight: 20,
    backgroundColor: colors.surface,
    ...shadow,
  },
  modeIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeIconBig: {
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  modeText: {
    flex: 1,
  },
  modeCount: {
    // Poppins sits high in its line box; nudge the big number onto the label's centre line.
    marginTop: 4,
  },
  newOrder: {
    width: '100%',
    backgroundColor: colors.red,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
    ...shadow,
  },
  plusRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  newOrderText: {
    letterSpacing: 2,
  },
});
