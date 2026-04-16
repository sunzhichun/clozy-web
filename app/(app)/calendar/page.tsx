"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { saveFittingFromLooks } from "@/lib/fitting-from-looks";

type Tab = "ootd" | "templates";

type OutfitRow = {
  id: string;
  outfit_date: string;
  item_ids: string[];
  template_id: string;
  fit_photo_url: string | null;
  fit_photo_urls: string[] | null;
};

type TemplateRow = {
  id: string;
  name: string;
  seasons: string[];
  item_ids: string[];
  snapshot_url: string | null;
};

type OotdItemRow = {
  id: string;
  name: string;
  image_url: string;
};

type TemplateImageRow = {
  id: string;
  name: string;
  image_url: string;
};

const EMPTY_OOTD_TEMPLATE_PREFIX = "__empty_ootd__:";

function isEmptyOotdTemplateName(name: string) {
  return name.startsWith(EMPTY_OOTD_TEMPLATE_PREFIX);
}

function getTemplateDisplayName(name: string) {
  return isEmptyOotdTemplateName(name) ? "暂无" : name;
}

const SEASON_LABEL: Record<string, string> = {
  Spring: "春",
  Summer: "夏",
  Autumn: "秋",
  Winter: "冬",
  All: "全年",
};

/** 搜索栏下季节 chips：key 对应库里的 seasons 字符串，all 表示不限 */
const TEMPLATE_SEASON_CHIPS: { key: string; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "Spring", label: "春" },
  { key: "Summer", label: "夏" },
  { key: "Autumn", label: "秋" },
  { key: "Winter", label: "冬" },
  { key: "All", label: "全年" },
];

const TEMPLATE_EDIT_SEASON_OPTIONS = ["Spring", "Summer", "Autumn", "Winter", "All"] as const;

function toggleTemplateSeason(prev: string[], next: string): string[] {
  if (next === "All") {
    return prev.includes("All") ? [] : ["All"];
  }
  const withoutAll = prev.filter((s) => s !== "All");
  if (withoutAll.includes(next)) {
    return withoutAll.filter((s) => s !== next);
  }
  return [...withoutAll, next];
}

function templateMatchesSeasonChip(t: TemplateRow, seasonKey: string): boolean {
  if (seasonKey === "all") return true;
  const seasons = t.seasons ?? [];
  if (seasonKey === "All") return seasons.includes("All");
  if (seasons.includes("All")) return true;
  return seasons.includes(seasonKey);
}

function TrashLineIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function PencilLineIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5z" />
    </svg>
  );
}

function PlusInMintCircleIcon({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-mint)] ${className ?? ""}`}
      aria-hidden
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-[var(--foreground)]">
        <path
          d="M12 5v14M5 12h14"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function CalendarInLavenderCircleIcon({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${className ?? ""}`}
      style={{ backgroundColor: "#DCD0FF" }}
      aria-hidden
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        className="text-[var(--foreground)]"
      >
        <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.75" />
        <path d="M3 10h18" stroke="currentColor" strokeWidth="1.75" />
        <path d="M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    </span>
  );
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

function SheetCloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden className="text-[color:var(--muted)]">
      <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function MonthChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      {dir === "left" ? (
        <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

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

function padMonth(y: number, m0: number): { y: number; m: number; label: string } {
  const m = m0 + 1;
  return {
    y,
    m: m0,
    label: `${y}年${m}月`,
  };
}

function formatOutfitDateCN(iso: string): string {
  const [yy, mo, d] = iso.split("-").map((x) => Number.parseInt(x, 10));
  if (!yy || !mo || !d) return iso;
  return `${yy}年${mo}月${d}日`;
}

function formatOutfitDateCNWithWeekday(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return formatOutfitDateCN(iso);
  const weekday = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()] ?? "";
  return `${formatOutfitDateCN(iso)} ${weekday}`;
}

function isoDateInViewMonth(iso: string, year: number, monthIndex0: number): boolean {
  const start = new Date(year, monthIndex0, 1).toLocaleDateString("en-CA");
  const end = new Date(year, monthIndex0 + 1, 0).toLocaleDateString("en-CA");
  return iso >= start && iso <= end;
}

function todayEnCa(): string {
  return new Date().toLocaleDateString("en-CA");
}

function extractOotdPhotoPath(publicUrl: string): string | null {
  const marker = "/ootd-photos/";
  const i = publicUrl.indexOf(marker);
  if (i < 0) return null;
  const raw = publicUrl.slice(i + marker.length).split("?")[0] ?? "";
  if (!raw) return null;
  return decodeURIComponent(raw);
}

async function compressImageForUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  const MAX_EDGE = 1440;
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.82),
  );
  if (!blob) return file;
  const base = file.name.replace(/\.[^/.]+$/, "") || `ootd_${Date.now()}`;
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}

function buildOotdDatesByTemplateId(
  rows: { template_id: string | null; outfit_date: string | null }[],
): Record<string, string[]> {
  const sets = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!r.template_id || !r.outfit_date) continue;
    let s = sets.get(r.template_id);
    if (!s) {
      s = new Set();
      sets.set(r.template_id, s);
    }
    s.add(r.outfit_date);
  }
  const out: Record<string, string[]> = {};
  for (const [tid, set] of sets) {
    out[tid] = [...set].sort((a, b) => b.localeCompare(a));
  }
  return out;
}

