import type { CondKind, Condition } from "../shared/conditions";

/** The ink seal each condition goes by. */
export const WELL = /^(?:healthy|unhurt|uninjured|rested|good|fine)\b/i;
const SEAL: Record<CondKind, string> = { hp: "体", chakra: "気", status: "印", flag: "印", seal: "呪", sight: "眼", pill: "丸" };
const SEAL_BY_NAME: Array<[RegExp, string]> = [
  [/^(?:healthy|unhurt|uninjured|rested|good|fine)\b/i, "健"], [/genjutsu/i, "幻"], [/poison/i, "毒"], [/paraly/i, "痺"], [/chakra.?seal/i, "封"], [/blind/i, "盲"], [/bound/i, "縛"], [/soak|wet/i, "濡"], [/cold|frost/i, "寒"], [/burn/i, "火"], [/fatigue|tired|exhaust/i, "疲"],
];
export const sealOf = (c: Condition) => SEAL_BY_NAME.find(([re]) => re.test(c.name))?.[1] ?? SEAL[c.kind];
