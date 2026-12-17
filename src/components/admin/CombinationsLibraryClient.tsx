"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  ImagePlus,
  Layers,
  Palette,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  createCombinationAction,
  deleteCombinationAction,
  deleteCombinationImageAction,
  updateCombinationAction,
  type CombinationActionResult,
} from "@/app/admin/combinations/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { ColourSwatchStrip } from "@/components/ui/ColourSwatch";
import { Input, Textarea } from "@/components/ui/FormFields";
import { StatCard } from "@/components/ui/StatCard";
import type {
  AdminCombinationsData,
  ColourCombinationRecord,
} from "@/lib/admin/combinations";
import type { AdditionalThreadColour } from "@/types/domain";

interface DraftCombination {
  id?: string;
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
  productionNotes: string;
}

const initialActionState: CombinationActionResult = { ok: false };

function suggestNextCode(existing: ColourCombinationRecord[]): string {
  const nextNum = existing.length + 1;
  return `COMB-${String(nextNum).padStart(3, "0")}`;
}

function ColorInputPair({
  nameLabel,
  hexFieldName,
  colourFieldName,
  colourName,
  hexValue,
  onNameChange,
  onHexChange,
}: {
  nameLabel: string;
  hexFieldName: string;
  colourFieldName: string;
  colourName: string;
  hexValue: string;
  onNameChange: (val: string) => void;
  onHexChange: (val: string) => void;
}) {
  const safePickerHex = /^#[0-9A-Fa-f]{6}$/.test(hexValue)
    ? hexValue
    : "#6B0F1A";

  return (
    <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-3 space-y-2">
      <p className="text-xs font-bold uppercase tracking-wide text-maroon-900">
        {nameLabel}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-center">
        <input
          name={colourFieldName}
          value={colourName}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="e.g. Royal Maroon"
          required
          className="w-full rounded-lg border border-gold-500/40 bg-white px-3 py-1.5 text-sm text-charcoal-900"
        />
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label={`${nameLabel} colour picker`}
            value={safePickerHex}
            onChange={(e) => onHexChange(e.target.value.toUpperCase())}
            className="h-9 w-11 rounded-lg border border-gold-500/50 bg-white p-0.5 cursor-pointer"
          />
          <input
            name={hexFieldName}
            value={hexValue}
            onChange={(e) => onHexChange(e.target.value.toUpperCase())}
            placeholder="#6B0F1A"
            pattern="^#[0-9A-Fa-f]{6}$"
            required
            className="w-24 rounded-lg border border-gold-500/40 bg-white px-2.5 py-1.5 font-mono text-xs text-charcoal-900 uppercase"
          />
        </div>
      </div>
    </div>
  );
}

