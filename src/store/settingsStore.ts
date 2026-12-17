import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { RESTAURANT, type RestaurantDetails } from '../data/menu';
import { DEFAULT_TABLE_SETUP, areaIn, buildTables, type Area, type TableSetup } from '../data/tables';

interface SettingsState {
  /** Name, address and the other lines printed on the bill. */
  restaurant: RestaurantDetails;
  /** How many tables each room has. */
  tables: TableSetup;
  setRestaurant: (restaurant: RestaurantDetails) => void;
  setTables: (tables: TableSetup) => void;
}

/** Changed in Settings. Starts from the values in `data/menu.ts` and `data/tables.ts`. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      restaurant: RESTAURANT,
      tables: DEFAULT_TABLE_SETUP,
      setRestaurant: (restaurant) => set({ restaurant }),
      setTables: (tables) => set({ tables }),
    }),
    {
      name: 'alfarooq-pos/settings',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ restaurant: s.restaurant, tables: s.tables }),
    },
  ),
);

export const useRestaurant = () => useSettingsStore((s) => s.restaurant);

export function useTables() {
  const setup = useSettingsStore((s) => s.tables);
  return useMemo(() => buildTables(setup), [setup]);
}

export const areaOf = (table: number): Area => areaIn(useSettingsStore.getState().tables, table) ?? 'nonac';

export const tableExists = (table: number) => areaIn(useSettingsStore.getState().tables, table) != null;
