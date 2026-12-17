"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BarChart3, Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import {
  extractReportTable,
  type ProductionReportsBundle,
  type ReportType,
} from "@/lib/reports/table";
import { cn } from "@/lib/utils";

const REPORT_TABS: Array<{ id: ReportType; label: string }> = [
  { id: "daily", label: "1. Daily Production" },
  { id: "weekly", label: "2. Weekly Production" },
  { id: "monthly", label: "3. Monthly Production" },
  { id: "worker-wise", label: "4. Worker-wise" },
  { id: "saree-design", label: "5. Saree Design" },
  { id: "pending", label: "6. Pending Assignments" },
  { id: "completed", label: "7. Completed Sarees" },
  { id: "efficiency", label: "8. Production Efficiency" },
];

export function ProductionReportsClient({
  bundle,
  initialFrom,
  initialTo,
}: {
  bundle: ProductionReportsBundle;
  initialFrom: string;
  initialTo: string;
}) {
  const router = useRouter();
  const [activeReport, setActiveReport] = React.useState<ReportType>("daily");
  const [fromDate, setFromDate] = React.useState(initialFrom);
  const [toDate, setToDate] = React.useState(initialTo);

  const table = React.useMemo(
    () => extractReportTable(bundle, activeReport),
    [activeReport, bundle]
  );

  function applyDateFilter(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    const qs = params.toString();
    router.push(qs ? `/admin/reports?${qs}` : "/admin/reports");
  }

  function buildExportHref(format: "csv" | "pdf"): string {
    const params = new URLSearchParams({
      report: activeReport,
      format,
    });
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    return `/api/reports/export?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Analytics &amp; Export Centre
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Production Reports
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a href={buildExportHref("csv")}>
            <Button variant="secondary" size="md">
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
          </a>
          <a href={buildExportHref("pdf")}>
            <Button variant="primary" size="md">
              <FileText className="h-4 w-4" />
              Export PDF
            </Button>
          </a>
        </div>
      </div>

      {/* Date Range Filter */}
      <Card>
        <CardContent className="p-4">
          <form
            onSubmit={applyDateFilter}
            className="flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-[11px] font-semibold uppercase text-maroon-900 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-maroon-900 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <Button type="submit" variant="gold" size="md">
              Apply Date Filter
            </Button>
            {fromDate || toDate ? (
              <Button
                variant="ghost"
                size="md"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                  router.push("/admin/reports");
                }}
              >
                Reset
              </Button>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {/* 8 Report Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveReport(tab.id)}
            className={cn(
              "rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer",
              activeReport === tab.id
                ? "bg-maroon-700 text-ivory-50 border-gold-500/60 shadow-sm"
                : "bg-white text-maroon-900 border-gold-500/35 hover:bg-ivory-200"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Report Data Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-maroon-700" />
            <div>
              <CardTitle>{table.title}</CardTitle>
              <CardDescription>
                Showing {table.rows.length} record(s) &bull; Ready for CSV or
                PDF download
              </CardDescription>
            </div>
          </div>
          <a
            href={buildExportHref("pdf")}
            className="text-xs font-semibold text-maroon-800 hover:underline inline-flex items-center gap-1"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </a>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                {table.headers.map((header) => (
                  <th key={header} className="py-3 px-4 whitespace-nowrap">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {table.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={table.headers.length}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    No records match this report and date range yet.
                  </td>
                </tr>
              ) : (
                table.rows.map((row, rowIdx) => (
                  <tr key={rowIdx} className="hover:bg-ivory-50/70">
                    {row.map((cell, cellIdx) => (
                      <td
                        key={cellIdx}
                        className="py-3 px-4 whitespace-nowrap tabular-nums"
                      >
                        {cell}
                      </td>
                    ))}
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
