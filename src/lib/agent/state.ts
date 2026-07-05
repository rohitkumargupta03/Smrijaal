// ============================================================
// SMRIJAAL AI — LangGraph Pipeline State Definition
// ============================================================
import type {
  PipelineStep,
  PipelineLog,
  ExtractionResult,
} from "@/types";

export interface PipelineState {
  // Input
  topic: string;
  sessionId: string;
  jobId: string;

  // Planner output
  subQueries: {
    query: string;
    purpose: string;
    angle: string;
  }[];

  // Search results
  searchResults: {
    url: string;
    title: string;
    content: string;
    score: number;
  }[];

  // Cleaned content
  cleanedContent: {
    sourceId: string;
    content: string;
    title: string;
    url: string;
  }[];

  // Extraction results
  extraction: ExtractionResult | null;

  // Noise filter results
  filteredExtraction: ExtractionResult | null;
  rejectedItems: {
    type: string;
    content: string;
    reason: string;
  }[];

  // Graph update results
  graphUpdates: {
    entitiesCreated: number;
    factsCreated: number;
    relationshipsCreated: number;
    evidenceLinked: number;
  };

  // Memory reconciliation results
  memoryEvents: {
    action: string;
    targetType: string;
    reason: string;
    factStatement?: string;
  }[];

  // Synthesis
  synthesis: string;

  // Pipeline tracking
  currentStep: PipelineStep;
  logs: PipelineLog[];
  error: string | null;

  // Stats
  stats: {
    sourcesGathered: number;
    entitiesExtracted: number;
    factsExtracted: number;
    relationshipsFound: number;
    insightsGenerated: number;
    contradictionsDetected: number;
    noiseRejected: number;
  };
}

export function createInitialState(
  topic: string,
  sessionId: string,
  jobId: string
): PipelineState {
  return {
    topic,
    sessionId,
    jobId,
    subQueries: [],
    searchResults: [],
    cleanedContent: [],
    extraction: null,
    filteredExtraction: null,
    rejectedItems: [],
    graphUpdates: {
      entitiesCreated: 0,
      factsCreated: 0,
      relationshipsCreated: 0,
      evidenceLinked: 0,
    },
    memoryEvents: [],
    synthesis: "",
    currentStep: "planning",
    logs: [],
    error: null,
    stats: {
      sourcesGathered: 0,
      entitiesExtracted: 0,
      factsExtracted: 0,
      relationshipsFound: 0,
      insightsGenerated: 0,
      contradictionsDetected: 0,
      noiseRejected: 0,
    },
  };
}

export function addLog(
  state: PipelineState,
  step: PipelineStep,
  level: PipelineLog["level"],
  message: string,
  data?: Record<string, unknown>
): PipelineState {
  return {
    ...state,
    logs: [
      ...state.logs,
      {
        timestamp: new Date().toISOString(),
        step,
        level,
        message,
        data,
      },
    ],
  };
}
