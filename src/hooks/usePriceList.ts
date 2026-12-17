import type { PriceList } from '../data/menu';
import { useOrderStore } from '../store/orderStore';
import { areaOf } from '../store/settingsStore';
import type { OrderTarget } from './useOrderTarget';

/**
 * AC tables use the AC price list; Non-AC tables, takeaway and delivery use the standard one.
 * Prices are copied onto each dish line when it is added, so changing this never reprices a placed order.
 */
export function usePriceList(target: OrderTarget): PriceList {
  const table = useOrderStore((s) =>
    target.kind === 'order'
      ? s.orders.find((o) => o.no === target.no)?.table
      : target.kind === 'table'
        ? target.table
        : undefined,
  );
  return table != null && areaOf(table) === 'ac' ? 'ac' : 'std';
}
