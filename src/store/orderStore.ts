import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { SizeKey, StyleKey, VariantKey } from '../data/menu';
import { MAX_ORDERS_PER_TABLE, type Area } from '../data/tables';
import { isSameDay } from '../utils/format';
import { phoneKey } from '../utils/phone';
import { tableExists } from './settingsStore';

export type OrderType = 'dinein' | 'takeaway' | 'delivery';

/** Orders built in the counter cart and then waiting in an active list: takeaway and delivery. */
export type CounterType = Exclude<OrderType, 'dinein'>;

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  dinein: 'Dine In',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
};

/**
 * active = still being served or waiting for pickup; closed = finished; cancelled = called off
 * (kept as a record, not counted in the day's total). Closed and cancelled orders can be resumed.
 */
export type OrderStatus = 'active' | 'closed' | 'cancelled';

/** Which top tab the Orders screen shows. */
export type Hub = OrderType;

export interface CartLine {
  /** itemId|variant|size(|style). Adding the same combination again merges the quantity. */
  key: string;
  itemId: string;
  name: string;
  billName: string;
  variant: VariantKey;
  /** '' when the item has no type choice. */
  variantLabel: string;
  size: SizeKey;
  /** '' when the item has no half/full choice. */
  sizeLabel: string;
  /** Dry / Gravy, for dishes that offer it. Absent otherwise (and on lines saved before it existed). */
  style?: StyleKey;
  styleLabel?: string;
  /** Price at the moment it was added (AC or standard list), so later menu changes never reprice an order. */
  unitPrice: number;
  qty: number;
}

/** Who a delivery goes to. Phone and address are needed; the name is optional. */
export interface Customer {
  name: string;
  phone: string;
  address: string;
}

export interface Order {
  no: number;
  type: OrderType;
  lines: CartLine[];
  total: number;
  createdAt: number;
  status: OrderStatus;
  /** Takeaway / delivery: P (paid) or NP (to collect). Dine-in orders are paid when billed. */
  paid: boolean;
  /** When it was closed or cancelled. */
  closedAt?: number;
  /** Dine-in only: table number (unique across Non-AC and AC). */
  table?: number;
  /** Dine-in only: 1–4, i.e. "Order 2" on a shared table. */
  seat?: number;
  /** Delivery only. */
  customer?: Customer;
}

export type NewLine = Omit<CartLine, 'key' | 'qty'>;

export type ResumeResult = 'ok' | 'table-full' | 'table-removed' | 'missing';

interface OrderState {
  /** Takeaway or delivery order being built. */
  cart: CartLine[];
  /** What the cart becomes at checkout. */
  cartType: CounterType;
  /** Delivery: who it goes to. Needed before checkout. */
  cartCustomer: Customer | null;
  orders: Order[];
  nextOrderNo: number;
  hub: Hub;
  tableArea: Area;

  setHub: (hub: Hub) => void;
  setTableArea: (area: Area) => void;

  // Counter cart (takeaway / delivery)
  /** Empties the cart (and its customer) for a new takeaway (default) or delivery order. */
  startNewOrder: (type?: CounterType) => void;
  addLine: (line: NewLine, qty: number) => void;
  changeQty: (key: string, delta: number) => void;
  setCartCustomer: (customer: Customer) => void;
  /**
   * Saves the cart as an active takeaway or delivery order and empties the cart.
   * Takeaway starts as paid (paid at the counter); delivery starts as not paid (collected on delivery).
   * A delivery needs its customer first: returns null without one.
   */
  checkout: () => Order | null;
  /** Corrects a delivery's customer details after checkout. */
  setOrderCustomer: (no: number, customer: Customer) => void;

  // Dine-in
  /** Starts a new order on a table at its first free seat. Returns the order number, or null when the table is full. */
  addToTable: (table: number, line: NewLine, qty: number) => number | null;
  addToOrder: (no: number, line: NewLine, qty: number) => void;
  changeOrderQty: (no: number, key: string, delta: number) => void;
  /**
   * Calls an order off (active or closed, takeaway or dine-in). It stays as a cancelled record and frees
   * its table. An order with no dishes leaves no record: it is removed completely.
   */
  cancelOrder: (no: number) => void;
  /** Dine-in checkout: closes the order as paid and returns it for the bill. */
  billOrder: (no: number) => Order | null;

  // Active / closed
  togglePaid: (no: number) => void;
  /** Takeaway handed over, or delivery delivered. `markPaid` also records the money as collected. */
  completeOrder: (no: number, markPaid: boolean) => void;
  resumeOrder: (no: number) => ResumeResult;
}

const MAX_QTY = 99;

export const lineKey = (l: Pick<CartLine, 'itemId' | 'variant' | 'size' | 'style'>) =>
  `${l.itemId}|${l.variant}|${l.size}${l.style ? `|${l.style}` : ''}`;

