"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  retryAllWhatsappAction,
  retrySingleWhatsappAction,
  toggleWorkerWhatsappOptInAction,
  type WhatsappActionResult,
} from "@/app/admin/whatsapp/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import type { AdminWhatsappData } from "@/lib/admin/whatsapp";
import type { DeliveryStatus } from "@/types/domain";

const DELIVERY_BADGE_STYLES: Record<DeliveryStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900 border-amber-300",
  SENT: "bg-sky-100 text-sky-900 border-sky-300",
  DELIVERED: "bg-emerald-100 text-emerald-900 border-emerald-300",
  READ: "bg-maroon-100 text-maroon-900 border-maroon-400",
  FAILED: "bg-red-100 text-red-900 border-red-300",
};

export function WhatsappConsoleClient({
  data,
}: {
  data: AdminWhatsappData;
}) {
  const [feedback, setFeedback] = React.useState<WhatsappActionResult | null>(
    null
  );
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const sentOrDelivered = data.logs.filter((l) =>
    ["SENT", "DELIVERED", "READ"].includes(l.deliveryStatus)
  ).length;
  const failedCount = data.logs.filter(
    (l) => l.deliveryStatus === "FAILED"
  ).length;
  const pendingCount = data.logs.filter(
    (l) => l.deliveryStatus === "PENDING"
  ).length;

  async function handleRetryAll() {
    setFeedback(null);
    setBusyKey("retry-all");
    try {
      const res = await retryAllWhatsappAction();
      setFeedback(res);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRetryOne(logId: string) {
    setFeedback(null);
    setBusyKey(logId);
    try {
      const res = await retrySingleWhatsappAction(logId);
      setFeedback(res);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleOptIn(workerId: string, current: boolean) {
    setFeedback(null);
    setBusyKey(`opt-${workerId}`);
    try {
      const res = await toggleWorkerWhatsappOptInAction(workerId, !current);
      setFeedback(res);
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Meta Cloud API Notification Channel
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            WhatsApp Notifications
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/settings">
            <Button variant="secondary" size="md">
              Channel Settings
            </Button>
          </Link>
          <Button
            variant="primary"
            size="md"
            disabled={busyKey === "retry-all"}
            onClick={handleRetryAll}
          >
            <RefreshCw className="h-4 w-4" />
            {busyKey === "retry-all"
              ? "Dispatching..."
              : "Retry Pending / Failed"}
          </Button>
        </div>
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

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Cloud API Status"
          value={
            data.apiCredentialsConfigured && data.whatsappEnabledInSettings
              ? "READY"
              : "INACTIVE"
          }
          hint={
            data.apiCredentialsConfigured
              ? data.whatsappEnabledInSettings
                ? "Enabled in Admin Settings"
                : "Disabled in Admin Settings"
              : "Missing Meta API env secrets"
          }
          icon={MessageSquare}
          tone={
            data.apiCredentialsConfigured && data.whatsappEnabledInSettings
              ? "emerald"
              : "amber"
          }
        />
        <StatCard
          label="Sent / Delivered"
          value={sentOrDelivered}
          hint="Confirmed by Graph API"
          icon={Send}
          tone="maroon"
        />
        <StatCard
          label="Pending Queue"
          value={pendingCount}
          hint="Awaiting dispatch"
          tone="gold"
        />
        <StatCard
          label="Failed (Retryable)"
          value={failedCount}
          hint="Assignments stay safe on failure"
          tone="amber"
        />
      </section>

      {/* Approved Templates & Worker Opt-in */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Approved Meta Templates &amp; Webhook</CardTitle>
              <CardDescription>
                Server-side template mapping &amp; webhook verification status
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-3 space-y-1.5">
              <p className="font-semibold text-maroon-900">
                1. New Assignment Template
              </p>
              <p className="font-mono text-charcoal-700">
                {data.templates.newAssignmentTemplate} (lang:{" "}
                {data.templates.languageCode})
              </p>
            </div>
            <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-3 space-y-1.5">
              <p className="font-semibold text-maroon-900">
                2. Next Saree Auto-Assignment Template
              </p>
              <p className="font-mono text-charcoal-700">
                {data.templates.nextAssignmentTemplate} (lang:{" "}
                {data.templates.languageCode})
              </p>
            </div>
            <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-3 space-y-1.5">
              <p className="font-semibold text-maroon-900">
                3. Admin Completion Alert Template
              </p>
              <p className="font-mono text-charcoal-700">
                {data.templates.adminCompletionTemplate} &bull; Admin Phone:{" "}
                {data.adminAlertPhoneConfigured ? "Configured" : "Not Set"}
              </p>
            </div>
            <div className="rounded-xl border border-gold-500/35 bg-gold-100/40 p-3">
              <p className="font-semibold text-maroon-900">
                Webhook Callback Endpoint
              </p>
              <p className="font-mono text-charcoal-700 mt-0.5">
                /api/webhooks/whatsapp (GET challenge + POST X-Hub-Signature-256)
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Worker Opt-In Consent Registry</CardTitle>
              <CardDescription>
                Only opted-in workers receive automated WhatsApp templates
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase text-charcoal-500">
                  <th className="py-2.5 px-4">Worker</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4 text-right">Opt-In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-200">
                {data.workers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-8 px-4 text-center text-charcoal-500"
                    >
                      No workers provisioned yet.
                    </td>
                  </tr>
                ) : (
                  data.workers.map((w) => (
                    <tr key={w.workerId}>
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-maroon-900">
                          {w.workerName}
                        </span>{" "}
                        <span className="text-charcoal-500">
                          ({w.workerCode})
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-charcoal-700">
                        {w.phoneE164 ?? "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <Button
                          variant={w.whatsappOptIn ? "success" : "secondary"}
                          size="sm"
                          disabled={busyKey === `opt-${w.workerId}`}
                          onClick={() =>
                            handleToggleOptIn(w.workerId, w.whatsappOptIn)
                          }
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {w.whatsappOptIn ? "Opted In" : "Opted Out"}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      {/* Delivery Logs */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>WhatsApp Delivery &amp; Failure Logs</CardTitle>
            <CardDescription>
              Delivery status updates received via Meta Cloud API &amp; webhook
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Template</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Attempts</th>
                <th className="py-3 px-4">Error / Message ID</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {data.logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    No WhatsApp delivery logs recorded yet.
                  </td>
                </tr>
              ) : (
                data.logs.map((log) => (
                  <tr key={log.id} className="hover:bg-ivory-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-maroon-900">
                      {log.templateName}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {log.recipientPhone}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          DELIVERY_BADGE_STYLES[log.deliveryStatus]
                        }`}
                      >
                        {log.deliveryStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      {log.attemptCount}
                    </td>
                    <td className="py-3 px-4 text-xs max-w-xs truncate">
                      {log.errorMessage ? (
                        <span className="text-red-700">{log.errorMessage}</span>
                      ) : (
                        <span className="font-mono text-charcoal-500">
                          {log.providerMessageId ?? "—"}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {log.deliveryStatus === "PENDING" ||
                      log.deliveryStatus === "FAILED" ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyKey === log.id}
                          onClick={() => handleRetryOne(log.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry
                        </Button>
                      ) : (
                        <span className="text-[11px] text-charcoal-400">
                          Done
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
