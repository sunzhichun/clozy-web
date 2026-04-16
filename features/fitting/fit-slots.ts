/**
 * 试衣画布槽位（规则化叠放，非 AI）。
 * 数值为相对「人形区域」容器的百分比；以移动端约 393 宽为基准调参，后续可按 Figma 替换。
 */

import type { CSSProperties } from "react";

import type { FittingCategoryTab } from "@/features/fitting/mock-wardrobe-items";

/** 从后到前的绘制顺序（数组靠前 = 越在底层） */
export const FITTING_LAYER_ORDER: readonly FittingCategoryTab[] = [
  "Shoes",
  "Bottoms",
  "Tops",
  "Dresses",
  "Outerwear",
  "others",
] as const;

export type PresetGender = "female" | "male";

type SlotDef = {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  height: number;
};

const SLOTS_FEMALE: Record<FittingCategoryTab, SlotDef> = {
  Shoes: { bottom: 4, left: 18, width: 64, height: 22 },
  Bottoms: { top: 50, left: 13, width: 74, height: 36 },
  Tops: { top: 24, left: 11, width: 78, height: 32 },
  Dresses: { top: 20, left: 9, width: 82, height: 62 },
  Outerwear: { top: 22, left: 7, width: 86, height: 38 },
  others: { top: 8, left: 58, width: 36, height: 24 },
};

const SLOTS_MALE: Record<FittingCategoryTab, SlotDef> = {
  Shoes: { bottom: 4, left: 17, width: 66, height: 22 },
  Bottoms: { top: 50, left: 11, width: 78, height: 36 },
  Tops: { top: 24, left: 8, width: 84, height: 32 },
  Dresses: { top: 20, left: 8, width: 84, height: 62 },
  Outerwear: { top: 21, left: 5, width: 90, height: 40 },
  others: { top: 7, left: 56, width: 38, height: 24 },
};

export function getSlotDef(
  category: FittingCategoryTab,
  gender: PresetGender,
): SlotDef {
  return gender === "male" ? SLOTS_MALE[category] : SLOTS_FEMALE[category];
}

/** 转为绝对定位样式（父级需 position: relative 且填满人形区域） */
export function slotStyleForCategory(
  category: FittingCategoryTab,
  gender: PresetGender,
): CSSProperties {
  const s = getSlotDef(category, gender);
  return {
    position: "absolute",
    left: `${s.left}%`,
    width: `${s.width}%`,
    height: `${s.height}%`,
    ...(s.top !== undefined ? { top: `${s.top}%` } : {}),
    ...(s.bottom !== undefined ? { bottom: `${s.bottom}%` } : {}),
    pointerEvents: "none",
  };
}

/** 槽位内 `object-*`，使 contain 时锚点更贴近身体分区 */
export function clothImgClassName(category: FittingCategoryTab): string {
  const shadow = "drop-shadow-[0_2px_10px_rgba(0,0,0,0.14)]";
  if (category === "Shoes") {
    return `h-full w-full object-contain object-bottom ${shadow}`;
  }
  return `h-full w-full object-contain object-top ${shadow}`;
}
