/** 与 DB 枚举 `public.color_family` 一致 */
export const COLOR_FAMILIES = [
  "黑",
  "白",
  "灰",
  "红",
  "咖",
  "黄",
  "绿",
  "蓝",
  "紫",
  "其它",
] as const;

export type ColorFamily = (typeof COLOR_FAMILIES)[number];

