"use client";

import * as React from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    function handleBeforeInstall(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  if (dismissed || !deferredPrompt) {
    return null;
  }

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }

  return (
    <div className="rounded-2xl border border-gold-500/50 bg-gold-100/60 px-4 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <Smartphone className="h-5 w-5 text-maroon-800 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-bold text-maroon-900">
            Install SHARAN KATHA BOOK App
          </p>
          <p className="text-[11px] text-charcoal-600 truncate">
            Quick 1-tap access from your phone home screen
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Button variant="primary" size="sm" onClick={handleInstall}>
          <Download className="h-3.5 w-3.5" />
          Install
        </Button>
        <button
          type="button"
          aria-label="Dismiss install prompt"
          onClick={() => setDismissed(true)}
          className="p-1.5 rounded-lg text-charcoal-500 hover:bg-ivory-200 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
