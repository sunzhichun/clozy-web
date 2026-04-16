/**
 * 与 `public.clothing_category` 枚举一致（Supabase migration）。
 * UI 展示用中文标签。
 */

export const CLOTHING_CATEGORIES = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Shoes",
  "Dresses",
  "others",
] as const;

export type ClothingCategory = (typeof CLOTHING_CATEGORIES)[number];

/** 衣橱筛选条展示的类别（others 在末尾，界面显示为「其它」） */
export const WARDROBE_FILTER_CATEGORIES = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Dresses",
  "Shoes",
  "others",
] as const satisfies readonly ClothingCategory[];

export const CATEGORY_LABEL_ZH: Record<ClothingCategory, string> = {
  Tops: "上装",
  Bottoms: "下装",
  Outerwear: "外套",
  Shoes: "鞋履",
  Dresses: "连衣裙",
  others: "其它",
};
