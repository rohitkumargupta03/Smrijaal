// ============================================================
// SMRIJAAL AI — LangGraph Pipeline: All Nodes
// Autonomous research pipeline from topic → knowledge
// ============================================================
import { formatError } from '@/lib/utils/error';
import { generateStructuredOutput, generateText } from "@/lib/llm/gemini";
import {
  buildPlannerPrompt,
  buildExtractionPrompt,
  buildNoiseFilterPrompt,
  buildMemoryReconciliationPrompt,
  buildSynthesisPrompt,
  PLANNER_SYSTEM_PROMPT,
  EXTRACTION_SYSTEM_PROMPT,
  NOISE_FILTER_SYSTEM_PROMPT,
  MEMORY_RECONCILIATION_SYSTEM_PROMPT,
  SYNTHESIS_SYSTEM_PROMPT,
} from "@/lib/prompts";
import {
  createSource,
  upsertEntity,
  createFact,
  upsertRelationship,
  createEvidence,
  createKnowledgeObject,
  logMemoryEvent,
  getActiveFactsByStatement,
  getAllEntities,
  updateFactConfidence,
  updateFactStatus,
} from "@/lib/db/queries";
import { upsertVectors } from "@/lib/vector/client";
import type { PipelineState } from "./state";
import { addLog } from "./state";
import type { ExtractionResult, PipelineStep as PipelineStepType } from "@/types";

// ============================================================
// Node 1: Planner — breaks topic into sub-queries
// ============================================================
export async function plannerNode(state: PipelineState): Promise<PipelineState> {
  let s = { ...state, currentStep: "planning" as PipelineStepType };
  s = addLog(s, "planning", "info", `Planning research for topic: "${s.topic}"`);

  try {
    const result = await generateStructuredOutput<{
      sub_queries: { query: string; purpose: string; angle: string }[];
    }>(buildPlannerPrompt(s.topic), PLANNER_SYSTEM_PROMPT);

    s.subQueries = result.sub_queries || [];
    s = addLog(s, "planning", "info", `Generated ${s.subQueries.length} sub-queries`, {
      queries: s.subQueries.map((q) => q.query),
    });
  } catch (error) {
    s = addLog(s, "planning", "error", `Planning failed: ${formatError(error)}`);
    s.error = `Planning failed: ${formatError(error)}`;
  }

  return s;
}

// ============================================================
// Node 2: Web Search — uses Tavily API
// ============================================================
export async function webSearchNode(state: PipelineState): Promise<PipelineState> {
  let s = { ...state, currentStep: "searching" as PipelineStepType };
  s = addLog(s, "searching", "info", "Starting web search...");

  const tavilyApiKey = process.env.TAVILY_API_KEY;

  if (!tavilyApiKey) {
    s = addLog(s, "searching", "warn", "Tavily API key not configured, using Gemini for research");
    // Fallback: use Gemini to generate research content
    try {
      const researchContent = await generateText(
        `Research the topic "${s.topic}" comprehensively. Cover these angles:\n${s.subQueries.map((q) => `- ${q.query}: ${q.purpose}`).join("\n")}\n\nProvide detailed, factual information with specific examples, statistics, and expert opinions where available.`,
        "You are an expert researcher. Provide comprehensive, factual research content."
      );

      s.searchResults = [
        {
          url: "gemini-research",
          title: `Research: ${s.topic}`,
          content: researchContent,
          score: 0.8,
        },
      ];
      s.stats.sourcesGathered = 1;
      s = addLog(s, "searching", "info", "Generated research content via Gemini");
    } catch (error) {
      s = addLog(s, "searching", "error", `Gemini research failed: ${formatError(error)}`);
    }
    return s;
  }

  for (const subQuery of s.subQueries) {
    try {
      const response = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          api_key: tavilyApiKey,
          query: subQuery.query,
          search_depth: "basic",
          max_results: 5,
          include_raw_content: false,
        }),
      });

      if (!response.ok) {
        s = addLog(s, "searching", "warn", `Search failed for: ${subQuery.query}`);
        continue;
      }

      const data = await response.json();
      const results = (data.results || []).map(
        (r: { url: string; title: string; content: string; score: number }) => ({
          url: r.url,
          title: r.title,
          content: r.content,
          score: r.score || 0.5,
        })
      );

      s.searchResults.push(...results);
      s = addLog(s, "searching", "info", `Found ${results.length} results for: "${subQuery.query}"`);
    } catch (error) {
      s = addLog(s, "searching", "warn", `Search error for "${subQuery.query}": ${formatError(error)}`);
    }
  }

  s.stats.sourcesGathered = s.searchResults.length;
  s = addLog(s, "searching", "info", `Total sources gathered: ${s.searchResults.length}`);
  return s;
}

