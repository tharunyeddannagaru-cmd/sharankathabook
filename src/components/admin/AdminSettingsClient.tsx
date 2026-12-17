"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Save,
  ShieldCheck,
} from "lucide-react";
import {
  updateAdminSettingsAction,
  type SettingsActionResult,
} from "@/app/admin/settings/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/FormFields";
import type { AdminSettingsSnapshot } from "@/lib/admin/settings";

const initialState: SettingsActionResult = { ok: false };

export function AdminSettingsClient({
  snapshot,
}: {
  snapshot: AdminSettingsSnapshot;
}) {
  const [state, formAction, isPending] = React.useActionState(
    updateAdminSettingsAction,
    initialState
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
          Platform &amp; Security Configuration
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
          Admin Settings
        </h1>
      </div>

      {state.message || state.error ? (
        <div
          className={`rounded-2xl border p-3.5 text-xs sm:text-sm flex items-center gap-2 ${
            state.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {state.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{state.message ?? state.error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Production &amp; Engine Controls</CardTitle>
              <CardDescription>
                Global workflow rules stored in Supabase{" "}
                <code className="font-mono">admin_settings</code>
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form action={formAction} className="space-y-4">
              <input
                type="hidden"
                name="id"
                value={snapshot.settings.id ?? ""}
              />

              <label className="flex items-start gap-3 rounded-xl border border-gold-500/35 bg-ivory-50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="globalAutoAssignEnabled"
                  defaultChecked={snapshot.settings.globalAutoAssignEnabled}
                  className="mt-1 rounded border-gold-500"
                />
                <div className="text-xs sm:text-sm">
                  <p className="font-semibold text-maroon-900">
                    Global Automatic Next-Saree Assignment
                  </p>
                  <p className="text-charcoal-500 mt-0.5">
                    Automatically promote the next queued saree immediately when
                    a worker submits completion.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-gold-500/35 bg-ivory-50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="requirePhotoBeforeDone"
                  defaultChecked={snapshot.settings.requirePhotoBeforeDone}
                  className="mt-1 rounded border-gold-500"
                />
                <div className="text-xs sm:text-sm">
                  <p className="font-semibold text-maroon-900">
                    Require Completion Photograph Before DONE
                  </p>
                  <p className="text-charcoal-500 mt-0.5">
                    Enforces mandatory photo proof in Supabase Storage before
                    completion RPC accepts submission.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-gold-500/35 bg-ivory-50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="whatsappEnabled"
                  defaultChecked={snapshot.settings.whatsappEnabled}
                  className="mt-1 rounded border-gold-500"
                />
                <div className="text-xs sm:text-sm">
                  <p className="font-semibold text-maroon-900">
                    Enable Meta WhatsApp Cloud API Dispatch
                  </p>
                  <p className="text-charcoal-500 mt-0.5">
                    Sends template alerts to opted-in workers and Admin alert
                    phone on assignment/completion.
                  </p>
                </div>
              </label>

              <Input
                name="maxWhatsappRetries"
                type="number"
                min={0}
                max={10}
                label="Max WhatsApp Delivery Retries"
                defaultValue={snapshot.settings.maxWhatsappRetries}
                required
              />

              <Button type="submit" variant="primary" disabled={isPending}>
                <Save className="h-4 w-4" />
                {isPending ? "Saving..." : "Save Settings"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Environment &amp; Security Readiness</CardTitle>
              <CardDescription>
                Server-verified configuration status (secret values are never
                exposed)
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {snapshot.environmentChecklist.map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-maroon-900 truncate">
                    {item.label}
                  </p>
                  <p className="text-[11px] font-mono text-charcoal-500 truncate">
                    {item.key} &bull; {item.scope}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    item.configured
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {item.configured ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Set
                    </>
                  ) : (
                    <>
                      <Database className="h-3.5 w-3.5" />
                      Missing
                    </>
                  )}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
