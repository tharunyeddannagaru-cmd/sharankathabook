import { Phone, Shield, UserCheck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { requireWorkerSession } from "@/lib/auth/session";
import { getWorkerDashboardData } from "@/lib/worker/dashboard";

export default async function WorkerProfilePage() {
  const session = await requireWorkerSession();
  const data = await getWorkerDashboardData(session.worker?.id ?? null);

  const fullName = session.profile?.fullName ?? "Worker Preview";
  const username = session.profile?.username ?? "worker01";
  const workerCode = session.worker?.workerCode ?? "W-01";
  const loomNumber = session.worker?.loomNumber ?? "Loom 01";
  const phone = session.worker?.phoneE164 ?? "Not registered";
  const optIn = session.worker?.whatsappOptIn ?? false;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-700">
          Account &amp; Loom Assignment
        </p>
        <h1 className="font-display text-2xl font-bold text-maroon-900">
          Worker Profile
        </h1>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between w-full gap-3">
            <div>
              <CardTitle>{fullName}</CardTitle>
              <CardDescription>
                @{username} &bull; {workerCode}
              </CardDescription>
            </div>
            <StatusBadge
              status={session.worker?.isActive === false ? "INACTIVE" : "ACTIVE"}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-3.5 flex items-center justify-between">
            <span className="text-charcoal-600 inline-flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-maroon-700" />
              Assigned Power Loom
            </span>
            <span className="font-bold text-maroon-900">{loomNumber}</span>
          </div>

          <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-3.5 flex items-center justify-between">
            <span className="text-charcoal-600 inline-flex items-center gap-2">
              <Phone className="h-4 w-4 text-maroon-700" />
              WhatsApp Number
            </span>
            <span className="font-mono font-semibold text-charcoal-900">
              {phone}
            </span>
          </div>

          <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-3.5 flex items-center justify-between">
            <span className="text-charcoal-600 inline-flex items-center gap-2">
              <Shield className="h-4 w-4 text-maroon-700" />
              WhatsApp Alerts Opt-In
            </span>
            <span className="font-semibold text-maroon-900">
              {optIn ? "Enabled" : "Not Opted In"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl border border-ivory-300 bg-white p-3 text-center">
              <p className="text-xs text-charcoal-500">Completed Sarees</p>
              <p className="font-display text-2xl font-bold text-emerald-800 mt-1 tabular-nums">
                {data.completedCount}
              </p>
            </div>
            <div className="rounded-xl border border-ivory-300 bg-white p-3 text-center">
              <p className="text-xs text-charcoal-500">Queued Sarees</p>
              <p className="font-display text-2xl font-bold text-maroon-900 mt-1 tabular-nums">
                {data.queuedCount}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
