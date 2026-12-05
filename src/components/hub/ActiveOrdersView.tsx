import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLayout } from '../../hooks/useLayout';
import { useNow } from '../../hooks/useNow';
import { activeOfType, countLines, useOrderStore, type CounterType, type Order } from '../../store/orderStore';
import { colors, shadowLifted } from '../../theme';
import { formatRupees, formatSince, formatTime, plural } from '../../utils/format';
import { formatPhone } from '../../utils/phone';
import { AppButton } from '../AppButton';
import { Icon, orderTypeIcon } from '../Icon';
import { PaidToggle } from '../PaidToggle';
import { ConfirmDialog } from '../PopCard';
import { SwipeToComplete } from '../SwipeToComplete';
import { Txt } from '../Txt';

// Module scope: builders made during render would be rebuilt on every render.
const ROW_EXIT = FadeOut.duration(160);
const ROW_CLOSE_GAP = LinearTransition.duration(220).easing(Easing.bezier(0.23, 1, 0.32, 1));

const COPY: Record<CounterType, { hint: string; empty: string; emptyHint: string; complete: string }> = {
  takeaway: {
    hint: 'Tap an order to see its dishes. Drag the cart left when it is handed over.',
    empty: 'No takeaway orders waiting',
    emptyHint: 'Orders show here after checkout until they are handed over.',
    complete: 'Complete order',
  },
  delivery: {
    hint: 'Tap an order to see its dishes. Drag the cart left when it is delivered.',
    empty: 'No deliveries waiting',
    emptyHint: 'Orders show here after checkout until they are delivered.',
    complete: 'Delivered',
  },
};

interface Ask {
  no: number;
  resolve: (ok: boolean) => void;
}

/** Screen 13: takeaway orders waiting to be handed over, or delivery orders waiting to be delivered. */
export function ActiveOrdersView({ type }: { type: CounterType }) {
  const insets = useSafeAreaInsets();
  const { isTablet, gutter, maxContent } = useLayout();
  const orders = useOrderStore((s) => s.orders);
  const togglePaid = useOrderStore((s) => s.togglePaid);
  const completeOrder = useOrderStore((s) => s.completeOrder);
  const startNewOrder = useOrderStore((s) => s.startNewOrder);
  const now = useNow();
  const list = useMemo(() => activeOfType(orders, type), [orders, type]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const copy = COPY[type];

  const complete = (o: Order) => {
    if (o.paid) {
      completeOrder(o.no, false);
      return true;
    }
    // Not paid: ask before closing. The handle waits at the end until answered.
    return new Promise<boolean>((resolve) => setAsk({ no: o.no, resolve }));
  };

  const newOrder = () => {
    startNewOrder(type);
    router.push('/menu');
  };

  // Delivery rows carry a third line (the address), so they are a little taller.
  const delivery = type === 'delivery';
  const rowH = delivery ? (isTablet ? 92 : 88) : isTablet ? 80 : 74;

  return (
    <View style={styles.flex}>
      {list.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name={orderTypeIcon(type)} size={34} color={colors.red} />
          </View>
          <Txt size={18} weight="semibold">
            {copy.empty}
          </Txt>
          <Txt size={14} color={colors.muted} align="center">
            {copy.emptyHint}
          </Txt>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingHorizontal: gutter, maxWidth: maxContent }]}
        >
          <Txt size={13} color={colors.muted} style={styles.hint}>
            {copy.hint}
          </Txt>
          {list.map((o) => (
            <Animated.View key={o.no} exiting={ROW_EXIT} layout={ROW_CLOSE_GAP} style={styles.rowWrap}>
              <SwipeToComplete
                label={copy.complete}
                accessibilityLabel={`${copy.complete}, order ${o.no}`}
                height={rowH}
                onCommit={() => complete(o)}
              >
                <Pressable
                  onPress={() => router.push({ pathname: '/order/[no]', params: { no: String(o.no) } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Order ${o.no}, ${plural(countLines(o.lines), 'item')}, ${formatRupees(o.total)}. Show dishes`}
                  style={({ pressed }) => [styles.main, pressed && styles.mainPressed]}
                >
                  <Txt size={isTablet ? 22 : 20} weight="bold" tabular style={styles.no}>
                    #{o.no}
                  </Txt>
                  <View style={styles.flex}>
                    <Txt size={15} weight="semibold" numberOfLines={1}>
                      {plural(countLines(o.lines), 'item')} · {formatRupees(o.total)}
                    </Txt>
                    {delivery ? (
                      <>
                        <Txt size={12} color={o.customer ? colors.ink : colors.red} numberOfLines={1} tabular>
                          {o.customer
                            ? `${o.customer.name ? `${o.customer.name} · ` : ''}${formatPhone(o.customer.phone)}`
                            : 'No customer details'}
                        </Txt>
                        {o.customer ? (
                          <Txt size={12} color={colors.muted} numberOfLines={1}>
                            {o.customer.address}
                          </Txt>
                        ) : null}
                      </>
                    ) : (
                      <Txt size={12} color={colors.muted} numberOfLines={1} tabular>
                        {formatTime(o.createdAt)} · {formatSince(o.createdAt, now)}
                      </Txt>
                    )}
                  </View>
                </Pressable>
                <PaidToggle paid={o.paid} onToggle={() => togglePaid(o.no)} size={isTablet ? 56 : 50} />
              </SwipeToComplete>
            </Animated.View>
          ))}
        </ScrollView>
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12, paddingHorizontal: gutter }]}>
        <View style={[styles.actions, { maxWidth: maxContent - gutter * 2 }]}>
          <AppButton
            label="Closed orders"
            variant="outline"
            onPress={() => router.push('/closed')}
            height={isTablet ? 60 : 54}
            fontSize={isTablet ? 16 : 15}
            // No icon on phones: the label needs the room.
            left={isTablet ? <Icon name="archive" size={20} color={colors.red} /> : undefined}
            style={styles.flex}
          />
          <AppButton
            label="New order"
            onPress={newOrder}
            height={isTablet ? 60 : 54}
            left={<Icon name="plus" size={20} color="#FFFFFF" strokeWidth={2.4} />}
            style={styles.flex}
          />
        </View>
      </View>

      {ask ? (
        <ConfirmDialog
          title={`Order #${ask.no} is not paid`}
          message="Mark it as paid and close it? You can reopen it from Closed orders."
          confirmLabel="Mark as paid and close"
          cancelLabel="Not yet"
          onConfirm={() => {
            completeOrder(ask.no, true);
            ask.resolve(true);
            setAsk(null);
          }}
          onCancel={() => {
            ask.resolve(false);
            setAsk(null);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: 12,
    paddingBottom: 24,
  },
  hint: {
    marginBottom: 10,
  },
  rowWrap: {
    marginBottom: 12,
  },
  main: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 10,
    marginLeft: -8,
    paddingLeft: 8,
  },
  mainPressed: {
    backgroundColor: colors.redTint,
  },
  no: {
    minWidth: 50,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 6,
  },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  footer: {
    backgroundColor: colors.surface,
    paddingTop: 12,
    alignItems: 'center',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    ...shadowLifted,
  },
  actions: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
});
