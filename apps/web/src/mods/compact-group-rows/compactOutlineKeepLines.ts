import type {
  SidebarRowCollapsibleLine,
  SidebarRowLayout,
} from "~/components/sidebar/sidebarRowLayout";

/**
 * Allows grouped ("outline") thread rows to collapse their bottom line when it only holds the
 * provider icon (which `resolveSidebarRowLines` folds onto the title line automatically).
 */
export function resolveOutlineKeepLines(
  layout: SidebarRowLayout,
): ReadonlyArray<SidebarRowCollapsibleLine> {
  return layout.keepLines.length > 0 ? ["bottom"] : [];
}
