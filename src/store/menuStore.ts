import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { MENU, getItem, type MenuItem } from '../data/menu';

/** What is saved for a dish. The photo stays in `data/menu.ts`: it is part of the app, not of the saved data. */
export type SavedItem = Omit<MenuItem, 'image'>;

export interface MenuEdits {
  /** Dishes added or changed in Menu & prices, by id. They replace the dish of the same id in `data/menu.ts`. */
  edited: Record<string, SavedItem>;
  /** Ids from `data/menu.ts` taken off the menu. */
  removed: string[];
  /** Ids that stay listed but cannot be ordered right now. */
  soldOut: string[];
}

interface MenuState extends MenuEdits {
  saveItem: (item: SavedItem) => void;
  removeItem: (id: string) => void;
  /** Puts an edited dish back to the printed menu's name and prices. */
  resetItem: (id: string) => void;
  restoreRemoved: () => void;
  toggleSoldOut: (id: string) => void;
}

/** Id for a dish added in the app. Never the same as one in `data/menu.ts`. */
export const newItemId = () => `custom-${Date.now()}`;

const without = (list: string[], id: string) => list.filter((x) => x !== id);

function withoutKey(map: Record<string, SavedItem>, id: string) {
  const next = { ...map };
  delete next[id];
  return next;
}

/** Only the changes are kept, so a price corrected in `data/menu.ts` still reaches dishes nobody edited. */
export const useMenuStore = create<MenuState>()(
  persist(
    (set) => ({
      edited: {},
      removed: [],
      soldOut: [],
      saveItem: (item) => set((s) => ({ edited: { ...s.edited, [item.id]: item } })),
      removeItem: (id) =>
        set((s) => ({
          edited: withoutKey(s.edited, id),
          removed: getItem(id) ? [...without(s.removed, id), id] : s.removed,
          soldOut: without(s.soldOut, id),
        })),
      resetItem: (id) => set((s) => ({ edited: withoutKey(s.edited, id) })),
      restoreRemoved: () => set({ removed: [] }),
      toggleSoldOut: (id) =>
        set((s) => ({ soldOut: s.soldOut.includes(id) ? without(s.soldOut, id) : [...s.soldOut, id] })),
    }),
    {
      name: 'alfarooq-pos/menu',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ edited: s.edited, removed: s.removed, soldOut: s.soldOut }),
    },
  ),
);

function liveMenu(edited: MenuEdits['edited'], removed: string[]): MenuItem[] {
  const gone = new Set(removed);
  const base = MENU.filter((m) => !gone.has(m.id)).map((m) =>
    edited[m.id] ? { ...edited[m.id], image: m.image } : m,
  );
  return [...base, ...Object.values(edited).filter((m) => !getItem(m.id))];
}

/** The menu as it is now: the printed menu plus every change made in the app. */
export function useMenuItems(): MenuItem[] {
  const edited = useMenuStore((s) => s.edited);
  const removed = useMenuStore((s) => s.removed);
  return useMemo(() => liveMenu(edited, removed), [edited, removed]);
}

export function useMenuItem(id: string): MenuItem | undefined {
  return useMenuItems().find((m) => m.id === id);
}
