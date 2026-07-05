// ============================================================
// SMRIJAAL AI — Graph API
// GET: Fetch graph data for visualization
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { getGraphData, getKnowledgeStats } from "@/lib/db/queries";
import type { EntityType } from "@/types";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const entityType = searchParams.get("entityType") as EntityType | null;
    const minConfidence = searchParams.get("minConfidence");

    const [graphData, stats] = await Promise.all([
      getGraphData({
        entityType: entityType || undefined,
        minConfidence: minConfidence ? parseFloat(minConfidence) : undefined,
      }),
      getKnowledgeStats(),
    ]);

    return NextResponse.json({
      graph: graphData,
      stats,
    });
  } catch (error) {
    console.error("Graph API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch graph data" },
      { status: 500 }
    );
  }
}
