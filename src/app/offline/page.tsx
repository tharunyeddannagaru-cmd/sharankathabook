"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export default function OfflinePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-ivory-100 px-4 py-10">
      <Card className="max-w-md w-full overflow-hidden">
        <div className="skb-royal-gradient px-6 py-7 text-center">
          <BrandLogo variant="full" tone="dark" priority />
        </div>
        <CardContent className="p-6 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center">
            <WifiOff className="h-6 w-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-maroon-900">
            Internet Connection Required
          </h2>
          <p className="text-xs sm:text-sm text-charcoal-600">
            SHARAN KATHA BOOK requires an active network connection to load live
            saree assignments, upload completion photos, and trigger automatic
            next-saree allocation.
          </p>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4" />
            Retry Connection
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
