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

describe("dashboard figures", async () => {
  const { weekly, outcomes } = await import("@/lib/stats");
  it("buckets applications into Monday-start weeks", () => {
    const now = new Date("2026-12-27T12:00:00Z"); // a Sunday
    const data = weekly(["2026-12-21T00:00:00Z", "2026-12-20T23:00:00Z", "2020-01-01T00:00:00Z"], 2, now);
    expect(data.map((d) => d.value)).toEqual([1, 1]);
  });
  it("groups every status exactly once", () => {
    const all = ["submitted", "under_review", "info_requested", "interview", "accepted", "not_selected", "withdrawn"] as const;
    expect(outcomes([...all]).reduce((n, o) => n + o.value, 0)).toBe(all.length);
  });
});
