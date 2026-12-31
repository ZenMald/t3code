import { msg } from "gt-react";

export type SeasonalThemeGroup = "seasons" | "holidays";

export type SeasonalThemeId =
  | "winter"
  | "spring"
  | "summer"
  | "autumn"
  | "newyear"
  | "valentines"
  | "lunar"
  | "halloween"
  | "diwali"
  | "christmas";

export type SeasonalThemePreference = "off" | "auto" | SeasonalThemeId;

export interface SeasonalThemeDefinition {
  readonly id: SeasonalThemeId;
  readonly group: SeasonalThemeGroup;
  readonly name: string;
  readonly dot: string;
  readonly windowLabel: string;
  readonly description: string;
  readonly darkAmbient: string;
  readonly lightAmbient: string;
  readonly composerBorderDark: string;
  readonly composerBorderLight: string;
}

export const SEASONAL_THEMES: readonly SeasonalThemeDefinition[] = [
  {
    id: "winter",
    group: "seasons",
    name: msg("Winter"),
    dot: "#bae6fd",
    windowLabel: msg("Dec 1 - Feb 28"),
    description: msg(
      "Crystalline snowfall, accumulating composer snowbank with a periodic mini snowplow bulldozer, frosted pine drifts & hoarfrost corners.",
    ),
    darkAmbient: "radial-gradient(ellipse at 50% 100%, rgba(147, 197, 253, 0.16), transparent 72%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(56, 189, 248, 0.16), transparent 72%)",
    composerBorderDark: "rgba(186, 230, 253, 0.24)",
    composerBorderLight: "rgba(56, 189, 248, 0.30)",
  },
  {
    id: "spring",
    group: "seasons",
    name: msg("Spring"),
    dot: "#f9a8d4",
    windowLabel: msg("Mar 1 - May 31"),
    description: msg(
      "Tumbling sakura petals, blooming composer cherry branch with occasional butterflies & songbirds, plus grassy flower drifts.",
    ),
    darkAmbient: "radial-gradient(ellipse at 50% 100%, rgba(244, 114, 182, 0.16), transparent 72%)",
    lightAmbient:
      "radial-gradient(ellipse at 50% 100%, rgba(244, 114, 182, 0.16), transparent 72%)",
    composerBorderDark: "rgba(249, 168, 212, 0.24)",
    composerBorderLight: "rgba(236, 72, 153, 0.24)",
  },
  {
    id: "summer",
    group: "seasons",
    name: msg("Summer"),
    dot: "#fde047",
    windowLabel: msg("Jun 1 - Aug 31"),
    description: msg(
      "Sunlit coastal cove with lapping waves, swaying coconut palms, mini beach umbrella, scuttling crab & drifting sailboats.",
    ),
    darkAmbient:
      "radial-gradient(ellipse at 50% 100%, rgba(251, 191, 36, 0.20), rgba(14, 165, 233, 0.11) 52%, transparent 76%)",
    lightAmbient:
      "radial-gradient(ellipse at 50% 100%, rgba(245, 158, 11, 0.20), rgba(14, 165, 233, 0.12) 52%, transparent 76%)",
    composerBorderDark: "rgba(253, 224, 71, 0.28)",
    composerBorderLight: "rgba(217, 119, 6, 0.28)",
  },
  {
    id: "autumn",
    group: "seasons",
    name: msg("Autumn"),
    dot: "#fb923c",
    windowLabel: msg("Sep 1 - Nov 30"),
    description: msg(
      "Crisp tumbling maple & oak leaves, cozy composer leaf pile with an acorn-hunting squirrel, swirling gusts & harvest mushrooms.",
    ),
    darkAmbient: "radial-gradient(ellipse at 50% 100%, rgba(234, 88, 12, 0.18), transparent 72%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(234, 88, 12, 0.15), transparent 72%)",
    composerBorderDark: "rgba(251, 146, 60, 0.26)",
    composerBorderLight: "rgba(194, 65, 12, 0.26)",
  },
  {
    id: "newyear",
    group: "holidays",
    name: msg("New Year"),
    dot: "#fcd34d",
    windowLabel: msg("Dec 30 - Jan 2"),
    description: msg(
      "Multi-stage midnight fireworks, golden Art Deco bunting, champagne confetti bursts & illuminated skyline silhouettes.",
    ),
    darkAmbient: "radial-gradient(ellipse at 50% 100%, rgba(251, 191, 36, 0.18), transparent 72%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(217, 119, 6, 0.15), transparent 72%)",
    composerBorderDark: "rgba(252, 211, 77, 0.30)",
    composerBorderLight: "rgba(180, 83, 9, 0.28)",
  },
  {
    id: "valentines",
    group: "holidays",
    name: msg("Valentine's"),
    dot: "#fb7185",
    windowLabel: msg("Feb 12 - Feb 15"),
    description: msg(
      "Floating hearts & rose petals, intertwined rose-vine composer garland, winged love letters, Cupid arrows & glowing streetlamps.",
    ),
    darkAmbient: "radial-gradient(ellipse at 50% 100%, rgba(244, 63, 94, 0.18), transparent 72%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(244, 63, 94, 0.15), transparent 72%)",
    composerBorderDark: "rgba(251, 113, 133, 0.28)",
    composerBorderLight: "rgba(225, 29, 72, 0.24)",
  },
  {
    id: "lunar",
    group: "holidays",
    name: msg("Lunar New Year"),
    dot: "#ef4444",
    windowLabel: msg("Jan/Feb, 15 days"),
    description: msg(
      "Glowing Kongming sky lanterns, swaying palace lanterns on the composer shoulders, undulating golden dragon & misty pagodas.",
    ),
    darkAmbient: "radial-gradient(ellipse at 50% 100%, rgba(220, 38, 38, 0.20), transparent 72%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(220, 38, 38, 0.15), transparent 72%)",
    composerBorderDark: "rgba(245, 158, 11, 0.34)",
    composerBorderLight: "rgba(185, 28, 28, 0.28)",
  },
  {
    id: "halloween",
    group: "holidays",
    name: msg("Halloween"),
    dot: "#a855f7",
    windowLabel: msg("Oct 25 - Nov 1"),
    description: msg(
      "Independent swooping bats, glowing carved jack-o'-lanterns & perched cat, peeking ghost, broomstick witch & lacy cobweb corners.",
    ),
    darkAmbient:
      "radial-gradient(ellipse at 50% 100%, rgba(168, 85, 247, 0.20), rgba(249, 115, 22, 0.08) 55%, transparent 78%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(147, 51, 234, 0.15), transparent 72%)",
    composerBorderDark: "rgba(249, 115, 22, 0.32)",
    composerBorderLight: "rgba(126, 34, 206, 0.26)",
  },
  {
    id: "diwali",
    group: "holidays",
    name: msg("Diwali"),
    dot: "#f59e0b",
    windowLabel: msg("Oct/Nov, 5 days"),
    description: msg(
      "Flickering clay diyas & marigold toran garland draped across the composer, glowing rangoli lotus patterns & golden sparklers.",
    ),
    darkAmbient:
      "radial-gradient(ellipse at 50% 100%, rgba(245, 158, 11, 0.22), rgba(217, 70, 239, 0.07) 55%, transparent 78%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(245, 158, 11, 0.18), transparent 72%)",
    composerBorderDark: "rgba(251, 191, 36, 0.34)",
    composerBorderLight: "rgba(217, 119, 6, 0.30)",
  },
  {
    id: "christmas",
    group: "holidays",
    name: msg("Christmas"),
    dot: "#22c55e",
    windowLabel: msg("Dec 15 - Dec 26"),
    description: msg(
      "Snowfall, seamless evergreen fairy-light garland wrapped cleanly around composer shoulders, random North Pole candy sign & Santa's sleigh.",
    ),
    darkAmbient:
      "radial-gradient(ellipse at 50% 100%, rgba(34, 197, 94, 0.15), rgba(239, 68, 68, 0.07) 55%, transparent 75%)",
    lightAmbient: "radial-gradient(ellipse at 50% 100%, rgba(22, 163, 74, 0.14), transparent 72%)",
    composerBorderDark: "rgba(134, 239, 172, 0.26)",
    composerBorderLight: "rgba(21, 128, 61, 0.24)",
  },
];

