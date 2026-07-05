// ============================================================
// SMRIJAAL AI — Research Status API (SSE)
// GET: Stream pipeline progress updates
// ============================================================
import { NextRequest } from "next/server";
import { getJobState } from "@/lib/agent/pipeline";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  const state = getJobState(jobId);

  if (!state) {
    return new Response(JSON.stringify({ error: "Job not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({
    jobId: state.jobId,
    topic: state.topic,
    currentStep: state.currentStep,
    synthesis: state.synthesis || null,
    stats: state.stats,
    logs: state.logs,
    memoryEvents: state.memoryEvents,
    rejectedItems: state.rejectedItems,
    error: state.error,
  }), {
    headers: { "Content-Type": "application/json" },
  });
}
