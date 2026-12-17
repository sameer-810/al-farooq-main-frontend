import { CATEGORIES, RESTAURANT, type RestaurantDetails } from '../data/menu';
import { MAX_TABLES_PER_AREA, type TableSetup } from '../data/tables';
import { useCashStore, type CashEntry } from '../store/cashStore';
import { useMenuStore, type MenuEdits } from '../store/menuStore';
import { useOrderStore, type Order } from '../store/orderStore';
import { useSettingsStore } from '../store/settingsStore';

const APP = 'alfarooq-pos';

export interface Backup {
  savedAt: number;
  orders: Order[];
  nextOrderNo: number;
  cash: CashEntry[];
  menu: MenuEdits;
  restaurant: RestaurantDetails;
  tables: TableSetup;
}

export function createBackup(): string {
  const { orders, nextOrderNo } = useOrderStore.getState();
  const { edited, removed, soldOut } = useMenuStore.getState();
  const { restaurant, tables } = useSettingsStore.getState();
  const data: Backup = {
    savedAt: Date.now(),
    orders,
    nextOrderNo,
    cash: useCashStore.getState().entries,
    menu: { edited, removed, soldOut },
    restaurant,
    tables,
  };
  return JSON.stringify({ app: APP, version: 1, ...data });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isText = (v: unknown): v is string => typeof v === 'string';
const isOneOf = (v: unknown, options: string[]) => isText(v) && options.includes(v);
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_TABLES_PER_AREA;

const isLine = (l: unknown) =>
  isObject(l) && [l.key, l.itemId, l.name, l.billName].every(isText) && isNumber(l.qty) && isNumber(l.unitPrice);

const isCustomer = (c: unknown) => isObject(c) && [c.name, c.phone, c.address].every(isText);

const isOrder = (o: unknown) =>
  isObject(o) &&
  isNumber(o.no) &&
  isOneOf(o.type, ['dinein', 'takeaway', 'delivery']) &&
  isOneOf(o.status, ['active', 'closed', 'cancelled']) &&
  isNumber(o.total) &&
  isNumber(o.createdAt) &&
  (o.customer == null || isCustomer(o.customer)) &&
  Array.isArray(o.lines) &&
  o.lines.every(isLine);

const isCash = (e: unknown) =>
  isObject(e) &&
  isText(e.id) &&
  isText(e.note) &&
  isOneOf(e.kind, ['in', 'out', 'expense']) &&
  isNumber(e.amount) &&
  isNumber(e.at);

const isPrice = (p: unknown) => isObject(p) && isNumber(p.full) && (p.half == null || isNumber(p.half));

const isDish = (m: unknown) =>
  isObject(m) &&
  isText(m.id) &&
  isText(m.name) &&
  CATEGORIES.some((c) => c.id === m.category) &&
  isObject(m.prices) &&
  Object.keys(m.prices).length > 0 &&
  Object.values(m.prices).every((p) => isObject(p) && isPrice(p.std) && isPrice(p.ac));

/** Checks a backup file before anything is replaced. Throws with a message for the user. */
export function readBackup(text: string): Backup {
  let b: unknown;
  try {
    b = JSON.parse(text);
  } catch {
    b = null;
  }
  if (!isObject(b) || b.app !== APP) throw new Error('That file is not an Al-Farooq POS backup.');
  const { orders, cash, menu, restaurant, tables } = b;
  const ok =
    b.version === 1 &&
    isNumber(b.savedAt) &&
    isNumber(b.nextOrderNo) &&
    Array.isArray(orders) &&
    orders.every(isOrder) &&
    Array.isArray(cash) &&
    cash.every(isCash) &&
    isObject(menu) &&
    isObject(menu.edited) &&
    Object.values(menu.edited).every(isDish) &&
    Array.isArray(menu.removed) &&
    Array.isArray(menu.soldOut) &&
    isObject(restaurant) &&
    Object.values(restaurant).every(isText) &&
    isObject(tables) &&
    isCount(tables.nonac) &&
    isCount(tables.ac);
  if (!ok) throw new Error('This backup is damaged or from a newer version of the app. Nothing was changed.');
  return b as unknown as Backup;
}

/** Replaces everything on this device with the backup. */
export function restoreBackup(b: Backup) {
  const highest = b.orders.reduce((n, o) => Math.max(n, o.no), 0);
  useSettingsStore.setState({
    restaurant: { ...RESTAURANT, ...b.restaurant },
    tables: { nonac: b.tables.nonac, ac: b.tables.ac },
  });
  useMenuStore.setState({ edited: b.menu.edited, removed: b.menu.removed, soldOut: b.menu.soldOut });
  useCashStore.setState({ entries: b.cash });
  useOrderStore.setState({
    orders: b.orders,
    nextOrderNo: Math.max(b.nextOrderNo, highest + 1),
    cart: [],
    cartCustomer: null,
  });
}