const THEME_BY_ID: ReadonlyMap<SeasonalThemeId, SeasonalThemeDefinition> = new Map(
  SEASONAL_THEMES.map((theme) => [theme.id, theme]),
);

const LUNAR_NEW_YEAR_DATES: Readonly<Record<number, readonly [number, number]>> = {
  2024: [2, 10],
  2025: [1, 29],
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
};

const DIWALI_DATES: Readonly<Record<number, readonly [number, number]>> = {
  2024: [11, 1],
  2025: [10, 20],
  2026: [11, 8],
  2027: [10, 29],
  2028: [10, 17],
  2029: [11, 5],
  2030: [10, 26],
  2031: [11, 14],
  2032: [11, 2],
  2033: [10, 22],
  2034: [11, 10],
  2035: [10, 30],
};

const MS_PER_DAY = 86_400_000;

function dayDelta(date: Date, year: number, month: number, day: number): number {
  const currentUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const targetUtc = Date.UTC(year, month - 1, day);
  return Math.round((currentUtc - targetUtc) / MS_PER_DAY);
}

export function getSeasonalThemeById(id: SeasonalThemeId): SeasonalThemeDefinition {
  return THEME_BY_ID.get(id) ?? SEASONAL_THEMES[0]!;
}

export function isSeasonalThemePreference(value: string): value is SeasonalThemePreference {
  return value === "off" || value === "auto" || THEME_BY_ID.has(value as SeasonalThemeId);
}

export function resolveAutoSeasonalTheme(date: Date = new Date()): SeasonalThemeId {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if ((month === 12 && day >= 30) || (month === 1 && day <= 2)) {
    return "newyear";
  }
  if (month === 12 && day >= 15 && day <= 26) {
    return "christmas";
  }
  if (month === 2 && day >= 12 && day <= 15) {
    return "valentines";
  }
  if ((month === 10 && day >= 25) || (month === 11 && day === 1)) {
    return "halloween";
  }

  const lunarStart = LUNAR_NEW_YEAR_DATES[year];
  if (lunarStart) {
    const delta = dayDelta(date, year, lunarStart[0], lunarStart[1]);
    if (delta >= 0 && delta < 15) {
      return "lunar";
    }
  }

  const diwaliCenter = DIWALI_DATES[year];
  if (diwaliCenter) {
    const delta = dayDelta(date, year, diwaliCenter[0], diwaliCenter[1]);
    if (delta >= -2 && delta <= 2) {
      return "diwali";
    }
  }

  if (month === 12 || month === 1 || month === 2) return "winter";
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  return "autumn";
}

export function resolveEffectiveSeasonalTheme(
  preference: SeasonalThemePreference,
  date: Date = new Date(),
): SeasonalThemeDefinition | null {
  if (preference === "off") return null;
  if (preference === "auto") {
    return getSeasonalThemeById(resolveAutoSeasonalTheme(date));
  }
  return getSeasonalThemeById(preference);
}
