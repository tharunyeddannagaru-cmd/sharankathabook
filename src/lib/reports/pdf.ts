/**
 * Pure-TypeScript PDF 1.4 multi-page table report generator.
 * Produces a valid downloadable PDF binary without external dependencies.
 */

function toAsciiSafe(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, " ");
}

function escapePdfString(text: string): string {
  return toAsciiSafe(text)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function formatTableLine(
  cells: Array<string | number>,
  colWidths: number[]
): string {
  return cells
    .map((cell, idx) => {
      const width = colWidths[idx] ?? 12;
      const raw = toAsciiSafe(String(cell ?? ""));
      const clipped =
        raw.length > width ? `${raw.slice(0, Math.max(1, width - 1))}.` : raw;
      return clipped.padEnd(width, " ");
    })
    .join(" ");
}

export function buildReportPdfBuffer(params: {
  title: string;
  generatedAt: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}): Buffer {
  const maxWidthPerCol = params.headers.map((h, idx) => {
    const maxData = params.rows.reduce((max, r) => {
      const len = String(r[idx] ?? "").length;
      return Math.max(max, len);
    }, h.length);
    return Math.min(22, Math.max(8, maxData + 1));
  });

  // Ensure line stays within 96 monospace chars on A4 portrait
  const totalWidth = maxWidthPerCol.reduce((s, w) => s + w + 1, 0);
  const scale = totalWidth > 94 ? 94 / totalWidth : 1;
  const colWidths = maxWidthPerCol.map((w) =>
    Math.max(6, Math.floor(w * scale))
  );

  const headerLine = formatTableLine(params.headers, colWidths);
  const separatorLine = "-".repeat(Math.min(96, headerLine.length));
  const dataLines =
    params.rows.length > 0
      ? params.rows.map((r) => formatTableLine(r, colWidths))
      : ["(No records found for selected period)"];

  const rowsPerPage = 42;
  const pageChunks: string[][] = [];
  for (let i = 0; i < dataLines.length; i += rowsPerPage) {
    pageChunks.push(dataLines.slice(i, i + rowsPerPage));
  }
  if (pageChunks.length === 0) {
    pageChunks.push(["(No records)"]);
  }

  // Build PDF objects:
  // 1: Catalog, 2: Pages, 3: Helvetica-Bold, 4: Courier
  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  const pageObjectIds: number[] = [];
  let nextObjId = 5;

  const pageObjects: string[] = [];

  for (let p = 0; p < pageChunks.length; p++) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjectIds.push(pageId);

    const lines: string[] = [];
    lines.push("BT");
    lines.push("/F1 14 Tf 40 800 Td");
    lines.push(`(${escapePdfString("SHARAN KATHA BOOK")}) Tj`);
    lines.push("0 -18 Td /F1 11 Tf");
    lines.push(
      `(${escapePdfString(
        `${params.title} (Page ${p + 1} of ${pageChunks.length})`
      )}) Tj`
    );
    lines.push("0 -14 Td /F2 8.5 Tf");
    lines.push(`(${escapePdfString(`Generated: ${params.generatedAt}`)}) Tj`);
    lines.push("0 -18 Td");
    lines.push(`(${escapePdfString(headerLine)}) Tj`);
    lines.push("0 -11 Td");
    lines.push(`(${escapePdfString(separatorLine)}) Tj`);

    for (const rowLine of pageChunks[p]) {
      lines.push("0 -14 Td");
      lines.push(`(${escapePdfString(rowLine)}) Tj`);
    }
    lines.push("ET");

    const stream = lines.join("\n");
    const streamLength = Buffer.byteLength(stream, "utf8");

    pageObjects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    pageObjects.push(
      `${contentId} 0 obj\n<< /Length ${streamLength} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  const kidsRef = pageObjectIds.map((id) => `${id} 0 R`).join(" ");
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${kidsRef}] /Count ${pageObjectIds.length} >>\nendobj\n`
  );
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n"
  );
  objects.push(
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n"
  );
  objects.push(...pageObjects);

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
