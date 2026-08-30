import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsMenu } from "./menu";
import { ANIMALS, DEFAULT_SETTINGS, settings } from "./settings";

const memory = new Map<string, string>();
const store = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};

describe("SettingsMenu", () => {
  beforeEach(() => {
    memory.clear();
    Object.assign(settings, DEFAULT_SETTINGS);
    vi.stubGlobal("localStorage", store);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Advance the open/close animation so the panel becomes interactable. */
  function settle(menu: SettingsMenu, steps = 8) {
    for (let i = 0; i < steps; i++) menu.update(0.5);
  }

  it("starts closed", () => {
    expect(new SettingsMenu().isOpen()).toBe(false);
  });

  it("tapping the gear toggles the menu", () => {
    const menu = new SettingsMenu();
    const L = menu.layout();
    expect(menu.handleTap(L.gear.x, L.gear.y)).toBe(true);
    expect(menu.isOpen()).toBe(true);
    expect(menu.handleTap(L.gear.x, L.gear.y)).toBe(true);
    expect(menu.isOpen()).toBe(false);
  });

  it("a tap away from the gear while closed does not open the menu", () => {
    const menu = new SettingsMenu();
    expect(menu.handleTap(300, 300)).toBe(false);
    expect(menu.isOpen()).toBe(false);
  });

  it("selects an animal by tapping its cell and applies it live", () => {
    const menu = new SettingsMenu();
    menu.openMenu();
    settle(menu);
    const idx = 2;
    const cell = menu.layout().animalCells[idx];
    expect(menu.handleTap(cell.cx, cell.cy)).toBe(true);
    expect(settings.animal).toBe(ANIMALS[idx].emoji);
  });

  it("selects a direction via the mode buttons", () => {
    const menu = new SettingsMenu();
    menu.openMenu();
    settle(menu);
    const B = menu.layout().modeButtons;
    const three = B.find((b) => b.mode === "3way")!;
    expect(menu.handleTap(three.x + three.w / 2, three.cy)).toBe(true);
    expect(settings.shotMode).toBe("3way");
  });

  it("closes from the close button", () => {
    const menu = new SettingsMenu();
    menu.openMenu();
    settle(menu);
    const L = menu.layout();
    expect(menu.handleTap(L.close.x, L.close.y)).toBe(true);
    expect(menu.isOpen()).toBe(false);
  });

  it("closes on a tap outside the card", () => {
    const menu = new SettingsMenu();
    menu.openMenu();
    settle(menu);
    expect(menu.handleTap(20, 20)).toBe(true);
    expect(menu.isOpen()).toBe(false);
  });

  it("ignores taps that hit no interactive element", () => {
    const menu = new SettingsMenu();
    menu.openMenu();
    settle(menu);
    // A point in the empty upper area of the card that is not a button.
    const L = menu.layout();
    const gapX = L.card.x + 30;
    const gapY = L.animalRowY - 40;
    expect(menu.hitTest(gapX, gapY).kind).toBe("outside");
  });

  it("does not respond to panel content while animating in", () => {
    const menu = new SettingsMenu();
    menu.openMenu();
    const idx = 0;
    const cell = menu.layout().animalCells[idx];
    expect(menu.handleTap(cell.cx, cell.cy)).toBe(false);
    expect(settings.animal).toBe(DEFAULT_SETTINGS.animal);
  });
});
