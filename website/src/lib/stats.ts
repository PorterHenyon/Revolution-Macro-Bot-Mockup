// Dashboard figures, computed from the applications the viewer is allowed to see.
import type { AppStatus } from "./labels";

export function weekly(dates: (Date | string)[], weeks = 8, now = new Date()) {
  const day = 86_400_000;
  const monday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - ((now.getUTCDay() + 6) % 7) * day;
  return Array.from({ length: weeks }, (_, i) => {
    const start = monday - (weeks - 1 - i) * 7 * day;
    return {
      label: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(start),
      value: dates.filter((d) => { const t = new Date(d).getTime(); return t >= start && t < start + 7 * day; }).length,
    };
  });
}

/** Three groups, so a donut stays readable. */
export function outcomes(statuses: AppStatus[]) {
  const count = (list: AppStatus[]) => statuses.filter((s) => list.includes(s)).length;
  return [
    { label: "In progress", value: count(["submitted", "under_review", "info_requested", "interview"]), color: "#3987e5" },
    { label: "Accepted", value: count(["accepted"]), color: "#199e70" },
    { label: "Not selected or withdrawn", value: count(["not_selected", "withdrawn"]), color: "#c98500" },
  ];
}
