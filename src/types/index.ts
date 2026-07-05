// ============================================================
// SMRIJAAL AI — Core Type Definitions
// AI-Native Intelligence Workspace
// ============================================================

// --- Database Enums ---
export type SourceType =
  | "url"
  | "pdf"
  | "docx"
  | "xlsx"
  | "image"
  | "audio"
  | "video"
  | "youtube"
  | "search_result";

export type EntityType =
  | "person"
  | "organization"
  | "concept"
  | "place"
  | "event"
  | "technology"
  | "theory"
  | "process"
  | "metric"
  | "other";

export type FactStatus =
  | "active"
  | "deprecated"
  | "contradicted"
  | "superseded";

export type KnowledgeObjectType = "decision" | "question" | "insight";

export type MemoryAction =
  | "created"
  | "reinforced"
  | "modified"
  | "contradicted"
  | "deprecated";

export type MemoryTargetType = "fact" | "entity" | "relationship";

// --- Database Models ---
export interface Source {
  id: string;
  type: SourceType;
  title: string | null;
  origin_url: string | null;
  file_url: string | null;
  raw_content: string | null;
  fetched_at: string;
  session_id: string | null;
}

export interface Entity {
  id: string;
  name: string;
  type: EntityType;
  description: string | null;
  confidence: number;
  created_at: string;
  updated_at: string;
}

export interface Fact {
  id: string;
  statement: string;
  entity_id: string | null;
  confidence: number;
  status: FactStatus;
  created_at: string;
  updated_at: string;
}

export interface Relationship {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  relation_type: string;
  confidence: number;
  created_at: string;
}

export interface Evidence {
  id: string;
  fact_id: string;
  source_id: string;
  excerpt: string | null;
  supports: boolean;
  strength: number;
  created_at: string;
}

export interface KnowledgeObject {
  id: string;
  type: KnowledgeObjectType;
  content: string;
  related_entity_ids: string[];
  confidence: number;
  obvious: boolean;
  created_at: string;
}

export interface MemoryLogEntry {
  id: string;
  target_type: MemoryTargetType;
  target_id: string;
  action: MemoryAction;
  previous_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}

export interface Session {
  id: string;
  topic: string | null;
  summary: string | null;
  created_at: string;
}

// --- Enriched / Joined Types ---
export interface FactWithEvidence extends Fact {
  evidence: Evidence[];
  entity?: Entity;
}

export interface EntityWithRelationships extends Entity {
  facts: Fact[];
  outgoing_relationships: (Relationship & { target_entity: Entity })[];
  incoming_relationships: (Relationship & { source_entity: Entity })[];
}

export interface TraceChain {
  fact: Fact;
  evidence: (Evidence & { source: Source })[];
  entity: Entity | null;
}

// --- Graph Visualization ---
export interface GraphNode {
  id: string;
  name: string;
  type: EntityType;
  confidence: number;
  factCount: number;
  val: number; // node size
  color: string;
}

export interface GraphLink {
  source: string;
  target: string;
  relation_type: string;
  confidence: number;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

// --- LangGraph Pipeline ---
export type PipelineStep =
  | "planning"
  | "searching"
  | "ingesting"
  | "extracting"
  | "filtering"
  | "updating_graph"
  | "reconciling_memory"
  | "synthesizing"
  | "completed"
  | "error";

export interface PipelineProgress {
  jobId: string;
  topic: string;
  currentStep: PipelineStep;
  steps: {
    step: PipelineStep;
    status: "pending" | "running" | "completed" | "error";
    message?: string;
    startedAt?: string;
    completedAt?: string;
  }[];
  logs: PipelineLog[];
  synthesis?: string;
  stats?: {
    sourcesGathered: number;
    entitiesExtracted: number;
    factsExtracted: number;
    relationshipsFound: number;
    insightsGenerated: number;
    contradictionsDetected: number;
    noiseRejected: number;
  };
  error?: string;
}

export interface PipelineLog {
  timestamp: string;
  step: PipelineStep;
  level: "info" | "warn" | "error" | "debug";
  message: string;
  data?: Record<string, unknown>;
}

// --- Extraction Schema (what Gemini outputs) ---
export interface ExtractionResult {
  entities: {
    name: string;
    type: EntityType;
    description: string;
    confidence: number;
  }[];
  facts: {
    statement: string;
    entity_name: string;
    confidence: number;
    evidence_excerpt: string;
  }[];
  relationships: {
    source_entity: string;
    target_entity: string;
    relation_type: string;
    confidence: number;
  }[];
  insights: {
    content: string;
    type: KnowledgeObjectType;
    obvious: boolean;
    related_entities: string[];
    confidence: number;
  }[];
  decisions: {
    content: string;
    related_entities: string[];
    confidence: number;
  }[];
  questions: {
    content: string;
    related_entities: string[];
  }[];
}

// --- Chat Types ---
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  timestamp: string;
  traceData?: {
    knowledgeUsed: Fact[];
    evidenceUsed: Evidence[];
    sourcesUsed: Source[];
    confidence: number;
  };
}

export interface Citation {
  factId: string;
  statement: string;
  confidence: number;
  sourceCount: number;
  supports: number;
  contradicts: number;
}

// --- Knowledge Stats ---
export interface KnowledgeStats {
  entityCount: number;
  factCount: number;
  sourceCount: number;
  relationshipCount: number;
  insightCount: number;
  contradictionCount: number;
  lastUpdated: string | null;
  sessions: number;
}

// --- API Request/Response Types ---
export interface ResearchStartRequest {
  topic: string;
}

export interface ResearchStartResponse {
  jobId: string;
  sessionId: string;
}

export interface ChatRequest {
  message: string;
  sessionId?: string;
}

export interface ChatResponse {
  message: ChatMessage;
  memoryUpdates?: MemoryLogEntry[];
}

export interface UploadRequest {
  file: File;
  sessionId?: string;
}

export interface UploadResponse {
  sourceId: string;
  extractionSummary: string;
  entitiesFound: number;
  factsFound: number;
}
