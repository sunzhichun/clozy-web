/** Stable signature for outfit_templates.items_signature (order-independent). */
export function itemIdsSignature(itemIds: string[]): string {
  const uniq = [...new Set(itemIds.filter(Boolean))].sort();
  return uniq.join("|");
}
