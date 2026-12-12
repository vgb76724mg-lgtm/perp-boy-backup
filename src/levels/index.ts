import { withParade } from "../npcs/parade";
import { withTinfoil } from "../npcs/tinfoil";
import { stage1 } from "./stage1";
import { stage2 } from "./stage2";
import { stage3 } from "./stage3";
import { stage4 } from "./stage4";
import { stage5 } from "./stage5";

/** Register Level 6+ by adding a stage file and appending it here. */
export const STAGES = [stage1, stage2, stage3, stage4, stage5].map(withTinfoil).map(withParade);
