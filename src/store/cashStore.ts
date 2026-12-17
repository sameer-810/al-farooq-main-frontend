import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** in = money put in (opening cash); out = money taken out (bank deposit); expense = money spent. */
export type CashKind = 'in' | 'out' | 'expense';

export const CASH_KIND_LABEL: Record<CashKind, string> = { in: 'Money in', out: 'Money out', expense: 'Expense' };

export interface CashEntry {
  id: string;
  kind: CashKind;
  amount: number;
  note: string;
  at: number;
}

interface CashState {
  entries: CashEntry[];
  addEntry: (entry: Pick<CashEntry, 'kind' | 'amount' | 'note'>) => void;
  removeEntry: (id: string) => void;
}

/** Money that moves without an order: added, taken out or spent. Order payments come from the order store. */
export const useCashStore = create<CashState>()(
  persist(
    (set) => ({
      entries: [],
      addEntry: (entry) =>
        set((s) => {
          const at = Date.now();
          return { entries: [{ ...entry, id: `${at}-${s.entries.length}`, at }, ...s.entries] };
        }),
      removeEntry: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
    }),
    {
      name: 'alfarooq-pos/cash',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ entries: s.entries }),
    },
  ),
);
