"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { getSlotDef, type PresetGender } from "@/features/fitting/fit-slots";
import type { FittingCategoryTab } from "@/features/fitting/mock-wardrobe-items";
import { itemIdsSignature } from "@/lib/outfits";

type Season = "Spring" | "Summer" | "Autumn" | "Winter" | "All";

const SEASON_OPTIONS: Season[] = ["Spring", "Summer", "Autumn", "Winter", "All"];

const SEASON_LABEL_ZH: Record<Season, string> = {
  Spring: "春",
  Summer: "夏",
  Autumn: "秋",
  Winter: "冬",
  All: "全年",
};

type SaveKind = "template" | "ootd";

type SnapshotItemRender = {
  id: string;
  category: FittingCategoryTab;
  image_url: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
};

type SnapshotCanvasSize = {
  width: number;
  height: number;
};

export type SaveOutfitDialogProps = {
  open: boolean;
  onClose: () => void;
  supabase: SupabaseClient;
  userId: string;
  selectedIds: string[];
  onSaved: (message: string) => void;
  /** After wearing_count bumps, parent can refetch items */
  onWearingCountMaybeChanged: () => void;
  snapshotItems?: SnapshotItemRender[];
  snapshotCanvasSize?: SnapshotCanvasSize | null;
};

function todayEnCa(): string {
  return new Date().toLocaleDateString("en-CA");
}

async function nextDefaultOutfitName(
  supabase: SupabaseClient,
  userId: string,
): Promise<string> {
  const { data, error } = await supabase
    .from("outfit_templates")
    .select("name")
    .eq("user_id", userId);
  if (error) throw error;
  let max = 0;
  for (const row of data ?? []) {
    const name = (row as { name: string }).name?.trim() ?? "";
    const m = /^穿搭(\d+)$/.exec(name);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `穿搭${max + 1}`;
}

function toggleSeason(prev: Season[], next: Season): Season[] {
  if (next === "All") {
    return prev.includes("All") ? [] : ["All"];
  }
  const withoutAll = prev.filter((s) => s !== "All");
  if (withoutAll.includes(next)) {
    return withoutAll.filter((s) => s !== next);
  }
  return [...withoutAll, next];
}

function formatOutfitDateCN(iso: string): string {
  const [yy, mo, d] = iso.split("-").map((x) => Number.parseInt(x, 10));
  if (!yy || !mo || !d) return iso;
  return `${yy}年${mo}月${d}日`;
}

function DateInputCalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 3v4M16 3v4" />
    </svg>
  );
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.src = url;
  await img.decode();
  return img;
}

async function generateOutfitSnapshotBlob(
  items: SnapshotItemRender[],
  baseCanvas: SnapshotCanvasSize | null | undefined,
  gender: PresetGender = "female",
): Promise<Blob | null> {
  if (items.length === 0) return null;
  const width = 900;
  const height = 1373;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Keep a neutral card-like background so cards/previews are stable across devices.
  ctx.fillStyle = "#f3f4f6";
  ctx.fillRect(0, 0, width, height);

  const ordered = [...items];
  const baseW = Math.max(1, Math.round(baseCanvas?.width ?? 236));
  const baseH = Math.max(1, Math.round(baseCanvas?.height ?? 360));
  const txScaleX = width / baseW;
  const txScaleY = height / baseH;

  for (const item of ordered) {
    if (!item.image_url) continue;
    try {
      const img = await loadImage(item.image_url);
      const slot = getSlotDef(item.category, gender);
      const x = (slot.left / 100) * width;
      const w = (slot.width / 100) * width;
      const h = (slot.height / 100) * height;
      const y =
        slot.top !== undefined
          ? (slot.top / 100) * height
          : height - h - ((slot.bottom ?? 0) / 100) * height;

      const ratio = Math.min(w / img.width, h / img.height);
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      const drawX = x + (w - drawW) / 2 + item.x * txScaleX;
      const drawY = (item.category === "Shoes" ? y + (h - drawH) : y) + item.y * txScaleY;
      const finalW = drawW * item.scale;
      const finalH = drawH * item.scale;
      const finalX = drawX + (drawW - finalW) / 2;
      const finalY = drawY + (drawH - finalH) / 2;
      const centerX = finalX + finalW / 2;
      const centerY = finalY + finalH / 2;
      const rad = (item.rotation * Math.PI) / 180;
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(rad);
      ctx.drawImage(img, -finalW / 2, -finalH / 2, finalW, finalH);
      ctx.restore();
    } catch {
      // Skip broken image and continue, we still want snapshot best-effort.
    }
  }

  return await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
}