// ============================================================
// Node 3: Ingestion & Cleansing
// ============================================================
export async function ingestionNode(state: PipelineState): Promise<PipelineState> {
  let s = { ...state, currentStep: "ingesting" as PipelineStepType };
  s = addLog(s, "ingesting", "info", "Cleaning and deduplicating content...");

  const seen = new Set<string>();
  const cleaned: typeof s.cleanedContent = [];

  for (const result of s.searchResults) {
    // Skip very short content
    if (result.content.length < 50) {
      s = addLog(s, "ingesting", "debug", `Skipped (too short): ${result.title}`);
      continue;
    }

    // Simple dedup: check for near-duplicate content
    const contentFingerprint = result.content
      .toLowerCase()
      .replace(/\s+/g, " ")
      .slice(0, 200);

    if (seen.has(contentFingerprint)) {
      s = addLog(s, "ingesting", "debug", `Skipped (duplicate): ${result.title}`);
      continue;
    }
    seen.add(contentFingerprint);

    // Store source in database
    try {
      const source = await createSource({
        type: "search_result",
        title: result.title,
        origin_url: result.url,
        raw_content: result.content,
        session_id: s.sessionId,
      });

      cleaned.push({
        sourceId: source.id,
        content: result.content,
        title: result.title,
        url: result.url,
      });
    } catch (error) {
      s = addLog(s, "ingesting", "warn", `Failed to store source: ${formatError(error)}`);
    }
  }

  s.cleanedContent = cleaned;
  s = addLog(s, "ingesting", "info", `Cleaned: ${cleaned.length} of ${s.searchResults.length} sources kept`);
  return s;
}

// ============================================================
// Node 4: Extraction — Gemini structured output
// ============================================================
export async function extractionNode(state: PipelineState): Promise<PipelineState> {
  let s = { ...state, currentStep: "extracting" as PipelineStepType };
  s = addLog(s, "extracting", "info", "Extracting knowledge from sources...");

  // Combine all cleaned content
  const combinedContent = s.cleanedContent
    .map((c) => `--- Source: ${c.title} (${c.url}) ---\n${c.content}`)
    .join("\n\n");

  if (!combinedContent) {
    s = addLog(s, "extracting", "error", "No content to extract from");
    return s;
  }

  try {
    const extraction = await generateStructuredOutput<ExtractionResult>(
      buildExtractionPrompt(combinedContent, s.topic),
      EXTRACTION_SYSTEM_PROMPT
    );

    s.extraction = extraction;
    s.stats.entitiesExtracted = extraction.entities?.length || 0;
    s.stats.factsExtracted = extraction.facts?.length || 0;
    s.stats.relationshipsFound = extraction.relationships?.length || 0;
    s.stats.insightsGenerated = extraction.insights?.length || 0;

    s = addLog(s, "extracting", "info", `Extracted: ${s.stats.entitiesExtracted} entities, ${s.stats.factsExtracted} facts, ${s.stats.relationshipsFound} relationships, ${s.stats.insightsGenerated} insights`);
  } catch (error) {
    s = addLog(s, "extracting", "error", `Extraction failed: ${formatError(error)}`);
    s.error = `Extraction failed: ${formatError(error)}`;
  }

  return s;
}

