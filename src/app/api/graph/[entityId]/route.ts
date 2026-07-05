// ============================================================
// SMRIJAAL AI — Entity Detail API
// GET: Fetch entity with relationships, facts, contradictions
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { getEntityById, findContradictions } from "@/lib/db/queries";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ entityId: string }> }
) {
  try {
    const { entityId } = await params;
    const entity = await getEntityById(entityId);

    if (!entity) {
      return NextResponse.json(
        { error: "Entity not found" },
        { status: 404 }
      );
    }

    const contradictions = await findContradictions(entityId);

    return NextResponse.json({
      entity,
      contradictions,
    });
  } catch (error) {
    console.error("Entity API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch entity" },
      { status: 500 }
    );
  }
}
