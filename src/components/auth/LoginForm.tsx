"use client";

import { useActionState } from "react";
import { AlertCircle, Lock, LogIn, User } from "lucide-react";
import { loginAction, type LoginActionState } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormFields";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
  supabaseConfigured: boolean;
}

const initialState: LoginActionState = {};

export function LoginForm({
  nextPath,
  initialError,
  supabaseConfigured,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  const errorMessage = state.error ?? initialError;

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="nextPath" value={nextPath ?? ""} />

      {!supabaseConfigured ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <p className="font-semibold">Supabase Not Connected Yet</p>
            <p className="mt-0.5 text-amber-800">
              Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
              in <code className="font-mono">.env.local</code> (Phase 11) to
              enable live sign-in.
            </p>
          </div>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-900 flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="relative">
        <Input
          name="identifier"
          label="Username or Email"
          placeholder="admin or worker01"
          autoComplete="username"
          required
          className="pl-10"
        />
        <User className="h-4 w-4 text-gold-700 absolute left-3.5 top-[34px] pointer-events-none" />
      </div>

      <div className="relative">
        <Input
          name="password"
          type="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          className="pl-10"
        />
        <Lock className="h-4 w-4 text-gold-700 absolute left-3.5 top-[34px] pointer-events-none" />
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        disabled={isPending}
      >
        <LogIn className="h-4 w-4" />
        {isPending ? "Signing In..." : "Sign In to SHARAN KATHA BOOK"}
      </Button>
    </form>
  );
}
