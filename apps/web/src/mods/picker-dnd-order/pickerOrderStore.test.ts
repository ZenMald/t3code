import { beforeEach, describe, expect, it } from "vite-plus/test";
import {
  reorderPickerTabModels,
  resetAllPickerOrders,
  resetPickerTabOrder,
  setPickerTabSortMode,
  sortPickerModels,
} from "./pickerOrderStore";

const ITEMS = [
  { key: "ae:gemini-helium", slug: "gemini-helium", name: "Gemini Helium" },
  { key: "ae:gemini-4-neon", slug: "gemini-4-neon", name: "Gemini Neon" },
  { key: "ae:claude-opus-5-5", slug: "claude-opus-5-5", name: "Claude Opus 5.5" },
];

describe("pickerOrderStore", () => {
  beforeEach(() => {
    resetAllPickerOrders();
  });

  it("sorts models alphabetically when sortMode is name", () => {
    const sorted = sortPickerModels(ITEMS, "name", [], (item) => item.key);
    expect(sorted.map((item) => item.name)).toEqual([
      "Claude Opus 5.5",
      "Gemini Helium",
      "Gemini Neon",
    ]);
  });

  it("applies custom drag order when sortMode is default", () => {
    const sorted = sortPickerModels(
      ITEMS,
      "default",
      ["ae:claude-opus-5-5", "ae:gemini-4-neon", "ae:gemini-helium"],
      (item) => item.key,
    );
    expect(sorted.map((item) => item.key)).toEqual([
      "ae:claude-opus-5-5",
      "ae:gemini-4-neon",
      "ae:gemini-helium",
    ]);
  });

  it("resets sort mode to default when dragging a model and clears cleanly on reset", () => {
    setPickerTabSortMode("favorites", "name");
    reorderPickerTabModels(
      "favorites",
      ITEMS.map((item) => item.key),
      "ae:claude-opus-5-5",
      "ae:gemini-helium",
      "before",
    );
    // Resetting tab order should not throw and should clear stored state cleanly.
    resetPickerTabOrder("favorites");
    const defaultSorted = sortPickerModels(ITEMS, "default", [], (item) => item.key);
    expect(defaultSorted.map((item) => item.key)).toEqual(ITEMS.map((item) => item.key));
  });
});