export function CombinationsLibraryClient({
  data,
}: {
  data: AdminCombinationsData;
}) {
  const [search, setSearch] = React.useState("");
  const [modalMode, setModalMode] = React.useState<"create" | "edit" | null>(
    null
  );
  const [previewItem, setPreviewItem] =
    React.useState<ColourCombinationRecord | null>(null);
  const [draft, setDraft] = React.useState<DraftCombination>({
    combinationCode: suggestNextCode(data.combinations),
    name: "",
    bodyColourName: "Deep Royal Maroon",
    bodyColourHex: "#6B0F1A",
    borderColourName: "Antique Gold",
    borderColourHex: "#C69749",
    palluColourName: "Maroon & Gold",
    palluColourHex: "#4A0810",
    additionalThreads: [],
    weavingInstructions: "",
    productionNotes: "",
  });
  const [feedback, setFeedback] =
    React.useState<CombinationActionResult | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const [createState, createFormAction, createPending] = React.useActionState(
    async (prev: CombinationActionResult, formData: FormData) => {
      const res = await createCombinationAction(prev, formData);
      if (res.ok) {
        setModalMode(null);
        setFeedback(res);
      }
      return res;
    },
    initialActionState
  );

  const [updateState, updateFormAction, updatePending] = React.useActionState(
    async (prev: CombinationActionResult, formData: FormData) => {
      const res = await updateCombinationAction(prev, formData);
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
    if (!q) return data.combinations;
    return data.combinations.filter(
      (c) =>
        c.combinationCode.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.bodyColourName.toLowerCase().includes(q) ||
        c.borderColourName.toLowerCase().includes(q) ||
        c.palluColourName.toLowerCase().includes(q) ||
        c.bodyColourHex.toLowerCase().includes(q) ||
        c.borderColourHex.toLowerCase().includes(q) ||
        c.palluColourHex.toLowerCase().includes(q)
    );
  }, [data.combinations, search]);

  function openCreateModal() {
    setDraft({
      combinationCode: suggestNextCode(data.combinations),
      name: "",
      bodyColourName: "Deep Royal Maroon",
      bodyColourHex: "#6B0F1A",
      borderColourName: "Antique Gold",
      borderColourHex: "#C69749",
      palluColourName: "Maroon & Gold",
      palluColourHex: "#4A0810",
      additionalThreads: [],
      weavingInstructions: "",
      productionNotes: "",
    });
    setModalMode("create");
  }

  function openEditModal(item: ColourCombinationRecord) {
    setDraft({
      id: item.id,
      combinationCode: item.combinationCode,
      name: item.name,
      bodyColourName: item.bodyColourName,
      bodyColourHex: item.bodyColourHex,
      borderColourName: item.borderColourName,
      borderColourHex: item.borderColourHex,
      palluColourName: item.palluColourName,
      palluColourHex: item.palluColourHex,
      additionalThreads: [...item.additionalThreads],
      weavingInstructions: item.weavingInstructions,
      productionNotes: item.productionNotes ?? "",
    });
    setModalMode("edit");
  }

  function openDuplicateModal(item: ColourCombinationRecord) {
    setDraft({
      combinationCode: suggestNextCode(data.combinations),
      name: `${item.name} (Copy)`,
      bodyColourName: item.bodyColourName,
      bodyColourHex: item.bodyColourHex,
      borderColourName: item.borderColourName,
      borderColourHex: item.borderColourHex,
      palluColourName: item.palluColourName,
      palluColourHex: item.palluColourHex,
      additionalThreads: [...item.additionalThreads],
      weavingInstructions: item.weavingInstructions,
      productionNotes: item.productionNotes ?? "",
    });
    setModalMode("create");
  }

  function addExtraThread() {
    setDraft((prev) => ({
      ...prev,
      additionalThreads: [
        ...prev.additionalThreads,
        { name: "Champagne Zari", hex: "#E8D5A7", notes: "" },
      ],
    }));
  }

  function updateExtraThread(
    index: number,
    patch: Partial<AdditionalThreadColour>
  ) {
    setDraft((prev) => ({
      ...prev,
      additionalThreads: prev.additionalThreads.map((t, idx) =>
        idx === index ? { ...t, ...patch } : t
      ),
    }));
  }

  function removeExtraThread(index: number) {
    setDraft((prev) => ({
      ...prev,
      additionalThreads: prev.additionalThreads.filter((_, idx) => idx !== index),
    }));
  }

  async function handleDelete(item: ColourCombinationRecord) {
    setFeedback(null);
    setDeletingId(item.id);
    try {
      const res = await deleteCombinationAction(item.id);
      setFeedback(res);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleRemoveImage(imageId: string, storagePath: string) {
    setFeedback(null);
    const res = await deleteCombinationImageAction(imageId, storagePath);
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
            Visual Textile Colour Registry
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Colour Combination Library
          </h1>
        </div>
        <Button variant="primary" size="md" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Create Colour Combination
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
          label="Total Combinations"
          value={data.combinations.length}
          hint="Unlimited library"
          icon={Palette}
          tone="maroon"
        />
        <StatCard
          label="In Active Use"
          value={data.combinations.filter((c) => c.usageCount > 0).length}
          hint="Linked to designs/assignments"
          icon={Layers}
          tone="gold"
        />
        <StatCard
          label="Reference Photos"
          value={data.combinations.reduce(
            (sum, c) => sum + c.referenceImages.length,
            0
          )}
          hint="Visual guides for weavers"
          icon={ImagePlus}
          tone="emerald"
        />
      </section>

      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-gold-700 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, design name, colour name, or HEX..."
            className="w-full rounded-xl border border-gold-500/45 bg-white pl-10 pr-4 py-2.5 text-sm text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20"
          />
        </div>
        <p className="text-xs text-charcoal-500">
          Showing <strong>{filtered.length}</strong> of{" "}
          <strong>{data.combinations.length}</strong> combinations
        </p>
      </div>

      {/* Combinations Grid */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 px-6 text-center space-y-3">
            <Palette className="h-10 w-10 text-gold-600 mx-auto" />
            <h2 className="font-display text-lg font-bold text-maroon-900">
              {data.combinations.length === 0
                ? "No Colour Combinations Created Yet"
                : "No Matching Colour Combinations"}
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600 max-w-md mx-auto">
              Create unlimited saree colour combinations with Body, Border,
              Pallu HEX swatches, reference photos, and weaving instructions.
            </p>
            {data.combinations.length === 0 ? (
              <Button variant="primary" size="md" onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Add First Combination
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((item) => (
            <Card key={item.id} className="flex flex-col">
              <CardHeader>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg bg-maroon-100 text-maroon-900">
                      {item.combinationCode}
                    </span>
                    <span className="text-[11px] font-medium text-charcoal-500">
                      {item.usageCount > 0
                        ? `Used (${item.usageCount})`
                        : "Unused"}
                    </span>
                  </div>
                  <CardTitle className="mt-1 truncate">{item.name}</CardTitle>
                  <CardDescription>
                    Created{" "}
                    {new Date(item.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-4">
                <ColourSwatchStrip
                  bodyName={item.bodyColourName}
                  bodyHex={item.bodyColourHex}
                  borderName={item.borderColourName}
                  borderHex={item.borderColourHex}
                  palluName={item.palluColourName}
                  palluHex={item.palluColourHex}
                  additionalThreads={item.additionalThreads}
                  size="sm"
                />

                {item.referenceImages.length > 0 ? (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {item.referenceImages.map((img) =>
                      img.signedUrl ? (
                        <div
                          key={img.id}
                          className="relative h-14 w-14 shrink-0 rounded-lg overflow-hidden border border-gold-500/40 bg-ivory-200"
                        >
                          <Image
                            src={img.signedUrl}
                            alt={img.caption ?? item.name}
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
                  <strong>Instructions:</strong> {item.weavingInstructions}
                </p>
              </CardContent>

              <CardFooter className="flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewItem(item)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(item)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Duplicate as New"
                    onClick={() => openDuplicateModal(item)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="flex items-center gap-1.5">
                  <Link href={`/admin/assignments?combinationId=${item.id}`}>
                    <Button variant="gold" size="sm">
                      <Send className="h-3.5 w-3.5" />
                      Assign
                    </Button>
                  </Link>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={item.usageCount > 0 || deletingId === item.id}
                    title={
                      item.usageCount > 0
                        ? "Cannot delete combination in use"
                        : "Delete unused combination"
                    }
                    onClick={() => handleDelete(item)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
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
                  ? "Create Colour Combination"
                  : `Edit ${draft.combinationCode}`}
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
              className="p-5 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              {modalMode === "edit" && draft.id ? (
                <input type="hidden" name="id" value={draft.id} />
              ) : null}
              <input
                type="hidden"
                name="additionalThreads"
                value={JSON.stringify(draft.additionalThreads)}
              />

              {activeError ? (
                <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  {activeError}
                </p>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  name="combinationCode"
                  label="Unique Combination ID"
                  value={draft.combinationCode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      combinationCode: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="COMB-001"
                  required
                />
                <div className="sm:col-span-2">
                  <Input
                    name="name"
                    label="Saree Design / Combination Name"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. Royal Maroon & Antique Gold"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <ColorInputPair
                  nameLabel="Main Body Colour"
                  colourFieldName="bodyColourName"
                  hexFieldName="bodyColourHex"
                  colourName={draft.bodyColourName}
                  hexValue={draft.bodyColourHex}
                  onNameChange={(val) =>
                    setDraft((p) => ({ ...p, bodyColourName: val }))
                  }
                  onHexChange={(val) =>
                    setDraft((p) => ({ ...p, bodyColourHex: val }))
                  }
                />
                <ColorInputPair
                  nameLabel="Border Colour"
                  colourFieldName="borderColourName"
                  hexFieldName="borderColourHex"
                  colourName={draft.borderColourName}
                  hexValue={draft.borderColourHex}
                  onNameChange={(val) =>
                    setDraft((p) => ({ ...p, borderColourName: val }))
                  }
                  onHexChange={(val) =>
                    setDraft((p) => ({ ...p, borderColourHex: val }))
                  }
                />
                <ColorInputPair
                  nameLabel="Pallu Colour"
                  colourFieldName="palluColourName"
                  hexFieldName="palluColourHex"
                  colourName={draft.palluColourName}
                  hexValue={draft.palluColourHex}
                  onNameChange={(val) =>
                    setDraft((p) => ({ ...p, palluColourName: val }))
                  }
                  onHexChange={(val) =>
                    setDraft((p) => ({ ...p, palluColourHex: val }))
                  }
                />
              </div>

              {/* Additional Threads */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-maroon-900">
                    Additional Thread Colours
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={addExtraThread}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Thread
                  </Button>
                </div>
                {draft.additionalThreads.map((thread, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-ivory-300 bg-ivory-50 p-2.5 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto] gap-2 items-center"
                  >
                    <input
                      value={thread.name}
                      onChange={(e) =>
                        updateExtraThread(idx, { name: e.target.value })
                      }
                      placeholder="Thread name"
                      className="rounded-lg border border-gold-500/40 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={
                          /^#[0-9A-Fa-f]{6}$/.test(thread.hex)
                            ? thread.hex
                            : "#E8D5A7"
                        }
                        onChange={(e) =>
                          updateExtraThread(idx, {
                            hex: e.target.value.toUpperCase(),
                          })
                        }
                        className="h-8 w-9 rounded border border-gold-500/40 bg-white cursor-pointer"
                      />
                      <input
                        value={thread.hex}
                        onChange={(e) =>
                          updateExtraThread(idx, {
                            hex: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-20 rounded-lg border border-gold-500/40 bg-white px-2 py-1.5 font-mono text-xs uppercase"
                      />
                    </div>
                    <input
                      value={thread.notes ?? ""}
                      onChange={(e) =>
                        updateExtraThread(idx, { notes: e.target.value })
                      }
                      placeholder="Notes (optional)"
                      className="rounded-lg border border-gold-500/40 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeExtraThread(idx)}
                      className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                      aria-label="Remove thread"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Live Swatch Preview */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-gold-700">
                  Live Worker Swatch Preview
                </p>
                <ColourSwatchStrip
                  bodyName={draft.bodyColourName || "Body"}
                  bodyHex={draft.bodyColourHex}
                  borderName={draft.borderColourName || "Border"}
                  borderHex={draft.borderColourHex}
                  palluName={draft.palluColourName || "Pallu"}
                  palluHex={draft.palluColourHex}
                  additionalThreads={draft.additionalThreads}
                  size="sm"
                />
              </div>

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
                placeholder="Specify warp/weft thread counts, zari motif picks, border width..."
                required
              />

              <Textarea
                name="productionNotes"
                label="Special Production Notes (Optional)"
                value={draft.productionNotes}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, productionNotes: e.target.value }))
                }
                placeholder="Special tension, dyeing batch, or finishing instructions..."
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wide text-maroon-900">
                  Upload Colour Reference Images (Multiple Allowed)
                </label>
                <input
                  type="file"
                  name="referenceImages"
                  multiple
                  accept="image/*"
                  className="block w-full text-xs text-charcoal-700 file:mr-3 file:rounded-lg file:border file:border-gold-500/50 file:bg-ivory-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-maroon-900 hover:file:bg-ivory-200"
                />
              </div>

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
                    ? "Save Combination"
                    : "Update Combination"}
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
                  {previewItem.combinationCode}
                </p>
                <h2 className="font-display text-lg font-bold">
                  {previewItem.name}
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
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <ColourSwatchStrip
                bodyName={previewItem.bodyColourName}
                bodyHex={previewItem.bodyColourHex}
                borderName={previewItem.borderColourName}
                borderHex={previewItem.borderColourHex}
                palluName={previewItem.palluColourName}
                palluHex={previewItem.palluColourHex}
                additionalThreads={previewItem.additionalThreads}
                size="lg"
              />

              <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-4 space-y-2 text-sm">
                <p className="font-semibold text-maroon-900">
                  Weaving Instructions
                </p>
                <p className="text-charcoal-700 whitespace-pre-line">
                  {previewItem.weavingInstructions}
                </p>
                {previewItem.productionNotes ? (
                  <p className="text-xs text-maroon-800 pt-2 border-t border-ivory-300">
                    <strong>Production Notes:</strong>{" "}
                    {previewItem.productionNotes}
                  </p>
                ) : null}
              </div>

              {previewItem.referenceImages.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gold-700">
                    Reference Photographs
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {previewItem.referenceImages.map((img) => (
                      <div
                        key={img.id}
                        className="relative aspect-square rounded-xl overflow-hidden border border-gold-500/40 bg-ivory-200 group"
                      >
                        {img.signedUrl ? (
                          <Image
                            src={img.signedUrl}
                            alt={img.caption ?? previewItem.name}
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
                          className="absolute top-1.5 right-1.5 rounded-lg bg-red-700/90 text-white p-1 opacity-90 hover:opacity-100 cursor-pointer"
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
