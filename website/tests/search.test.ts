import { describe, expect, it } from "vitest";
import { search, type SearchItem } from "@/lib/search";

const items: SearchItem[] = ([
  ["Role", "Support Staff"], ["Department", "Support"], ["Role", "Moderator"], ["Role", "SrModerator"], ["Role", "Trial Mod"], ["Role", "Developer / Lead Developer"],
  ["Department", "Engineering & Product"], ["Role", "BSS Helper"], ["Role", "Admin"], ["Department", "Administration"], ["Role", "Head of Staff"],
] as const).map(([type, title]) => ({ type, title, text: "", href: "/" }));

describe("search synonyms", () => {
  it.each([
    ["Support", "Support Staff"], ["Mod", "Moderator"], ["Senior Mod", "SrModerator"], ["Trial Moderator", "Trial Mod"], ["Developer", "Engineering & Product"],
    ["BSS", "BSS Helper"], ["Admin", "Administration"], ["Staff Manager", "Head of Staff"],
  ])("%s → %s", (q, expected) => expect(search(items, q)[0]?.title).toBe(expected));
  it("returns nothing for an empty or unmatched query", () => {
    expect(search(items, "  ")).toEqual([]);
    expect(search(items, "zzzz")).toEqual([]);
  });
});
