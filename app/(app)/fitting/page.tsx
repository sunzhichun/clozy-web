"use client";

import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { SaveOutfitDialog } from "@/components/fitting/SaveOutfitDialog";

import {
  clothImgClassName,
  slotStyleForCategory,
} from "@/features/fitting/fit-slots";
import {
  FITTING_CATEGORY_TABS,
  type FittingCategoryTab,
} from "@/features/fitting/mock-wardrobe-items";
import {
  CATEGORY_LABEL_ZH,
  WARDROBE_FILTER_CATEGORIES,
} from "@/features/wardrobe/categories";
import { COLOR_FAMILIES, type ColorFamily } from "@/features/wardrobe/colors";
import {
  clearFittingFromLooks,
  peekFittingFromLooks,
} from "@/lib/fitting-from-looks";
import {
  clearWearNow,
  readWearNow,
  type WearNowPayload,
} from "@/lib/fitting-wear-now";
import { createClient } from "@/lib/supabase/client";
import { ensureStarterCloset } from "@/lib/starter-closet";

type Season = "Spring" | "Summer" | "Autumn" | "Winter" | "All";

const SEASON_OPTIONS: Season[] = ["Spring", "Summer", "Autumn", "Winter", "All"];

const SEASON_LABEL_ZH: Record<Season, string> = {
  Spring: "春",
  Summer: "夏",
  Autumn: "秋",
  Winter: "冬",
  All: "全年",
};

type WardrobeItem = {
  id: string;
  name: string;
  category: FittingCategoryTab;
  image_url: string;
  wearing_count: number;
  color: ColorFamily;
  seasons: Season[];
};

type RowItem =
  | {
      id: string;
      label: string;
      image_url: string;
      isReal: true;
      category: FittingCategoryTab;
    };

const FITTING_PICKED_KEY = "clozy_fitting_picked_by_category";
const FITTING_ADJUST_KEY = "clozy_fitting_adjust_by_item";
const FITTING_LAYER_ORDER_KEY = "clozy_fitting_layer_order_ids";
const MIN_SCALE = 0.6;
const MAX_SCALE = 1.8;

type ItemAdjust = {
  x: number;
  y: number;
  scale: number;
  rotation: number;
};

type GestureState =
  | {
      mode: "drag";
      itemId: string;
      dragStartX: number;
      dragStartY: number;
      baseX: number;
      baseY: number;
    }
  | {
      mode: "pinch";
      itemId: string;
      pinchStartDistance: number;
      baseScale: number;
      pinchStartAngle: number;
      baseRotation: number;
    };

function readStoredPicks(): Partial<Record<FittingCategoryTab, string | null>> {
  if (typeof window === "undefined") return {};
  const raw = window.sessionStorage.getItem(FITTING_PICKED_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Partial<Record<FittingCategoryTab, unknown>>;
    const safe: Partial<Record<FittingCategoryTab, string | null>> = {};
    for (const cat of FITTING_CATEGORY_TABS) {
      const value = parsed[cat];
      if (typeof value === "string" && value.trim()) {
        safe[cat] = value;
      } else if (value === null) {
        safe[cat] = null;
      }
    }
    return safe;
  } catch {
    return {};
  }
}

function readStoredAdjust(): Record<string, ItemAdjust> {
  if (typeof window === "undefined") return {};
  const raw = window.sessionStorage.getItem(FITTING_ADJUST_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, Partial<ItemAdjust>>;
    const safe: Record<string, ItemAdjust> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!value) continue;
      const x = Number(value.x ?? 0);
      const y = Number(value.y ?? 0);
      const scale = Number(value.scale ?? 1);
      const rotation = Number(value.rotation ?? 0);
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(scale) ||
        !Number.isFinite(rotation)
      ) {
        continue;
      }
      safe[key] = {
        x,
        y,
        scale: Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale)),
        rotation,
      };
    }
    return safe;
  } catch {
    return {};
  }
}

function readStoredLayerOrder(): string[] {
  if (typeof window === "undefined") return [];
  const raw = window.sessionStorage.getItem(FITTING_LAYER_ORDER_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string" && Boolean(v));
  } catch {
    return [];
  }
}

function distance(
  t1: { clientX: number; clientY: number },
  t2: { clientX: number; clientY: number },
): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

function angleDeg(
  t1: { clientX: number; clientY: number },
  t2: { clientX: number; clientY: number },
): number {
  return (Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180) / Math.PI;
}

function normalizeRotation(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  const normalized = ((angle + 180) % 360 + 360) % 360 - 180;
  return normalized === -180 ? 180 : normalized;
}

function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function WardrobeGridIcon({ className }: { className?: string }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function RotateCcwIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18.6 15.1a7.4 7.4 0 1 1-3.6-10" />
      <path d="M12 1.5 17 5 13 8" />
    </svg>
  );
}

function RotateCwIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5.4 15.1a7.4 7.4 0 1 0 3.6-10" />
      <path d="M12 1.5 7 5 11 8" />
    </svg>
  );
}

function itemMatchesColorAndSeason(
  item: WardrobeItem,
  colorFilter: ColorFamily | "all",
  seasonFilter: Season | "all",
): boolean {
  if (colorFilter !== "all" && item.color !== colorFilter) return false;
  if (seasonFilter !== "all") {
    const seasons = item.seasons ?? [];
    if (seasonFilter === "All") {
      if (!seasons.includes("All")) return false;
    } else if (!seasons.includes(seasonFilter) && !seasons.includes("All")) {
      return false;
    }
  }
  return true;
}

export default function FittingPage() {
  const supabase = useMemo(() => createClient(), []);

  const [browseCategory, setBrowseCategory] = useState<FittingCategoryTab | "all">(
    "all",
  );
  const [colorFilter, setColorFilter] = useState<ColorFamily | "all">("all");
  const [seasonFilter, setSeasonFilter] = useState<Season | "all">("all");
  const [openMenu, setOpenMenu] = useState<"category" | "color" | "season" | null>(
    null,
  );
  const [pickedByCategory, setPickedByCategory] = useState<
    Partial<Record<FittingCategoryTab, string | null>>
  >({});
  const [wearNowItem, setWearNowItem] = useState<WearNowPayload | null>(null);
  const [didHydrateClientState, setDidHydrateClientState] = useState(false);
  const [adjustByItem, setAdjustByItem] = useState<Record<string, ItemAdjust>>({});
  const [layerOrderIds, setLayerOrderIds] = useState<string[]>([]);
  const [draggingTagId, setDraggingTagId] = useState<string | null>(null);
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saveOutfitOpen, setSaveOutfitOpen] = useState(false);
  const [saveUserId, setSaveUserId] = useState<string | null>(null);
  const [snapshotCanvasSize, setSnapshotCanvasSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const gestureRef = useRef<GestureState | null>(null);

  const itemById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );

  /** 当前已选（仅真实单品）用于左侧标签与排序 */
  const selectedById = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; category: FittingCategoryTab; isReal: boolean }
    >();
    for (const cat of FITTING_CATEGORY_TABS) {
      const id = pickedByCategory[cat];
      if (!id) continue;
      const item = itemById.get(id);
      if (item) {
        map.set(id, { id, name: item.name, category: cat, isReal: true });
      }
    }
    return map;
  }, [pickedByCategory, itemById]);

  const selectedOutfitTags = useMemo(() => {
    const ordered: { id: string; name: string; category: FittingCategoryTab }[] = [];
    for (const id of layerOrderIds) {
      const hit = selectedById.get(id);
      if (hit) ordered.push({ id: hit.id, name: hit.name, category: hit.category });
    }
    // merge missed ids (e.g. first load / new selection) at the end
    for (const hit of selectedById.values()) {
      if (!ordered.some((x) => x.id === hit.id)) {
        ordered.push({ id: hit.id, name: hit.name, category: hit.category });
      }
    }
    return ordered;
  }, [layerOrderIds, selectedById]);
  const selectedOutfitTagsTopDown = useMemo(
    () => [...selectedOutfitTags].reverse(),
    [selectedOutfitTags],
  );

  /** 左侧标签顺序即画布叠放顺序（前=底层，后=上层）；仅真实入库单品参与渲染 */
  const canvasItems = useMemo((): WardrobeItem[] => {
    const fromTags = selectedOutfitTags.flatMap((tag) => {
      const item = itemById.get(tag.id);
      return item ? [item] : [];
    });
    if (fromTags.length > 0) return fromTags;
    if (wearNowItem) {
      const hit = itemById.get(wearNowItem.id);
      if (hit) return [hit];
      return [
        {
          id: wearNowItem.id,
          name: wearNowItem.name,
          category: wearNowItem.category as FittingCategoryTab,
          image_url: wearNowItem.image_url,
          wearing_count: 0,
          color: "其它",
          seasons: [],
        },
      ];
    }
    return [];
  }, [selectedOutfitTags, itemById, wearNowItem]);

  const selectedIds = useMemo(
    () =>
      FITTING_CATEGORY_TABS.map((cat) => pickedByCategory[cat]).filter(
        (v): v is string => Boolean(v),
      ),
    [pickedByCategory],
  );

  const selectedRealIds = useMemo(
    () => selectedIds.filter((id) => itemById.has(id)),
    [selectedIds, itemById],
  );

  const snapshotItems = useMemo(
    () =>
      canvasItems.map((item) => ({
        id: item.id,
        category: item.category,
        image_url: item.image_url,
        x: adjustByItem[item.id]?.x ?? 0,
        y: adjustByItem[item.id]?.y ?? 0,
        scale: adjustByItem[item.id]?.scale ?? 1,
        rotation: adjustByItem[item.id]?.rotation ?? 0,
      })),
    [canvasItems, adjustByItem],
  );

  /** 画布点击切换；与筛选、叠放顺序解耦 */
  const [activeAdjustItemId, setActiveAdjustItemId] = useState<string | null>(null);
  const activeAdjustItemIdRef = useRef<string | null>(null);
  const layerRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());
  const canvasFrameRef = useRef<HTMLDivElement | null>(null);
  const pointerMapRef = useRef(
    new Map<number, { clientX: number; clientY: number }>(),
  );

  const activeTag = useMemo(
    () => selectedOutfitTags.find((tag) => tag.id === activeAdjustItemId) ?? null,
    [selectedOutfitTags, activeAdjustItemId],
  );
  const activeTagIndex = useMemo(
    () =>
      activeTag ? selectedOutfitTags.findIndex((tag) => tag.id === activeTag.id) : -1,
    [selectedOutfitTags, activeTag],
  );

  useEffect(() => {
    activeAdjustItemIdRef.current = activeAdjustItemId;
  }, [activeAdjustItemId]);

  useEffect(() => {
    queueMicrotask(() => {
      const ids = new Set(canvasItems.map((i) => i.id));
      if (canvasItems.length === 0) {
        setActiveAdjustItemId(null);
        return;
      }
      if (activeAdjustItemId && ids.has(activeAdjustItemId)) return;
      setActiveAdjustItemId(canvasItems[canvasItems.length - 1].id);
    });
  }, [canvasItems, activeAdjustItemId]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const stored = readStoredPicks();
      const storedAdjust = readStoredAdjust();
      const storedLayerOrder = readStoredLayerOrder();
      const payload = readWearNow();

      let nextPicked = stored;
      let nextWearNow: WearNowPayload | null = null;
      let nextAdjust = storedAdjust;

      if (
        payload &&
        FITTING_CATEGORY_TABS.includes(payload.category as FittingCategoryTab)
      ) {
        const cat = payload.category as FittingCategoryTab;
        nextPicked = {
          ...stored,
          [cat]: payload.id,
        };
        nextWearNow = payload;
        if (payload.id in nextAdjust) {
          nextAdjust = { ...nextAdjust };
          delete nextAdjust[payload.id];
        }
        // 消费成功后再清理，避免早清空导致“跳了但没穿上”
        clearWearNow();
      }

      const pickedIds = FITTING_CATEGORY_TABS.map((cat) => nextPicked[cat]).filter(
        (v): v is string => Boolean(v),
      );
      const ordered = storedLayerOrder.filter((id) => pickedIds.includes(id));
      for (const id of pickedIds) {
        if (!ordered.includes(id)) ordered.push(id);
      }

      setPickedByCategory(nextPicked);
      setAdjustByItem(nextAdjust);
      setLayerOrderIds(ordered);
      setWearNowItem(nextWearNow);
      setDidHydrateClientState(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!didHydrateClientState) return;
    if (typeof window === "undefined") return;
    window.sessionStorage.setItem(
      FITTING_PICKED_KEY,
      JSON.stringify(pickedByCategory),
    );
  }, [didHydrateClientState, pickedByCategory]);

  useEffect(() => {
    if (!didHydrateClientState) return;
    if (typeof window === "undefined") return;
    window.sessionStorage.setItem(FITTING_ADJUST_KEY, JSON.stringify(adjustByItem));
  }, [adjustByItem, didHydrateClientState]);

  useEffect(() => {
    if (!didHydrateClientState) return;
    if (typeof window === "undefined") return;
    window.sessionStorage.setItem(FITTING_LAYER_ORDER_KEY, JSON.stringify(layerOrderIds));
  }, [didHydrateClientState, layerOrderIds]);

  useEffect(() => {
    queueMicrotask(() => {
      const selectedIdsNow = [...selectedById.keys()];
      const next = layerOrderIds.filter((id) => selectedIdsNow.includes(id));
      for (const id of selectedIdsNow) {
        if (!next.includes(id)) next.push(id);
      }
      if (
        next.length !== layerOrderIds.length ||
        next.some((id, idx) => layerOrderIds[idx] !== id)
      ) {
        setLayerOrderIds(next);
      }
    });
  }, [selectedById, layerOrderIds]);

  useEffect(() => {
    const el = canvasFrameRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSnapshotCanvasSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasItems.length]);

  /** 从「穿搭」模板试穿 / 保存为 OOTD：?applyLooks=1 + sessionStorage payload */
  useEffect(() => {
    if (!didHydrateClientState || loadingItems || items.length === 0) return;
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("applyLooks") !== "1") return;
    const payload = peekFittingFromLooks();
    if (!payload) {
      window.history.replaceState({}, "", "/fitting");
      return;
    }
    clearFittingFromLooks();
    window.history.replaceState({}, "", "/fitting");

    const map = new Map(items.map((i) => [i.id, i]));
    const nextPicked: Partial<Record<FittingCategoryTab, string | null>> = {};
    for (const cat of FITTING_CATEGORY_TABS) {
      nextPicked[cat] = null;
    }
    const order: string[] = [];
    for (const id of payload.itemIds) {
      const item = map.get(id);
      if (!item) continue;
      nextPicked[item.category] = id;
      if (!order.includes(id)) order.push(id);
    }

    queueMicrotask(() => {
      setPickedByCategory(nextPicked);
      setLayerOrderIds(order);
      setAdjustByItem({});
      setWearNowItem(null);

      if (payload.openSaveOotd) {
        void (async () => {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return;
          const hasReal = order.some((id) => map.has(id));
          if (!hasReal) return;
          setSaveUserId(user.id);
          setSaveOutfitOpen(true);
        })();
      }
    });
  }, [didHydrateClientState, loadingItems, items, supabase]);

  function togglePick(cat: FittingCategoryTab, itemId: string) {
    const isSelecting = pickedByCategory[cat] !== itemId;
    if (pickedByCategory[cat] !== itemId) {
      setAdjustByItem((prevAdjust) => {
        if (!(itemId in prevAdjust)) return prevAdjust;
        const nextAdjust = { ...prevAdjust };
        delete nextAdjust[itemId];
        return nextAdjust;
      });
    }
    setPickedByCategory((prev) => {
      const cur = prev[cat];
      return {
        ...prev,
        [cat]: cur === itemId ? null : itemId,
      };
    });
    if (isSelecting) {
      setActiveAdjustItemId(itemId);
      activeAdjustItemIdRef.current = itemId;
    }
  }

  function updateAdjust(itemId: string, updater: (prev: ItemAdjust) => ItemAdjust) {
    setAdjustByItem((prev) => {
      const current = prev[itemId] ?? { x: 0, y: 0, scale: 1, rotation: 0 };
      return {
        ...prev,
        [itemId]: updater(current),
      };
    });
  }

  function handleCanvasPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.currentTarget;
    pointerMapRef.current.set(e.pointerId, {
      clientX: e.clientX,
      clientY: e.clientY,
    });

    if (pointerMapRef.current.size === 1) {
      const activeItemId = activeAdjustItemIdRef.current;
      const picked =
        activeItemId && canvasItems.some((item) => item.id === activeItemId)
          ? activeItemId
          : null;
      if (!picked) {
        pointerMapRef.current.delete(e.pointerId);
        return;
      }
      const current = adjustByItem[picked] ?? { x: 0, y: 0, scale: 1, rotation: 0 };
      gestureRef.current = {
        mode: "drag",
        itemId: picked,
        dragStartX: e.clientX,
        dragStartY: e.clientY,
        baseX: current.x,
        baseY: current.y,
      };
      target.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }

    if (pointerMapRef.current.size === 2) {
      const drag = gestureRef.current;
      const itemId =
        drag?.mode === "drag" ? drag.itemId : activeAdjustItemIdRef.current;
      if (!itemId) {
        pointerMapRef.current.delete(e.pointerId);
        return;
      }
      const pts = [...pointerMapRef.current.values()];
      if (pts.length < 2) return;
      const current = adjustByItem[itemId] ?? { x: 0, y: 0, scale: 1, rotation: 0 };
      gestureRef.current = {
        mode: "pinch",
        itemId,
        pinchStartDistance: distance(pts[0], pts[1]),
        baseScale: current.scale,
        pinchStartAngle: angleDeg(pts[0], pts[1]),
        baseRotation: current.rotation,
      };
      target.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  }

  function handleCanvasPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointerMapRef.current.has(e.pointerId)) return;
    pointerMapRef.current.set(e.pointerId, {
      clientX: e.clientX,
      clientY: e.clientY,
    });

    const g = gestureRef.current;
    if (!g) return;

    if (g.mode === "drag" && pointerMapRef.current.size === 1) {
      const dx = e.clientX - g.dragStartX;
      const dy = e.clientY - g.dragStartY;
      updateAdjust(g.itemId, (prev) => ({
        ...prev,
        x: g.baseX + dx,
        y: g.baseY + dy,
      }));
      e.preventDefault();
      return;
    }

    if (g.mode === "pinch" && pointerMapRef.current.size >= 2) {
      const pts = [...pointerMapRef.current.values()];
      if (pts.length < 2) return;
      const nextDist = distance(pts[0], pts[1]);
      const ratio = nextDist / g.pinchStartDistance;
      const nextAngle = angleDeg(pts[0], pts[1]);
      const nextScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, g.baseScale * ratio),
      );
      const nextRotation = normalizeRotation(g.baseRotation + (nextAngle - g.pinchStartAngle));
      updateAdjust(g.itemId, (prev) => ({
        ...prev,
        scale: nextScale,
        rotation: nextRotation,
      }));
      e.preventDefault();
    }
  }

  function handleCanvasPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    pointerMapRef.current.delete(e.pointerId);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    const g = gestureRef.current;
    if (pointerMapRef.current.size === 0) {
      gestureRef.current = null;
      return;
    }

    if (pointerMapRef.current.size === 1 && g?.mode === "pinch") {
      const [, pt] = [...pointerMapRef.current.entries()][0]!;
      const itemId = g.itemId;
      const current = adjustByItem[itemId] ?? { x: 0, y: 0, scale: 1, rotation: 0 };
      gestureRef.current = {
        mode: "drag",
        itemId,
        dragStartX: pt.clientX,
        dragStartY: pt.clientY,
        baseX: current.x,
        baseY: current.y,
      };
    }
  }

  function handleCanvasPointerCancel(e: ReactPointerEvent<HTMLDivElement>) {
    pointerMapRef.current.clear();
    gestureRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function nudgeScale(itemId: string, delta: number) {
    updateAdjust(itemId, (prev) => ({
      ...prev,
      scale: Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale + delta)),
    }));
  }

  function nudgeRotation(itemId: string, delta: number) {
    updateAdjust(itemId, (prev) => ({
      ...prev,
      rotation: normalizeRotation(prev.rotation + delta),
    }));
  }

  function moveTagBefore(activeId: string, targetId: string) {
    if (activeId === targetId) return;
    setLayerOrderIds((prev) => {
      const ids = prev.filter((id) => selectedById.has(id));
      const from = ids.indexOf(activeId);
      const to = ids.indexOf(targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...ids];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function moveActiveTagBy(step: -1 | 1) {
    if (!activeTag) return;
    const idx = selectedOutfitTags.findIndex((tag) => tag.id === activeTag.id);
    if (idx < 0) return;
    const nextIdx = idx + step;
    if (nextIdx < 0 || nextIdx >= selectedOutfitTags.length) return;
    const targetId = selectedOutfitTags[nextIdx].id;
    moveTagBefore(activeTag.id, targetId);
  }

  function removeActiveTag() {
    if (!activeTag) return;
    const currentOrder = selectedOutfitTags.map((tag) => tag.id);
    const idx = currentOrder.indexOf(activeTag.id);
    const nextActiveId =
      currentOrder[idx + 1] ?? currentOrder[idx - 1] ?? null;

    setPickedByCategory((prev) => ({
      ...prev,
      [activeTag.category]: null,
    }));
    setLayerOrderIds((prev) => prev.filter((id) => id !== activeTag.id));
    setAdjustByItem((prev) => {
      const next = { ...prev };
      delete next[activeTag.id];
      return next;
    });
    setActiveAdjustItemId(nextActiveId);
    activeAdjustItemIdRef.current = nextActiveId;
  }

  function handleTagPointerDown(itemId: string, e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    setDraggingTagId(itemId);
  }

  function handleTagListPointerMove(e: ReactPointerEvent<HTMLElement>) {
    if (!draggingTagId) return;
    const target = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)
      ?.closest("[data-tag-id]") as HTMLElement | null;
    const targetId = target?.dataset.tagId;
    if (!targetId || targetId === draggingTagId) return;
    moveTagBefore(draggingTagId, targetId);
  }

  function handleTagPointerEnd() {
    setDraggingTagId(null);
  }

  function handleTagTouchStart(itemId: string, e: React.TouchEvent<HTMLButtonElement>) {
    setDraggingTagId(itemId);
  }

  function handleTagListTouchMove(e: React.TouchEvent<HTMLElement>) {
    if (!draggingTagId) return;
    const t = e.touches[0];
    if (!t) return;
    const target = (document.elementFromPoint(t.clientX, t.clientY) as HTMLElement | null)
      ?.closest("[data-tag-id]") as HTMLElement | null;
    const targetId = target?.dataset.tagId;
    if (!targetId || targetId === draggingTagId) return;
    moveTagBefore(draggingTagId, targetId);
    e.preventDefault();
  }

  function handleTagTouchEnd() {
    setDraggingTagId(null);
  }

  const reloadItems = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await ensureStarterCloset(supabase, user.id);

    const { data: list, error: listErr } = await supabase
      .from("clothing_items")
      .select("id,name,category,image_url,wearing_count,color,seasons")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });

    if (listErr) {
      setFeedback(listErr.message);
      setLoadingItems(false);
      return;
    }
    const safe = (list ?? []).map((row) => ({
      ...row,
      color: (row.color ?? "其它") as ColorFamily,
      seasons: (row.seasons ?? []) as Season[],
    })) as WardrobeItem[];
    setItems(safe);
    setLoadingItems(false);
  }, [supabase]);

  async function openSaveOutfitDialog() {
    setFeedback(null);
    if (selectedRealIds.length === 0) {
      setFeedback("请先选择至少一件衣物后再保存。");
      return;
    }
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) {
      setFeedback("用户会话异常，请刷新后重试。");
      return;
    }
    setSaveUserId(user.id);
    setSaveOutfitOpen(true);
  }

  const rowItems = useMemo<RowItem[]>(() => {
    const byColorSeason = items.filter((it) =>
      itemMatchesColorAndSeason(it, colorFilter, seasonFilter),
    );

    if (browseCategory === "all") {
      return byColorSeason.map((it) => ({
        id: it.id,
        label: it.name,
        image_url: it.image_url,
        isReal: true,
        category: it.category,
      }));
    }

    const realInCategory = byColorSeason.filter((it) => it.category === browseCategory);
    return realInCategory.map((it) => ({
      id: it.id,
      label: it.name,
      image_url: it.image_url,
      isReal: true,
      category: it.category,
    }));
  }, [items, browseCategory, colorFilter, seasonFilter]);

  useEffect(() => {
    queueMicrotask(() => {
      void reloadItems();
    });
  }, [reloadItems]);

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-6">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)]">
            试衣间
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void openSaveOutfitDialog()}
          className="shrink-0 rounded-3xl bg-[var(--accent-mint)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] shadow-sm active:opacity-90"
        >
          保存穿搭
        </button>
      </header>
      {feedback ? (
        <p className="px-5 pt-2 text-xs text-[color:var(--muted)]">{feedback}</p>
      ) : null}

      <section className="relative min-h-0 flex-1 px-5 pt-4">
        <div
          className="relative flex h-full min-h-[200px] flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#ede9fe]/80 to-[var(--background)] transition-colors"
        >
          <div className="isolate flex min-h-0 flex-1 flex-row items-stretch gap-2 px-2 pb-16 pt-5 sm:gap-3 sm:px-4">
            <aside
              className="relative z-30 flex min-w-0 max-w-[5.5rem] shrink-0 flex-col gap-2 overflow-y-auto overflow-x-hidden px-1 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>button[data-tag-id]]:mb-1"
              aria-label="已选衣物"
              onPointerMove={handleTagListPointerMove}
              onPointerUp={handleTagPointerEnd}
              onPointerCancel={handleTagPointerEnd}
              onTouchMove={handleTagListTouchMove}
              onTouchEnd={handleTagTouchEnd}
              onTouchCancel={handleTagTouchEnd}
              style={{ touchAction: draggingTagId ? "none" : "pan-y" }}
            >
              <p className="mb-2 shrink-0 pl-0.5 text-left text-sm font-semibold leading-none text-[var(--foreground)]">
                已选
              </p>
              {selectedOutfitTagsTopDown.map((tag) => {
                const active = activeAdjustItemId === tag.id;
                return (
                  <button
                    key={`${tag.category}-${tag.id}`}
                    type="button"
                    data-tag-id={tag.id}
                    onClick={() => {
                      setActiveAdjustItemId(tag.id);
                      activeAdjustItemIdRef.current = tag.id;
                    }}
                    onPointerDown={(e) => handleTagPointerDown(tag.id, e)}
                    onTouchStart={(e) => handleTagTouchStart(tag.id, e)}
                    className={`w-full max-w-full shrink-0 truncate rounded-full px-2.5 py-1.5 text-left text-xs font-medium leading-tight shadow-sm transition-colors ${
                      active
                        ? "bg-[#DCD0FF] text-[var(--foreground)]"
                        : "bg-white text-[color:var(--muted)]"
                    } ${draggingTagId === tag.id ? "opacity-50" : ""}`}
                    title="拖动可调整叠放顺序"
                  >
                    {tag.name}
                  </button>
                );
              })}
              <div className="mt-2 flex items-center gap-2 pl-0.5">
                <button
                  type="button"
                  onClick={() => moveActiveTagBy(1)}
                  disabled={activeTagIndex < 0 || activeTagIndex >= selectedOutfitTags.length - 1}
                  className="inline-flex h-7 w-7 items-center justify-center rounded bg-white text-sm text-[var(--foreground)] disabled:opacity-30"
                  aria-label="上移当前衣物"
                  title="上移"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveActiveTagBy(-1)}
                  disabled={activeTagIndex <= 0}
                  className="inline-flex h-7 w-7 items-center justify-center rounded bg-white text-sm text-[var(--foreground)] disabled:opacity-30"
                  aria-label="下移当前衣物"
                  title="下移"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={removeActiveTag}
                  disabled={!activeTag}
                  className="inline-flex h-7 w-7 items-center justify-center rounded bg-white text-sm text-[var(--foreground)] disabled:opacity-30"
                  aria-label="删除当前衣物"
                  title="删除"
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </aside>
            <div className="relative z-0 flex min-w-0 flex-1 flex-col items-center justify-center">
            <div
              ref={canvasFrameRef}
              className="relative mx-auto flex h-[min(54vh,360px)] w-[min(68vw,236px)] max-w-full items-stretch justify-center"
            >
              <div
                className="pointer-events-none absolute inset-[5%_9%] rounded-[2.25rem] border border-white/55 bg-white/28 shadow-[0_10px_30px_rgba(255,255,255,0.22)_inset,0_10px_24px_rgba(15,23,42,0.08)] backdrop-blur-[3px]"
                aria-hidden
              />
              <div
                className="absolute inset-0 touch-none"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerCancel}
                style={{ touchAction: "none" }}
              >
                {canvasItems.map((item, layer) => (
                  <div
                    key={`${item.category}-${item.id}`}
                    style={{
                      ...slotStyleForCategory(
                        item.category,
                        "female",
                      ),
                      zIndex: layer + 1,
                    }}
                  >
                    <div
                      ref={(el) => {
                        layerRefs.current.set(item.id, el);
                      }}
                      role="presentation"
                      style={{
                        transform: `translate(${adjustByItem[item.id]?.x ?? 0}px, ${adjustByItem[item.id]?.y ?? 0}px) rotate(${adjustByItem[item.id]?.rotation ?? 0}deg) scale(${adjustByItem[item.id]?.scale ?? 1})`,
                        transformOrigin: "center",
                        height: "100%",
                        width: "100%",
                        pointerEvents: "auto",
                      }}
                      onClick={() => {
                        setActiveAdjustItemId(item.id);
                        activeAdjustItemIdRef.current = item.id;
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt=""
                        className={clothImgClassName(item.category)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-1 max-w-[260px] text-center text-[10px] leading-relaxed text-[color:var(--muted)]">
              单指拖动位置，双指旋转/缩放，或按键微调
            </p>
            <div className="mt-1.5 inline-flex items-center gap-2 rounded-full bg-white/90 px-2.5 py-1.5 shadow-sm">
              <button
                type="button"
                disabled={!activeAdjustItemId}
                onClick={() => {
                  if (!activeAdjustItemId) return;
                  nudgeScale(activeAdjustItemId, -0.05);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--border)] text-sm font-semibold text-[var(--foreground)] disabled:opacity-35"
                aria-label="缩小当前衣物"
              >
                -
              </button>
              <button
                type="button"
                disabled={!activeAdjustItemId}
                onClick={() => {
                  if (!activeAdjustItemId) return;
                  nudgeScale(activeAdjustItemId, 0.05);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--border)] text-sm font-semibold text-[var(--foreground)] disabled:opacity-35"
                aria-label="放大当前衣物"
              >
                +
              </button>
              <button
                type="button"
                disabled={!activeAdjustItemId}
                onClick={() => {
                  if (!activeAdjustItemId) return;
                  nudgeRotation(activeAdjustItemId, -10);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--border)] text-[var(--foreground)] disabled:opacity-35"
                aria-label="逆时针旋转当前衣物"
                title="逆时针旋转"
              >
                <RotateCwIcon className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={!activeAdjustItemId}
                onClick={() => {
                  if (!activeAdjustItemId) return;
                  nudgeRotation(activeAdjustItemId, 10);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--border)] text-[var(--foreground)] disabled:opacity-35"
                aria-label="顺时针旋转当前衣物"
                title="顺时针旋转"
              >
                <RotateCcwIcon className="h-3 w-3" />
              </button>
            </div>
            </div>
          </div>

        </div>
      </section>

      <section
        className="relative -mt-8 flex shrink-0 flex-col rounded-t-[1.75rem] bg-white shadow-[0_-8px_30px_rgba(0,0,0,0.06)]"
        aria-label="衣物选择"
      >
        <div className="relative px-4 pb-1.5 pt-3">
          <div className="flex items-center gap-2">
            <span className="shrink-0 px-1 text-sm font-semibold text-[color:var(--muted)]">
              筛选
            </span>
            <FilterSelectButton
              label={
                browseCategory === "all" ? "类别" : CATEGORY_LABEL_ZH[browseCategory]
              }
              active={browseCategory !== "all"}
              onClick={() =>
                setOpenMenu((cur) => (cur === "category" ? null : "category"))
              }
            />
            <FilterSelectButton
              label={colorFilter === "all" ? "色系" : colorFilter}
              active={colorFilter !== "all"}
              onClick={() =>
                setOpenMenu((cur) => (cur === "color" ? null : "color"))
              }
            />
            <FilterSelectButton
              label={
                seasonFilter === "all" ? "季节" : SEASON_LABEL_ZH[seasonFilter]
              }
              active={seasonFilter !== "all"}
              onClick={() =>
                setOpenMenu((cur) => (cur === "season" ? null : "season"))
              }
            />
          </div>

          {openMenu ? (
            <div className="absolute left-4 right-4 top-full z-30 mt-2 rounded-2xl border border-[color:var(--border)] bg-white p-3 shadow-lg">
              {openMenu === "category" ? (
                <div className="flex flex-wrap gap-2">
                  <FilterChip
                    label="全部"
                    selected={browseCategory === "all"}
                    onClick={() => {
                      setBrowseCategory("all");
                      setOpenMenu(null);
                    }}
                  />
                  {WARDROBE_FILTER_CATEGORIES.map((cat) => (
                    <FilterChip
                      key={cat}
                      label={CATEGORY_LABEL_ZH[cat]}
                      selected={browseCategory === cat}
                      onClick={() => {
                        setBrowseCategory(cat);
                        setOpenMenu(null);
                      }}
                    />
                  ))}
                </div>
              ) : null}
              {openMenu === "color" ? (
                <div className="flex flex-wrap gap-2">
                  <FilterChip
                    label="全部"
                    selected={colorFilter === "all"}
                    onClick={() => {
                      setColorFilter("all");
                      setOpenMenu(null);
                    }}
                  />
                  {COLOR_FAMILIES.map((color) => (
                    <FilterChip
                      key={color}
                      label={color}
                      selected={colorFilter === color}
                      onClick={() => {
                        setColorFilter(color);
                        setOpenMenu(null);
                      }}
                    />
                  ))}
                </div>
              ) : null}
              {openMenu === "season" ? (
                <div className="flex flex-wrap gap-2">
                  <FilterChip
                    label="全部"
                    selected={seasonFilter === "all"}
                    onClick={() => {
                      setSeasonFilter("all");
                      setOpenMenu(null);
                    }}
                  />
                  {SEASON_OPTIONS.map((season) => (
                    <FilterChip
                      key={season}
                      label={SEASON_LABEL_ZH[season]}
                      selected={seasonFilter === season}
                      onClick={() => {
                        setSeasonFilter(season);
                        setOpenMenu(null);
                      }}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex items-stretch gap-2 px-4 py-3.5 pb-5">
          <div className="flex w-6 shrink-0 items-center justify-center">
            <WardrobeGridIcon className="text-[var(--foreground)]" />
          </div>
          <div className="flex min-w-0 flex-1 gap-3 overflow-x-auto overflow-y-visible py-1">
            {loadingItems ? (
              <p className="py-3 text-xs text-[color:var(--muted)]">加载衣物中…</p>
            ) : null}
            {rowItems.map((item) => {
              const selected = pickedByCategory[item.category] === item.id;
              return (
                <button
                  key={`${item.category}-${item.id}`}
                  type="button"
                  onClick={() => togglePick(item.category, item.id)}
                  className={`relative flex w-[100px] shrink-0 flex-col gap-2 rounded-2xl border-2 p-1.5 text-left shadow-[0_3px_10px_rgba(113,113,122,0.24)] transition-colors ${
                    selected
                      ? "border-[var(--accent-mint)] ring-2 ring-[var(--accent-mint)] ring-offset-0"
                      : "border-transparent bg-[#F3F4F6]"
                  }`}
                >
                  {selected ? (
                    <span
                      className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[var(--accent-mint)] shadow-sm ring-2 ring-white"
                      aria-hidden
                    />
                  ) : null}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={item.label}
                    className="aspect-square w-full rounded-xl object-cover"
                  />
                  <span className="line-clamp-2 px-0.5 text-center text-[11px] font-medium leading-tight text-[var(--foreground)]">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {saveOutfitOpen && saveUserId ? (
        <SaveOutfitDialog
          open={saveOutfitOpen}
          onClose={() => {
            setSaveOutfitOpen(false);
            setSaveUserId(null);
          }}
          supabase={supabase}
          userId={saveUserId}
          selectedIds={selectedRealIds}
          onSaved={(msg) => setFeedback(msg)}
          onWearingCountMaybeChanged={() => void reloadItems()}
          snapshotItems={snapshotItems}
          snapshotCanvasSize={snapshotCanvasSize}
        />
      ) : null}
    </main>
  );
}

function FilterChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
        selected
          ? "bg-[#DCD0FF] text-[var(--foreground)]"
          : "border border-[color:var(--border)] bg-white text-[color:var(--muted)]"
      }`}
    >
      {label}
    </button>
  );
}

function FilterSelectButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${
        active
          ? "bg-[#DCD0FF] text-[var(--foreground)]"
          : "bg-[#f1f2f4] text-[color:var(--muted)]"
      }`}
    >
      {label}
      <ChevronDownIcon className="opacity-80" />
    </button>
  );
}
