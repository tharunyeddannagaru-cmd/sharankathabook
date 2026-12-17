import Link from "next/link";
import { ShieldCheck, Smartphone, Palette } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col justify-between bg-ivory-100">
      <div className="h-1.5 w-full skb-gold-gradient" />

      <section className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-3xl w-full space-y-8">
          <Card className="overflow-hidden">
            <div className="skb-royal-gradient px-6 py-8 sm:py-10 text-center">
              <BrandLogo variant="full" tone="dark" priority />
            </div>

            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-5 space-y-3">
                  <div className="flex items-center gap-2.5 text-maroon-900">
                    <ShieldCheck className="h-5 w-5 text-maroon-700" />
                    <h2 className="font-display text-base font-bold">
                      Admin Control Portal
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-charcoal-500">
                    Manage 11 power loom workers, colour combinations, saree
                    designs, assignment queues, and live production reports.
                  </p>
                  <Link href="/login?next=/admin" className="block">
                    <Button variant="primary" size="md" fullWidth>
                      Admin Login
                    </Button>
                  </Link>
                </div>

                <div className="rounded-xl border border-gold-500/35 bg-ivory-50 p-5 space-y-3">
                  <div className="flex items-center gap-2.5 text-maroon-900">
                    <Smartphone className="h-5 w-5 text-gold-700" />
                    <h2 className="font-display text-base font-bold">
                      Worker Loom Portal
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-charcoal-500">
                    Mobile-first view for active saree colour swatches, weaving
                    instructions, completion photo upload, and next saree.
                  </p>
                  <Link href="/login?next=/worker" className="block">
                    <Button variant="gold" size="md" fullWidth>
                      Worker Login
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-ivory-300">
                <p className="text-xs text-charcoal-500">
                  Phase 3 UI Design System &amp; Official Branding active.
                </p>
                <Link href="/brand-preview">
                  <Button variant="secondary" size="sm">
                    <Palette className="h-4 w-4" />
                    View Design System
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <footer className="py-4 text-center text-xs text-charcoal-500 border-t border-gold-500/25 bg-ivory-50">
        SHARAN KATHA BOOK &bull; Power Loom Saree Production Management System
      </footer>
    </main>
  );
}
