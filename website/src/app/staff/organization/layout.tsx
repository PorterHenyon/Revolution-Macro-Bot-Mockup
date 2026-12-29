import { StructureTabs } from "@/components/StructureTabs";

// Each page checks for staff itself: a layout is not re-run on every visit.
export default function StructureLayout({ children }: { children: React.ReactNode }) {
  return <><StructureTabs />{children}</>;
}
