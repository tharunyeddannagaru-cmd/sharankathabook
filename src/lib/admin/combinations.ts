import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { AdditionalThreadColour } from "@/types/domain";

export interface ReferenceImageRecord {
  id: string;
  storagePath: string;
  signedUrl: string | null;
  caption: string | null;
  sortOrder: number;
}

export interface ColourCombinationRecord {
  id: string;
  combinationCode: string;
  name: string;
  bodyColourName: string;
  bodyColourHex: string;
  borderColourName: string;
  borderColourHex: string;
  palluColourName: string;
  palluColourHex: string;
  additionalThreads: AdditionalThreadColour[];
  weavingInstructions: string;
  productionNotes: string | null;
  referenceImages: ReferenceImageRecord[];
  usageCount: number;
  createdAt: string;
}

export interface AdminCombinationsData {
  configured: boolean;
  combinations: ColourCombinationRecord[];
}

function parseAdditionalThreads(raw: unknown): AdditionalThreadColour[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { name: string; hex: string; notes?: string } =>
        Boolean(item) &&
        typeof item === "object" &&
        "name" in item &&
        "hex" in item
    )
    .map((item) => ({
      name: String(item.name),
      hex: String(item.hex),
      notes: item.notes ? String(item.notes) : undefined,
    }));
}

export async function getAdminCombinations(): Promise<AdminCombinationsData> {
  const configured = isSupabaseServerConfigured();
  if (!configured) {
    return { configured: false, combinations: [] };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, combinations: [] };
  }

  const [combRes, imagesRes, designsRes, assignmentsRes] = await Promise.all([
    supabase
      .from("colour_combinations")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("saree_reference_images")
      .select("id, combination_id, storage_path, caption, sort_order")
      .not("combination_id", "is", null)
      .order("sort_order", { ascending: true }),
    supabase
      .from("saree_designs")
      .select("default_combination_id")
      .not("default_combination_id", "is", null),
    supabase.from("assignments").select("combination_id"),
  ]);

  if (combRes.error) {
    return { configured: true, combinations: [] };
  }

  const usageMap = new Map<string, number>();
  for (const row of designsRes.data ?? []) {
    const cid = row.default_combination_id
      ? String(row.default_combination_id)
      : null;
    if (cid) usageMap.set(cid, (usageMap.get(cid) ?? 0) + 1);
  }
  for (const row of assignmentsRes.data ?? []) {
    const cid = row.combination_id ? String(row.combination_id) : null;
    if (cid) usageMap.set(cid, (usageMap.get(cid) ?? 0) + 1);
  }

  const adminClient = createAdminSupabaseClient();
  const storageClient = adminClient ?? supabase;

  const imagesByComb = new Map<string, ReferenceImageRecord[]>();
  const rawImages = imagesRes.data ?? [];

  for (const img of rawImages) {
    const combId = String(img.combination_id);
    const path = String(img.storage_path);
    const { data: signedData } = await storageClient.storage
      .from("reference-images")
      .createSignedUrl(path, 3600);

    const list = imagesByComb.get(combId) ?? [];
    list.push({
      id: String(img.id),
      storagePath: path,
      signedUrl: signedData?.signedUrl ?? null,
      caption: img.caption ? String(img.caption) : null,
      sortOrder: Number(img.sort_order ?? 0),
    });
    imagesByComb.set(combId, list);
  }

  const combinations: ColourCombinationRecord[] = (combRes.data ?? []).map(
    (row) => {
      const id = String(row.id);
      return {
        id,
        combinationCode: String(row.combination_code),
        name: String(row.name),
        bodyColourName: String(row.body_colour_name),
        bodyColourHex: String(row.body_colour_hex),
        borderColourName: String(row.border_colour_name),
        borderColourHex: String(row.border_colour_hex),
        palluColourName: String(row.pallu_colour_name),
        palluColourHex: String(row.pallu_colour_hex),
        additionalThreads: parseAdditionalThreads(row.additional_threads),
        weavingInstructions: String(row.weaving_instructions ?? ""),
        productionNotes: row.production_notes
          ? String(row.production_notes)
          : null,
        referenceImages: imagesByComb.get(id) ?? [],
        usageCount: usageMap.get(id) ?? 0,
        createdAt: String(row.created_at),
      };
    }
  );

  return {
    configured: true,
    combinations,
  };
}
