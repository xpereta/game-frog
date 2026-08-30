import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANIMALS,
  DEFAULT_SETTINGS,
  initSettings,
  loadSettings,
  normalizeSettings,
  saveSettings,
  setSettings,
  settings,
} from "./settings";

const memory = new Map<string, string>();
const store = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};

describe("normalizeSettings", () => {
  it("falls back to defaults for non-object input", () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings("nope")).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(42)).toEqual(DEFAULT_SETTINGS);
  });

  it("accepts valid animals and modes", () => {
    expect(normalizeSettings({ animal: "🐶", shotMode: "3way" })).toEqual({
      animal: "🐶",
      shotMode: "3way",
    });
  });

  it("rejects unknown animals and modes individually", () => {
    const fixed = normalizeSettings({ animal: "🦖", shotMode: "diagonal" });
    expect(fixed.animal).toBe(DEFAULT_SETTINGS.animal);
    expect(fixed.shotMode).toBe(DEFAULT_SETTINGS.shotMode);
  });
});

describe("ANIMALS roster", () => {
  it("defaults to the frog and is the first entry", () => {
    expect(ANIMALS[0].emoji).toBe("🐸");
    expect(DEFAULT_SETTINGS.animal).toBe("🐸");
  });

  it("has 10 forward-facing animals", () => {
    expect(ANIMALS).toHaveLength(10);
  });
});

describe("loadSettings / saveSettings", () => {
  beforeEach(() => {
    memory.clear();
    Object.assign(settings, DEFAULT_SETTINGS);
    vi.stubGlobal("localStorage", store);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("start with defaults when nothing is stored", () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("round-trips saved settings", () => {
    saveSettings({ animal: "🐯", shotMode: "3way" });
    expect(loadSettings()).toEqual({ animal: "🐯", shotMode: "3way" });
  });

  it("keeps the in-memory settings object current", () => {
    expect(settings.animal).toBe("🐸");
    setSettings({ animal: "🐼" });
    expect(settings.animal).toBe("🐼");
    expect(settings.shotMode).toBe(DEFAULT_SETTINGS.shotMode);
  });

  it("survives a corrupt stored blob without throwing", () => {
    memory.set("tonguecatch.settings.v1", "{broken");
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("initSettings applies persisted values into the live settings", () => {
    memory.set("tonguecatch.settings.v1", JSON.stringify({ animal: "🐨", shotMode: "classic" }));
    initSettings();
    expect(settings.animal).toBe("🐨");
    expect(settings.shotMode).toBe("classic");
  });
});
