/* oxlint-disable t3code/no-untranslated-copy -- personal mod, English only */
import { cn } from "~/lib/utils";
import {
  DEFAULT_HERMES_FILTER_STATE,
  hasActiveHermesFilter,
  type HermesOpenRouterFilterState,
  type OpenRouterPriceTier,
  type OpenRouterSortMode,
} from "./hermesOpenRouterFilters";

const PRICE_PILLS: ReadonlyArray<{
  readonly value: OpenRouterPriceTier;
  readonly label: string;
  readonly title: string;
}> = [
  { value: "free", label: "Free", title: "Free models ($0/$0)" },
  { value: "budget", label: "$", title: "Budget (≤$0.50 / 1M in)" },
  { value: "mid", label: "$$", title: "Mid ($0.50–$3 / 1M in)" },
  { value: "frontier", label: "$$$", title: "Frontier (>$3 / 1M in)" },
];

const SORT_PILLS: ReadonlyArray<{
  readonly value: OpenRouterSortMode;
  readonly label: string;
  readonly title: string;
}> = [
  { value: "smartest", label: "Smart", title: "Sort by Artificial Analysis Intelligence Index" },
  { value: "fastest", label: "Speed", title: "Sort by Artificial Analysis tokens/sec" },
  { value: "newest", label: "New", title: "Sort by release date" },
  { value: "cheapest", label: "Cheap", title: "Sort by lowest price" },
];

function FilterPill(props: {
  readonly active: boolean;
  readonly label: string;
  readonly title: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={props.title}
      aria-pressed={props.active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onClick}
      className={cn(
        "shrink-0 rounded-full border px-1.5 py-0.5 text-2xs font-medium leading-tight transition-colors",
        props.active
          ? "border-primary/60 bg-primary/15 text-foreground"
          : "border-border/70 bg-background/40 text-muted-foreground hover:border-border hover:text-foreground",
      )}
    >
      {props.label}
    </button>
  );
}

export function HermesOpenRouterFilterBar(props: {
  readonly state: HermesOpenRouterFilterState;
  readonly onChange: (next: HermesOpenRouterFilterState) => void;
}) {
  const { state, onChange } = props;
  const isFiltered = hasActiveHermesFilter(state);

  return (
    <div
      className="flex flex-nowrap items-center gap-0.5 overflow-x-auto border-b border-border/60 px-1.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {PRICE_PILLS.map((pill) => (
        <FilterPill
          key={pill.value}
          active={state.priceTier === pill.value}
          label={pill.label}
          title={pill.title}
          onClick={() =>
            onChange({
              ...state,
              priceTier: state.priceTier === pill.value ? "all" : pill.value,
            })
          }
        />
      ))}

      <span className="mx-0.5 h-3 w-px shrink-0 bg-border/60" aria-hidden="true" />

      <FilterPill
        active={state.fastOnly}
        label="Fast"
        title="Fast / lightweight models (flash, mini, haiku, nano, turbo…)"
        onClick={() => onChange({ ...state, fastOnly: !state.fastOnly })}
      />
      <FilterPill
        active={state.reasoningOnly}
        label="Think"
        title="Models supporting reasoning"
        onClick={() => onChange({ ...state, reasoningOnly: !state.reasoningOnly })}
      />

      <span className="mx-0.5 h-3 w-px shrink-0 bg-border/60" aria-hidden="true" />

      {SORT_PILLS.map((pill) => (
        <FilterPill
          key={pill.value}
          active={state.sortBy === pill.value}
          label={pill.label}
          title={pill.title}
          onClick={() =>
            onChange({
              ...state,
              sortBy: state.sortBy === pill.value ? "default" : pill.value,
            })
          }
        />
      ))}

      {isFiltered ? (
        <button
          type="button"
          aria-label="Clear filters"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(DEFAULT_HERMES_FILTER_STATE)}
          className="ml-auto shrink-0 px-1 text-2xs text-muted-foreground hover:text-foreground"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
