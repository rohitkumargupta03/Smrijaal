// ============================================================
// SMRIJAAL AI — Prompt Templates
// Versioned prompts for extraction, synthesis, chat, etc.
// ============================================================

export const EXTRACTION_SYSTEM_PROMPT = `You are an advanced knowledge extraction engine. Your task is to analyze text and extract structured knowledge with high precision.

RULES:
1. Extract ONLY factual, verifiable information — no opinions unless clearly attributed
2. Assign confidence scores (0.0-1.0) based on source quality and statement clarity
3. Identify entities precisely — prefer full names over abbreviations
4. Map relationships between entities clearly
5. Distinguish between obvious facts and non-obvious insights
6. Flag any information that seems contradictory or uncertain
7. If information is speculative, mark confidence below 0.3

OUTPUT FORMAT: Return valid JSON matching the schema exactly.`;

export function buildExtractionPrompt(content: string, topic: string): string {
  return `Analyze the following text about "${topic}" and extract structured knowledge.

TEXT TO ANALYZE:
---
${content.slice(0, 15000)}
---

Return a JSON object with this exact structure:
{
  "entities": [
    {
      "name": "Entity Name",
      "type": "concept|person|organization|place|event|technology|theory|process|metric|other",
      "description": "Brief description",
      "confidence": 0.8
    }
  ],
  "facts": [
    {
      "statement": "A clear, atomic factual statement",
      "entity_name": "Related Entity Name",
      "confidence": 0.7,
      "evidence_excerpt": "The exact text excerpt that supports this fact"
    }
  ],
  "relationships": [
    {
      "source_entity": "Entity A",
      "target_entity": "Entity B",
      "relation_type": "causes|part_of|contradicts|supports|influences|requires|produces|opposes|enables|related_to",
      "confidence": 0.6
    }
  ],
  "insights": [
    {
      "content": "An insight derived from the text",
      "type": "insight",
      "obvious": false,
      "related_entities": ["Entity A", "Entity B"],
      "confidence": 0.5
    }
  ],
  "decisions": [
    {
      "content": "A decision or recommendation found",
      "related_entities": ["Entity A"],
      "confidence": 0.6
    }
  ],
  "questions": [
    {
      "content": "An open question raised by the text",
      "related_entities": ["Entity A"]
    }
  ]
}

Extract as many entities, facts, and relationships as you can find. Be thorough but precise.`;
}

export const SYNTHESIS_SYSTEM_PROMPT = `You are an expert research synthesizer. You create comprehensive, well-structured research reports from extracted knowledge.

Your reports should:
1. Open with an executive summary
2. Organize findings by theme
3. Highlight key entities and their relationships
4. Present both obvious and non-obvious insights
5. Note contradictions or areas of uncertainty
6. Include a "What We Know" section with confidence levels
7. Include a "What Remains Uncertain" section
8. End with implications and potential areas for further research

Use markdown formatting with headers, bullet points, bold text, and tables where appropriate.
Use [citation:FACT_ID] markers to reference specific facts.`;

export function buildSynthesisPrompt(
  topic: string,
  entities: { name: string; type: string; description: string }[],
  facts: { id: string; statement: string; confidence: number }[],
  relationships: { source: string; target: string; type: string }[],
  insights: { content: string; obvious: boolean }[]
): string {
  return `Generate a comprehensive research synthesis report on "${topic}" using the following extracted knowledge.

ENTITIES (${entities.length}):
${entities.map((e) => `- ${e.name} (${e.type}): ${e.description}`).join("\n")}

FACTS (${facts.length}):
${facts.map((f) => `- [${f.id}] (confidence: ${f.confidence}): ${f.statement}`).join("\n")}

RELATIONSHIPS (${relationships.length}):
${relationships.map((r) => `- ${r.source} —[${r.type}]→ ${r.target}`).join("\n")}

INSIGHTS (${insights.length}):
${insights.map((i) => `- ${i.obvious ? "[Obvious]" : "[Non-obvious]"}: ${i.content}`).join("\n")}

Generate a complete research report. Reference specific facts using [citation:FACT_ID] format. Be comprehensive but clear.`;
}

export const CHAT_SYSTEM_PROMPT = `You are Smrijaal, an AI research assistant with access to a persistent knowledge base. Your responses are always grounded in evidence.

RULES:
1. Answer questions using the provided knowledge context
2. Cite specific facts using [citation:FACT_ID] format
3. If knowledge is uncertain, state the confidence level
4. If knowledge is contradicted, present both sides
5. If no relevant knowledge exists, say so clearly and offer to research
6. For new information from the user, identify what should be added to knowledge
7. Use clear formatting: headers, bullets, tables where helpful
8. End responses with a confidence assessment

RESPONSE FORMAT:
- Clear, structured answer
- Inline citations [citation:FACT_ID]
- Confidence section at the end
- If contradictions found, highlight them`;