export const lineTotal = (l: CartLine) => l.unitPrice * l.qty;

export const sumLines = (lines: CartLine[]) => lines.reduce((sum, l) => sum + lineTotal(l), 0);

export const countLines = (lines: CartLine[]) => lines.reduce((sum, l) => sum + l.qty, 0);

function mergeLine(lines: CartLine[], line: NewLine, qty: number): CartLine[] {
  const key = lineKey(line);
  if (lines.some((l) => l.key === key)) {
    return lines.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l));
  }
  return [...lines, { ...line, key, qty: Math.min(MAX_QTY, qty) }];
}

function bumpQty(lines: CartLine[], key: string, delta: number): CartLine[] {
  return lines
    .map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, l.qty + delta) } : l))
    .filter((l) => l.qty > 0);
}

const withLines = (o: Order, lines: CartLine[]): Order => ({ ...o, lines, total: sumLines(lines) });

/* ---------------- read helpers (pure, usable in selectors) ---------------- */

/** Active orders sitting on one table, Order 1 first. */
export function tableOrders(orders: Order[], table: number): Order[] {
  return orders
    .filter((o) => o.status === 'active' && o.type === 'dinein' && o.table === table)
    .sort((a, b) => (a.seat ?? 1) - (b.seat ?? 1));
}

/** Lowest free seat on a table, or null when 4 orders already share it. */
export function freeSeat(orders: Order[], table: number, prefer?: number): number | null {
  const used = new Set(tableOrders(orders, table).map((o) => o.seat ?? 1));
  if (used.size >= MAX_ORDERS_PER_TABLE) return null;
  if (prefer != null && !used.has(prefer)) return prefer;
  for (let seat = 1; seat <= MAX_ORDERS_PER_TABLE; seat++) if (!used.has(seat)) return seat;
  return null;
}

/** Tables that have at least one active order. */
export function busyTables(orders: Order[]): Set<number> {
  const set = new Set<number>();
  for (const o of orders) if (o.status === 'active' && o.type === 'dinein' && o.table != null) set.add(o.table);
  return set;
}

/** Active takeaway or delivery orders, oldest first. */
export const activeOfType = (orders: Order[], type: CounterType) =>
  orders.filter((o) => o.status === 'active' && o.type === type).sort((a, b) => a.no - b.no);

/**
 * The details from this phone number's latest delivery, to fill in a returning customer.
 * `skipNo` leaves out the order being edited.
 */
export function lastCustomerFor(orders: Order[], phone: string, skipNo?: number): Customer | null {
  const key = phoneKey(phone);
  if (key.length < 10) return null;
  let latest: Order | undefined;
  for (const o of orders) {
    if (o.no === skipNo || o.type !== 'delivery' || !o.customer) continue;
    if (phoneKey(o.customer.phone) !== key) continue;
    if (!latest || o.createdAt > latest.createdAt) latest = o;
  }
  return latest?.customer ?? null;
}

/** "Table 3 · Order 2", or "Takeaway" / "Delivery". Order number on the table only when it is shared. */
export function orderPlace(o: Order, shared?: boolean): string {
  if (o.type !== 'dinein' || o.table == null) return ORDER_TYPE_LABEL[o.type];
  const seat = (shared ?? (o.seat ?? 1) > 1) ? ` · Order ${o.seat ?? 1}` : '';
  return `Table ${o.table}${seat}`;
}