export function SaveOutfitDialog({
  open,
  onClose,
  supabase,
  userId,
  selectedIds,
  onSaved,
  onWearingCountMaybeChanged,
  snapshotItems,
  snapshotCanvasSize,
}: SaveOutfitDialogProps) {
  const [kind, setKind] = useState<SaveKind>("ootd");
  const [name, setName] = useState("");
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [outfitDate, setOutfitDate] = useState(todayEnCa);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ id: string; name: string } | null>(
    null,
  );

  useEffect(() => {
    if (!open) return;
    setKind("ootd");
    setName("");
    setSeasons([]);
    setOutfitDate(todayEnCa());
    setError(null);
    setDuplicate(null);
    setBusy(false);
  }, [open]);

  async function findDuplicate(sig: string) {
    if (!sig) return null;
    const { data, error: qErr } = await supabase
      .from("outfit_templates")
      .select("id,name")
      .eq("user_id", userId)
      .eq("items_signature", sig)
      .is("deleted_at", null)
      .maybeSingle();
    if (qErr) throw qErr;
    if (!data) return null;
    return { id: (data as { id: string }).id, name: (data as { name: string }).name };
  }

  async function buildSnapshotUrl(itemIds: string[]): Promise<string | null> {
    const valid =
      (snapshotItems ?? [])
        .filter((i) => itemIds.includes(i.id))
        .filter((i) => Boolean(i.image_url))
        .map((i) => ({
          ...i,
          x: Number.isFinite(i.x) ? i.x : 0,
          y: Number.isFinite(i.y) ? i.y : 0,
          scale: Number.isFinite(i.scale) ? i.scale : 1,
          rotation: Number.isFinite(i.rotation) ? i.rotation : 0,
        })) ?? [];
    if (valid.length === 0) return null;

    const blob = await generateOutfitSnapshotBlob(valid, snapshotCanvasSize);
    if (!blob) return null;
    const path = `${userId}/templates/${Date.now()}.png`;
    const up = await supabase.storage.from("outfit-snapshots").upload(path, blob, {
      contentType: "image/png",
      cacheControl: "3600",
      upsert: false,
    });
    if (up.error) throw up.error;
    const {
      data: { publicUrl },
    } = supabase.storage.from("outfit-snapshots").getPublicUrl(path);
    return publicUrl || null;
  }

  async function finalizeSave(merge: boolean | null) {
    setBusy(true);
    setError(null);
    const sig = itemIdsSignature(selectedIds);
    const nameTrim = name.trim();
    const emptyName = nameTrim.length === 0;

    try {
      let templateId: string;
      let snapshotUrl: string | null = null;

      if (merge === null) {
        snapshotUrl = await buildSnapshotUrl(selectedIds);
        const defaultName = emptyName
          ? await nextDefaultOutfitName(supabase, userId)
          : nameTrim;
        const { data: inserted, error: insErr } = await supabase
          .from("outfit_templates")
          .insert({
            user_id: userId,
            name: defaultName,
            seasons,
            item_ids: selectedIds,
            items_signature: sig,
            snapshot_url: snapshotUrl,
            updated_at: new Date().toISOString(),
          })
          .select("id")
          .single();
        if (insErr) throw insErr;
        templateId = (inserted as { id: string }).id;
      } else if (merge) {
        const dupId = duplicate!.id;
        if (emptyName) {
          const { error: upErr } = await supabase
            .from("outfit_templates")
            .update({
              seasons,
              updated_at: new Date().toISOString(),
            })
            .eq("id", dupId)
            .eq("user_id", userId);
          if (upErr) throw upErr;
        } else {
          snapshotUrl = await buildSnapshotUrl(selectedIds);
          const { error: upErr } = await supabase
            .from("outfit_templates")
            .update({
              name: nameTrim,
              seasons,
              item_ids: selectedIds,
              items_signature: sig,
              snapshot_url: snapshotUrl,
              updated_at: new Date().toISOString(),
            })
            .eq("id", dupId)
            .eq("user_id", userId);
          if (upErr) throw upErr;
        }
        templateId = dupId;
        if (kind === "template") {
          setBusy(false);
          setDuplicate(null);
          onClose();
          onSaved("已更新模板信息。");
          return;
        }
      } else {
        templateId = duplicate!.id;
        if (kind === "template") {
          setBusy(false);
          setDuplicate(null);
          onClose();
          onSaved("已取消保存。");
          return;
        }
      }

      if (kind === "ootd") {
        const { data: existing, error: exErr } = await supabase
          .from("outfits")
          .select("id")
          .eq("user_id", userId)
          .eq("outfit_date", outfitDate)
          .maybeSingle();
        if (exErr) throw exErr;

        const { error: upErr } = await supabase.from("outfits").upsert(
          {
            user_id: userId,
            outfit_date: outfitDate,
            template_id: templateId,
            item_ids: selectedIds,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,outfit_date" },
        );
        if (upErr) throw upErr;

        if (!existing?.id) {
          for (const id of selectedIds) {
            const { data: row } = await supabase
              .from("clothing_items")
              .select("wearing_count")
              .eq("id", id)
              .eq("user_id", userId)
              .maybeSingle();
            const wc = (row as { wearing_count: number } | null)?.wearing_count ?? 0;
            await supabase
              .from("clothing_items")
              .update({ wearing_count: wc + 1 })
              .eq("id", id)
              .eq("user_id", userId);
          }
          onWearingCountMaybeChanged();
        }
        setBusy(false);
        setDuplicate(null);
        onClose();
        onSaved("已保存 OOTD。");
        return;
      }

      setBusy(false);
      setDuplicate(null);
      onClose();
      onSaved("已保存穿搭模板。");
    } catch (e) {
      setBusy(false);
      setDuplicate(null);
      setError(e instanceof Error ? e.message : "保存失败");
    }
  }

  async function handlePrimaryConfirm() {
    setError(null);
    if (selectedIds.length === 0) {
      setError("请先选择至少一件衣物。");
      return;
    }
    if (seasons.length === 0) {
      setError("请选择至少一个季节。");
      return;
    }
    const sig = itemIdsSignature(selectedIds);
    setBusy(true);
    try {
      const dup = await findDuplicate(sig);
      if (dup) {
        setDuplicate(dup);
        return;
      }
      await finalizeSave(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicateYes() {
    setBusy(true);
    try {
      await finalizeSave(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicateNo() {
    setBusy(true);
    try {
      await finalizeSave(false);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10">
      <div className="w-full max-w-[393px] rounded-t-3xl bg-white p-5 shadow-2xl">
        {duplicate ? (
          <>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">发现重复模板</h2>
            <p className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]">
              该模板与已有模板「{duplicate.name}」一致，是否替换原模板信息？
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDuplicateNo()}
                className="flex-1 rounded-xl border border-[color:var(--border)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
              >
                否
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDuplicateYes()}
                className="flex-1 rounded-xl bg-[var(--accent-mint)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
              >
                {busy ? "处理中…" : "是"}
              </button>
            </div>
            {error ? (
              <p className="mt-3 text-xs text-red-600" role="alert">
                {error}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">保存穿搭</h2>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setKind("template")}
                className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${
                  kind === "template"
                    ? "bg-[var(--accent-lavender)] text-[var(--foreground)]"
                    : "border border-[color:var(--border)] text-[color:var(--muted)]"
                }`}
              >
                仅穿搭模板
              </button>
              <button
                type="button"
                onClick={() => setKind("ootd")}
                className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${
                  kind === "ootd"
                    ? "bg-[var(--accent-lavender)] text-[var(--foreground)]"
                    : "border border-[color:var(--border)] text-[color:var(--muted)]"
                }`}
              >
                穿搭模板及OOTD
              </button>
            </div>
            {kind === "ootd" ? (
              <label className="mt-4 block text-sm">
                <span className="mb-1 block font-medium text-[var(--foreground)]">日期</span>
                <div className="relative w-[98%] min-w-0 max-w-full">
                  <div className="flex h-11 items-center rounded-xl border border-[color:var(--border)] bg-white px-3 pr-10 text-sm text-[var(--foreground)]">
                    <span className="truncate">{formatOutfitDateCN(outfitDate)}</span>
                  </div>
                  <input
                    type="date"
                    value={outfitDate}
                    onChange={(e) => setOutfitDate(e.target.value)}
                    className="clozy-date-input absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                  <DateInputCalendarIcon className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[color:var(--muted)]" />
                </div>
              </label>
            ) : null}
            <label className="mt-4 block text-sm">
              <span className="mb-1 block font-medium text-[var(--foreground)]">名称</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="留空则自动命名为 穿搭1、2、3…"
                className="w-full rounded-xl border border-[color:var(--border)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]/30"
              />
            </label>
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-[var(--foreground)]">季节（可多选）</p>
              <div className="flex flex-wrap gap-2">
                {SEASON_OPTIONS.map((s) => {
                  const active = seasons.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSeasons((prev) => toggleSeason(prev, s))}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                        active
                          ? "bg-[var(--accent-lavender)] text-[var(--foreground)]"
                          : "border border-[color:var(--border)] text-[color:var(--muted)]"
                      }`}
                    >
                      {SEASON_LABEL_ZH[s]}
                    </button>
                  );
                })}
              </div>
            </div>
            {error ? (
              <p className="mt-3 text-xs text-red-600" role="alert">
                {error}
              </p>
            ) : null}
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="flex-1 rounded-xl border border-[color:var(--border)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
              >
                取消
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePrimaryConfirm()}
                className="flex-1 rounded-xl bg-[var(--accent-mint)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
              >
                {busy ? "保存中…" : "确认"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
