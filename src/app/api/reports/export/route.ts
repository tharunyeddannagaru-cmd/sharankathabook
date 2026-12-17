import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { getProductionReportsBundle } from "@/lib/admin/reports";
import { buildReportCsv } from "@/lib/reports/csv";
import { buildReportPdfBuffer } from "@/lib/reports/pdf";
import { extractReportTable, type ReportType } from "@/lib/reports/table";

const querySchema = z.object({
  report: z.enum([
    "daily",
    "weekly",
    "monthly",
    "worker-wise",
    "saree-design",
    "pending",
    "completed",
    "efficiency",
  ]),
  format: z.enum(["csv", "pdf"]),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
});

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (session.configured) {
    if (
      !session.profile ||
      session.profile.role !== "admin" ||
      !session.profile.isActive
    ) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Supabase not configured." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    report: searchParams.get("report") ?? "daily",
    format: searchParams.get("format") ?? "csv",
    from: searchParams.get("from") || undefined,
    to: searchParams.get("to") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid export parameters." },
      { status: 400 }
    );
  }

  const { report, format, from, to } = parsed.data;
  const bundle = await getProductionReportsBundle({
    fromDate: from || undefined,
    toDate: to || undefined,
  });

  const table = extractReportTable(bundle, report as ReportType);
  const stamp = new Date().toISOString().slice(0, 10);
  const filenameBase = `sharan-katha-book-${report}-${stamp}`;

  if (format === "csv") {
    const csv = buildReportCsv(table.headers, table.rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
      },
    });
  }

  const pdfBuffer = buildReportPdfBuffer({
    title: table.title,
    generatedAt: new Date().toLocaleString("en-IN"),
    headers: table.headers,
    rows: table.rows,
  });

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filenameBase}.pdf"`,
    },
  });
}
