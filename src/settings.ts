export type ShotMode = "classic" | "3way";

export interface AnimalConfig {
  emoji: string;
  label: string;
}

/** Forward-facing (full-face) animal emojis; the frog is the default. */
export const ANIMALS: AnimalConfig[] = [
  { emoji: "🐸", label: "frog" },
  { emoji: "🐶", label: "dog" },
  { emoji: "🐱", label: "cat" },
  { emoji: "🐵", label: "monkey" },
  { emoji: "🐯", label: "tiger" },
  { emoji: "🐼", label: "panda" },
  { emoji: "🐨", label: "koala" },
  { emoji: "🐻", label: "bear" },
  { emoji: "🐹", label: "hamster" },
  { emoji: "🦁", label: "lion" },
];

export type AnimalId = (typeof ANIMALS)[number]["emoji"];

export interface SettingsState {
  animal: AnimalId;
  shotMode: ShotMode;
}

export const DEFAULT_ANIMALS = ANIMALS.map((a) => a.emoji);

export const DEFAULT_SETTINGS: SettingsState = {
  animal: "🐸",
  shotMode: "classic",
};

const STORAGE_KEY = "tonguecatch.settings.v1";
const ANIMAL_SET = new Set<string>(DEFAULT_ANIMALS);

const listeners = new Set<() => void>();

/** The live settings object; callers read fields directly and it stays current. */
export const settings: SettingsState = { ...DEFAULT_SETTINGS };

/** Called when the persisted settings change; used to re-render or re-route. */
export function onSettingsChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function emit() {
  for (const cb of listeners) cb();
}

/** Validate a parsed value is a well-formed settings object, else fall back. */
export function normalizeSettings(value: unknown): SettingsState {
  const fallback = { ...DEFAULT_SETTINGS };
  if (typeof value !== "object" || value === null) return fallback;
  const v = value as Record<string, unknown>;
  const animal = typeof v.animal === "string" && ANIMAL_SET.has(v.animal) ? (v.animal as AnimalId) : fallback.animal;
  const shotMode = v.shotMode === "3way" || v.shotMode === "classic" ? v.shotMode : fallback.shotMode;
  return { animal, shotMode };
}

/** Read persisted settings; corrupt or unreadable storage falls back to defaults. */
export function loadSettings(): SettingsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Apply settings, persist them, and notify listeners of any change. */
export function saveSettings(next: SettingsState) {
  const normalized = normalizeSettings(next);
  Object.assign(settings, normalized);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Storage unavailable (private mode etc.); settings still apply in-session.
  }
  emit();
}

/** Update a single setting and persist it. */
export function setSettings(patch: Partial<SettingsState>) {
  saveSettings({ ...settings, ...patch });
}

/** Reload settings from storage into memory (called once at startup). */
export function initSettings() {
  saveSettings(loadSettings());
}
