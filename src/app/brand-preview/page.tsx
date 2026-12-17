import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Layers, Users } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { ColourSwatchStrip } from "@/components/ui/ColourSwatch";
import { Input, Select, Textarea } from "@/components/ui/FormFields";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge, type ExtendedStatus } from "@/components/ui/StatusBadge";

const ALL_STATUSES: ExtendedStatus[] = [
  "QUEUED",
  "ASSIGNED",
  "ACCEPTED",
  "IN PROGRESS",
  "COMPLETION SUBMITTED",
  "VERIFIED",
  "REJECTED",
  "CANCELLED",
  "ACTIVE",
  "INACTIVE",
  "PAUSED",
  "WAITING FOR NEXT SAREE",
];

const BRAND_SWATCHES = [
  { name: "Deep Royal Maroon", hex: "#6B0F1A" },
  { name: "Royal Maroon Deep", hex: "#4A0810" },
  { name: "Antique Gold", hex: "#C69749" },
  { name: "Champagne Gold", hex: "#E8D5A7" },
  { name: "Premium Ivory", hex: "#FAF6F0" },
  { name: "Cream Surface", hex: "#F3EBE0" },
  { name: "Dark Charcoal", hex: "#231F20" },
];

export default function BrandPreviewPage() {
  return (
    <div className="min-h-screen bg-ivory-100 pb-12">
      <header className="sticky top-0 z-20 skb-royal-gradient border-b border-gold-500/40 px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <BrandLogo variant="compact" tone="dark" priority />
          <Link href="/">
            <Button variant="gold" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back Home
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700">
            Phase 3 &bull; Official Branding &amp; UI Design System
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900 mt-1">
            SHARAN KATHA BOOK Design System
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Desktop / Login Logo</CardTitle>
                <CardDescription>Full official unmodified emblem</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex justify-center bg-ivory-50 rounded-b-2xl">
              <BrandLogo variant="full" tone="light" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Sidebar &amp; Mobile Logos</CardTitle>
                <CardDescription>Maroon sidebar &amp; compact treatments</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="skb-royal-gradient rounded-xl p-4">
                <BrandLogo variant="sidebar" tone="dark" />
              </div>
              <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-4">
                <BrandLogo variant="compact" tone="light" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Official Palette</CardTitle>
                <CardDescription>Maroon, Antique Gold, Ivory &amp; Charcoal</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2">
              {BRAND_SWATCHES.map((swatch) => (
                <div
                  key={swatch.name}
                  className="flex items-center justify-between rounded-lg border border-ivory-300 bg-ivory-50 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-6 w-6 rounded-md border border-black/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="text-xs font-semibold text-charcoal-900">
                      {swatch.name}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-charcoal-500">
                    {swatch.hex}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Workers" value={11} hint="Looms 01 – 11" icon={Users} tone="maroon" />
          <StatCard label="In Progress" value={8} hint="Active weaving" icon={Clock} tone="gold" />
          <StatCard label="Completed Today" value={14} hint="Photos verified" icon={CheckCircle2} tone="emerald" />
          <StatCard label="Pending Queue" value={27} hint="Ready for auto-assign" icon={Layers} tone="amber" />
        </section>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Visual Saree Colour Swatch Component</CardTitle>
              <CardDescription>
                HEX-driven textile colour references for workers on mobile &amp; desktop
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ColourSwatchStrip
              bodyName="Deep Royal Maroon"
              bodyHex="#6B0F1A"
              borderName="Antique Zari Gold"
              borderHex="#C69749"
              palluName="Maroon & Gold Brocade"
              palluHex="#4A0810"
              additionalThreads={[
                { name: "Champagne Highlight", hex: "#E8D5A7", notes: "2-ply border motif" },
              ]}
            />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Production &amp; Queue Status Badges</CardTitle>
                <CardDescription>All assignment and worker states</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {ALL_STATUSES.map((status) => (
                <StatusBadge key={status} status={status} />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Action Buttons &amp; Form Controls</CardTitle>
                <CardDescription>Large worker touch targets &amp; admin forms</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary">Primary Maroon</Button>
                <Button variant="gold">Antique Gold</Button>
                <Button variant="secondary">Ivory Secondary</Button>
                <Button variant="success">Start Weaving</Button>
                <Button variant="danger">Reject</Button>
              </div>
              <Button variant="primary" size="xl" fullWidth>
                DONE / SUBMIT COMPLETION (Worker Mobile CTA)
              </Button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <Input label="Saree Design Name" placeholder="e.g. Royal Maroon Zari" />
                <Select label="Assigned Loom" defaultValue="loom-01">
                  <option value="loom-01">Worker 01 – Loom 01</option>
                  <option value="loom-02">Worker 02 – Loom 02</option>
                </Select>
              </div>
              <Textarea
                label="Weaving Instructions"
                placeholder="Enter border pick count, zari thread tension, and pallu notes..."
              />
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
