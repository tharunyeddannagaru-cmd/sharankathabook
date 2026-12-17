import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "SHARAN KATHA BOOK",
    timestamp: new Date().toISOString(),
  });
}
