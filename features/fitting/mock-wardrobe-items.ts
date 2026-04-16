/** C.1 占位数据 — 与 DB `clothing_category` 枚举对齐 */

export const FITTING_CATEGORY_TABS = [
  "Tops",
  "Bottoms",
  "Outerwear",
  "Shoes",
  "Dresses",
  "others",
] as const;

export type FittingCategoryTab = (typeof FITTING_CATEGORY_TABS)[number];

export type MockFittingItem = {
  id: string;
  label: string;
  swatch: string;
};

export const MOCK_ITEMS_BY_CATEGORY: Record<FittingCategoryTab, MockFittingItem[]> =
  {
    Tops: [
      { id: "m-t1", label: "白 T", swatch: "linear-gradient(135deg,#f3f4f6,#e5e7eb)" },
      { id: "m-t2", label: "夹克", swatch: "linear-gradient(135deg,#78350f,#92400e)" },
      { id: "m-t3", label: "西装", swatch: "linear-gradient(135deg,#1f2937,#374151)" },
    ],
    Bottoms: [
      { id: "m-b1", label: "牛仔裤", swatch: "linear-gradient(135deg,#1e3a5f,#2563eb)" },
      { id: "m-b2", label: "休闲裤", swatch: "linear-gradient(135deg,#d6d3d1,#a8a29e)" },
    ],
    Outerwear: [
      { id: "m-o1", label: "风衣", swatch: "linear-gradient(135deg,#57534e,#78716c)" },
    ],
    Shoes: [
      { id: "m-s1", label: "运动鞋", swatch: "linear-gradient(135deg,#fef3c7,#f59e0b)" },
      { id: "m-s2", label: "皮鞋", swatch: "linear-gradient(135deg,#292524,#44403c)" },
    ],
    Dresses: [
      { id: "m-d1", label: "连衣裙", swatch: "linear-gradient(135deg,#fce7f3,#db2777)" },
    ],
    others: [
      { id: "m-a1", label: "包袋", swatch: "linear-gradient(135deg,#fef9c3,#ca8a04)" },
      { id: "m-a2", label: "帽子", swatch: "linear-gradient(135deg,#e0e7ff,#6366f1)" },
    ],
  };