// ============================================================
// Node 5: Noise Filter
// ============================================================
export async function noiseFilterNode(state: PipelineState): Promise<PipelineState> {
  let s = { ...state, currentStep: "filtering" as PipelineStepType };
  s = addLog(s, "filtering", "info", "Filtering noise from extracted knowledge...");

  if (!s.extraction) {
    s = addLog(s, "filtering", "warn", "No extraction to filter");
    s.filteredExtraction = null;
    return s;
  }

  // Build candidates for noise evaluation
  const candidates = [
    ...(s.extraction.facts || []).map((f, i) => ({
      id: `fact_${i}`,
      type: "fact",
      content: f.statement,
    })),
    ...(s.extraction.insights || []).map((ins, i) => ({
      id: `insight_${i}`,
      type: "insight",
      content: ins.content,
    })),
  ];

  if (candidates.length === 0) {
    s.filteredExtraction = s.extraction;
    return s;
  }

  try {
    const filterResult = await generateStructuredOutput<{
      evaluations: {
        id: string;
        keep: boolean;
        score: number;
        reason: string;
      }[];
    }>(
      buildNoiseFilterPrompt(candidates, s.topic),
      NOISE_FILTER_SYSTEM_PROMPT
    );

    const keepSet = new Set(
      (filterResult.evaluations || [])
        .filter((e) => e.keep)
        .map((e) => e.id)
    );

    const rejected = (filterResult.evaluations || [])
      .filter((e) => !e.keep)
      .map((e) => {
        const candidate = candidates.find((c) => c.id === e.id);
        return {
          type: candidate?.type || "unknown",
          content: candidate?.content || "",
          reason: e.reason,
        };
      });

    s.rejectedItems = rejected;
    s.stats.noiseRejected = rejected.length;

    // Filter extraction
    s.filteredExtraction = {
      entities: s.extraction.entities, // Keep all entities
      facts: (s.extraction.facts || []).filter((_, i) => keepSet.has(`fact_${i}`)),
      relationships: s.extraction.relationships, // Keep all relationships
      insights: (s.extraction.insights || []).filter((_, i) =>
        keepSet.has(`insight_${i}`)
      ),
      decisions: s.extraction.decisions || [],
      questions: s.extraction.questions || [],
    };

    s = addLog(
      s,
      "filtering",
      "info",
      `Noise filter: kept ${s.filteredExtraction.facts.length} facts, rejected ${rejected.length} items`
    );

    if (rejected.length > 0) {
      s = addLog(s, "filtering", "debug", `Rejected items: ${rejected.map((r) => `"${r.content.slice(0, 50)}..." (${r.reason})`).join("; ")}`);
    }
  } catch (error) {
    s = addLog(s, "filtering", "warn", `Noise filter failed, keeping all: ${formatError(error)}`);
    s.filteredExtraction = s.extraction;
  }

  return s;
}

