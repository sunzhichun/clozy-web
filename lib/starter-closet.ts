import { itemIdsSignature } from "@/lib/outfits";

type SupabaseLikeClient = {
  from: (table: string) => {
    select: (columns: string, options?: { count?: "exact"; head?: boolean }) => any;
    insert: (values: Record<string, unknown>[] | Record<string, unknown>) => any;
    upsert: (
      values: Record<string, unknown>[] | Record<string, unknown>,
      options?: { onConflict?: string },
    ) => any;
  };
};

/**
 * Seed starter wardrobe and one starter template for new users.
 * Runs only when user has no non-deleted clothing items.
 */
export async function ensureStarterCloset(
  supabase: SupabaseLikeClient,
  userId: string,
): Promise<void> {
  const { count, error: countErr } = await supabase
    .from("clothing_items")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("deleted_at", null);

  if (countErr || (count ?? 0) > 0) return;

  const starterItems: Record<string, unknown>[] = [
    {
      user_id: userId,
      name: "粉毛衣",
      category: "Tops",
      sub_category: "",
      seasons: ["Spring", "Autumn", "Winter"],
      color: "红",
      wearing_count: 1,
      image_url: "/starter/1.png",
    },
    {
      user_id: userId,
      name: "香蕉牛仔裤",
      category: "Bottoms",
      sub_category: "",
      seasons: ["All"],
      color: "蓝",
      wearing_count: 1,
      image_url: "/starter/2.png",
    },
    {
      user_id: userId,
      name: "勃肯鞋",
      category: "Shoes",
      sub_category: "",
      seasons: ["Spring", "Autumn"],
      color: "咖",
      wearing_count: 1,
      image_url: "/starter/3.png",
    },
    {
      user_id: userId,
      name: "可颂包",
      category: "others",
      sub_category: "",
      seasons: ["All"],
      color: "黑",
      wearing_count: 1,
      image_url: "/starter/5.png",
    },
  ];

  const { data: inserted, error: insertErr } = await supabase
    .from("clothing_items")
    .insert(starterItems)
    .select("id,name");

  if (insertErr || !inserted || inserted.length === 0) return;

  const itemIds = inserted.map((x: { id: string }) => x.id);
  const signature = itemIdsSignature(itemIds);

  const { data: templateData, error: templateErr } = await supabase
    .from("outfit_templates")
    .insert({
      user_id: userId,
      name: "Look 1",
      seasons: ["Spring", "Autumn"],
      item_ids: itemIds,
      items_signature: signature,
      snapshot_url: "/starter/look1.png",
    })
    .select("id")
    .single();

  if (templateErr || !templateData?.id) return;

  await supabase.from("outfits").upsert(
    {
      user_id: userId,
      outfit_date: "2026-04-16",
      item_ids: itemIds,
      template_id: templateData.id,
      fit_photo_url: "/starter/4.jpg",
      fit_photo_urls: ["/starter/4.jpg"],
    },
    { onConflict: "user_id,outfit_date" },
  );
}

