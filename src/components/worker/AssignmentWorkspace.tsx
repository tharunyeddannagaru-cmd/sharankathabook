"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  ImageIcon,
  Play,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { ColourSwatchStrip } from "@/components/ui/ColourSwatch";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { WorkerAssignmentDetail } from "@/lib/worker/dashboard";

interface AssignmentWorkspaceProps {
  assignment: WorkerAssignmentDetail;
  supabaseConfigured: boolean;
}

export function AssignmentWorkspace({
  assignment,
  supabaseConfigured,
}: AssignmentWorkspaceProps) {
  const router = useRouter();
  const idempotencyKeyRef = React.useRef<string | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "error" | "info";
    message: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFeedback(null);

    if (!file) {
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }

    if (!file.type.startsWith("image/")) {
      setFeedback({
        type: "error",
        message: "Please capture or select a valid image file (JPG, PNG, WEBP).",
      });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setFeedback({
        type: "error",
        message: "Photo exceeds 10 MB limit. Please capture a smaller photo.",
      });
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleStartWeaving() {
    setFeedback(null);
    if (!supabaseConfigured) {
      setFeedback({
        type: "info",
        message:
          "Supabase database & atomic assignment RPC will be connected in Phases 10–11.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/assignments/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId: assignment.id }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback({
          type: "error",
          message: payload.error ?? "Unable to start weaving.",
        });
      } else {
        router.refresh();
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while starting assignment. Please retry.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmitCompletion() {
    setFeedback(null);
    if (!selectedFile) {
      setFeedback({
        type: "error",
        message: "Completion photograph is mandatory before submitting DONE.",
      });
      return;
    }

    if (!supabaseConfigured) {
      setFeedback({
        type: "info",
        message:
          "Photo upload & automatic next-saree engine will be connected in Phases 10–13.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("assignmentId", assignment.id);
      formData.append("file", selectedFile);

      const uploadRes = await fetch("/api/uploads/completion-photo", {
        method: "POST",
        body: formData,
      });
      const uploadPayload = (await uploadRes.json()) as {
        error?: string;
        photoId?: string;
      };

      if (!uploadRes.ok || !uploadPayload.photoId) {
        setFeedback({
          type: "error",
          message:
            uploadPayload.error ?? "Completion photo upload failed. Retry.",
        });
        return;
      }

      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }

      const completeRes = await fetch("/api/assignments/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId: assignment.id,
          photoId: uploadPayload.photoId,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });
      const completePayload = (await completeRes.json()) as {
        error?: string;
        nextAssignmentCode?: string | null;
      };

      if (!completeRes.ok) {
        setFeedback({
          type: "error",
          message:
            completePayload.error ??
            "Could not submit completion. Please retry.",
        });
        return;
      }

      const nextParam = completePayload.nextAssignmentCode
        ? `&next=${encodeURIComponent(completePayload.nextAssignmentCode)}`
        : "";
      router.push(`/worker?completed=${encodeURIComponent(assignment.assignmentCode)}${nextParam}`);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error during completion submission.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const canStart =
    assignment.status === "ASSIGNED" || assignment.status === "ACCEPTED";
  const canComplete = assignment.status === "IN PROGRESS";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg bg-maroon-100 text-maroon-900">
                {assignment.assignmentCode}
              </span>
              <StatusBadge status={assignment.status} />
            </div>
            <CardTitle className="text-xl">{assignment.designName}</CardTitle>
            <CardDescription>
              {assignment.colour.combinationName}
              {assignment.designCode ? ` • Ref ${assignment.designCode}` : ""}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-700 mb-2">
              Saree Colour Combination Swatches
            </p>
            <ColourSwatchStrip
              bodyName={assignment.colour.bodyName}
              bodyHex={assignment.colour.bodyHex}
              borderName={assignment.colour.borderName}
              borderHex={assignment.colour.borderHex}
              palluName={assignment.colour.palluName}
              palluHex={assignment.colour.palluHex}
              additionalThreads={assignment.colour.additionalThreads}
              size="lg"
            />
          </div>

          <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-maroon-900 font-semibold text-sm">
              <FileText className="h-4 w-4 text-gold-700" />
              <span>Weaving Instructions</span>
            </div>
            <p className="text-sm text-charcoal-800 whitespace-pre-line leading-relaxed">
              {assignment.weavingInstructions}
            </p>
            {assignment.borderDesign || assignment.palluDesign ? (
              <div className="pt-2 border-t border-ivory-300 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-charcoal-600">
                {assignment.borderDesign ? (
                  <p>
                    <strong>Border:</strong> {assignment.borderDesign}
                  </p>
                ) : null}
                {assignment.palluDesign ? (
                  <p>
                    <strong>Pallu:</strong> {assignment.palluDesign}
                  </p>
                ) : null}
              </div>
            ) : null}
            {assignment.productionNotes ? (
              <p className="text-xs text-maroon-800 pt-1">
                <strong>Note:</strong> {assignment.productionNotes}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-700 flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5" />
              Reference Image Gallery
            </p>
            {assignment.referenceImages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gold-500/40 bg-ivory-50 p-4 text-center text-xs text-charcoal-500">
                No reference photographs attached to this design yet. Use the
                colour swatches above.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {assignment.referenceImages.map((img) => (
                  <div
                    key={img.id}
                    className="relative aspect-square rounded-xl overflow-hidden border border-gold-500/35 bg-ivory-200"
                  >
                    <Image
                      src={img.url}
                      alt={img.caption ?? assignment.designName}
                      fill
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {feedback ? (
        <div
          role="alert"
          className={`rounded-2xl border p-4 text-xs sm:text-sm flex items-start gap-2.5 ${
            feedback.type === "error"
              ? "border-red-300 bg-red-50 text-red-900"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {/* Primary Weaving Controls */}
      {canStart ? (
        <Card>
          <CardContent className="p-5 space-y-3">
            <p className="text-xs text-charcoal-600 text-center">
              Verify the body, border, and pallu threads on your loom, then tap
              below to record your start time.
            </p>
            <Button
              variant="primary"
              size="xl"
              fullWidth
              disabled={isSubmitting}
              onClick={handleStartWeaving}
            >
              <Play className="h-5 w-5" />
              {isSubmitting ? "Starting Loom..." : "START WEAVING"}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {canComplete ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Completion Photo &amp; Submission</CardTitle>
              <CardDescription>
                Mandatory step — upload a clear saree photo to receive your next
                assignment automatically
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="block rounded-2xl border-2 border-dashed border-gold-500/60 bg-ivory-50 p-5 text-center cursor-pointer hover:bg-ivory-200/60 transition-colors">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
              <div className="flex flex-col items-center gap-2">
                <div className="h-12 w-12 rounded-full bg-maroon-100 text-maroon-800 flex items-center justify-center">
                  <Camera className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-maroon-900">
                  {selectedFile
                    ? "Change Completion Photograph"
                    : "Tap to Capture or Upload Saree Photo"}
                </p>
                <p className="text-xs text-charcoal-500">
                  Opens phone camera or gallery (JPG / PNG / WEBP up to 10 MB)
                </p>
              </div>
            </label>

            {previewUrl ? (
              <div className="rounded-xl border border-gold-500/40 bg-white p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-800 inline-flex items-center gap-1.5">
                    <Upload className="h-3.5 w-3.5" />
                    Photo ready: {selectedFile?.name}
                  </span>
                </div>
                <div className="relative h-56 w-full rounded-lg overflow-hidden bg-ivory-200">
                  <Image
                    src={previewUrl}
                    alt="Completion preview"
                    fill
                    unoptimized
                    className="object-contain"
                  />
                </div>
              </div>
            ) : null}

            <Button
              variant="gold"
              size="xl"
              fullWidth
              disabled={!selectedFile || isSubmitting}
              onClick={handleSubmitCompletion}
            >
              <CheckCircle2 className="h-5 w-5" />
              {isSubmitting
                ? "Submitting & Assigning Next..."
                : "DONE / SUBMIT COMPLETION"}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
