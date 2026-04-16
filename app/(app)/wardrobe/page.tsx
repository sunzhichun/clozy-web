"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  CATEGORY_LABEL_ZH,
  CLOTHING_CATEGORIES,
  WARDROBE_FILTER_CATEGORIES,
  type ClothingCategory,
} from "@/features/wardrobe/categories";
import { COLOR_FAMILIES, type ColorFamily } from "@/features/wardrobe/colors";
import { saveWearNow } from "@/lib/fitting-wear-now";
import { removeBackgroundFromFile } from "@/lib/background-removal";
import { ensureStarterCloset } from "@/lib/starter-closet";
import { createClient } from "@/lib/supabase/client";

type Season = "Spring" | "Summer" | "Autumn" | "Winter" | "All";

type WardrobeItem = {
  id: string;
  name: string;
  category: ClothingCategory;
  sub_category: string;
  seasons: Season[];
  color: ColorFamily;
  image_url: string;
  deleted_at: string | null;
  created_at: string;
};

const SEASON_OPTIONS: Season[] = ["Spring", "Summer", "Autumn", "Winter", "All"];

const SEASON_LABEL_ZH: Record<Season, string> = {
  Spring: "春",
  Summer: "夏",
  Autumn: "秋",
  Winter: "冬",
  All: "全年",
};

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.2-4.2" />
    </svg>
  );
}

function UploadHintIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3v12" />
      <path d="m7.5 7.5 4.5-4.5 4.5 4.5" />
      <path d="M5 14v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function PencilIcon({ className }: { className?: string }) {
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
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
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

function AlertCircleIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v6" />
      <path d="M12 16.5h.01" />
    </svg>
  );
}

