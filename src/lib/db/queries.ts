// ============================================================
// SMRIJAAL AI — Database Query Functions
// Knowledge Graph + Memory + Evidence CRUD
// ============================================================
import { getServerSupabase } from "./client";
import type {
  Entity,
  EntityType,
  Fact,
  FactStatus,
  Relationship,
  Evidence,
  Source,
  SourceType,
  KnowledgeObject,
  KnowledgeObjectType,
  MemoryLogEntry,
  MemoryAction,
  MemoryTargetType,
  Session,
  KnowledgeStats,
  GraphData,
  GraphNode,
  GraphLink,
  TraceChain,
  EntityWithRelationships,
} from "@/types";

const db = () => getServerSupabase();

// ============================================================
// Sessions
// ============================================================
export async function createSession(topic: string): Promise<Session> {
  const { data, error } = await db()
    .from("sessions")
    .insert({ topic })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateSessionSummary(id: string, summary: string) {
  const { error } = await db()
    .from("sessions")
    .update({ summary })
    .eq("id", id);
  if (error) throw error;
}

export async function getRecentSessions(limit = 10): Promise<Session[]> {
  const { data, error } = await db()
    .from("sessions")
    .select()
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

// ============================================================
// Sources
// ============================================================
export async function createSource(source: {
  type: SourceType;
  title?: string;
  origin_url?: string;
  file_url?: string;
  raw_content?: string;
  session_id?: string;
}): Promise<Source> {
  const { data, error } = await db()
    .from("sources")
    .insert(source)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ============================================================
// Entities
// ============================================================
export async function upsertEntity(entity: {
  name: string;
  type: EntityType;
  description?: string;
  confidence?: number;
}): Promise<Entity> {
  // Try to find existing entity by name (case-insensitive)
  const { data: existing } = await db()
    .from("entities")
    .select()
    .ilike("name", entity.name)
    .single();

  if (existing) {
    // Update if new confidence is higher or description is richer
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (entity.confidence && entity.confidence > existing.confidence) {
      updates.confidence = entity.confidence;
    }
    if (entity.description && (!existing.description || entity.description.length > existing.description.length)) {
      updates.description = entity.description;
    }
    const { data, error } = await db()
      .from("entities")
      .update(updates)
      .eq("id", existing.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await db()
    .from("entities")
    .insert(entity)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getEntityById(id: string): Promise<EntityWithRelationships | null> {
  const { data: entity, error } = await db()
    .from("entities")
    .select()
    .eq("id", id)
    .single();
  if (error || !entity) return null;

  const [factsRes, outRelRes, inRelRes] = await Promise.all([
    db().from("facts").select().eq("entity_id", id).eq("status", "active"),
    db()
      .from("relationships")
      .select("*, target_entity:entities!relationships_target_entity_id_fkey(*)")
      .eq("source_entity_id", id),
    db()
      .from("relationships")
      .select("*, source_entity:entities!relationships_source_entity_id_fkey(*)")
      .eq("target_entity_id", id),
  ]);

  return {
    ...entity,
    facts: factsRes.data || [],
    outgoing_relationships: outRelRes.data || [],
    incoming_relationships: inRelRes.data || [],
  };
}

export async function searchEntities(query: string, limit = 20): Promise<Entity[]> {
  const { data, error } = await db()
    .from("entities")
    .select()
    .ilike("name", `%${query}%`)
    .order("confidence", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getAllEntities(): Promise<Entity[]> {
  const { data, error } = await db()
    .from("entities")
    .select()
    .order("confidence", { ascending: false });
  if (error) throw error;
  return data || [];
}

// ============================================================
// Facts
// ============================================================
export async function createFact(fact: {
  statement: string;
  entity_id?: string;
  confidence?: number;
}): Promise<Fact> {
  const { data, error } = await db()
    .from("facts")
    .insert(fact)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateFactStatus(id: string, status: FactStatus) {
  const { error } = await db()
    .from("facts")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function updateFactConfidence(id: string, confidence: number) {
  const { error } = await db()
    .from("facts")
    .update({ confidence, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function getFactsByEntity(entityId: string): Promise<Fact[]> {
  const { data, error } = await db()
    .from("facts")
    .select()
    .eq("entity_id", entityId)
    .eq("status", "active")
    .order("confidence", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getActiveFactsByStatement(searchText: string): Promise<Fact[]> {
  const { data, error } = await db()
    .from("facts")
    .select()
    .eq("status", "active")
    .ilike("statement", `%${searchText}%`)
    .limit(10);
  if (error) throw error;
  return data || [];
}

// ============================================================
// Relationships
// ============================================================
export async function upsertRelationship(rel: {
  source_entity_id: string;
  target_entity_id: string;
  relation_type: string;
  confidence?: number;
}): Promise<Relationship> {
  // Check if relationship already exists
  const { data: existing } = await db()
    .from("relationships")
    .select()
    .eq("source_entity_id", rel.source_entity_id)
    .eq("target_entity_id", rel.target_entity_id)
    .eq("relation_type", rel.relation_type)
    .single();

  if (existing) {
    // Reinforce confidence
    const newConfidence = Math.min(1, (existing.confidence || 0.5) + 0.1);
    const { data, error } = await db()
      .from("relationships")
      .update({ confidence: newConfidence })
      .eq("id", existing.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await db()
    .from("relationships")
    .insert(rel)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ============================================================
// Evidence
// ============================================================
export async function createEvidence(ev: {
  fact_id: string;
  source_id: string;
  excerpt?: string;
  supports?: boolean;
  strength?: number;
}): Promise<Evidence> {
  const { data, error } = await db()
    .from("evidence")
    .insert(ev)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getEvidenceForFact(factId: string): Promise<(Evidence & { source: Source })[]> {
  const { data, error } = await db()
    .from("evidence")
    .select("*, source:sources(*)")
    .eq("fact_id", factId)
    .order("strength", { ascending: false });
  if (error) throw error;
  return data || [];
}

// ============================================================
// Knowledge Objects
// ============================================================
export async function createKnowledgeObject(ko: {
  type: KnowledgeObjectType;
  content: string;
  related_entity_ids?: string[];
  confidence?: number;
  obvious?: boolean;
}): Promise<KnowledgeObject> {
  const { data, error } = await db()
    .from("knowledge_objects")
    .insert(ko)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getInsights(limit = 20): Promise<KnowledgeObject[]> {
  const { data, error } = await db()
    .from("knowledge_objects")
    .select()
    .eq("type", "insight")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

// ============================================================
// Memory Log
// ============================================================
export async function logMemoryEvent(entry: {
  target_type: MemoryTargetType;
  target_id: string;
  action: MemoryAction;
  previous_value?: Record<string, unknown>;
  new_value?: Record<string, unknown>;
  reason?: string;
}): Promise<MemoryLogEntry> {
  const { data, error } = await db()
    .from("memory_log")
    .insert(entry)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getMemoryLog(limit = 50, offset = 0): Promise<MemoryLogEntry[]> {
  const { data, error } = await db()
    .from("memory_log")
    .select()
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return data || [];
}

export async function getMemoryLogForTarget(
  targetType: MemoryTargetType,
  targetId: string
): Promise<MemoryLogEntry[]> {
  const { data, error } = await db()
    .from("memory_log")
    .select()
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

// ============================================================
// Knowledge Stats
// ============================================================
export async function getKnowledgeStats(): Promise<KnowledgeStats> {
  const { data, error } = await db()
    .from("knowledge_stats")
    .select()
    .single();

  if (error) {
    // Fallback: manual counts
    const [entities, facts, sources, relationships, insights, contradictions, sessions] =
      await Promise.all([
        db().from("entities").select("id", { count: "exact", head: true }),
        db().from("facts").select("id", { count: "exact", head: true }).eq("status", "active"),
        db().from("sources").select("id", { count: "exact", head: true }),
        db().from("relationships").select("id", { count: "exact", head: true }),
        db().from("knowledge_objects").select("id", { count: "exact", head: true }).eq("type", "insight"),
        db().from("facts").select("id", { count: "exact", head: true }).eq("status", "contradicted"),
        db().from("sessions").select("id", { count: "exact", head: true }),
      ]);

    return {
      entityCount: entities.count || 0,
      factCount: facts.count || 0,
      sourceCount: sources.count || 0,
      relationshipCount: relationships.count || 0,
      insightCount: insights.count || 0,
      contradictionCount: contradictions.count || 0,
      lastUpdated: null,
      sessions: sessions.count || 0,
    };
  }

  return {
    entityCount: data.entity_count,
    factCount: data.active_fact_count,
    sourceCount: data.source_count,
    relationshipCount: data.relationship_count,
    insightCount: data.insight_count,
    contradictionCount: data.contradiction_count,
    lastUpdated: data.last_updated,
    sessions: data.session_count,
  };
}

// ============================================================
// Graph Data (for visualization)
// ============================================================
const CONFIDENCE_COLORS = {
  high: "#14b8a6",    // teal-500
  medium: "#f59e0b",  // amber-500
  low: "#71717a",     // zinc-500
  contradicted: "#ef4444", // red-500
};

function getConfidenceColor(confidence: number, status?: string): string {
  if (status === "contradicted") return CONFIDENCE_COLORS.contradicted;
  if (confidence >= 0.7) return CONFIDENCE_COLORS.high;
  if (confidence >= 0.4) return CONFIDENCE_COLORS.medium;
  return CONFIDENCE_COLORS.low;
}

export async function getGraphData(filters?: {
  entityType?: EntityType;
  minConfidence?: number;
}): Promise<GraphData> {
  let entityQuery = db().from("entities").select();
  if (filters?.entityType) {
    entityQuery = entityQuery.eq("type", filters.entityType);
  }
  if (filters?.minConfidence) {
    entityQuery = entityQuery.gte("confidence", filters.minConfidence);
  }

  const [entitiesRes, relationshipsRes, factsRes] = await Promise.all([
    entityQuery,
    db().from("relationships").select(),
    db().from("facts").select("entity_id").eq("status", "active"),
  ]);

  const entities = entitiesRes.data || [];
  const relationships = relationshipsRes.data || [];
  const factCounts: Record<string, number> = {};
  (factsRes.data || []).forEach((f: { entity_id: string }) => {
    if (f.entity_id) {
      factCounts[f.entity_id] = (factCounts[f.entity_id] || 0) + 1;
    }
  });

  const entityIds = new Set(entities.map((e: Entity) => e.id));

  const nodes: GraphNode[] = entities.map((e: Entity) => ({
    id: e.id,
    name: e.name,
    type: e.type as EntityType,
    confidence: e.confidence,
    factCount: factCounts[e.id] || 0,
    val: Math.max(2, (factCounts[e.id] || 0) * 2 + e.confidence * 5),
    color: getConfidenceColor(e.confidence),
  }));

  const links: GraphLink[] = relationships
    .filter((r: Relationship) => entityIds.has(r.source_entity_id) && entityIds.has(r.target_entity_id))
    .map((r: Relationship) => ({
      source: r.source_entity_id,
      target: r.target_entity_id,
      relation_type: r.relation_type,
      confidence: r.confidence,
    }));

  return { nodes, links };
}

// ============================================================
// Traceability
// ============================================================
export async function getTraceChain(factId: string): Promise<TraceChain | null> {
  const { data: fact, error: factError } = await db()
    .from("facts")
    .select()
    .eq("id", factId)
    .single();

  if (factError || !fact) return null;

  const [evidenceRes, entityRes] = await Promise.all([
    db()
      .from("evidence")
      .select("*, source:sources(*)")
      .eq("fact_id", factId)
      .order("strength", { ascending: false }),
    fact.entity_id
      ? db().from("entities").select().eq("id", fact.entity_id).single()
      : Promise.resolve({ data: null }),
  ]);

  return {
    fact,
    evidence: evidenceRes.data || [],
    entity: entityRes.data,
  };
}

// ============================================================
// Contradiction Detection (Graph capability vectors can't do)
// ============================================================
export async function findContradictions(entityId: string): Promise<{
  fact: Fact;
  contradicting_facts: Fact[];
  contradicting_evidence: Evidence[];
}[]> {
  // Get all facts for entity
  const { data: facts } = await db()
    .from("facts")
    .select()
    .eq("entity_id", entityId);

  if (!facts || facts.length === 0) return [];

  const contradictions = [];

  for (const fact of facts) {
    // Find evidence that contradicts this fact
    const { data: contraEvidence } = await db()
      .from("evidence")
      .select("*, source:sources(*)")
      .eq("fact_id", fact.id)
      .eq("supports", false);

    // Find other facts on same entity that are contradicted
    const contradictingFacts = facts.filter(
      (f: Fact) =>
        f.id !== fact.id &&
        (f.status === "contradicted" || fact.status === "contradicted")
    );

    if ((contraEvidence && contraEvidence.length > 0) || contradictingFacts.length > 0) {
      contradictions.push({
        fact,
        contradicting_facts: contradictingFacts,
        contradicting_evidence: contraEvidence || [],
      });
    }
  }

  return contradictions;
}
