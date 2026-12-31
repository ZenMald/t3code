import type { SeasonalThemeId } from "../registry";
import type { ThemeScene, ThemeSceneFactory, SceneInitContext } from "../types";
import { createAutumnScene } from "./autumn";
import { createChristmasScene } from "./christmas";
import { createDiwaliScene } from "./diwali";
import { createHalloweenScene } from "./halloween";
import { createLunarScene } from "./lunar";
import { createNewYearScene } from "./newyear";
import { createSpringScene } from "./spring";
import { createSummerScene } from "./summer";
import { createValentinesScene } from "./valentines";
import { createWinterScene } from "./winter";

const SCENE_FACTORIES: Record<SeasonalThemeId, ThemeSceneFactory> = {
  winter: createWinterScene,
  spring: createSpringScene,
  summer: createSummerScene,
  autumn: createAutumnScene,
  newyear: createNewYearScene,
  valentines: createValentinesScene,
  lunar: createLunarScene,
  halloween: createHalloweenScene,
  diwali: createDiwaliScene,
  christmas: createChristmasScene,
};

export function createThemeScene(initCtx: SceneInitContext): ThemeScene {
  return SCENE_FACTORIES[initCtx.theme.id](initCtx);
}