export default function CalendarPage() {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<Tab>("templates");
  const [cursor, setCursor] = useState(() => new Date());
  const [outfits, setOutfits] = useState<OutfitRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [templateQuery, setTemplateQuery] = useState("");
  const [templateSeasonFilter, setTemplateSeasonFilter] = useState("all");
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fitPhotoUploadSuccessDate, setFitPhotoUploadSuccessDate] = useState<string | null>(null);
  const [fitPhotoDeleteSuccessDate, setFitPhotoDeleteSuccessDate] = useState<string | null>(null);
  const [fitPhotoMenuOpen, setFitPhotoMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ootdItems, setOotdItems] = useState<OotdItemRow[]>([]);
  const [templateImages, setTemplateImages] = useState<TemplateImageRow[]>([]);
  const [selectedOotdDate, setSelectedOotdDate] = useState<string | null>(null);
  const [ootdDatesByTemplateId, setOotdDatesByTemplateId] = useState<Record<string, string[]>>({});
  const [ootdFitPhotoByDate, setOotdFitPhotoByDate] = useState<Record<string, string[]>>({});
  const [uploadingFitPhoto, setUploadingFitPhoto] = useState(false);
  const [fitPhotoPreview, setFitPhotoPreview] = useState<{
    date: string;
    urls: string[];
    index: number;
  } | null>(null);
  const [templateImagePreview, setTemplateImagePreview] = useState<{
    url: string;
    name: string;
    itemNames: string[];
  } | null>(null);
  const [templateEdit, setTemplateEdit] = useState<{
    id: string;
    name: string;
    seasons: string[];
  } | null>(null);
  const [templateEditBusy, setTemplateEditBusy] = useState(false);
  const [templateEditErr, setTemplateEditErr] = useState<string | null>(null);
  const [ootdImageTab, setOotdImageTab] = useState<"fit" | "template">("fit");
  const [fitPhotoIndex, setFitPhotoIndex] = useState(0);
  const [ootdActionSheet, setOotdActionSheet] = useState<{
    templateId: string;
    name: string;
    itemIds: string[];
  } | null>(null);
  const [ootdSheetStep, setOotdSheetStep] = useState<"menu" | "dates">("menu");
  const [ootdQuickBind, setOotdQuickBind] = useState<{
    templateId: string;
    name: string;
    itemIds: string[];
    date: string;
  } | null>(null);
  const [ootdQuickBusy, setOotdQuickBusy] = useState(false);
  const [ootdQuickErr, setOotdQuickErr] = useState<string | null>(null);
  const [ootdDateEdit, setOotdDateEdit] = useState<{
    id: string;
    templateId: string;
    date: string;
  } | null>(null);
  const [ootdDateEditBusy, setOotdDateEditBusy] = useState(false);
  const [ootdDateEditErr, setOotdDateEditErr] = useState<string | null>(null);
  const [emptyOotdDateEdit, setEmptyOotdDateEdit] = useState<string | null>(null);
  const fitPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const fitSlideTouchStartRef = useRef<number | null>(null);
  const router = useRouter();

  const usedTemplateIds = useMemo(
    () => new Set(Object.keys(ootdDatesByTemplateId)),
    [ootdDatesByTemplateId],
  );

  const { y, m, label } = useMemo(() => {
    const d = cursor;
    return padMonth(d.getFullYear(), d.getMonth());
  }, [cursor]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadErr(null);
    setNotice(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      setLoadErr("未登录");
      setOutfits([]);
      setTemplates([]);
      setOotdItems([]);
      setTemplateImages([]);
      setSelectedOotdDate(null);
      setOotdDatesByTemplateId({});
      setOotdFitPhotoByDate({});
      return;
    }
    const start = new Date(y, m, 1).toLocaleDateString("en-CA");
    const end = new Date(y, m + 1, 0).toLocaleDateString("en-CA");

    const [outRes, tplRes, usedTplRes] = await Promise.all([
      supabase
        .from("outfits")
        .select("id,outfit_date,item_ids,template_id,fit_photo_url,fit_photo_urls")
        .eq("user_id", user.id)
        .gte("outfit_date", start)
        .lte("outfit_date", end),
      supabase
        .from("outfit_templates")
        .select("id,name,seasons,item_ids,snapshot_url")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false }),
      supabase
        .from("outfits")
        .select("template_id,outfit_date,fit_photo_url,fit_photo_urls")
        .eq("user_id", user.id),
    ]);

    if (!usedTplRes.error) {
      setOotdDatesByTemplateId(buildOotdDatesByTemplateId(usedTplRes.data ?? []));
      const photoMap: Record<string, string[]> = {};
      for (const row of usedTplRes.data ?? []) {
        const date = row.outfit_date;
        const urls = (row.fit_photo_urls ?? []).filter((u: unknown): u is string => Boolean(u));
        const fallback = row.fit_photo_url ? [row.fit_photo_url] : [];
        const merged = urls.length > 0 ? urls : fallback;
        if (date && merged.length > 0) photoMap[date] = merged;
      }
      setOotdFitPhotoByDate(photoMap);
    } else {
      setOotdDatesByTemplateId({});
      setOotdFitPhotoByDate({});
    }

    if (outRes.error) {
      setLoadErr(outRes.error.message);
      setLoading(false);
      return;
    }

    const monthOutfits = (outRes.data ?? []) as OutfitRow[];

    if (tplRes.error) {
      setLoadErr(
        tplRes.error.message.includes("outfit_templates")
          ? "请先执行最新数据库迁移（含 outfit_templates 表）。"
          : tplRes.error.message,
      );
      setOutfits(monthOutfits);
      setOotdItems([]);
      setTemplateImages([]);
      setSelectedOotdDate((prev) => {
        if (prev && isoDateInViewMonth(prev, y, m)) return prev;
        return monthOutfits[0]?.outfit_date ?? null;
      });
      setTemplates([]);
      setLoading(false);
      return;
    }

    const monthItemIds = [...new Set(monthOutfits.flatMap((o) => o.item_ids ?? []))];
    const templateItemIds = [...new Set(((tplRes.data ?? []) as TemplateRow[]).flatMap((t) => t.item_ids ?? []))];
    let monthItems: OotdItemRow[] = [];
    let tplImages: TemplateImageRow[] = [];
    if (monthItemIds.length > 0) {
      const itemRes = await supabase
        .from("clothing_items")
        .select("id,name,image_url")
        .eq("user_id", user.id)
        .in("id", monthItemIds)
        .is("deleted_at", null);
      if (!itemRes.error) {
        monthItems = (itemRes.data ?? []) as OotdItemRow[];
      }
    }
    if (templateItemIds.length > 0) {
      const tplItemRes = await supabase
        .from("clothing_items")
        .select("id,name,image_url")
        .eq("user_id", user.id)
        .in("id", templateItemIds)
        .is("deleted_at", null);
      if (!tplItemRes.error) {
        tplImages = (tplItemRes.data ?? []) as TemplateImageRow[];
      }
    }

    setOutfits(monthOutfits);
    setTemplates((tplRes.data ?? []) as TemplateRow[]);
    setOotdItems(monthItems);
    setTemplateImages(tplImages);
    setSelectedOotdDate((prev) => {
      if (prev && isoDateInViewMonth(prev, y, m)) return prev;
      return monthOutfits[0]?.outfit_date ?? null;
    });
    setLoading(false);
  }, [supabase, y, m, selectedOotdDate]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  useEffect(() => {
    if (!ootdActionSheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (ootdSheetStep === "dates") setOotdSheetStep("menu");
        else setOotdActionSheet(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ootdActionSheet, ootdSheetStep]);

  useEffect(() => {
    if (!fitPhotoUploadSuccessDate) return;
    const timer = window.setTimeout(() => setFitPhotoUploadSuccessDate(null), 1600);
    return () => window.clearTimeout(timer);
  }, [fitPhotoUploadSuccessDate]);

  useEffect(() => {
    if (!fitPhotoDeleteSuccessDate) return;
    const timer = window.setTimeout(() => setFitPhotoDeleteSuccessDate(null), 1600);
    return () => window.clearTimeout(timer);
  }, [fitPhotoDeleteSuccessDate]);

  async function handleSelectFitPhoto(file: File) {
    if (!selectedOotd && !selectedOotdDate) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoadErr("未登录");
      return;
    }

    setUploadingFitPhoto(true);
    setLoadErr(null);
    setNotice(null);
    try {
      let targetOotd = selectedOotd;
      if (!targetOotd) {
        const placeholderTemplate = {
          user_id: user.id,
          name: `${EMPTY_OOTD_TEMPLATE_PREFIX}${selectedOotdDate}`,
          seasons: [],
          item_ids: [],
          items_signature: `empty-ootd:${selectedOotdDate}`,
        };
        const tplRes = await supabase
          .from("outfit_templates")
          .insert(placeholderTemplate)
          .select("id,name,seasons,item_ids,snapshot_url")
          .single();
        if (tplRes.error) throw tplRes.error;

        const outfitRes = await supabase
          .from("outfits")
          .insert({
            user_id: user.id,
            outfit_date: selectedOotdDate,
            item_ids: [],
            template_id: tplRes.data.id,
            fit_photo_url: null,
            fit_photo_urls: [],
          })
          .select("id,outfit_date,item_ids,template_id,fit_photo_url,fit_photo_urls")
          .single();
        if (outfitRes.error) throw outfitRes.error;

        const createdTemplate = tplRes.data as TemplateRow;
        const createdOotd = outfitRes.data as OutfitRow;
        targetOotd = createdOotd;
        setTemplates((prev) => [createdTemplate, ...prev]);
        setOutfits((prev) =>
          [...prev.filter((o) => o.outfit_date !== createdOotd.outfit_date), createdOotd].sort((a, b) =>
            b.outfit_date.localeCompare(a.outfit_date),
          ),
        );
        setOotdDatesByTemplateId((prev) => ({
          ...prev,
          [createdTemplate.id]: [createdOotd.outfit_date],
        }));
      }

      const compressed = await compressImageForUpload(file);
      const safeName = compressed.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const ext = safeName.includes(".") ? safeName.split(".").pop() ?? "jpg" : "jpg";
      const path = `${user.id}/${targetOotd.outfit_date}/${Date.now()}.${ext}`;

      const uploadRes = await supabase.storage.from("ootd-photos").upload(path, compressed, {
        cacheControl: "3600",
        upsert: false,
      });
      if (uploadRes.error) throw uploadRes.error;

      const {
        data: { publicUrl },
      } = supabase.storage.from("ootd-photos").getPublicUrl(path);

      const prevUrls = (targetOotd.fit_photo_urls ?? []).filter(
        (u: unknown): u is string => Boolean(u),
      );
      const nextUrls = [...prevUrls, publicUrl];
      const upRes = await supabase
        .from("outfits")
        .update({
          fit_photo_url: publicUrl,
          fit_photo_urls: nextUrls,
          updated_at: new Date().toISOString(),
        })
        .eq("id", targetOotd.id);
      if (upRes.error) throw upRes.error;

      setOutfits((prev) =>
        prev.map((o) =>
          o.id === targetOotd.id
            ? { ...o, fit_photo_url: publicUrl, fit_photo_urls: nextUrls }
            : o,
        ),
      );
      setOotdFitPhotoByDate((prev) => ({ ...prev, [targetOotd.outfit_date]: nextUrls }));
      setFitPhotoIndex(nextUrls.length - 1);
      setFitPhotoUploadSuccessDate(targetOotd.outfit_date);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "上传上身图失败");
    } finally {
      setUploadingFitPhoto(false);
      if (fitPhotoInputRef.current) fitPhotoInputRef.current.value = "";
    }
  }

  async function handleDeleteFitPhoto() {
    const urls = (selectedOotd?.fit_photo_urls ?? []).filter(
      (u: unknown): u is string => Boolean(u),
    );
    if (!selectedOotd || urls.length === 0) return;
    setUploadingFitPhoto(true);
    setLoadErr(null);
    setNotice(null);
    try {
      const removingUrl = urls[Math.min(fitPhotoIndex, urls.length - 1)];
      const path = extractOotdPhotoPath(removingUrl);
      if (path) {
        const rmRes = await supabase.storage.from("ootd-photos").remove([path]);
        if (rmRes.error) {
          // 非阻塞：即使存储删除失败，也先移除 OOTD 引用，避免页面仍显示旧图。
          setLoadErr("已移除上身图引用，但存储文件删除失败。");
        }
      }

      const nextUrls = urls.filter((u) => u !== removingUrl);
      const upRes = await supabase
        .from("outfits")
        .update({
          fit_photo_url: nextUrls[0] ?? null,
          fit_photo_urls: nextUrls,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedOotd.id);
      if (upRes.error) throw upRes.error;

      setOutfits((prev) =>
        prev.map((o) =>
          o.id === selectedOotd.id
            ? { ...o, fit_photo_url: nextUrls[0] ?? null, fit_photo_urls: nextUrls }
            : o,
        ),
      );
      setOotdFitPhotoByDate((prev) => {
        const next = { ...prev };
        if (nextUrls.length > 0) next[selectedOotd.outfit_date] = nextUrls;
        else delete next[selectedOotd.outfit_date];
        return next;
      });
      setFitPhotoIndex((idx) => {
        if (nextUrls.length === 0) return 0;
        return Math.min(idx, nextUrls.length - 1);
      });
      setFitPhotoDeleteSuccessDate(selectedOotd.outfit_date);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "删除上身图失败");
    } finally {
      setUploadingFitPhoto(false);
    }
  }

  async function handleDeleteTemplate(id: string) {
    const hasOotdRefs = (ootdDatesByTemplateId[id] ?? []).length > 0;
    const ok = window.confirm(
      hasOotdRefs
        ? "该穿搭已被OOTD引用，删除后对应OOTD仍将保留，请确认是否删除？"
        : "确认删除这组穿搭模板？",
    );
    if (!ok) return;
    const { error } = await supabase
      .from("outfit_templates")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      setLoadErr(error.message);
      return;
    }
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    setOotdActionSheet((p) => (p?.templateId === id ? null : p));
  }

  async function handleSaveTemplateEdit() {
    if (!templateEdit) return;
    const name = templateEdit.name.trim();
    if (!name) {
      setTemplateEditErr("请输入名称");
      return;
    }
    if ((templateEdit.seasons ?? []).length === 0) {
      setTemplateEditErr("请选择至少一个季节");
      return;
    }
    setTemplateEditBusy(true);
    setTemplateEditErr(null);
    const { error } = await supabase
      .from("outfit_templates")
      .update({
        name,
        seasons: templateEdit.seasons,
        updated_at: new Date().toISOString(),
      })
      .eq("id", templateEdit.id);
    if (error) {
      setTemplateEditErr(error.message);
      setTemplateEditBusy(false);
      return;
    }
    setTemplates((prev) =>
      prev.map((t) =>
        t.id === templateEdit.id ? { ...t, name, seasons: templateEdit.seasons } : t,
      ),
    );
    setTemplateEditBusy(false);
    setTemplateEdit(null);
  }

  async function handleQuickSetOotd() {
    if (!ootdQuickBind) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setOotdQuickErr("未登录");
      return;
    }
    setOotdQuickBusy(true);
    setOotdQuickErr(null);
    try {
      const bindDate = ootdQuickBind.date;
      const { data: existing, error: exErr } = await supabase
        .from("outfits")
        .select("id")
        .eq("user_id", user.id)
        .eq("outfit_date", bindDate)
        .maybeSingle();
      if (exErr) throw exErr;

      const { data: saved, error: upErr } = await supabase
        .from("outfits")
        .upsert(
          {
            user_id: user.id,
            outfit_date: bindDate,
            template_id: ootdQuickBind.templateId,
            item_ids: ootdQuickBind.itemIds,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,outfit_date" },
        )
        .select("id,outfit_date,item_ids,template_id,fit_photo_url,fit_photo_urls")
        .single();
      if (upErr) throw upErr;

      if (!existing?.id) {
        for (const id of ootdQuickBind.itemIds) {
          const { data: row } = await supabase
            .from("clothing_items")
            .select("wearing_count")
            .eq("id", id)
            .eq("user_id", user.id)
            .maybeSingle();
          const wc = (row as { wearing_count: number } | null)?.wearing_count ?? 0;
          await supabase
            .from("clothing_items")
            .update({ wearing_count: wc + 1 })
            .eq("id", id)
            .eq("user_id", user.id);
        }
      }

      const d = new Date(`${bindDate}T00:00:00`);
      const inCurrentMonth = d.getFullYear() === y && d.getMonth() === m;
      if (inCurrentMonth) {
        const row = saved as OutfitRow;
        setOutfits((prev) => {
          const hit = prev.some((o) => o.outfit_date === bindDate);
          if (hit) {
            return prev.map((o) => (o.outfit_date === bindDate ? row : o));
          }
          return [row, ...prev];
        });
        setSelectedOotdDate(bindDate);
      }

      setOotdDatesByTemplateId((prev) => {
        const next = { ...prev };
        const old = next[ootdQuickBind.templateId] ?? [];
        next[ootdQuickBind.templateId] = [...new Set([...old, bindDate])].sort((a, b) =>
          b.localeCompare(a),
        );
        return next;
      });

      setNotice("已设为 OOTD");
      setOotdQuickBind(null);
      setOotdActionSheet(null);
      setOotdSheetStep("menu");
    } catch (e) {
      setOotdQuickErr(e instanceof Error ? e.message : "设为 OOTD 失败");
    } finally {
      setOotdQuickBusy(false);
    }
  }

  async function handleSaveOotdDateEdit() {
    if (!ootdDateEdit || !selectedOotd) return;
    const nextDate = ootdDateEdit.date;
    if (!nextDate) {
      setOotdDateEditErr("请选择日期");
      return;
    }
    if (nextDate === selectedOotd.outfit_date) {
      setOotdDateEdit(null);
      setOotdDateEditErr(null);
      return;
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setOotdDateEditErr("未登录");
      return;
    }
    setOotdDateEditBusy(true);
    setOotdDateEditErr(null);
    try {
      const { data: existing, error: exErr } = await supabase
        .from("outfits")
        .select("id")
        .eq("user_id", user.id)
        .eq("outfit_date", nextDate)
        .maybeSingle();
      if (exErr) throw exErr;

      if (existing?.id && existing.id !== selectedOotd.id) {
        const ok = window.confirm("该日期已有OOTD，确认覆盖吗？");
        if (!ok) {
          setOotdDateEditBusy(false);
          return;
        }
        const { error: deleteExistingErr } = await supabase
          .from("outfits")
          .delete()
          .eq("id", existing.id);
        if (deleteExistingErr) throw deleteExistingErr;
      }

      const { error: updateErr } = await supabase
        .from("outfits")
        .update({
          outfit_date: nextDate,
          updated_at: new Date().toISOString(),
        })
        .eq("id", selectedOotd.id);
      if (updateErr) throw updateErr;

      const prevDate = selectedOotd.outfit_date;
      const nextRow = { ...selectedOotd, outfit_date: nextDate };
      setOutfits((prev) => {
        const filtered = prev.filter(
          (o) => o.id !== selectedOotd.id && o.outfit_date !== nextDate,
        );
        return [...filtered, nextRow].sort((a, b) => b.outfit_date.localeCompare(a.outfit_date));
      });
      setOotdDatesByTemplateId((prev) => {
        const next = { ...prev };
        const dates = new Set(next[ootdDateEdit.templateId] ?? []);
        dates.delete(prevDate);
        dates.add(nextDate);
        next[ootdDateEdit.templateId] = [...dates].sort((a, b) => b.localeCompare(a));
        return next;
      });
      setOotdFitPhotoByDate((prev) => {
        const next = { ...prev };
        const photos = next[prevDate];
        delete next[prevDate];
        if (photos?.length) next[nextDate] = photos;
        return next;
      });
      setSelectedOotdDate(nextDate);
      setOotdDateEdit(null);
    } catch (e) {
      setOotdDateEditErr(e instanceof Error ? e.message : "更改日期失败");
    } finally {
      setOotdDateEditBusy(false);
    }
  }

  async function handleDeleteSelectedOotd() {
    if (!selectedOotd) return;
    const ok = window.confirm("确认删除当日穿搭模板信息？");
    if (!ok) return;
    setLoadErr(null);
    setNotice(null);
    try {
      const { error } = await supabase.from("outfits").delete().eq("id", selectedOotd.id);
      if (error) throw error;

      const deletedDate = selectedOotd.outfit_date;
      const deletedTemplateId = selectedOotd.template_id;
      setOutfits((prev) => prev.filter((o) => o.id !== selectedOotd.id));
      setOotdDatesByTemplateId((prev) => {
        const next = { ...prev };
        const dates = (next[deletedTemplateId] ?? []).filter((d) => d !== deletedDate);
        if (dates.length > 0) next[deletedTemplateId] = dates;
        else delete next[deletedTemplateId];
        return next;
      });
      setOotdFitPhotoByDate((prev) => {
        const next = { ...prev };
        delete next[deletedDate];
        return next;
      });
      setSelectedOotdDate(null);
      setFitPhotoMenuOpen(false);
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "删除 OOTD 失败");
    }
  }

  function handleSaveEmptyOotdDateEdit() {
    if (!emptyOotdDateEdit) return;
    setSelectedOotdDate(emptyOotdDateEdit);
    setEmptyOotdDateEdit(null);
  }

  const outfitDates = useMemo(
    () => new Set(outfits.map((o) => o.outfit_date)),
    [outfits],
  );

  const filteredTemplates = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    return templates.filter((t) => {
      if (isEmptyOotdTemplateName(t.name)) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return templateMatchesSeasonChip(t, templateSeasonFilter);
    });
  }, [templates, templateQuery, templateSeasonFilter]);

  const ootdSheetDates = useMemo(() => {
    if (!ootdActionSheet) return [];
    return ootdDatesByTemplateId[ootdActionSheet.templateId] ?? [];
  }, [ootdActionSheet, ootdDatesByTemplateId]);

  const templateNameById = useMemo(
    () => new Map(templates.map((t) => [t.id, t.name])),
    [templates],
  );
  const fitOnlyOotdDates = useMemo(
    () =>
      new Set(
        outfits
          .filter((o) => {
            const templateName = templateNameById.get(o.template_id);
            const hasFitPhoto =
              Boolean(o.fit_photo_url) || Boolean((o.fit_photo_urls ?? []).filter(Boolean).length);
            return Boolean(templateName && isEmptyOotdTemplateName(templateName) && hasFitPhoto);
          })
          .map((o) => o.outfit_date),
      ),
    [outfits, templateNameById],
  );
  const templateSnapshotById = useMemo(
    () => new Map(templates.map((t) => [t.id, t.snapshot_url])),
    [templates],
  );

  const ootdItemById = useMemo(() => new Map(ootdItems.map((i) => [i.id, i])), [ootdItems]);
  const templateItemMetaByItemId = useMemo(
    () => new Map(templateImages.map((i) => [i.id, { image_url: i.image_url, name: i.name }])),
    [templateImages],
  );

  const templatePreviewImageByTemplateId = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of templates) {
      if (t.snapshot_url) {
        map.set(t.id, t.snapshot_url);
        continue;
      }
      const hit = (t.item_ids ?? []).find((id) => Boolean(templateItemMetaByItemId.get(id)?.image_url));
      if (hit) {
        const url = templateItemMetaByItemId.get(hit)?.image_url;
        if (url) map.set(t.id, url);
      }
    }
    return map;
  }, [templates, templateItemMetaByItemId]);

  const selectedOotd = useMemo(
    () => outfits.find((o) => o.outfit_date === selectedOotdDate) ?? null,
    [outfits, selectedOotdDate],
  );

  const selectedOotdItems = useMemo(() => {
    if (!selectedOotd) return [];
    return selectedOotd.item_ids
      .map((id) => ootdItemById.get(id))
      .filter((x): x is OotdItemRow => Boolean(x));
  }, [selectedOotd, ootdItemById]);

  const selectedTemplateImage = useMemo(
    () => {
      if (!selectedOotd) return null;
      const snapshot = templateSnapshotById.get(selectedOotd.template_id);
      if (snapshot) return snapshot;
      return selectedOotdItems.find((i) => Boolean(i.image_url))?.image_url ?? null;
    },
    [selectedOotd, selectedOotdItems, templateSnapshotById],
  );

  const selectedFitImages = useMemo(() => {
    if (!selectedOotd) return [];
    const urls = (selectedOotd.fit_photo_urls ?? []).filter(
      (u: unknown): u is string => Boolean(u),
    );
    if (urls.length > 0) return urls;
    if (selectedOotd.fit_photo_url) return [selectedOotd.fit_photo_url];
    return [];
  }, [selectedOotd]);

  const selectedFitImage = selectedFitImages[fitPhotoIndex] ?? null;
  const isStarterFitImage = selectedFitImage?.startsWith("/starter/") ?? false;

  const selectedOotdImage = useMemo(
    () => (ootdImageTab === "fit" ? selectedFitImage : selectedTemplateImage),
    [ootdImageTab, selectedFitImage, selectedTemplateImage],
  );

  useEffect(() => {
    if (!selectedOotd) return;
    if (selectedFitImages.length > 0) {
      setOotdImageTab("fit");
      return;
    }
    setOotdImageTab("template");
  }, [selectedOotd, selectedFitImages.length]);

  useEffect(() => {
    setFitPhotoIndex(0);
  }, [selectedOotd?.id]);

  useEffect(() => {
    setFitPhotoIndex((idx) => {
      if (selectedFitImages.length === 0) return 0;
      return Math.min(idx, selectedFitImages.length - 1);
    });
  }, [selectedFitImages.length]);

  useEffect(() => {
    setFitPhotoMenuOpen(false);
  }, [selectedOotd?.id, ootdImageTab]);

  const calendarCells = useMemo(() => {
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    const startPad = first.getDay();
    const daysInMonth = last.getDate();
    const cells: { key: string; day: number | null; iso: string | null }[] = [];
    for (let i = 0; i < startPad; i += 1) {
      cells.push({ key: `pad-${i}`, day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = new Date(y, m, d).toLocaleDateString("en-CA");
      cells.push({ key: iso, day: d, iso });
    }
    return cells;
  }, [y, m]);

  return (
    <>
    <main className="flex min-h-0 flex-1 flex-col gap-4 px-5 pb-24 pt-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">穿搭</h1>
      </header>

      <div className="flex gap-2 rounded-2xl bg-[#f1f2f4] p-1">
        <button
          type="button"
          onClick={() => setTab("templates")}
          className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${
            tab === "templates"
              ? "bg-white text-[var(--foreground)] shadow-sm"
              : "text-[color:var(--muted)]"
          }`}
        >
          穿搭模板
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("ootd");
            setOotdActionSheet(null);
            setOotdSheetStep("menu");
          }}
          className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${
            tab === "ootd"
              ? "bg-white text-[var(--foreground)] shadow-sm"
              : "text-[color:var(--muted)]"
          }`}
        >
          OOTD
        </button>
      </div>

      {loadErr ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600" role="alert">
          {loadErr}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700" role="status">
          {notice}
        </p>
      ) : null}

      {tab === "ootd" ? (
        <section className="flex flex-col gap-3 rounded-3xl bg-[#FFFFFF] p-4 shadow-[0_4px_16px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between">
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[color:var(--muted)] transition-colors hover:text-[var(--foreground)]"
              onClick={() => setCursor(new Date(y, m - 1, 1))}
              aria-label="上月"
            >
              <MonthChevronIcon dir="left" />
            </button>
            <span className="text-sm font-semibold">{label}</span>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[color:var(--muted)] transition-colors hover:text-[var(--foreground)]"
              onClick={() => setCursor(new Date(y, m + 1, 1))}
              aria-label="下月"
            >
              <MonthChevronIcon dir="right" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[color:var(--muted)]">
            {["日", "一", "二", "三", "四", "五", "六"].map((d) => (
              <div key={d} className="py-1 font-medium">
                {d}
              </div>
            ))}
            {calendarCells.map((c) =>
              c.day === null ? (
                <div key={c.key} className="aspect-square" />
              ) : (
                <button
                  type="button"
                  key={c.key}
                  onClick={() => {
                    if (!c.iso) return;
                    setSelectedOotdDate(c.iso);
                  }}
                  className={`flex aspect-square flex-col items-center justify-center rounded-xl text-xs font-medium transition-colors ${
                    c.iso === selectedOotdDate
                      ? "bg-[var(--accent-lavender)]/45 text-[var(--foreground)]"
                      : "bg-[var(--background)] text-[color:var(--muted)]"
                  } ${c.iso ? "cursor-pointer" : "cursor-default"}`}
                >
                  <span>{c.day}</span>
                  {c.iso && outfitDates.has(c.iso) ? (
                    <span
                      className={`mt-1 h-1.5 w-1.5 rounded-full ${
                        c.iso === selectedOotdDate
                          ? "shadow-[0_1px_3px_rgba(55,65,81,0.45)]"
                          : ""
                      }`}
                      style={{
                        backgroundColor: fitOnlyOotdDates.has(c.iso) ? "#D8EFE7" : "var(--accent-mint)",
                      }}
                    />
                  ) : null}
                </button>
              ),
            )}
          </div>
          {loading ? (
            <p className="text-center text-xs text-[color:var(--muted)]">加载中…</p>
          ) : !selectedOotdDate ? (
            <div className="space-y-2">
              {outfits.length === 0 ? (
                <p className="text-center text-xs text-[color:var(--muted)]">本月暂无 OOTD</p>
              ) : null}
              <p className="rounded-2xl border border-dashed border-[color:var(--border)] py-6 text-center text-sm text-[color:var(--muted)]">
                点击日历中的日期查看穿搭；无绿点表示当日尚未设置 OOTD
              </p>
            </div>
          ) : !selectedOotd ? (
            <article className="mt-3 rounded-3xl bg-[#f6f7f9] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-[var(--foreground)]">暂无</p>
                  <p className="text-xs text-[color:var(--muted)]">
                    {formatOutfitDateCNWithWeekday(selectedOotdDate)}
                  </p>
                </div>
                <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#f1f2f4] p-1">
                  <button
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      ootdImageTab === "fit"
                        ? "text-[var(--foreground)]"
                        : "bg-white text-[color:var(--muted)]"
                    }`}
                    style={ootdImageTab === "fit" ? { backgroundColor: "#DCD0FF" } : undefined}
                    onClick={() => setOotdImageTab("fit")}
                  >
                    上身图
                  </button>
                  <button
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      ootdImageTab === "template"
                        ? "text-[var(--foreground)]"
                        : "bg-white text-[color:var(--muted)]"
                    }`}
                    style={ootdImageTab === "template" ? { backgroundColor: "#DCD0FF" } : undefined}
                    onClick={() => setOotdImageTab("template")}
                  >
                    模板图
                  </button>
                </div>
              </div>

              <div
                className={`relative mb-3 overflow-hidden rounded-2xl ${
                  ootdImageTab === "template" ? "bg-[#FFFFFF]" : "bg-white"
                }`}
              >
                <div className="flex aspect-[4/3] w-full items-center justify-center text-xs text-[color:var(--muted)]">
                  {ootdImageTab === "fit" ? "暂未上传当日上身图" : "暂未设置穿搭模板"}
                </div>
                {ootdImageTab === "fit" ? (
                  <div className="absolute right-2 top-2">
                    <button
                      type="button"
                      onClick={() => setFitPhotoMenuOpen((prev) => !prev)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[color:var(--muted)] shadow-sm transition-colors hover:text-[var(--foreground)]"
                      aria-label="编辑上身图"
                      title="编辑上身图"
                    >
                      <PencilLineIcon className="h-4 w-4" />
                    </button>
                    {fitPhotoMenuOpen ? (
                      <div className="absolute right-0 top-9 z-10 flex min-w-[112px] flex-col overflow-hidden rounded-xl border border-[color:var(--border)] bg-white shadow-lg">
                        <button
                          type="button"
                          onClick={() => {
                            setFitPhotoMenuOpen(false);
                            fitPhotoInputRef.current?.click();
                          }}
                          className="px-2.5 py-1.5 text-left text-xs font-medium text-[var(--foreground)]"
                        >
                          新增上身图
                        </button>
                        <button
                          type="button"
                          disabled
                          className="border-t border-[color:var(--border)] px-2.5 py-1.5 text-left text-xs font-medium text-[var(--foreground)] opacity-40"
                        >
                          删除当前
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[color:var(--muted)]">穿搭元素</p>
                <div className="min-h-[1.5rem]" />
              </div>

              <input
                ref={fitPhotoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void handleSelectFitPhoto(file);
                }}
              />

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-full bg-white py-2.5 text-sm font-semibold text-[var(--foreground)] shadow-[0_4px_16px_rgba(15,23,42,0.08)]"
                  onClick={() => setEmptyOotdDateEdit(selectedOotdDate)}
                >
                  更改日期
                </button>
                <button
                  type="button"
                  disabled
                  className="flex-1 rounded-full bg-white py-2.5 text-sm font-semibold text-[var(--foreground)] shadow-[0_4px_16px_rgba(15,23,42,0.08)] opacity-40"
                >
                  删除
                </button>
              </div>
            </article>
          ) : (
            <article className="mt-3 rounded-3xl bg-[#f6f7f9] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-[var(--foreground)]">
                    {getTemplateDisplayName(templateNameById.get(selectedOotd.template_id) ?? "穿搭")}
                  </p>
                  <p className="text-xs text-[color:var(--muted)]">
                    {formatOutfitDateCNWithWeekday(selectedOotd.outfit_date)}
                  </p>
                </div>
                <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#f1f2f4] p-1">
                  <button
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      ootdImageTab === "fit"
                        ? "text-[var(--foreground)]"
                        : "bg-white text-[color:var(--muted)]"
                    }`}
                    style={ootdImageTab === "fit" ? { backgroundColor: "#DCD0FF" } : undefined}
                    onClick={() => setOotdImageTab("fit")}
                  >
                    上身图
                  </button>
                  <button
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      ootdImageTab === "template"
                        ? "text-[var(--foreground)]"
                        : "bg-white text-[color:var(--muted)]"
                    }`}
                    style={ootdImageTab === "template" ? { backgroundColor: "#DCD0FF" } : undefined}
                    onClick={() => setOotdImageTab("template")}
                  >
                    模板图
                  </button>
                </div>
              </div>

              <div
                className={`relative mb-3 overflow-hidden rounded-2xl ${
                  ootdImageTab === "template" ? "bg-[#FFFFFF]" : "bg-white"
                }`}
              >
                {selectedOotdImage ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedOotdImage}
                      alt={getTemplateDisplayName(
                        templateNameById.get(selectedOotd.template_id) ?? "OOTD 穿搭",
                      )}
                      className="aspect-[4/3] w-full object-cover"
                      onTouchStart={(e) => {
                        fitSlideTouchStartRef.current = e.touches[0]?.clientX ?? null;
                      }}
                      onTouchEnd={(e) => {
                        if (ootdImageTab !== "fit" || selectedFitImages.length < 2) return;
                        const startX = fitSlideTouchStartRef.current;
                        const endX = e.changedTouches[0]?.clientX ?? null;
                        fitSlideTouchStartRef.current = null;
                        if (startX == null || endX == null) return;
                        const dx = endX - startX;
                        if (Math.abs(dx) < 32) return;
                        if (dx < 0) {
                          setFitPhotoIndex((idx) => Math.min(idx + 1, selectedFitImages.length - 1));
                        } else {
                          setFitPhotoIndex((idx) => Math.max(idx - 1, 0));
                        }
                      }}
                    />
                    {ootdImageTab === "fit" && selectedFitImages.length > 1 ? (
                      <>
                        <button
                          type="button"
                          className="absolute left-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white"
                          onClick={() => setFitPhotoIndex((idx) => Math.max(idx - 1, 0))}
                          disabled={fitPhotoIndex <= 0}
                          aria-label="查看上一张上身图"
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white"
                          onClick={() =>
                            setFitPhotoIndex((idx) => Math.min(idx + 1, selectedFitImages.length - 1))
                          }
                          disabled={fitPhotoIndex >= selectedFitImages.length - 1}
                          aria-label="查看下一张上身图"
                        >
                          ›
                        </button>
                        <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/35 px-2 py-1">
                          {selectedFitImages.map((u, idx) => (
                            <span
                              key={u}
                              className={`h-1.5 w-1.5 rounded-full ${
                                idx === fitPhotoIndex ? "bg-white" : "bg-white/45"
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    ) : null}
                  </>
                ) : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center text-xs text-[color:var(--muted)]">
                    {ootdImageTab === "fit" ? "暂未上传当日上身图" : "暂无模板图"}
                  </div>
                )}
                {ootdImageTab === "fit" ? (
                  <div className="absolute right-2 top-2">
                    <button
                      type="button"
                      disabled={uploadingFitPhoto}
                      onClick={() => setFitPhotoMenuOpen((prev) => !prev)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[color:var(--muted)] shadow-sm transition-colors hover:text-[var(--foreground)] disabled:opacity-60"
                      aria-label="编辑上身图"
                      title="编辑上身图"
                    >
                      <PencilLineIcon className="h-4 w-4" />
                    </button>
                    {fitPhotoMenuOpen ? (
                      <div className="absolute right-0 top-9 z-10 flex min-w-[112px] flex-col overflow-hidden rounded-xl border border-[color:var(--border)] bg-white shadow-lg">
                        <button
                          type="button"
                          disabled={uploadingFitPhoto}
                          onClick={() => {
                            setFitPhotoMenuOpen(false);
                            fitPhotoInputRef.current?.click();
                          }}
                          className="px-2.5 py-1.5 text-left text-xs font-medium text-[var(--foreground)] disabled:opacity-60"
                        >
                          新增上身图
                        </button>
                        <button
                          type="button"
                          disabled={uploadingFitPhoto || selectedFitImages.length === 0}
                          onClick={() => {
                            setFitPhotoMenuOpen(false);
                            void handleDeleteFitPhoto();
                          }}
                          className="border-t border-[color:var(--border)] px-2.5 py-1.5 text-left text-xs font-medium text-[var(--foreground)] disabled:opacity-40"
                        >
                          删除当前
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {ootdImageTab === "fit" && isStarterFitImage ? (
                  <div className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-gray-500/45 px-1.5 py-0.5 text-[9px] font-medium text-white">
                    样例（可删除）
                  </div>
                ) : null}
                {selectedOotd.fit_photo_url &&
                fitPhotoUploadSuccessDate === selectedOotd.outfit_date ? (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white">
                      上传成功
                    </span>
                  </div>
                ) : null}
                {!selectedOotd.fit_photo_url &&
                fitPhotoDeleteSuccessDate === selectedOotd.outfit_date ? (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white">
                      删除成功
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[color:var(--muted)]">穿搭元素</p>
                <ul className="space-y-1">
                  {selectedOotd.item_ids.map((id) => (
                    <li key={id} className="flex items-start gap-1.5 text-sm text-[var(--foreground)]">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-mint)]" />
                      <span>{ootdItemById.get(id)?.name ?? "单品"}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <input
                ref={fitPhotoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  void handleSelectFitPhoto(file);
                }}
              />
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-full bg-white py-2.5 text-sm font-semibold text-[var(--foreground)] shadow-[0_4px_16px_rgba(15,23,42,0.08)]"
                  onClick={() => {
                    if (!selectedOotd) return;
                    setOotdDateEdit({
                      id: selectedOotd.id,
                      templateId: selectedOotd.template_id,
                      date: selectedOotd.outfit_date,
                    });
                    setOotdDateEditErr(null);
                  }}
                >
                  更改日期
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-full bg-white py-2.5 text-sm font-semibold text-[var(--foreground)] shadow-[0_4px_16px_rgba(15,23,42,0.08)]"
                  onClick={() => void handleDeleteSelectedOotd()}
                >
                  删除
                </button>
              </div>

            </article>
          )}
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <label className="relative block">
            <span className="sr-only">搜索模板</span>
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[color:var(--muted)]" />
            <input
              type="search"
              value={templateQuery}
              onChange={(e) => setTemplateQuery(e.target.value)}
              placeholder="搜索模板名称…"
              className="w-full rounded-3xl bg-white py-3.5 pl-11 pr-4 text-sm text-[var(--foreground)] shadow-[0_4px_16px_rgba(15,23,42,0.08)] placeholder:text-[color:var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]/25"
            />
          </label>
          <div className="-mx-5 flex gap-2 overflow-x-auto overscroll-x-contain px-5 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TEMPLATE_SEASON_CHIPS.map(({ key, label }) => {
              const active = templateSeasonFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTemplateSeasonFilter(key)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-lavender)]/40 text-[var(--foreground)]"
                      : "bg-[#f1f2f4] text-[color:var(--muted)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {loading ? (
            <p className="text-xs text-[color:var(--muted)]">加载中…</p>
          ) : filteredTemplates.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-[color:var(--border)] bg-white/80 py-12 text-center text-sm text-[color:var(--muted)]">
              {templates.length === 0 ? "暂无穿搭模板" : "没有符合条件的模板"}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {filteredTemplates.map((t) => {
                const hasDeletedItems = (t.item_ids ?? []).some(
                  (id) => !templateItemMetaByItemId.has(id),
                );
                const isStarterTemplate = t.snapshot_url?.startsWith("/starter/") ?? false;
                return (
                <li key={t.id}>
                  <article className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-[0_8px_20px_rgba(15,23,42,0.10)]">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setOotdSheetStep("menu");
                          setOotdActionSheet((prev) =>
                            prev?.templateId === t.id
                              ? null
                              : {
                                  templateId: t.id,
                                  name: t.name,
                                  itemIds: t.item_ids,
                                },
                          );
                        }}
                        className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1 text-[10px] font-semibold shadow-sm active:opacity-90 ${
                          usedTemplateIds.has(t.id)
                            ? "text-[var(--foreground)]"
                            : "border border-[color:var(--border)] bg-white text-[color:var(--muted)]"
                        }`}
                        style={
                          usedTemplateIds.has(t.id) ? { backgroundColor: "#DCD0FF" } : undefined
                        }
                        title="OOTD"
                      >
                        OOTD<span className="text-[9px] font-semibold">{">"}</span>
                      </button>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setTemplateEdit({
                              id: t.id,
                              name: t.name,
                              seasons: [...(t.seasons ?? [])],
                            });
                            setTemplateEditErr(null);
                          }}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[color:var(--muted)] transition-colors hover:text-[var(--foreground)]"
                          aria-label="编辑该组穿搭模板"
                          title="编辑模板"
                        >
                          <PencilLineIcon />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTemplate(t.id)}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[color:var(--muted)] transition-colors hover:text-[var(--foreground)]"
                          aria-label="删除该组穿搭模板"
                          title="删除模板"
                        >
                          <TrashLineIcon />
                        </button>
                      </div>
                    </div>
                    <div className="relative overflow-hidden rounded-xl bg-[var(--background)]">
                      {hasDeletedItems ? (
                        <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-black/50 px-2 py-1 text-[10px] font-medium text-white">
                          此穿搭包含已删除衣物
                        </div>
                      ) : null}
                      {isStarterTemplate ? (
                        <div className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-full bg-gray-500/45 px-1.5 py-0.5 text-[9px] font-medium text-white">
                          样例（可删除）
                        </div>
                      ) : null}
                      {templatePreviewImageByTemplateId.get(t.id) ? (
                        <button
                          type="button"
                          className="w-full"
                          onClick={() =>
                            setTemplateImagePreview({
                              url: templatePreviewImageByTemplateId.get(t.id)!,
                              name: t.name,
                              itemNames: (t.item_ids ?? []).map(
                                (id) => templateItemMetaByItemId.get(id)?.name ?? "单品",
                              ),
                            })
                          }
                          aria-label={`查看 ${t.name} 模板图大图`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={templatePreviewImageByTemplateId.get(t.id)}
                            alt={`${t.name} 模板图`}
                            className="aspect-[4/3] w-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="flex min-h-[100px] items-center justify-center text-xs text-[color:var(--muted)]">
                          {t.item_ids.length} 件单品
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5 px-0.5">
                      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--foreground)]">
                        {t.name}
                      </h2>
                      <button
                        type="button"
                        className="inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-semibold text-black shadow-sm active:opacity-80"
                        style={{ backgroundColor: "#A8E6CF" }}
                        onClick={() => {
                          saveFittingFromLooks({ itemIds: t.item_ids });
                          router.push(`/fitting?applyLooks=1&_=${Date.now()}`);
                        }}
                      >
                        试穿
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1 px-0.5">
                      {(t.seasons ?? []).map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-[#f1f2f4] px-2 py-0.5 text-[10px] text-[color:var(--muted)]"
                        >
                          {SEASON_LABEL[s] ?? s}
                        </span>
                      ))}
                    </div>
                  </article>
                </li>
              );
              })}
            </ul>
          )}
        </section>
      )}
    </main>

    {ootdActionSheet ? (
      <>
        <div
          className="fixed inset-0 z-40 bg-black/30"
          aria-hidden
          onClick={() => {
            setOotdActionSheet(null);
            setOotdSheetStep("menu");
          }}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ootd-sheet-title"
          className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-hidden rounded-t-3xl border border-[color:var(--border)] bg-white shadow-2xl"
        >
          <div className="max-h-[85vh] overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
            {ootdSheetStep === "menu" ? (
              <>
                <div className="mb-4 flex items-start justify-between gap-3">
                  <h2
                    id="ootd-sheet-title"
                    className="min-w-0 flex-1 text-lg font-semibold text-[var(--foreground)]"
                  >
                    {ootdActionSheet.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setOotdActionSheet(null);
                      setOotdSheetStep("menu");
                    }}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f1f2f4] active:opacity-80"
                    aria-label="关闭"
                  >
                    <SheetCloseIcon />
                  </button>
                </div>

                <button
                  type="button"
                  className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-[#f1f2f4] p-3 text-left active:opacity-90"
                  onClick={() => {
                    setOotdQuickErr(null);
                    setOotdQuickBind({
                      templateId: ootdActionSheet.templateId,
                      name: ootdActionSheet.name,
                      itemIds: ootdActionSheet.itemIds,
                      date: todayEnCa(),
                    });
                  }}
                >
                  <PlusInMintCircleIcon />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[var(--foreground)]">设为 OOTD</p>
                    <p className="mt-0.5 text-xs text-[color:var(--muted)]">选择日期</p>
                  </div>
                </button>

                {ootdSheetDates.length > 0 ? (
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-2xl bg-[#f1f2f4] p-3 text-left active:opacity-90"
                    onClick={() => setOotdSheetStep("dates")}
                  >
                    <CalendarInLavenderCircleIcon />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--foreground)]">查看 OOTD</p>
                      <p className="mt-0.5 text-xs text-[color:var(--muted)]">
                        已保存 {ootdSheetDates.length} 次
                      </p>
                    </div>
                  </button>
                ) : (
                  <div className="rounded-2xl bg-[#f1f2f4] px-3 py-6 text-center">
                    <p className="text-xs text-[color:var(--muted)]">此穿搭尚未保存为 OOTD</p>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="mb-3 flex items-center gap-2">
                  <button
                    type="button"
                    className="rounded-lg px-2 py-1 text-sm font-medium text-[var(--accent-lavender)]"
                    onClick={() => setOotdSheetStep("menu")}
                  >
                    返回
                  </button>
                </div>
                <h3 className="mb-3 text-base font-semibold text-[var(--foreground)]">OOTD 日期</h3>
                <ul className="max-h-[50vh] space-y-2 overflow-y-auto overscroll-contain border-t border-[color:var(--border)] pt-3">
                  {ootdSheetDates.map((iso) => (
                    <li
                      key={iso}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[color:var(--border)] px-3 py-2"
                    >
                      <span className="text-sm text-[var(--foreground)]">{formatOutfitDateCN(iso)}</span>
                      {ootdFitPhotoByDate[iso]?.length ? (
                        <button
                          type="button"
                          className="shrink-0 text-xs font-semibold text-[var(--accent-lavender)]"
                          onClick={() =>
                            setFitPhotoPreview({
                              date: iso,
                              urls: ootdFitPhotoByDate[iso],
                              index: 0,
                            })
                          }
                        >
                          查看上身图
                        </button>
                      ) : (
                        <span className="shrink-0 text-xs text-[color:var(--muted)]">
                          暂未上传当日上身图
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </>
    ) : null}

    {fitPhotoPreview ? (
      <>
        <div
          className="fixed inset-0 z-[70] bg-black/45"
          aria-hidden
          onClick={() => setFitPhotoPreview(null)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="上身图预览"
          className="fixed inset-x-4 top-1/2 z-[71] mx-auto w-full max-w-sm -translate-y-1/2 rounded-3xl bg-white p-4 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--foreground)]">
              {formatOutfitDateCN(fitPhotoPreview.date)}
            </p>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#f1f2f4]"
              onClick={() => setFitPhotoPreview(null)}
              aria-label="关闭上身图预览"
            >
              <SheetCloseIcon />
            </button>
          </div>
          <div className="relative overflow-hidden rounded-2xl bg-[var(--background)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fitPhotoPreview.urls[fitPhotoPreview.index]}
              alt={`${formatOutfitDateCN(fitPhotoPreview.date)} 上身图`}
              className="max-h-[65vh] w-full object-contain"
              onTouchStart={(e) => {
                fitSlideTouchStartRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = fitSlideTouchStartRef.current;
                const endX = e.changedTouches[0]?.clientX ?? null;
                fitSlideTouchStartRef.current = null;
                if (startX == null || endX == null) return;
                const dx = endX - startX;
                if (Math.abs(dx) < 32) return;
                setFitPhotoPreview((prev) => {
                  if (!prev) return prev;
                  if (dx < 0) {
                    return { ...prev, index: Math.min(prev.index + 1, prev.urls.length - 1) };
                  }
                  return { ...prev, index: Math.max(prev.index - 1, 0) };
                });
              }}
            />
            {fitPhotoPreview.urls.length > 1 ? (
              <>
                <button
                  type="button"
                  className="absolute left-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white"
                  onClick={() =>
                    setFitPhotoPreview((prev) =>
                      prev ? { ...prev, index: Math.max(prev.index - 1, 0) } : prev,
                    )
                  }
                  disabled={fitPhotoPreview.index <= 0}
                  aria-label="查看上一张上身图"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white"
                  onClick={() =>
                    setFitPhotoPreview((prev) =>
                      prev
                        ? { ...prev, index: Math.min(prev.index + 1, prev.urls.length - 1) }
                        : prev,
                    )
                  }
                  disabled={fitPhotoPreview.index >= fitPhotoPreview.urls.length - 1}
                  aria-label="查看下一张上身图"
                >
                  ›
                </button>
                <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/35 px-2 py-1">
                  {fitPhotoPreview.urls.map((u, idx) => (
                    <span
                      key={`${u}-${idx}`}
                      className={`h-1.5 w-1.5 rounded-full ${
                        idx === fitPhotoPreview.index ? "bg-white" : "bg-white/45"
                      }`}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </>
    ) : null}

    {ootdQuickBind ? (
      <div className="fixed inset-0 z-[73] flex items-end justify-center bg-black/40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10">
        <div className="w-full max-w-[393px] rounded-t-3xl bg-white p-5 shadow-2xl">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">设为 OOTD</h2>
          <p className="mt-1 text-sm text-[color:var(--muted)]">{ootdQuickBind.name}</p>
          <label className="mt-4 block text-sm">
            <span className="mb-1 block font-medium text-[var(--foreground)]">日期</span>
            <div className="relative w-[98%] min-w-0 max-w-full">
              <div className="flex h-11 items-center rounded-xl border border-[color:var(--border)] bg-white px-3 pr-10 text-sm text-[var(--foreground)]">
                <span className="truncate">{formatOutfitDateCN(ootdQuickBind.date)}</span>
              </div>
              <input
                type="date"
                value={ootdQuickBind.date}
                onChange={(e) =>
                  setOotdQuickBind((prev) => (prev ? { ...prev, date: e.target.value } : prev))
                }
                className="clozy-date-input absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <DateInputCalendarIcon className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[color:var(--muted)]" />
            </div>
          </label>
          {ootdQuickErr ? (
            <p className="mt-3 text-xs text-red-600" role="alert">
              {ootdQuickErr}
            </p>
          ) : null}
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              disabled={ootdQuickBusy}
              onClick={() => setOotdQuickBind(null)}
              className="flex-1 rounded-xl border border-[color:var(--border)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
            >
              取消
            </button>
            <button
              type="button"
              disabled={ootdQuickBusy}
              onClick={() => void handleQuickSetOotd()}
              className="flex-1 rounded-xl bg-[var(--accent-mint)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
            >
              {ootdQuickBusy ? "保存中…" : "确认"}
            </button>
          </div>
        </div>
      </div>
    ) : null}

    {ootdDateEdit ? (
      <div className="fixed inset-0 z-[73] flex items-end justify-center bg-black/40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10">
        <div className="w-full max-w-[393px] rounded-t-3xl bg-white p-5 shadow-2xl">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">更改 OOTD 日期</h2>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            {formatOutfitDateCNWithWeekday(ootdDateEdit.date)}
          </p>
          <label className="mt-4 block text-sm">
            <span className="mb-1 block font-medium text-[var(--foreground)]">日期</span>
            <div className="relative w-[98%] min-w-0 max-w-full">
              <div className="flex h-11 items-center rounded-xl border border-[color:var(--border)] bg-white px-3 pr-10 text-sm text-[var(--foreground)]">
                <span className="truncate">{formatOutfitDateCN(ootdDateEdit.date)}</span>
              </div>
              <input
                type="date"
                value={ootdDateEdit.date}
                onChange={(e) =>
                  setOotdDateEdit((prev) => (prev ? { ...prev, date: e.target.value } : prev))
                }
                className="clozy-date-input absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <DateInputCalendarIcon className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[color:var(--muted)]" />
            </div>
          </label>
          {ootdDateEditErr ? (
            <p className="mt-3 text-xs text-red-600" role="alert">
              {ootdDateEditErr}
            </p>
          ) : null}
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              disabled={ootdDateEditBusy}
              onClick={() => {
                setOotdDateEdit(null);
                setOotdDateEditErr(null);
              }}
              className="flex-1 rounded-xl border border-[color:var(--border)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
            >
              取消
            </button>
            <button
              type="button"
              disabled={ootdDateEditBusy}
              onClick={() => void handleSaveOotdDateEdit()}
              className="flex-1 rounded-xl bg-[var(--accent-mint)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
            >
              {ootdDateEditBusy ? "保存中…" : "确认"}
            </button>
          </div>
        </div>
      </div>
    ) : null}

    {emptyOotdDateEdit ? (
      <div className="fixed inset-0 z-[73] flex items-end justify-center bg-black/40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10">
        <div className="w-full max-w-[393px] rounded-t-3xl bg-white p-5 shadow-2xl">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">更改 OOTD 日期</h2>
          <p className="mt-1 text-sm text-[color:var(--muted)]">
            {formatOutfitDateCNWithWeekday(emptyOotdDateEdit)}
          </p>
          <label className="mt-4 block text-sm">
            <span className="mb-1 block font-medium text-[var(--foreground)]">日期</span>
            <div className="relative w-[98%] min-w-0 max-w-full">
              <div className="flex h-11 items-center rounded-xl border border-[color:var(--border)] bg-white px-3 pr-10 text-sm text-[var(--foreground)]">
                <span className="truncate">{formatOutfitDateCN(emptyOotdDateEdit)}</span>
              </div>
              <input
                type="date"
                value={emptyOotdDateEdit}
                onChange={(e) => setEmptyOotdDateEdit(e.target.value)}
                className="clozy-date-input absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <DateInputCalendarIcon className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[color:var(--muted)]" />
            </div>
          </label>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={() => setEmptyOotdDateEdit(null)}
              className="flex-1 rounded-xl border border-[color:var(--border)] py-3 text-sm font-semibold text-[var(--foreground)]"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSaveEmptyOotdDateEdit}
              className="flex-1 rounded-xl bg-[var(--accent-mint)] py-3 text-sm font-semibold text-[var(--foreground)]"
            >
              确认
            </button>
          </div>
        </div>
      </div>
    ) : null}

    {templateImagePreview ? (
      <>
        <div
          className="fixed inset-0 z-[70] bg-black/45"
          aria-hidden
          onClick={() => setTemplateImagePreview(null)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="模板图预览"
          className="fixed inset-x-4 top-1/2 z-[71] mx-auto w-full max-w-sm -translate-y-1/2 rounded-3xl bg-white p-4 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">
              {templateImagePreview.name}
            </p>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#f1f2f4]"
              onClick={() => setTemplateImagePreview(null)}
              aria-label="关闭模板图预览"
            >
              <SheetCloseIcon />
            </button>
          </div>
          <div className="overflow-hidden rounded-2xl bg-[var(--background)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={templateImagePreview.url}
              alt={`${templateImagePreview.name} 模板图`}
              className="max-h-[70vh] w-full object-contain"
            />
          </div>
          <div className="mt-3">
            <p className="mb-1 text-xs font-medium text-[color:var(--muted)]">包含单品</p>
            <ul className="space-y-1">
              {templateImagePreview.itemNames.map((n, idx) => (
                <li key={`${n}-${idx}`} className="flex items-start gap-1.5 text-sm text-[var(--foreground)]">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-mint)]" />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </>
    ) : null}

    {templateEdit ? (
      <div className="fixed inset-0 z-[72] flex items-end justify-center bg-black/40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-10">
        <div className="w-full max-w-[393px] rounded-t-3xl bg-white p-5 shadow-2xl">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">编辑穿搭模板</h2>
          <label className="mt-4 block text-sm">
            <span className="mb-1 block font-medium text-[var(--foreground)]">名称</span>
            <input
              value={templateEdit.name}
              onChange={(e) =>
                setTemplateEdit((prev) =>
                  prev ? { ...prev, name: e.target.value } : prev,
                )
              }
              placeholder="请输入穿搭名称"
              className="w-full rounded-xl border border-[color:var(--border)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]/30"
            />
          </label>
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium text-[var(--foreground)]">季节（可多选）</p>
            <div className="flex flex-wrap gap-2">
              {TEMPLATE_EDIT_SEASON_OPTIONS.map((s) => {
                const active = templateEdit.seasons.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      setTemplateEdit((prev) =>
                        prev ? { ...prev, seasons: toggleTemplateSeason(prev.seasons, s) } : prev,
                      )
                    }
                    className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                      active
                        ? "bg-[var(--accent-lavender)] text-[var(--foreground)]"
                        : "border border-[color:var(--border)] text-[color:var(--muted)]"
                    }`}
                  >
                    {SEASON_LABEL[s] ?? s}
                  </button>
                );
              })}
            </div>
          </div>
          {templateEditErr ? (
            <p className="mt-3 text-xs text-red-600" role="alert">
              {templateEditErr}
            </p>
          ) : null}
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              disabled={templateEditBusy}
              onClick={() => {
                setTemplateEdit(null);
                setTemplateEditErr(null);
              }}
              className="flex-1 rounded-xl border border-[color:var(--border)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
            >
              取消
            </button>
            <button
              type="button"
              disabled={templateEditBusy}
              onClick={() => void handleSaveTemplateEdit()}
              className="flex-1 rounded-xl bg-[var(--accent-mint)] py-3 text-sm font-semibold text-[var(--foreground)] disabled:opacity-40"
            >
              {templateEditBusy ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
      </div>
    ) : null}

    </>
  );
}
