import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { LoginForm } from "@/components/auth/LoginForm";
import { Card, CardContent } from "@/components/ui/Card";
import { getSessionContext } from "@/lib/auth/session";

const ERROR_MESSAGES: Record<string, string> = {
  account_inactive: "Your account is currently inactive. Please contact Admin.",
  supabase_unconfigured:
    "Server authentication environment variables are not configured.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const session = await getSessionContext();

  if (session.profile) {
    redirect(session.profile.role === "admin" ? "/admin" : "/worker");
  }

  const initialError = params.error
    ? ERROR_MESSAGES[params.error] ?? "Authentication required."
    : undefined;

  return (
    <main className="min-h-screen flex flex-col justify-between bg-ivory-100">
      <div className="h-1.5 w-full skb-gold-gradient" />

      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-4">
          <Card className="overflow-hidden">
            <div className="skb-royal-gradient px-6 py-7 text-center">
              <BrandLogo variant="full" tone="dark" priority />
            </div>
            <CardContent className="p-6 space-y-5">
              <div className="text-center">
                <h2 className="font-display text-lg font-bold text-maroon-900">
                  Authorized Portal Login
                </h2>
                <p className="text-xs text-charcoal-500 mt-1">
                  Sign in with your Admin or Worker account credentials
                </p>
              </div>

              <LoginForm
                nextPath={params.next}
                initialError={initialError}
                supabaseConfigured={session.configured}
              />

              <div className="pt-3 border-t border-ivory-300 flex items-center justify-between text-xs text-charcoal-500">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 text-maroon-800 hover:underline font-medium"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Home
                </Link>
                {!session.configured && process.env.NODE_ENV !== "production" ? (
                  <div className="flex items-center gap-3">
                    <Link
                      href="/admin"
                      className="text-gold-700 hover:underline font-semibold"
                    >
                      Admin Shell &rarr;
                    </Link>
                    <Link
                      href="/worker"
                      className="text-maroon-800 hover:underline font-semibold"
                    >
                      Worker Shell &rarr;
                    </Link>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <footer className="py-3 text-center text-xs text-charcoal-500">
        SHARAN KATHA BOOK &bull; Secure Role-Based Production Portal
      </footer>
    </main>
  );
}
