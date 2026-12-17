"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  Power,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  createDesignAction,
  deleteDesignImageAction,
  toggleDesignStatusAction,
  updateDesignAction,
  type DesignActionResult,
} from "@/app/admin/designs/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { AdminDesignsData, SareeDesignRecord } from "@/lib/admin/designs";

interface DraftDesign {
  id?: string;
  designCode: string;
  sareeName: string;
  defaultCombinationId: string;
  borderDesign: string;
  palluDesign: string;
  threadDetails: string;
  weavingInstructions: string;
  productionNotes: string;
  isActive: boolean;
}

const initialActionState: DesignActionResult = { ok: false };

function suggestNextDesignCode(designs: SareeDesignRecord[]): string {
  return `DSN-${String(designs.length + 1).padStart(3, "0")}`;
}

export function DesignsLibraryClient({ data }: { data: AdminDesignsData }) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");
  const [modalMode, setModalMode] = React.useState<"create" | "edit" | null>(
    null
  );
  const [previewItem, setPreviewItem] =
    React.useState<SareeDesignRecord | null>(null);
  const [feedback, setFeedback] = React.useState<DesignActionResult | null>(
    null
  );
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  const [draft, setDraft] = React.useState<DraftDesign>({
    designCode: suggestNextDesignCode(data.designs),
    sareeName: "",
    defaultCombinationId: data.combinations[0]?.id ?? "",
    borderDesign: "",
    palluDesign: "",
    threadDetails: "",
    weavingInstructions: "",
    productionNotes: "",
    isActive: true,
  });

  const [createState, createFormAction, createPending] = React.useActionState(
    async (prev: DesignActionResult, formData: FormData) => {
      const res = await createDesignAction(prev, formData);
      if (res.ok) {
        setModalMode(null);
        setFeedback(res);
      }
      return res;
    },
    initialActionState
  );

  const [updateState, updateFormAction, updatePending] = React.useActionState(
    async (prev: DesignActionResult, formData: FormData) => {
      const res = await updateDesignAction(prev, formData);
      if (res.ok) {
        setModalMode(null);
        setFeedback(res);
      }
      return res;
    },
    initialActionState
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.designs.filter((d) => {
      if (statusFilter === "ACTIVE" && !d.isActive) return false;
      if (statusFilter === "INACTIVE" && d.isActive) return false;
      if (!q) return true;
      return (
        d.designCode.toLowerCase().includes(q) ||
        d.sareeName.toLowerCase().includes(q) ||
        (d.borderDesign ?? "").toLowerCase().includes(q) ||
        (d.palluDesign ?? "").toLowerCase().includes(q) ||
        (d.defaultCombination?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.designs, search, statusFilter]);

  const activeCount = data.designs.filter((d) => d.isActive).length;
  const inactiveCount = data.designs.length - activeCount;

  function openCreateModal() {
    setDraft({
      designCode: suggestNextDesignCode(data.designs),
      sareeName: "",
      defaultCombinationId: data.combinations[0]?.id ?? "",
      borderDesign: "",
      palluDesign: "",
      threadDetails: "",
      weavingInstructions: "",
      productionNotes: "",
      isActive: true,
    });
    setModalMode("create");
  }

  function openEditModal(design: SareeDesignRecord) {
    setDraft({
      id: design.id,
      designCode: design.designCode,
      sareeName: design.sareeName,
      defaultCombinationId: design.defaultCombinationId ?? "",
      borderDesign: design.borderDesign ?? "",
      palluDesign: design.palluDesign ?? "",
      threadDetails: design.threadDetails ?? "",
      weavingInstructions: design.weavingInstructions,
      productionNotes: design.productionNotes ?? "",
      isActive: design.isActive,
    });
    setModalMode("edit");
  }

  async function handleToggleStatus(design: SareeDesignRecord) {
    setFeedback(null);
    setTogglingId(design.id);
    try {
      const res = await toggleDesignStatusAction(design.id, !design.isActive);
      setFeedback(res);
    } finally {
      setTogglingId(null);
    }
  }

  async function handleRemoveImage(imageId: string, storagePath: string) {
    setFeedback(null);
    const res = await deleteDesignImageAction(imageId, storagePath);
    setFeedback(res);
    if (res.ok && previewItem) {
      setPreviewItem({
        ...previewItem,
        referenceImages: previewItem.referenceImages.filter(
          (img) => img.id !== imageId
        ),
      });
    }
  }

  const activeError =
    modalMode === "create"
      ? createState.error
      : modalMode === "edit"
      ? updateState.error
      : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Reusable Weaving Catalogue
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Saree Design Management
          </h1>
        </div>
        <Button variant="primary" size="md" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Add Saree Design
        </Button>
      </div>

      {feedback?.message || feedback?.error ? (
        <div
          className={`rounded-2xl border p-3.5 text-xs sm:text-sm flex items-center gap-2 ${
            feedback.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message ?? feedback.error}</span>
        </div>
      ) : null}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total Designs"
          value={data.designs.length}
          hint="Saved reusable templates"
          icon={Sparkles}
          tone="maroon"
        />
        <StatCard
          label="Active Designs"
          value={activeCount}
          hint="Available for queues"
          tone="emerald"
        />
        <StatCard
          label="Inactive Designs"
          value={inactiveCount}
          hint="Archived from new assignments"
          tone="amber"
        />
      </section>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-gold-700 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by design ref, saree name, border, pallu..."
            className="w-full rounded-xl border border-gold-500/45 bg-white pl-10 pr-4 py-2.5 text-sm text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20"
          />
        </div>
        <select
          aria-label="Filter designs by active status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
          }
          className="rounded-xl border border-gold-500/45 bg-white px-3.5 py-2.5 text-sm text-charcoal-900"
        >
          <option value="ALL">All Designs</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 px-6 text-center space-y-3">
            <Sparkles className="h-10 w-10 text-gold-600 mx-auto" />
            <h2 className="font-display text-lg font-bold text-maroon-900">
              {data.designs.length === 0
                ? "No Saree Designs Added Yet"
                : "No Designs Match Your Filter"}
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600 max-w-md mx-auto">
              Save saree design specifications (border, pallu, thread details,
              reference photos, and default colour combinations) to reuse across
              all 11 power looms.
            </p>
            {data.designs.length === 0 ? (
              <Button variant="primary" size="md" onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Create First Design
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((design) => (
            <Card key={design.id} className="flex flex-col">
              <CardHeader>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg bg-maroon-100 text-maroon-900">
                      {design.designCode}
                    </span>
                    <StatusBadge
                      status={design.isActive ? "ACTIVE" : "INACTIVE"}
                    />
                  </div>
                  <CardTitle className="mt-1 truncate">
                    {design.sareeName}
                  </CardTitle>
                  {design.defaultCombination ? (
                    <CardDescription className="flex items-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="h-3 w-3 rounded-sm border border-black/20"
                          style={{
                            backgroundColor:
                              design.defaultCombination.bodyColourHex,
                          }}
                        />
                        <span
                          className="h-3 w-3 rounded-sm border border-black/20"
                          style={{
                            backgroundColor:
                              design.defaultCombination.borderColourHex,
                          }}
                        />
                        <span
                          className="h-3 w-3 rounded-sm border border-black/20"
                          style={{
                            backgroundColor:
                              design.defaultCombination.palluColourHex,
                          }}
                        />
                      </span>
                      <span>
                        {design.defaultCombination.combinationCode} &bull;{" "}
                        {design.defaultCombination.name}
                      </span>
                    </CardDescription>
                  ) : null}
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-3 text-xs sm:text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-2.5">
                    <p className="font-semibold text-gold-700 uppercase text-[10px]">
                      Border Design
                    </p>
                    <p className="text-charcoal-900 mt-0.5">
                      {design.borderDesign ?? "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-2.5">
                    <p className="font-semibold text-gold-700 uppercase text-[10px]">
                      Pallu Design
                    </p>
                    <p className="text-charcoal-900 mt-0.5">
                      {design.palluDesign ?? "—"}
                    </p>
                  </div>
                </div>

                {design.threadDetails ? (
                  <p className="text-xs text-charcoal-600">
                    <strong>Threads:</strong> {design.threadDetails}
                  </p>
                ) : null}

                {design.referenceImages.length > 0 ? (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {design.referenceImages.map((img) =>
                      img.signedUrl ? (
                        <div
                          key={img.id}
                          className="relative h-14 w-14 shrink-0 rounded-lg overflow-hidden border border-gold-500/40 bg-ivory-200"
                        >
                          <Image
                            src={img.signedUrl}
                            alt={img.caption ?? design.sareeName}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                      ) : null
                    )}
                  </div>
                ) : null}

                <p className="text-xs text-charcoal-600 line-clamp-2">
                  <strong>Instructions:</strong> {design.weavingInstructions}
                </p>
              </CardContent>

              <CardFooter className="flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewItem(design)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(design)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant={design.isActive ? "danger" : "success"}
                    size="sm"
                    disabled={togglingId === design.id}
                    title={design.isActive ? "Deactivate" : "Activate"}
                    onClick={() => handleToggleStatus(design)}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <Link href={`/admin/assignments?designId=${design.id}`}>
                  <Button variant="gold" size="sm">
                    <Send className="h-3.5 w-3.5" />
                    Assign Design
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode ? (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden my-8">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <h2 className="font-display text-lg font-bold">
                {modalMode === "create"
                  ? "Create Saree Design"
                  : `Edit ${draft.designCode}`}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              action={
                modalMode === "create" ? createFormAction : updateFormAction
              }
              className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto"
            >
              {modalMode === "edit" && draft.id ? (
                <input type="hidden" name="id" value={draft.id} />
              ) : null}

              {activeError ? (
                <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  {activeError}
                </p>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  name="designCode"
                  label="Design Reference No."
                  value={draft.designCode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      designCode: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="DSN-001"
                  required
                />
                <div className="sm:col-span-2">
                  <Input
                    name="sareeName"
                    label="Saree Name"
                    value={draft.sareeName}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, sareeName: e.target.value }))
                    }
                    placeholder="e.g. Kanchipuram Royal Zari Temple"
                    required
                  />
                </div>
              </div>

              <Select
                name="defaultCombinationId"
                label="Default Colour Combination"
                value={draft.defaultCombinationId}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    defaultCombinationId: e.target.value,
                  }))
                }
              >
                <option value="">None (Choose per assignment)</option>
                {data.combinations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.combinationCode} – {c.name}
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  name="borderDesign"
                  label="Border Design"
                  value={draft.borderDesign}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, borderDesign: e.target.value }))
                  }
                  placeholder="e.g. Temple Korvai 4-inch gold border"
                />
                <Input
                  name="palluDesign"
                  label="Pallu Design"
                  value={draft.palluDesign}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, palluDesign: e.target.value }))
                  }
                  placeholder="e.g. Grand Peacock Zari Pallu"
                />
              </div>

              <Input
                name="threadDetails"
                label="Thread Details"
                value={draft.threadDetails}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, threadDetails: e.target.value }))
                }
                placeholder="e.g. 2-ply mulberry warp, pure tested zari weft"
              />

              <Textarea
                name="weavingInstructions"
                label="Weaving Instructions"
                value={draft.weavingInstructions}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    weavingInstructions: e.target.value,
                  }))
                }
                placeholder="Detailed loom picks, shuttle order, and motif repeat instructions..."
                required
              />

              <Textarea
                name="productionNotes"
                label="Production Notes (Optional)"
                value={draft.productionNotes}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, productionNotes: e.target.value }))
                }
                placeholder="Quality checks or special handling..."
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wide text-maroon-900">
                  Reference Photographs (Multiple Allowed)
                </label>
                <input
                  type="file"
                  name="referenceImages"
                  multiple
                  accept="image/*"
                  className="block w-full text-xs text-charcoal-700 file:mr-3 file:rounded-lg file:border file:border-gold-500/50 file:bg-ivory-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-maroon-900 hover:file:bg-ivory-200"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-charcoal-700 pt-1">
                <input
                  type="checkbox"
                  name="isActive"
                  checked={draft.isActive}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="rounded border-gold-500"
                />
                Design is Active and available for new worker assignments
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-ivory-300">
                <Button
                  variant="secondary"
                  onClick={() => setModalMode(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={createPending || updatePending}
                >
                  {createPending || updatePending
                    ? "Saving..."
                    : modalMode === "create"
                    ? "Save Design"
                    : "Update Design"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Preview Modal */}
      {previewItem ? (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden my-8">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <div>
                <p className="text-[11px] font-mono uppercase text-gold-400">
                  {previewItem.designCode}
                </p>
                <h2 className="font-display text-lg font-bold">
                  {previewItem.sareeName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3">
                  <p className="text-xs font-semibold text-gold-700">
                    Border Design
                  </p>
                  <p className="mt-1">{previewItem.borderDesign ?? "—"}</p>
                </div>
                <div className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3">
                  <p className="text-xs font-semibold text-gold-700">
                    Pallu Design
                  </p>
                  <p className="mt-1">{previewItem.palluDesign ?? "—"}</p>
                </div>
              </div>

              {previewItem.threadDetails ? (
                <div className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3">
                  <p className="text-xs font-semibold text-gold-700">
                    Thread Details
                  </p>
                  <p className="mt-1">{previewItem.threadDetails}</p>
                </div>
              ) : null}

              <div className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3">
                <p className="text-xs font-semibold text-gold-700">
                  Weaving Instructions
                </p>
                <p className="mt-1 whitespace-pre-line">
                  {previewItem.weavingInstructions}
                </p>
              </div>

              {previewItem.referenceImages.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gold-700">
                    Design Reference Photographs
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {previewItem.referenceImages.map((img) => (
                      <div
                        key={img.id}
                        className="relative aspect-square rounded-xl overflow-hidden border border-gold-500/40 bg-ivory-200"
                      >
                        {img.signedUrl ? (
                          <Image
                            src={img.signedUrl}
                            alt={img.caption ?? previewItem.sareeName}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveImage(img.id, img.storagePath)
                          }
                          title="Delete image"
                          className="absolute top-1.5 right-1.5 rounded-lg bg-red-700/90 text-white p-1 hover:bg-red-800 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