// ============================================================
// Node 6: Graph Update — upsert to Postgres + Pinecone
// ============================================================
export async function graphUpdateNode(state: PipelineState): Promise<PipelineState> {
  let s = { ...state, currentStep: "updating_graph" as PipelineStepType };
  s = addLog(s, "updating_graph", "info", "Updating knowledge graph...");

  const extraction = s.filteredExtraction || s.extraction;
  if (!extraction) {
    s = addLog(s, "updating_graph", "warn", "No extraction data to update graph");
    return s;
  }

  const entityMap: Record<string, string> = {}; // name → id mapping
  const vectorsToUpsert: {
    id: string;
    text: string;
    metadata: {
      source_id?: string;
      fact_id?: string;
      entity_id?: string;
      chunk_text: string;
      type?: string;
    };
  }[] = [];

  // 1. Upsert entities
  for (const entityData of extraction.entities || []) {
    try {
      const entity = await upsertEntity({
        name: entityData.name,
        type: entityData.type,
        description: entityData.description,
        confidence: entityData.confidence,
      });
      entityMap[entityData.name.toLowerCase()] = entity.id;
      s.graphUpdates.entitiesCreated++;

      // Log memory event
      await logMemoryEvent({
        target_type: "entity",
        target_id: entity.id,
        action: "created",
        new_value: { name: entityData.name, type: entityData.type },
        reason: `Extracted from research on "${s.topic}"`,
      });
    } catch (error) {
      s = addLog(s, "updating_graph", "warn", `Failed to upsert entity "${entityData.name}": ${formatError(error)}`);
    }
  }

  // 2. Create facts with evidence links
  const sourceId = s.cleanedContent[0]?.sourceId; // Primary source
  for (const factData of extraction.facts || []) {
    try {
      const entityId = entityMap[factData.entity_name?.toLowerCase()] || null;
      const fact = await createFact({
        statement: factData.statement,
        entity_id: entityId || undefined,
        confidence: factData.confidence,
      });
      s.graphUpdates.factsCreated++;

      // Link evidence to source
      if (sourceId) {
        await createEvidence({
          fact_id: fact.id,
          source_id: sourceId,
          excerpt: factData.evidence_excerpt,
          supports: true,
          strength: factData.confidence,
        });
        s.graphUpdates.evidenceLinked++;
      }

      // Prepare vector for Pinecone
      vectorsToUpsert.push({
        id: `fact_${fact.id}`,
        text: factData.statement,
        metadata: {
          fact_id: fact.id,
          entity_id: entityId || undefined,
          source_id: sourceId,
          chunk_text: factData.statement,
          type: "fact",
        },
      });

      // Log memory event
      await logMemoryEvent({
        target_type: "fact",
        target_id: fact.id,
        action: "created",
        new_value: { statement: factData.statement, confidence: factData.confidence },
        reason: `Extracted from research on "${s.topic}"`,
      });
    } catch (error) {
      s = addLog(s, "updating_graph", "warn", `Failed to create fact: ${formatError(error)}`);
    }
  }

  // 3. Create relationships
  for (const relData of extraction.relationships || []) {
    const sourceEntityId = entityMap[relData.source_entity?.toLowerCase()];
    const targetEntityId = entityMap[relData.target_entity?.toLowerCase()];

    if (sourceEntityId && targetEntityId) {
      try {
        await upsertRelationship({
          source_entity_id: sourceEntityId,
          target_entity_id: targetEntityId,
          relation_type: relData.relation_type,
          confidence: relData.confidence,
        });
        s.graphUpdates.relationshipsCreated++;
      } catch (error) {
        s = addLog(s, "updating_graph", "warn", `Failed to create relationship: ${formatError(error)}`);
      }
    }
  }

  // 4. Create knowledge objects (insights, decisions, questions)
  for (const insight of extraction.insights || []) {
    try {
      const relatedIds = (insight.related_entities || [])
        .map((name: string) => entityMap[name.toLowerCase()])
        .filter(Boolean);

      await createKnowledgeObject({
        type: "insight",
        content: insight.content,
        related_entity_ids: relatedIds,
        confidence: insight.confidence,
        obvious: insight.obvious,
      });
    } catch (error) {
      s = addLog(s, "updating_graph", "warn", `Failed to create insight: ${formatError(error)}`);
    }
  }

  for (const decision of extraction.decisions || []) {
    try {
      const relatedIds = (decision.related_entities || [])
        .map((name: string) => entityMap[name.toLowerCase()])
        .filter(Boolean);

      await createKnowledgeObject({
        type: "decision",
        content: decision.content,
        related_entity_ids: relatedIds,
        confidence: decision.confidence,
      });
    } catch (error) {
      s = addLog(s, "updating_graph", "warn", `Failed to create decision: ${formatError(error)}`);
    }
  }

  for (const question of extraction.questions || []) {
    try {
      const relatedIds = (question.related_entities || [])
        .map((name: string) => entityMap[name.toLowerCase()])
        .filter(Boolean);

      await createKnowledgeObject({
        type: "question",
        content: question.content,
        related_entity_ids: relatedIds,
      });
    } catch (error) {
      s = addLog(s, "updating_graph", "warn", `Failed to create question: ${formatError(error)}`);
    }
  }

  // 5. Upsert vectors to Pinecone
  try {
    if (vectorsToUpsert.length > 0) {
      await upsertVectors(vectorsToUpsert);
      s = addLog(s, "updating_graph", "info", `Upserted ${vectorsToUpsert.length} vectors to Pinecone`);
    }
  } catch (error) {
    s = addLog(s, "updating_graph", "warn", `Vector upsert failed: ${formatError(error)}`);
  }

  s = addLog(
    s,
    "updating_graph",
    "info",
    `Graph updated: ${s.graphUpdates.entitiesCreated} entities, ${s.graphUpdates.factsCreated} facts, ${s.graphUpdates.relationshipsCreated} relationships, ${s.graphUpdates.evidenceLinked} evidence links`
  );

  return s;
}

