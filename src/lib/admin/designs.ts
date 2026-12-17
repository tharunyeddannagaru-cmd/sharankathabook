import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { ReferenceImageRecord } from "@/lib/admin/combinations";

export interface DesignCombinationOption {
  id: string;
  combinationCode: string;
  name: string;
  bodyColourHex: string;
  borderColourHex: string;
  palluColourHex: string;
}

export interface SareeDesignRecord {
  id: string;
  designCode: string;
  sareeName: string;
  defaultCombinationId: string | null;
  defaultCombination: DesignCombinationOption | null;
  borderDesign: string | null;
  palluDesign: string | null;
  threadDetails: string | null;
  weavingInstructions: string;
  productionNotes: string | null;
  isActive: boolean;
  referenceImages: ReferenceImageRecord[];
  createdAt: string;
}

export interface AdminDesignsData {
  configured: boolean;
  designs: SareeDesignRecord[];
  combinations: DesignCombinationOption[];
}

export async function getAdminDesigns(): Promise<AdminDesignsData> {
  const configured = isSupabaseServerConfigured();
  if (!configured) {
    return { configured: false, designs: [], combinations: [] };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, designs: [], combinations: [] };
  }

  const [designsRes, combinationsRes, imagesRes] = await Promise.all([
    supabase
      .from("saree_designs")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("colour_combinations")
      .select(
        "id, combination_code, name, body_colour_hex, border_colour_hex, pallu_colour_hex"
      )
      .order("combination_code", { ascending: true }),
    supabase
      .from("saree_reference_images")
      .select("id, design_id, storage_path, caption, sort_order")
      .not("design_id", "is", null)
      .order("sort_order", { ascending: true }),
  ]);

  const combinations: DesignCombinationOption[] = (
    combinationsRes.data ?? []
  ).map((c) => ({
    id: String(c.id),
    combinationCode: String(c.combination_code),
    name: String(c.name),
    bodyColourHex: String(c.body_colour_hex),
    borderColourHex: String(c.border_colour_hex),
    palluColourHex: String(c.pallu_colour_hex),
  }));

  const combById = new Map(combinations.map((c) => [c.id, c]));

  const adminClient = createAdminSupabaseClient();
  const storageClient = adminClient ?? supabase;
  const imagesByDesign = new Map<string, ReferenceImageRecord[]>();

  for (const img of imagesRes.data ?? []) {
    const designId = String(img.design_id);
    const path = String(img.storage_path);
    const { data: signedData } = await storageClient.storage
      .from("reference-images")
      .createSignedUrl(path, 3600);

    const list = imagesByDesign.get(designId) ?? [];
    list.push({
      id: String(img.id),
      storagePath: path,
      signedUrl: signedData?.signedUrl ?? null,
      caption: img.caption ? String(img.caption) : null,
      sortOrder: Number(img.sort_order ?? 0),
    });
    imagesByDesign.set(designId, list);
  }

  if (designsRes.error) {
    return { configured: true, designs: [], combinations };
  }

  const designs: SareeDesignRecord[] = (designsRes.data ?? []).map((row) => {
    const id = String(row.id);
    const defaultCombinationId = row.default_combination_id
      ? String(row.default_combination_id)
      : null;

    return {
      id,
      designCode: String(row.design_code),
      sareeName: String(row.saree_name),
      defaultCombinationId,
      defaultCombination: defaultCombinationId
        ? combById.get(defaultCombinationId) ?? null
        : null,
      borderDesign: row.border_design ? String(row.border_design) : null,
      palluDesign: row.pallu_design ? String(row.pallu_design) : null,
      threadDetails: row.thread_details ? String(row.thread_details) : null,
      weavingInstructions: String(row.weaving_instructions ?? ""),
      productionNotes: row.production_notes
        ? String(row.production_notes)
        : null,
      isActive: Boolean(row.is_active),
      referenceImages: imagesByDesign.get(id) ?? [],
      createdAt: String(row.created_at),
    };
  });

  return {
    configured: true,
    designs,
    combinations,
  };
}
