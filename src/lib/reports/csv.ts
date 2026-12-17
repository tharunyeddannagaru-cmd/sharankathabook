function sanitizeCsvCell(value: string | number): string {
  let str = String(value ?? "");
  // Prevent CSV spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildReportCsv(
  headers: string[],
  rows: Array<Array<string | number>>
): string {
  const lines: string[] = [];
  lines.push(headers.map(sanitizeCsvCell).join(","));
  for (const row of rows) {
    lines.push(row.map(sanitizeCsvCell).join(","));
  }
  return lines.join("\r\n");
}
