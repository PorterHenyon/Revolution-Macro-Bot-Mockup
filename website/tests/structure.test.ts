import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const DIR = "src/app/staff/organization";

it("checks for staff before a rank page loads anything", () => {
  const pages = readdirSync(DIR, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx"));
  expect(pages).toHaveLength(6);
  for (const p of pages) {
    const source = readFileSync(`${DIR}/${p}`, "utf8");
    expect(source, p).toMatch(/export default async function [^\n]+\{\r?\n {2}await requireTeam\(\);/);
    expect(source, p).not.toContain("generateMetadata");
  }
});
