import { Code2, Crown, Hexagon, LifeBuoy, Megaphone, MessagesSquare, Settings, Shield, Users, Workflow } from "lucide-react";

/** One icon and accent per department. The name is always shown too, so colour is never the only cue. */
const STYLE = {
  engineering: [Code2, "#3b82f6"], operations: [Workflow, "#38bdf8"], staff: [Users, "#f97316"], administration: [Settings, "#a855f7"],
  moderation: [Shield, "#eab308"], support: [LifeBuoy, "#22c55e"], "bss-helpers": [Hexagon, "#14b8a6"], community: [MessagesSquare, "#ec4899"], marketing: [Megaphone, "#8b5cf6"],
} as const;

export const deptColor = (slug: string | null) => STYLE[slug as keyof typeof STYLE]?.[1] ?? (slug ? "#a1a1aa" : "#3987e5");

export function DeptIcon({ slug, size = "h-8 w-8" }: { slug: string | null; size?: string }) {
  const Icon = STYLE[slug as keyof typeof STYLE]?.[0] ?? Crown;
  const color = deptColor(slug);
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-lg ${size}`} style={{ color, background: `${color}1f` }}>
      <Icon className="h-1/2 w-1/2" />
    </span>
  );
}
