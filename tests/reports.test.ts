import assert from "node:assert/strict";
import test from "node:test";
import { buildReportCsv } from "@/lib/reports/csv";
import { buildReportPdfBuffer } from "@/lib/reports/pdf";
import {
  extractReportTable,
  type ProductionReportsBundle,
  type ReportType,
} from "@/lib/reports/table";

const SAMPLE_BUNDLE: ProductionReportsBundle = {
  configured: true,
  trackingRows: [
    {
      id: "a1",
      assignmentCode: "PL-001",
      workerId: "w1",
      workerCode: "W-01",
      workerName: "Ramesh",
      loomNumber: "Loom 01",
      designName: "Royal Maroon",
      combinationName: "Maroon + Gold",
      status: "VERIFIED",
      assignedAt: "2026-12-16T06:00:00.000Z",
      startedAt: "2026-12-16T07:00:00.000Z",
      submittedAt: "2026-12-16T11:00:00.000Z",
      verifiedAt: "2026-12-16T12:00:00.000Z",
      durationSeconds: 14400,
      hasPhoto: true,
    },
  ],
  recentLogs: [],
  dailyReport: [
    {
      period: "2026-12-16",
      completedCount: 5,
      verifiedCount: 4,
      rejectedCount: 1,
      avgDurationMinutes: 240,
    },
  ],
  weeklyReport: [
    {
      period: "2026-W51",
      completedCount: 18,
      verifiedCount: 17,
      rejectedCount: 1,
      avgDurationMinutes: 235,
    },
  ],
  monthlyReport: [
    {
      period: "2026-12",
      completedCount: 64,
      verifiedCount: 62,
      rejectedCount: 2,
      avgDurationMinutes: 238,
    },
  ],
  workerReport: [
    {
      workerCode: "W-01",
      workerName: "Ramesh",
      loomNumber: "Loom 01",
      activeCount: 1,
      pendingCount: 3,
      completedCount: 12,
      verifiedCount: 11,
      rejectedCount: 1,
      avgDurationMinutes: 240,
    },
  ],
  designReport: [
    {
      designCode: "DSN-001",
      sareeName: "Royal Maroon",
      completedCount: 10,
      pendingCount: 2,
      avgDurationMinutes: 240,
    },
  ],
  pendingReport: [],
  completedReport: [
    {
      id: "a1",
      assignmentCode: "PL-001",
      workerId: "w1",
      workerCode: "W-01",
      workerName: "Ramesh",
      loomNumber: "Loom 01",
      designName: "Royal Maroon",
      combinationName: "Maroon + Gold",
      status: "VERIFIED",
      assignedAt: "2026-12-16T06:00:00.000Z",
      startedAt: "2026-12-16T07:00:00.000Z",
      submittedAt: "2026-12-16T11:00:00.000Z",
      verifiedAt: "2026-12-16T12:00:00.000Z",
      durationSeconds: 14400,
      hasPhoto: true,
    },
  ],
  efficiencyReport: [
    {
      workerCode: "W-01",
      workerName: "Ramesh",
      loomNumber: "Loom 01",
      totalCompleted: 12,
      verifiedRatePct: 92,
      avgWeavingMinutes: 240,
      currentQueueDepth: 3,
    },
  ],
};

test("CSV serializer escapes quotes and neutralizes spreadsheet formula injection", () => {
  const csv = buildReportCsv(
    ["Assignment", "Notes"],
    [
      ["PL-001", '=CMD("calc")'],
      ["PL-002", '+SUM(A1:A2)'],
      ["PL-003", 'Normal "quoted" text'],
    ]
  );
  const lines = csv.split("\r\n");
  assert.equal(lines.length, 4);
  assert.equal(lines[1], '"PL-001","\'\=CMD(""calc"")"'.replace("\\=", "="));
  assert.ok(lines[2].includes("\"'+" ));
  assert.ok(lines[3].includes('Normal ""quoted"" text'));
});

test("All 8 report types extract non-empty headers and structured rows", () => {
  const reportTypes: ReportType[] = [
    "daily",
    "weekly",
    "monthly",
    "worker-wise",
    "saree-design",
    "pending",
    "completed",
    "efficiency",
  ];

  for (const type of reportTypes) {
    const table = extractReportTable(SAMPLE_BUNDLE, type);
    assert.ok(table.title.length > 5);
    assert.ok(table.headers.length >= 4);
    assert.ok(Array.isArray(table.rows));
  }
});

test("Pure-TS PDF 1.4 generator produces valid single and multi-page PDF binaries", () => {
  const manyRows = Array.from({ length: 65 }, (_, i) => [
    `PL-${String(i + 1).padStart(3, "0")}`,
    "Worker 01",
    "Royal Maroon",
    "VERIFIED",
  ]);

  const pdfBuffer = buildReportPdfBuffer({
    title: "Completed Saree Report",
    generatedAt: "2026-12-16 23:00",
    headers: ["Assignment", "Worker", "Design", "Status"],
    rows: manyRows,
  });

  const text = pdfBuffer.toString("utf8");
  assert.ok(text.startsWith("%PDF-1.4\n"));
  assert.ok(text.includes("SHARAN KATHA BOOK"));
  assert.ok(text.includes("Page 1 of 2"));
  assert.ok(text.includes("Page 2 of 2"));
  assert.ok(text.includes("/Count 2"));
  assert.ok(text.includes("xref\n0 "));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
});
