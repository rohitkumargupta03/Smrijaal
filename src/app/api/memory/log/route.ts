// ============================================================
// SMRIJAAL AI — Memory Log API
// GET: Fetch memory evolution history
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { getMemoryLog } from "@/lib/db/queries";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") || "100", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);
    
    const logs = await getMemoryLog(limit, offset);
    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Memory log error:", error);
    return NextResponse.json(
      { error: "Failed to fetch memory log" },
      { status: 500 }
    );
  }
}
