// ============================================================
// SMRIJAAL AI — Trace API
// GET: Full traceability chain for a fact
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { getTraceChain } from "@/lib/db/queries";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ factId: string }> }
) {
  try {
    const { factId } = await params;
    const trace = await getTraceChain(factId);

    if (!trace) {
      return NextResponse.json(
        { error: "Fact not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ trace });
  } catch (error) {
    console.error("Trace API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch trace" },
      { status: 500 }
    );
  }
}
