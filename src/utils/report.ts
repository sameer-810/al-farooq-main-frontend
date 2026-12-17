import type { Order, OrderType } from '../store/orderStore';
import { inRange, startOfDay, type DayRange } from './dates';
import { phoneKey } from './phone';

/** The day an order belongs to: when it was finished, as in Closed orders, or placed while it is still open. */
export const orderDay = (o: Order) => o.closedAt ?? o.createdAt;

export interface Tally {
  orders: number;
  amount: number;
}

export interface DishSales {
  name: string;
  qty: number;
  amount: number;
}

export interface Report {
  /** Every order that counts (not cancelled, has dishes), newest first. */
  orders: Order[];
  total: Tally;
  paid: Tally;
  unpaid: Tally;
  cancelled: Tally;
  byType: Record<OrderType, Tally>;
  /** Newest day first. */
  days: ({ day: number } & Tally)[];
  /** Best seller first. */
  dishes: DishSales[];
}

const tally = (): Tally => ({ orders: 0, amount: 0 });

function add(t: Tally, amount: number) {
  t.orders += 1;
  t.amount += amount;
}

export function buildReport(all: Order[], range: DayRange): Report {
  const r: Report = {
    orders: [],
    total: tally(),
    paid: tally(),
    unpaid: tally(),
    cancelled: tally(),
    byType: { dinein: tally(), takeaway: tally(), delivery: tally() },
    days: [],
    dishes: [],
  };
  const days = new Map<number, Tally>();
  const dishes = new Map<string, DishSales>();

  for (const o of all) {
    if (o.lines.length === 0 || !inRange(orderDay(o), range)) continue;
    if (o.status === 'cancelled') {
      add(r.cancelled, o.total);
      continue;
    }
    r.orders.push(o);
    add(r.total, o.total);
    add(o.paid ? r.paid : r.unpaid, o.total);
    add(r.byType[o.type], o.total);

    const day = startOfDay(orderDay(o));
    const onDay = days.get(day) ?? tally();
    add(onDay, o.total);
    days.set(day, onDay);

    for (const l of o.lines) {
      const dish = dishes.get(l.billName) ?? { name: l.billName, qty: 0, amount: 0 };
      dish.qty += l.qty;
      dish.amount += l.unitPrice * l.qty;
      dishes.set(l.billName, dish);
    }
  }

  r.orders.sort((a, b) => orderDay(b) - orderDay(a));
  r.days = [...days].map(([day, t]) => ({ day, ...t })).sort((a, b) => b.day - a.day);
  r.dishes = [...dishes.values()].sort((a, b) => b.qty - a.qty || b.amount - a.amount);
  return r;
}

export interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  address: string;
  orders: number;
  /** Total of every order, paid or not. */
  total: number;
  due: number;
  lastAt: number;
}

/** Delivery customers, one per phone number, most recent first. Cancelled orders are left out. */
export function buildCustomers(all: Order[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();
  for (const o of all) {
    if (!o.customer || o.status === 'cancelled') continue;
    const key = phoneKey(o.customer.phone);
    const c = map.get(key) ?? { key, name: '', phone: '', address: '', orders: 0, total: 0, due: 0, lastAt: -1 };
    c.orders += 1;
    c.total += o.total;
    if (!o.paid) c.due += o.total;
    const newer = o.createdAt > c.lastAt;
    // The name is optional: keep the last one given.
    if (o.customer.name && (newer || !c.name)) c.name = o.customer.name;
    if (newer) {
      c.lastAt = o.createdAt;
      c.phone = o.customer.phone;
      c.address = o.customer.address;
    }
    map.set(key, c);
  }
  return [...map.values()].sort((a, b) => b.lastAt - a.lastAt);
}