function createSafeId(): string {
  const secureRandomUUID =
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID.bind(globalThis.crypto)
      : null;
  if (secureRandomUUID) return secureRandomUUID();
  const bytes = new Uint8Array(16);
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  // UUID v4: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default function WardrobePage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ClothingCategory | "all">("all");
  const [colorFilter, setColorFilter] = useState<ColorFamily | "all">("all");
  const [seasonFilter, setSeasonFilter] = useState<Season | "all">("all");
  const [openMenu, setOpenMenu] = useState<"category" | "color" | "season" | null>(
    null,
  );
  const [openCreate, setOpenCreate] = useState(false);
  const [editingItem, setEditingItem] = useState<WardrobeItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<ClothingCategory>("Tops");
  const [subCategory, setSubCategory] = useState("");
  const [colorFamily, setColorFamily] = useState<ColorFamily>("其它");
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [processedFile, setProcessedFile] = useState<File | null>(null);
  const [processingBg, setProcessingBg] = useState(false);
  const [bgFallbackNote, setBgFallbackNote] = useState<string | null>(null);
  const previewUrl = useMemo(() => {
    const file = processedFile ?? selectedFile;
    return file ? URL.createObjectURL(file) : null;
  }, [processedFile, selectedFile]);
  const modalPreviewUrl = useMemo(
    () => previewUrl ?? editingItem?.image_url ?? null,
    [previewUrl, editingItem],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        if (!cancelled) {
          setError("用户会话异常，请刷新页面后重试。");
          setLoading(false);
        }
        return;
      }

      await ensureStarterCloset(supabase, user.id);

      const { data, error: listErr } = await supabase
        .from("clothing_items")
        .select(
          "id,name,category,sub_category,seasons,color,image_url,deleted_at,created_at",
        )
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (!cancelled) {
        if (listErr) {
          setError(listErr.message);
        } else {
          setItems((data ?? []) as WardrobeItem[]);
        }
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [supabase]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedFile) return;

    const run = () => {
      void (async () => {
        const cutout = await removeBackgroundFromFile(selectedFile);
        if (!cancelled) {
          setProcessedFile(cutout);
          if (cutout === selectedFile) {
            setBgFallbackNote("未能完成自动抠图，已改用原图继续上传。");
          } else {
            setBgFallbackNote(null);
          }
          setProcessingBg(false);
        }
      })();
    };

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let idleId: number | null = null;
    const hasIdleCallback = typeof window !== "undefined" && "requestIdleCallback" in window;
    if (hasIdleCallback) {
      idleId = window.requestIdleCallback(
        () => {
          run();
        },
        { timeout: 1200 },
      );
    } else {
      // Let mobile browsers render form updates first, then start heavy work.
      timeoutId = setTimeout(run, 250);
    }

    return () => {
      cancelled = true;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (idleId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [selectedFile]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.category !== filter) return false;
      if (colorFilter !== "all" && item.color !== colorFilter) return false;
      if (seasonFilter !== "all") {
        const itemSeasons = item.seasons ?? [];
        if (seasonFilter === "All") {
          if (!itemSeasons.includes("All")) return false;
        } else if (
          !itemSeasons.includes(seasonFilter) &&
          !itemSeasons.includes("All")
        ) {
          return false;
        }
      }
      if (!q) return true;
      return item.name.toLowerCase().includes(q);
    });
  }, [items, query, filter, colorFilter, seasonFilter]);

  function toggleSeason(next: Season) {
    setSeasons((prev) => {
      if (next === "All") {
        return prev.includes("All") ? [] : ["All"];
      }
      const withoutAll = prev.filter((s) => s !== "All");
      if (withoutAll.includes(next)) {
        return withoutAll.filter((s) => s !== next);
      }
      return [...withoutAll, next];
    });
  }

  function resetForm() {
    setName("");
    setCategory("Tops");
    setSubCategory("");
    setColorFamily("其它");
    setSeasons([]);
    setSelectedFile(null);
    setProcessedFile(null);
    setProcessingBg(false);
    setBgFallbackNote(null);
    setEditingItem(null);
  }

  function openCreateModal() {
    resetForm();
    setOpenCreate(true);
  }

  function openEditModal(item: WardrobeItem) {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setSubCategory(item.sub_category);
    setColorFamily(item.color);
    setSeasons(item.seasons ?? []);
    setSelectedFile(null);
    setOpenCreate(true);
  }

  async function handleSaveItem() {
    const uploadSource = processedFile ?? selectedFile;
    if (!uploadSource && !editingItem) {
      setError("请先选择衣物图片。");
      return;
    }
    if (!name.trim()) {
      setError("请填写衣物名称。");
      return;
    }

    setSubmitting(true);
    setError(null);

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) {
      setSubmitting(false);
      setError("用户会话失效，请刷新后重试。");
      return;
    }

    let imageUrl = editingItem?.image_url ?? "";
    if (uploadSource) {
      const targetId = editingItem?.id ?? createSafeId();
      const ext = uploadSource.name.split(".").pop()?.toLowerCase() || "png";
      const objectPath = editingItem
        ? `${user.id}/${targetId}-${Date.now()}.${ext}`
        : `${user.id}/${targetId}.${ext}`;
      const uploadRes = await supabase.storage
        .from("clothing")
        .upload(objectPath, uploadSource, {
          cacheControl: "3600",
          upsert: true,
        });

      if (uploadRes.error) {
        setSubmitting(false);
        setError(uploadRes.error.message);
        return;
      }
      const { data: pub } = supabase.storage.from("clothing").getPublicUrl(objectPath);
      imageUrl = pub.publicUrl;
    }

    const payload = {
      ...(editingItem ? {} : { id: createSafeId(), user_id: user.id }),
      image_url: imageUrl,
      name: name.trim(),
      category,
      sub_category: subCategory.trim(),
      seasons,
      color: colorFamily,
      custom_tags: [] as string[],
    };

    const { data: saved, error: saveErr } = editingItem
      ? await supabase
          .from("clothing_items")
          .update(payload)
          .eq("id", editingItem.id)
          .select(
            "id,name,category,sub_category,seasons,color,image_url,deleted_at,created_at",
          )
          .single()
      : await supabase
          .from("clothing_items")
          .insert(payload)
          .select(
            "id,name,category,sub_category,seasons,color,image_url,deleted_at,created_at",
          )
          .single();

    setSubmitting(false);

    if (saveErr) {
      setError(saveErr.message);
      return;
    }

    setItems((prev) =>
      editingItem
        ? prev.map((it) => (it.id === editingItem.id ? (saved as WardrobeItem) : it))
        : [saved as WardrobeItem, ...prev],
    );
    setOpenCreate(false);
    resetForm();
  }

  async function handleSoftDelete(itemId: string) {
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    let confirmMessage = "确认删除这件衣物？可在历史 OOTD 中保留引用。";
    if (!userErr && user) {
      const { data: refs } = await supabase
        .from("outfit_templates")
        .select("name")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .contains("item_ids", [itemId]);
      const names = (refs ?? [])
        .map((row) => (row as { name: string }).name?.trim())
        .filter((name): name is string => Boolean(name));
      if (names.length > 0) {
        confirmMessage = `该衣物已被穿搭（${names.join("、")}）引用，请确认是否删除？`;
      }
    }

    const ok = window.confirm(confirmMessage);
    if (!ok) return;
    const now = new Date().toISOString();
    const { error: delErr } = await supabase
      .from("clothing_items")
      .update({ deleted_at: now })
      .eq("id", itemId);

    if (delErr) {
      setError(delErr.message);
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  }

  function handleWearNow(item: WardrobeItem) {
    saveWearNow({
      id: item.id,
      name: item.name,
      category: item.category,
      image_url: item.image_url,
    });
    router.push("/fitting?from=wardrobe");
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pb-28 pt-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
          我的衣橱
        </h1>
      </header>

      <label className="relative block">
        <span className="sr-only">搜索衣物</span>
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[color:var(--muted)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索衣物…"
          className="w-full rounded-3xl bg-white py-3.5 pl-11 pr-4 text-sm text-[var(--foreground)] shadow-[0_4px_16px_rgba(15,23,42,0.08)] placeholder:text-[color:var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]/25"
          autoComplete="off"
        />
      </label>

      <div className="relative pb-1">
        <div className="flex items-center gap-2">
          <span className="shrink-0 px-1 text-sm font-semibold text-[color:var(--muted)]">
            筛选
          </span>
          <FilterSelectButton
            label={filter === "all" ? "类别" : CATEGORY_LABEL_ZH[filter]}
            active={filter !== "all"}
            onClick={() =>
              setOpenMenu((current) => (current === "category" ? null : "category"))
            }
          />
          <FilterSelectButton
            label={colorFilter === "all" ? "色系" : colorFilter}
            active={colorFilter !== "all"}
            onClick={() =>
              setOpenMenu((current) => (current === "color" ? null : "color"))
            }
          />
          <FilterSelectButton
            label={seasonFilter === "all" ? "季节" : SEASON_LABEL_ZH[seasonFilter]}
            active={seasonFilter !== "all"}
            onClick={() =>
              setOpenMenu((current) => (current === "season" ? null : "season"))
            }
          />
        </div>

        {openMenu ? (
          <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-2xl border border-[color:var(--border)] bg-white p-3 shadow-lg">
            {openMenu === "category" ? (
              <div className="flex flex-wrap gap-2">
                <FilterChip
                  label="全部"
                  selected={filter === "all"}
                  onClick={() => {
                    setFilter("all");
                    setOpenMenu(null);
                  }}
                />
                {WARDROBE_FILTER_CATEGORIES.map((cat) => (
                  <FilterChip
                    key={cat}
                    label={CATEGORY_LABEL_ZH[cat]}
                    selected={filter === cat}
                    onClick={() => {
                      setFilter(cat);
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

      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <section className="grid grid-cols-2 gap-x-3 gap-y-4 pb-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="animate-pulse rounded-2xl bg-white p-2">
              <div className="aspect-square rounded-xl bg-gray-100" />
              <div className="mt-2 h-3 w-3/4 rounded bg-gray-100" />
              <div className="mt-1 h-3 w-1/2 rounded bg-gray-100" />
            </div>
          ))}
        </section>
      ) : filtered.length === 0 ? (
        <section
          className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-dashed border-[color:var(--border)] bg-white/80 px-6 py-16 text-center"
          aria-live="polite"
        >
          <p className="text-sm text-[color:var(--muted)]">
            {items.length === 0 ? "还没有衣物" : "没有找到匹配的衣物"}
          </p>
          <p className="mt-2 text-xs text-[color:var(--muted)]">
            点击右下角加号，上传并填写标签
          </p>
        </section>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 pb-2">
          {filtered.map((item) => (
            <WardrobeCard
              key={item.id}
              item={item}
              onEdit={() => openEditModal(item)}
              onDelete={() => void handleSoftDelete(item.id)}
              onWear={() => handleWearNow(item)}
            />
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={openCreateModal}
        className="fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] right-[max(1.25rem,calc(50%-393px/2+1.25rem))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-mint)] text-3xl font-light leading-none text-[var(--foreground)] shadow-lg active:scale-95"
        aria-label="添加衣物"
      >
        +
      </button>

      {openCreate ? (
        <div className="fixed inset-0 z-40 bg-black/35">
          <div className="absolute bottom-0 left-1/2 max-h-[calc(var(--app-viewport-height,100dvh)-1rem)] w-full max-w-[393px] -translate-x-1/2 overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
            <div className="sticky top-0 z-10 mb-4 -mx-5 bg-white px-5 pb-2 pt-1">
              <div className="relative flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setOpenCreate(false);
                  resetForm();
                }}
                className="h-9 w-[20%] min-w-[68px] max-w-[82px] rounded-full bg-[#F5F5F5] px-2 text-sm font-semibold text-[#71717A]"
              >
                取消
              </button>
              <h2 className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center text-lg font-semibold">
                {editingItem ? "编辑衣物" : "添加衣物"}
              </h2>
              <button
                type="button"
                disabled={submitting || processingBg}
                onClick={() => void handleSaveItem()}
                className="h-9 w-[20%] min-w-[68px] max-w-[82px] rounded-full bg-[var(--accent-mint)] px-2 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
              >
                {processingBg ? "处理中" : submitting ? "保存中" : "保存"}
              </button>
              </div>
            </div>

            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setProcessedFile(null);
                  setProcessingBg(Boolean(file));
                  setBgFallbackNote(null);
                  setSelectedFile(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-3xl border border-[color:var(--border)] bg-[var(--background)] text-center"
              >
                {modalPreviewUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={modalPreviewUrl}
                      alt="衣物预览"
                      className="h-full w-full object-contain p-4"
                    />
                    <span className="absolute right-3 top-3 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[10px] text-[color:var(--muted)] shadow-sm">
                      换
                    </span>
                    {processingBg ? (
                      <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/65 px-4 py-2 text-sm font-semibold text-white shadow-md">
                        抠图处理中…
                      </span>
                    ) : null}
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <span className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-[var(--accent-mint)] text-[var(--foreground)]">
                      <UploadHintIcon className="h-8 w-8" />
                    </span>
                    <span className="text-xl font-semibold text-[var(--foreground)]">
                      上传图片
                    </span>
                    <p className="flex max-w-[270px] items-start gap-1.5 text-[11px] leading-5 text-[color:var(--muted)]">
                      <AlertCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>请上传背景简洁的平铺/挂拍衣物图。</span>
                    </p>
                  </div>
                )}
              </button>
              {bgFallbackNote ? (
                <p
                  className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-700"
                  role="status"
                >
                  {bgFallbackNote}
                </p>
              ) : null}

              <div className="grid grid-cols-[1.35fr_0.85fr] gap-2">
                <div>
                  <p className="mb-1 text-sm font-medium text-[var(--foreground)]">名称</p>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="如：白色衬衫"
                    className="w-full rounded-xl border border-[color:var(--border)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]/30"
                  />
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium text-[var(--foreground)]">类别</p>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ClothingCategory)}
                    className="w-full rounded-xl border border-[color:var(--border)] px-3 py-2 text-sm"
                  >
                    {CLOTHING_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABEL_ZH[c]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p className="mb-1 text-sm font-medium text-[var(--foreground)]">色系（单选）</p>
                <div className="flex flex-wrap gap-2">
                  {COLOR_FAMILIES.map((c) => {
                    const active = colorFamily === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColorFamily(c)}
                        className={`rounded-full px-3 py-1.5 text-xs ${
                          active
                            ? "bg-[#DCD0FF] text-[var(--foreground)]"
                            : "border border-[color:var(--border)] text-[color:var(--muted)]"
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1 text-sm font-medium text-[var(--foreground)]">季节（可多选）</p>
                <div className="flex flex-wrap gap-2">
                  {SEASON_OPTIONS.map((s) => {
                    const active = seasons.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSeason(s)}
                        className={`rounded-full px-3 py-1.5 text-xs ${
                          active
                            ? "bg-[#DCD0FF] text-[var(--foreground)]"
                            : "border border-[color:var(--border)] text-[color:var(--muted)]"
                        }`}
                      >
                        {SEASON_LABEL_ZH[s]}
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        </div>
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

function WardrobeCard({
  item,
  onEdit,
  onDelete,
  onWear,
}: {
  item: WardrobeItem;
  onEdit: () => void;
  onDelete: () => void;
  onWear: () => void;
}) {
  const isStarterSample = item.image_url.startsWith("/starter/");
  return (
    <li>
      <article className="flex flex-col gap-2">
        <div className="relative">
          {/* Supabase 公网 URL 域名可变，B.2 使用 img 直出避免 next/image 域名白名单阻塞 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.image_url}
            alt={item.name}
            className="aspect-square w-full rounded-2xl object-cover shadow-[0_8px_20px_rgba(15,23,42,0.10)]"
          />
          {isStarterSample ? (
            <div className="absolute bottom-2 left-2 rounded-full bg-gray-500/45 px-1.5 py-0.5 text-[9px] font-medium text-white">
              样例（可删除）
            </div>
          ) : null}
          <div className="absolute right-2 top-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-black/55 text-white backdrop-blur-sm"
              aria-label="编辑衣物"
            >
              <PencilIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-black/55 text-white backdrop-blur-sm"
              aria-label="删除衣物"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="px-0.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--foreground)]">
              {item.name}
            </h2>
            <button
              type="button"
              onClick={onWear}
              className="rounded-full bg-[var(--accent-mint)] px-3 py-1 text-[11px] font-semibold text-[var(--foreground)]"
            >
              试穿
            </button>
          </div>
          <p className="mt-0.5 text-xs text-[color:var(--muted)]">{CATEGORY_LABEL_ZH[item.category]}</p>
        </div>
      </article>
    </li>
  );
}
