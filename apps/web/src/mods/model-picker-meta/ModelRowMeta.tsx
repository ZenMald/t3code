import { memo } from "react";
import {
  buildModelTooltip,
  formatModelCost,
  formatReleaseDateShort,
  parsePickerModelLabel,
} from "./formatModelRow";
import { useOpenRouterModelMeta } from "./openrouterCatalog";

export const ModelRowLabel = memo(function ModelRowLabel(props: {
  slug: string;
  displayName: string;
  providerDisplayName: string;
}) {
  const parsed = parsePickerModelLabel(props.displayName);
  const meta = useOpenRouterModelMeta(props.slug);
  const cost = formatModelCost(meta);
  const released = formatReleaseDateShort(meta?.created ?? null);

  const subParts: string[] = [];
  if (parsed.org) subParts.push(parsed.org);
  if (cost) subParts.push(cost);
  if (released) subParts.push(released);

  const tooltip = buildModelTooltip(parsed.fullLabel, meta);

  return (
    <div
      className="flex min-w-0 flex-1 flex-col text-left"
      onPointerEnter={(event) => {
        event.currentTarget.title = tooltip;
      }}
    >
      <div className="min-w-0 truncate text-sm font-normal leading-snug">
        {parsed.primary}
        <span className="sr-only">, {props.providerDisplayName}</span>
      </div>
      {subParts.length > 0 ? (
        <div className="min-w-0 truncate text-2xs leading-tight text-muted-foreground/75 tabular-nums">
          {subParts.join(" · ")}
        </div>
      ) : null}
    </div>
  );
});
