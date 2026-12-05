/* ------------------------------------------------------------------
 * Dining room layout. Edit here when tables are added or moved.
 * Table numbers are unique across both rooms so bills never mix them up.
 * ------------------------------------------------------------------ */

export type Area = 'nonac' | 'ac';

export const AREAS: { id: Area; label: string }[] = [
  { id: 'nonac', label: 'Non-AC' },
  { id: 'ac', label: 'AC' },
];

export const AREA_LABEL: Record<Area, string> = { nonac: 'Non-AC', ac: 'AC' };

export interface TableDef {
  no: number;
  area: Area;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const TABLES: TableDef[] = [
  ...range(1, 4).map((no) => ({ no, area: 'nonac' as const })),
  ...range(5, 10).map((no) => ({ no, area: 'ac' as const })),
];

/** A table can be shared by up to this many separate orders (Order 1–4). */
export const MAX_ORDERS_PER_TABLE = 4;

export function areaOf(table: number): Area {
  return TABLES.find((t) => t.no === table)?.area ?? 'nonac';
}
