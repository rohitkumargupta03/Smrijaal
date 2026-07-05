// ============================================================
// SMRIJAAL AI — Research Start API
// POST: Start autonomous research pipeline for a topic
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { runResearchPipeline } from "@/lib/agent/pipeline";
import { v4 as uuidv4 } from "uuid";

export async function POST(req: NextRequest) {
  try {
    const { topic } = await req.json();

    if (!topic || typeof topic !== "string" || topic.trim().length === 0) {
      return NextResponse.json(
        { error: "Topic is required" },
        { status: 400 }
      );
    }

    const jobId = uuidv4();

    // Fire and forget — pipeline runs in the background.
    // Do NOT await this and do NOT race it against a timeout.
    runResearchPipeline(topic.trim(), jobId).catch((err) => {
      console.error("Background pipeline error:", err);
    });

    // Return immediately so the frontend can start polling right away
    return NextResponse.json({
      jobId,
      status: "planning",
      topic: topic.trim(),
    });
  } catch (error) {
    console.error("Research start error:", error);
    return NextResponse.json(
      { error: "Failed to start research pipeline" },
      { status: 500 }
    );
  }
}