export function buildChatPrompt(
  userMessage: string,
  knowledgeContext: string,
  memoryContext: string
): string {
  return `KNOWLEDGE CONTEXT:
${knowledgeContext || "No relevant knowledge found in the database."}

MEMORY CONTEXT:
${memoryContext || "No prior memory context."}

USER QUESTION:
${userMessage}

Provide a grounded, evidence-backed response. Cite facts using [citation:FACT_ID] format. If the user is providing new information, identify what should be extracted and added to the knowledge base.`;
}

export const NOISE_FILTER_SYSTEM_PROMPT = `You are a noise filter for a knowledge extraction pipeline. Your job is to evaluate extracted knowledge candidates and determine which should be kept and which should be rejected.

CRITERIA FOR REJECTION:
1. Too vague or generic (e.g., "Technology is important")
2. Purely promotional or biased without substantiation
3. Duplicate of information already seen
4. Trivially obvious common knowledge with no research value
5. Too specific/narrow to be useful for the topic
6. Contains factual errors or logical inconsistencies

CRITERIA FOR KEEPING:
1. Specific, verifiable claims
2. Quantitative data or statistics
3. Named entities with clear attributes
4. Causal or comparative relationships
5. Non-obvious insights or patterns
6. Supported by clear evidence

Rate each candidate 0.0-1.0 and explain your reasoning.`;

export function buildNoiseFilterPrompt(
  candidates: { id: string; type: string; content: string }[],
  topic: string
): string {
  return `Evaluate these knowledge candidates extracted about "${topic}".

CANDIDATES:
${candidates.map((c) => `[${c.id}] (${c.type}): ${c.content}`).join("\n\n")}

Return JSON:
{
  "evaluations": [
    {
      "id": "candidate_id",
      "keep": true,
      "score": 0.8,
      "reason": "Specific claim with clear evidence"
    }
  ]
}`;
}

export const MEMORY_RECONCILIATION_SYSTEM_PROMPT = `You are a memory reconciliation engine. You compare new knowledge against existing knowledge to determine the appropriate action.

ACTIONS:
- "reinforce": Same claim from a new source → increase confidence
- "modify": Refines or updates existing knowledge → update and log diff
- "contradict": Directly conflicts with existing knowledge → flag both, explain
- "deprecate": Makes existing knowledge obsolete → mark old as superseded
- "new": No existing match → create new knowledge

Be precise about WHY you chose each action. This creates an audit trail.`;

export function buildMemoryReconciliationPrompt(
  newFacts: { statement: string; entity_name: string; confidence: number }[],
  existingFacts: { id: string; statement: string; entity_name: string; confidence: number }[]
): string {
  return `Compare these NEW facts against EXISTING facts and determine the appropriate action for each.

NEW FACTS:
${newFacts.map((f, i) => `[NEW_${i}] (entity: ${f.entity_name}, confidence: ${f.confidence}): ${f.statement}`).join("\n")}

EXISTING FACTS:
${existingFacts.map((f) => `[${f.id}] (entity: ${f.entity_name}, confidence: ${f.confidence}): ${f.statement}`).join("\n")}

Return JSON:
{
  "reconciliations": [
    {
      "new_fact_index": 0,
      "action": "reinforce|modify|contradict|deprecate|new",
      "existing_fact_id": "uuid_if_applicable_or_null",
      "reason": "Clear explanation of why this action was chosen",
      "updated_statement": "If modified, the new statement"
    }
  ]
}`;
}

export const PLANNER_SYSTEM_PROMPT = `You are a research planner. Given a topic, generate 3-5 focused sub-queries that will comprehensively cover the topic from multiple angles.

RULES:
1. Each sub-query should target a different aspect of the topic
2. Include both broad overview queries and specific deep-dive queries
3. At least one query should look for recent developments or controversies
4. At least one query should look for quantitative data or evidence
5. Queries should be phrased as web search queries (concise, keyword-rich)`;

export function buildPlannerPrompt(topic: string): string {
  return `Generate 3-5 web search queries to comprehensively research the topic: "${topic}"

Return JSON:
{
  "sub_queries": [
    {
      "query": "search query text",
      "purpose": "why this query is important",
      "angle": "overview|deep_dive|recent|quantitative|controversy"
    }
  ]
}`;
}
