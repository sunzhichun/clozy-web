import type { ClothingCategory } from "@/features/wardrobe/categories";

export const FITTING_WEAR_NOW_KEY = "clozy_fitting_wear_now";

export type WearNowPayload = {
  id: string;
  name: string;
  category: ClothingCategory;
  image_url: string;
};

export function saveWearNow(payload: WearNowPayload): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(FITTING_WEAR_NOW_KEY, JSON.stringify(payload));
}

export function readWearNow(): WearNowPayload | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(FITTING_WEAR_NOW_KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as WearNowPayload;
    if (!data?.id || !data?.category || !data?.image_url) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearWearNow(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(FITTING_WEAR_NOW_KEY);
}

