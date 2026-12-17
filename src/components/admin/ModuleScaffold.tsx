import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";

interface ModuleScaffoldProps {
  title: string;
  phaseLabel: string;
  description: string;
  capabilities: string[];
}

export function ModuleScaffold({
  title,
  phaseLabel,
  description,
  capabilities,
}: ModuleScaffoldProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            {phaseLabel}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            {title}
          </h1>
        </div>
        <Link href="/admin">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Dashboard Overview
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-charcoal-700">
            Navigation shell is active. Full database-backed workflows for this
            module will be implemented in <strong>{phaseLabel}</strong>:
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-charcoal-700">
            {capabilities.map((cap) => (
              <li
                key={cap}
                className="rounded-xl border border-gold-500/30 bg-ivory-50 px-3.5 py-2.5"
              >
                {cap}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
