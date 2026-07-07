import { defaultState, type GameState } from '../state';

const KEY = 'starbound-frontiers-save-v1';        // autosave / continue
const SLOT_KEY = (n: number) => `starbound-frontiers-slot-${n}`;
export const SAVE_SLOTS = [1, 2, 3];

export interface SlotInfo {
  slot: number;
  exists: boolean;
  savedAt?: number;
  credits?: number;
  system?: string;
}

/**
 * Storage is behind a driver interface so the localStorage backend can
 * be swapped for Supabase (async remote persistence) without touching
 * game code — SaveManager becomes the sync point.
 */
export interface StorageDriver {
  read(): string | null;
  write(v: string): void;
  clear(): void;
}

const localDriver: StorageDriver = {
  read: () => localStorage.getItem(KEY),
  write: (v) => localStorage.setItem(KEY, v),
  clear: () => localStorage.removeItem(KEY),
};

let driver: StorageDriver = localDriver;

export const Save = {
  state: defaultState(),

  hasSave(): boolean {
    return driver.read() !== null;
  },

  load(): boolean {
    const raw = driver.read();
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw) as GameState;
      // merge over defaults so new fields survive old saves
      Save.state = { ...defaultState(), ...parsed };
      return true;
    } catch {
      return false;
    }
  },

  save() {
    Save.state.savedAt = Date.now();
    try {
      driver.write(JSON.stringify(Save.state));
    } catch { /* quota — ignore */ }
  },

  reset() {
    driver.clear();
    Save.state = defaultState();
  },

  /* ---------------- manual save slots ---------------- */

  slots(): SlotInfo[] {
    return SAVE_SLOTS.map(slot => {
      try {
        const raw = localStorage.getItem(SLOT_KEY(slot));
        if (!raw) return { slot, exists: false };
        const s = JSON.parse(raw) as GameState;
        return { slot, exists: true, savedAt: s.savedAt, credits: s.credits, system: s.system };
      } catch {
        return { slot, exists: false };
      }
    });
  },

  saveToSlot(slot: number) {
    Save.state.savedAt = Date.now();
    try {
      localStorage.setItem(SLOT_KEY(slot), JSON.stringify(Save.state));
      Save.save(); // keep the autosave in step
    } catch { /* quota */ }
  },

  loadSlot(slot: number): boolean {
    try {
      const raw = localStorage.getItem(SLOT_KEY(slot));
      if (!raw) return false;
      Save.state = { ...defaultState(), ...(JSON.parse(raw) as GameState) };
      Save.save(); // the loaded slot becomes the live autosave
      return true;
    } catch {
      return false;
    }
  },

  useDriver(d: StorageDriver) {
    driver = d;
  },
};
