export type SearchItem = { type: "Role" | "Department" | "Career pathway" | "Job listing" | "FAQ"; title: string; text: string; href: string };

const SYNONYMS: [RegExp, string][] = [
  [/^(senior|sr) ?mod(erator)?$/, "srmoderator"],
  [/^trial mod(erator)?$/, "trial mod"],
  [/^mod$/, "moderator"],
  [/^support$/, "support staff"],
  [/^developers?$/, "engineering"],
  [/^bss$/, "bss helper"],
  [/^admin$/, "administration"],
  [/^staff manager$/, "head of staff"],
];
const EXTRA: Record<string, string> = { "bss helper": "bee swarm simulator helpers", administration: "admin" };

export function search(items: SearchItem[], raw: string, limit = 20) {
  const q = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return [];
  const alias = SYNONYMS.find(([re]) => re.test(q))?.[1];
  const terms = [q, alias, alias && EXTRA[alias]].filter(Boolean) as string[];
  return items
    .map((item) => {
      const title = item.title.toLowerCase(), text = item.text.toLowerCase();
      let score = 0;
      for (const t of terms) {
        // What a synonym points to outranks a literal match of the same strength.
        const bonus = t === alias ? 5 : 0;
        if (title === t) score = Math.max(score, 100 + bonus);
        else if (title.startsWith(t)) score = Math.max(score, 80 + bonus);
        else if (title.includes(t)) score = Math.max(score, 60 + bonus);
        else if (t.split(" ").every((w) => `${title} ${text}`.includes(w))) score = Math.max(score, 20);
      }
      return { item, score };
    })
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map((r) => r.item);
}
