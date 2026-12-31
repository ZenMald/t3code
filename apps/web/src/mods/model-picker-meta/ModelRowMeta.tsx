import { Fragment, memo, type ReactNode } from "react";
import {
  buildModelTooltip,
  formatModelCost,
  formatReleaseDateShort,
  parsePickerModelLabel,
} from "./formatModelRow";
import { lookupAaScoreForEffort, lookupAaScoreRange, useAaScore } from "./aaScores";
import { extractOrgFromModelSlug, LabIcon, resolveLabLogoKey } from "./LabIcon";
import { useOpenRouterModelMeta } from "./openrouterCatalog";

function formatAaRangeNode(
  range: { min: number; max: number } | null,
  fallbackIq: number | undefined,
  currentIq: number | null,
): ReactNode {
  if (!range) {
    return fallbackIq !== undefined ? `AA ${fallbackIq}` : null;
  }
  const { min, max } = range;
  if (min === max) {
    return `AA ${min}`;
  }
  if (currentIq === null) {
    return `AA ${min}–${max}`;
  }
  const underlineClass = "underline decoration-current/80 underline-offset-2";
  if (currentIq <= min) {
    return (
      <>
        AA <span className={underlineClass}>{min}</span>–{max}
      </>
    );
  }
  if (currentIq >= max) {
    return (
      <>
        AA {min}–<span className={underlineClass}>{max}</span>
      </>
    );
  }
  return (
    <>
      AA {min}–<span className={underlineClass}>{currentIq}</span>–{max}
    </>
  );
}

export const ModelRowLabel = memo(function ModelRowLabel(props: {
  slug: string;
  displayName: string;
  providerDisplayName: string;
  hideOrg?: boolean | undefined;
  currentEffort?: string | null | undefined;
}) {
  const parsed = parsePickerModelLabel(props.displayName);
  const meta = useOpenRouterModelMeta(props.slug);
  const aa = useAaScore(props.slug);
  const aaRange = lookupAaScoreRange(props.slug);
  const currentAa = props.currentEffort
    ? lookupAaScoreForEffort(props.slug, props.currentEffort)
    : null;
  const cost = formatModelCost(meta);
  const released = formatReleaseDateShort(meta?.created ?? null);

  const labOrg = parsed.org ?? extractOrgFromModelSlug(props.slug);
  const hasLabLogo = resolveLabLogoKey(labOrg) !== null;

  const subParts: Array<{ key: string; node: ReactNode }> = [];
  if (parsed.org && !props.hideOrg && !hasLabLogo) {
    subParts.push({ key: "org", node: parsed.org });
  }
  if (cost) subParts.push({ key: "cost", node: cost });
  const aaNode = formatAaRangeNode(aaRange, aa?.iq, currentAa?.iq ?? null);
  if (aaNode) subParts.push({ key: "aa", node: aaNode });
  if (released) subParts.push({ key: "released", node: released });

  const tooltip = buildModelTooltip(parsed.fullLabel, meta, aa, props.slug);
  const showSubtitle = hasLabLogo || subParts.length > 0;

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
      {showSubtitle ? (
        <div className="mt-0.5 flex min-w-0 items-center gap-1 text-2xs leading-none text-muted-foreground/75 tabular-nums">
          <LabIcon orgOrLab={labOrg} className="size-2.5 -translate-y-px opacity-90" />
          {subParts.length > 0 ? (
            <span className="min-w-0 truncate leading-tight">
              {subParts.map((part, idx) => (
                <Fragment key={part.key}>
                  {idx > 0 ? " · " : null}
                  {part.node}
                </Fragment>
              ))}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
