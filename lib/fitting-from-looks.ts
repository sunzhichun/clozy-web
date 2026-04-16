const KEY = "clozy_fitting_from_looks";

export type FittingFromLooksPayload = {
  itemIds: string[];
  /** 进入试衣后自动打开「保存穿搭」弹窗（保存为 OOTD） */
  openSaveOotd?: boolean;
};

export function saveFittingFromLooks(payload: FittingFromLooksPayload): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(KEY, JSON.stringify(payload));
}

export function peekFittingFromLooks(): FittingFromLooksPayload | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as FittingFromLooksPayload;
    if (!data || !Array.isArray(data.itemIds) || data.itemIds.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearFittingFromLooks(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(KEY);
}