// ============================================================
// Node 7: Memory Reconciliation
// ============================================================
export async function memoryReconciliationNode(
  state: PipelineState
): Promise<PipelineState> {
  let s = { ...state, currentStep: "reconciling_memory" as PipelineStepType };
  s = addLog(s, "reconciling_memory", "info", "Reconciling with existing memory...");

  const extraction = s.filteredExtraction || s.extraction;
  if (!extraction || !extraction.facts || extraction.facts.length === 0) {
    s = addLog(s, "reconciling_memory", "info", "No new facts to reconcile");
    return s;
  }

  // Get existing entities and facts for comparison
  try {
    const existingEntities = await getAllEntities();

    if (existingEntities.length === 0) {
      s = addLog(s, "reconciling_memory", "info", "No existing knowledge to reconcile against (first session)");
      return s;
    }

    // Find potentially related existing facts
    const existingFacts: { id: string; statement: string; entity_name: string; confidence: number }[] = [];
    for (const entity of existingEntities.slice(0, 20)) {
      const facts = await getActiveFactsByStatement(entity.name);
      for (const fact of facts) {
        existingFacts.push({
          id: fact.id,
          statement: fact.statement,
          entity_name: entity.name,
          confidence: fact.confidence,
        });
      }
    }

    if (existingFacts.length === 0) {
      s = addLog(s, "reconciling_memory", "info", "No existing facts found for reconciliation");
      return s;
    }

    // Use LLM to compare new facts against existing
    const newFactsForComparison = extraction.facts.slice(0, 20).map((f) => ({
      statement: f.statement,
      entity_name: f.entity_name,
      confidence: f.confidence,
    }));

    const reconciliation = await generateStructuredOutput<{
      reconciliations: {
        new_fact_index: number;
        action: string;
        existing_fact_id: string | null;
        reason: string;
        updated_statement?: string;
      }[];
    }>(
      buildMemoryReconciliationPrompt(newFactsForComparison, existingFacts.slice(0, 20)),
      MEMORY_RECONCILIATION_SYSTEM_PROMPT
    );

    // Apply reconciliation actions
    for (const rec of reconciliation.reconciliations || []) {
      const newFact = newFactsForComparison[rec.new_fact_index];
      if (!newFact) continue;

      switch (rec.action) {
        case "reinforce":
          if (rec.existing_fact_id) {
            const existing = existingFacts.find((f) => f.id === rec.existing_fact_id);
            if (existing) {
              const newConfidence = Math.min(1, existing.confidence + 0.1);
              await updateFactConfidence(rec.existing_fact_id, newConfidence);
              await logMemoryEvent({
                target_type: "fact",
                target_id: rec.existing_fact_id,
                action: "reinforced",
                previous_value: { confidence: existing.confidence },
                new_value: { confidence: newConfidence },
                reason: rec.reason,
              });
              s.memoryEvents.push({
                action: "reinforced",
                targetType: "fact",
                reason: rec.reason,
                factStatement: existing.statement,
              });
            }
          }
          break;

        case "contradict":
          if (rec.existing_fact_id) {
            await updateFactStatus(rec.existing_fact_id, "contradicted");
            await logMemoryEvent({
              target_type: "fact",
              target_id: rec.existing_fact_id,
              action: "contradicted",
              previous_value: { status: "active" },
              new_value: { status: "contradicted" },
              reason: rec.reason,
            });
            s.memoryEvents.push({
              action: "contradicted",
              targetType: "fact",
              reason: rec.reason,
              factStatement: newFact.statement,
            });
            s.stats.contradictionsDetected++;
          }
          break;

        case "modify":
          if (rec.existing_fact_id) {
            await updateFactStatus(rec.existing_fact_id, "superseded");
            await logMemoryEvent({
              target_type: "fact",
              target_id: rec.existing_fact_id,
              action: "modified",
              previous_value: { status: "active" },
              new_value: { status: "superseded", updated_statement: rec.updated_statement },
              reason: rec.reason,
            });
            s.memoryEvents.push({
              action: "modified",
              targetType: "fact",
              reason: rec.reason,
              factStatement: newFact.statement,
            });
          }
          break;

        case "deprecate":
          if (rec.existing_fact_id) {
            await updateFactStatus(rec.existing_fact_id, "deprecated");
            await logMemoryEvent({
              target_type: "fact",
              target_id: rec.existing_fact_id,
              action: "deprecated",
              previous_value: { status: "active" },
              new_value: { status: "deprecated" },
              reason: rec.reason,
            });
            s.memoryEvents.push({
              action: "deprecated",
              targetType: "fact",
              reason: rec.reason,
              factStatement: newFact.statement,
            });
          }
          break;
      }
    }

    s = addLog(
      s,
      "reconciling_memory",
      "info",
      `Memory reconciliation: ${s.memoryEvents.length} events (${s.stats.contradictionsDetected} contradictions detected)`
    );
  } catch (error) {
    s = addLog(s, "reconciling_memory", "warn", `Memory reconciliation error: ${formatError(error)}`);
  }

  return s;
}