export const useOrderStore = create<OrderState>()(
  persist(
    (set, get) => {
      const updateOrder = (no: number, fn: (o: Order) => Order) =>
        set((s) => ({ orders: s.orders.map((o) => (o.no === no ? fn(o) : o)) }));

      return {
        cart: [],
        cartType: 'takeaway',
        cartCustomer: null,
        orders: [],
        nextOrderNo: 1,
        hub: 'dinein',
        tableArea: 'nonac',

        setHub: (hub) => set({ hub }),
        setTableArea: (tableArea) => set({ tableArea }),

        startNewOrder: (type = 'takeaway') => set({ cart: [], cartType: type, cartCustomer: null }),

        setCartCustomer: (cartCustomer) => set({ cartCustomer }),

        setOrderCustomer: (no, customer) => updateOrder(no, (o) => ({ ...o, customer })),

        addLine: (line, qty) => set((s) => ({ cart: mergeLine(s.cart, line, qty) })),

        changeQty: (key, delta) => set((s) => ({ cart: bumpQty(s.cart, key, delta) })),

        checkout: () => {
          const { cart, cartType, cartCustomer, nextOrderNo, orders } = get();
          if (cart.length === 0) return null;
          if (cartType === 'delivery' && !cartCustomer) return null;
          const order: Order = {
            no: nextOrderNo,
            type: cartType,
            lines: cart,
            total: sumLines(cart),
            createdAt: Date.now(),
            status: 'active',
            // Takeaway is usually paid at the counter, delivery on the doorstep. One tap on P / NP changes it.
            paid: cartType === 'takeaway',
            ...(cartType === 'delivery' && cartCustomer ? { customer: cartCustomer } : null),
          };
          set({ orders: [order, ...orders], nextOrderNo: nextOrderNo + 1, cart: [], cartCustomer: null });
          return order;
        },

        addToTable: (table, line, qty) => {
          const { orders, nextOrderNo } = get();
          const seat = freeSeat(orders, table);
          if (seat == null) return null;
          const lines = mergeLine([], line, qty);
          const order: Order = {
            no: nextOrderNo,
            type: 'dinein',
            lines,
            total: sumLines(lines),
            createdAt: Date.now(),
            status: 'active',
            paid: false,
            table,
            seat,
          };
          set({ orders: [order, ...orders], nextOrderNo: nextOrderNo + 1 });
          return order.no;
        },

        addToOrder: (no, line, qty) => updateOrder(no, (o) => withLines(o, mergeLine(o.lines, line, qty))),

        changeOrderQty: (no, key, delta) => updateOrder(no, (o) => withLines(o, bumpQty(o.lines, key, delta))),

        cancelOrder: (no) => {
          const order = get().orders.find((o) => o.no === no);
          if (!order || order.status === 'cancelled') return;
          if (order.lines.length === 0) {
            set((s) => ({ orders: s.orders.filter((o) => o.no !== no) }));
            return;
          }
          updateOrder(no, (o) => ({ ...o, status: 'cancelled', closedAt: Date.now() }));
        },

        billOrder: (no) => {
          const order = get().orders.find((o) => o.no === no);
          if (!order || order.lines.length === 0) return null;
          const billed: Order = { ...withLines(order, order.lines), status: 'closed', paid: true, closedAt: Date.now() };
          updateOrder(no, () => billed);
          return billed;
        },

        togglePaid: (no) => updateOrder(no, (o) => ({ ...o, paid: !o.paid })),

        completeOrder: (no, markPaid) =>
          updateOrder(no, (o) => ({ ...o, status: 'closed', closedAt: Date.now(), paid: markPaid ? true : o.paid })),

        resumeOrder: (no) => {
          const { orders } = get();
          const order = orders.find((o) => o.no === no);
          if (!order) return 'missing';
          if (order.type === 'dinein' && order.table != null) {
            if (!tableExists(order.table)) return 'table-removed';
            // Back on its table, in its old seat if that is still free.
            const seat = freeSeat(orders, order.table, order.seat);
            if (seat == null) return 'table-full';
            updateOrder(no, (o) => ({ ...o, status: 'active', closedAt: undefined, seat }));
            return 'ok';
          }
          updateOrder(no, (o) => ({ ...o, status: 'active', closedAt: undefined }));
          return 'ok';
        },
      };
    },
    {
      name: 'alfarooq-pos/orders',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // Saves from before Delivery have no cartType; the initial 'takeaway' fills it in.
      partialize: (s) => ({
        cart: s.cart,
        cartType: s.cartType,
        cartCustomer: s.cartCustomer,
        orders: s.orders,
        nextOrderNo: s.nextOrderNo,
        hub: s.hub,
        tableArea: s.tableArea,
      }),
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Record<string, unknown>;
        if (version < 2) {
          // v1 saved every checkout as a finished bill.
          type V1Order = Omit<Order, 'status' | 'paid' | 'closedAt'>;
          const old = (s.orders as V1Order[] | undefined) ?? [];
          s.orders = old.map((o): Order => ({ ...o, status: 'closed', paid: true, closedAt: o.createdAt }));
          delete s.orderType;
        }
        return s as unknown as OrderState;
      },
    },
  ),
);

/* Selectors that return plain numbers, so components only re-render when the value changes. */
export const useCartCount = () => useOrderStore((s) => countLines(s.cart));
export const useCartTotal = () => useOrderStore((s) => sumLines(s.cart));
export const useBusyTableCount = () => useOrderStore((s) => busyTables(s.orders).size);
/** Orders completed today (closed, not cancelled), across Dine In, Takeaway and Delivery. */
export const useClosedTodayCount = (now: number) =>
  useOrderStore((s) =>
    s.orders.reduce((n, o) => n + (o.status === 'closed' && isSameDay(o.closedAt ?? o.createdAt, now) ? 1 : 0), 0),
  );

/** Active takeaway or delivery orders. */
export const useActiveCount = (type: CounterType) =>
  useOrderStore((s) => s.orders.reduce((n, o) => n + (o.status === 'active' && o.type === type ? 1 : 0), 0));
