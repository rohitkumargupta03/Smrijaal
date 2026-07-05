// ============================================================
// SMRIJAAL AI — Pipeline Runner
// Executes the full autonomous research pipeline
// ============================================================
import { createInitialState, type PipelineState } from "./state";
import {
  plannerNode,
  webSearchNode,
  ingestionNode,
  extractionNode,
  noiseFilterNode,
  graphUpdateNode,
  memoryReconciliationNode,
  synthesisNode,
} from "./nodes";
import { createSession, updateSessionSummary } from "@/lib/db/queries";
import { v4 as uuidv4 } from "uuid";

// In-memory job store (for SSE status updates)
const globalStore = (globalThis as any).jobStore || new Map<string, PipelineState>();
if (!(globalThis as any).jobStore) {
  (globalThis as any).jobStore = globalStore;
}
const jobStore = globalStore;

export function getJobState(jobId: string): PipelineState | undefined {
  return jobStore.get(jobId);
}

export function getAllJobs(): Map<string, PipelineState> {
  return jobStore;
}

// ============================================================
// Run the full pipeline
// ============================================================
export async function runResearchPipeline(
  topic: string,
  jobId: string = uuidv4(),
  onProgress?: (state: PipelineState) => void
): Promise<PipelineState> {
  // Sync init so the frontend can poll immediately without 404
  let state = createInitialState(topic, "pending-session", jobId);
  jobStore.set(jobId, state);

  // Create session
  let session;
  try {
    session = await createSession(topic);
  } catch {
    // If DB not available, create mock session
    session = { id: uuidv4() };
  }

  // Update with actual session ID
  state.sessionId = session.id;
  jobStore.set(jobId, state);

  const notifyProgress = (s: PipelineState) => {
    jobStore.set(jobId, s);
    onProgress?.(s);
  };

  // Execute pipeline nodes sequentially
  const nodes = [
    { fn: plannerNode, name: "planning" },
    { fn: webSearchNode, name: "searching" },
    { fn: ingestionNode, name: "ingesting" },
    { fn: extractionNode, name: "extracting" },
    { fn: noiseFilterNode, name: "filtering" },
    { fn: graphUpdateNode, name: "updating_graph" },
    { fn: memoryReconciliationNode, name: "reconciling_memory" },
    { fn: synthesisNode, name: "synthesizing" },
  ] as const;

  for (const node of nodes) {
    try {
      notifyProgress(state);
      state = await node.fn(state);

      if (state.error) {
        notifyProgress(state);
        break;
      }
    } catch (error) {
      state = {
        ...state,
        currentStep: "error",
        error: `Pipeline failed at ${node.name}: ${error}`,
      };
      notifyProgress(state);
      break;
    }
  }

  // Update session summary
  if (state.synthesis) {
    try {
      await updateSessionSummary(session.id, state.synthesis.slice(0, 500));
    } catch {
      // Session update is non-critical
    }
  }

  notifyProgress(state);
  return state;
}