// ============================================================
// Node 8: Synthesis — generate research report
// ============================================================
export async function synthesisNode(state: PipelineState): Promise<PipelineState> {
  let s = { ...state, currentStep: "synthesizing" as PipelineStepType };
  s = addLog(s, "synthesizing", "info", "Generating research synthesis...");

  const extraction = s.filteredExtraction || s.extraction;
  if (!extraction) {
    s = addLog(s, "synthesizing", "error", "No extraction data for synthesis");
    return s;
  }

  try {
    const entities = (extraction.entities || []).map((e) => ({
      name: e.name,
      type: e.type,
      description: e.description,
    }));

    const facts = (extraction.facts || []).map((f, i) => ({
      id: `FACT_${i}`,
      statement: f.statement,
      confidence: f.confidence,
    }));

    const relationships = (extraction.relationships || []).map((r) => ({
      source: r.source_entity,
      target: r.target_entity,
      type: r.relation_type,
    }));

    const insights = (extraction.insights || []).map((ins) => ({
      content: ins.content,
      obvious: ins.obvious,
    }));

    const synthesis = await generateText(
      buildSynthesisPrompt(s.topic, entities, facts, relationships, insights),
      SYNTHESIS_SYSTEM_PROMPT
    );

    s.synthesis = synthesis;
    s.currentStep = "completed";
    s = addLog(s, "synthesizing", "info", "Synthesis complete!");
  } catch (error) {
    s = addLog(s, "synthesizing", "error", `Synthesis failed: ${formatError(error)}`);
    s.error = `Synthesis failed: ${formatError(error)}`;
  }

  return s;
}
