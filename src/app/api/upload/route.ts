// ============================================================
// SMRIJAAL AI — Upload API
// POST: Accept file upload, parse, extract knowledge
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { parseContent, detectFileType, isYouTubeUrl } from "@/lib/parsers";
import { createSource } from "@/lib/db/queries";
import { generateStructuredOutput } from "@/lib/llm/gemini";
import {
  buildExtractionPrompt,
  EXTRACTION_SYSTEM_PROMPT,
} from "@/lib/prompts";
import type { ExtractionResult } from "@/types";
import {
  upsertEntity,
  createFact,
  upsertRelationship,
  createEvidence,
  createKnowledgeObject,
  logMemoryEvent,
} from "@/lib/db/queries";
import { upsertVectors } from "@/lib/vector/client";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const url = formData.get("url") as string | null;
    const sessionId = formData.get("sessionId") as string | null;

    let rawContent = "";
    let sourceType: string = "url";
    let title = "";
    let originUrl = "";

    if (url) {
      // URL or YouTube upload
      if (isYouTubeUrl(url)) {
        rawContent = await parseContent({ url }, "youtube");
        sourceType = "youtube";
        title = `YouTube: ${url}`;
      } else {
        rawContent = await parseContent({ url }, "url");
        sourceType = "url";
        title = url;
      }
      originUrl = url;
    } else if (file) {
      // File upload
      const buffer = Buffer.from(await file.arrayBuffer());
      const fileType = detectFileType(file.name, file.type);
      sourceType = fileType;
      title = file.name;

      rawContent = await parseContent(
        { buffer },
        fileType,
        file.type
      );
    } else {
      return NextResponse.json(
        { error: "No file or URL provided" },
        { status: 400 }
      );
    }

    if (!rawContent || rawContent.length < 10) {
      return NextResponse.json(
        { error: "Could not extract meaningful content" },
        { status: 400 }
      );
    }

    // Store source
    const source = await createSource({
      type: sourceType as "url" | "pdf" | "docx" | "xlsx" | "image" | "audio" | "video" | "youtube" | "search_result",
      title,
      origin_url: originUrl || undefined,
      raw_content: rawContent.slice(0, 50000), // Limit storage
      session_id: sessionId || undefined,
    });

    // Extract knowledge
    const extraction = await generateStructuredOutput<ExtractionResult>(
      buildExtractionPrompt(rawContent, title),
      EXTRACTION_SYSTEM_PROMPT
    );

    // Store extracted knowledge in graph
    const entityMap: Record<string, string> = {};
    let entitiesFound = 0;
    let factsFound = 0;

    // Entities
    for (const entityData of extraction.entities || []) {
      try {
        const entity = await upsertEntity({
          name: entityData.name,
          type: entityData.type,
          description: entityData.description,
          confidence: entityData.confidence,
        });
        entityMap[entityData.name.toLowerCase()] = entity.id;
        entitiesFound++;

        await logMemoryEvent({
          target_type: "entity",
          target_id: entity.id,
          action: "created",
          new_value: { name: entityData.name, type: entityData.type },
          reason: `Extracted from uploaded ${sourceType}: "${title}"`,
        });
      } catch (error) {
        console.warn("Entity upsert error:", error);
      }
    }

    // Facts
    const vectorsToUpsert: {
      id: string;
      text: string;
      metadata: { source_id?: string; fact_id?: string; entity_id?: string; chunk_text: string; type?: string };
    }[] = [];

    for (const factData of extraction.facts || []) {
      try {
        const entityId = entityMap[factData.entity_name?.toLowerCase()] || undefined;
        const fact = await createFact({
          statement: factData.statement,
          entity_id: entityId,
          confidence: factData.confidence,
        });
        factsFound++;

        await createEvidence({
          fact_id: fact.id,
          source_id: source.id,
          excerpt: factData.evidence_excerpt,
          supports: true,
          strength: factData.confidence,
        });

        vectorsToUpsert.push({
          id: `fact_${fact.id}`,
          text: factData.statement,
          metadata: {
            fact_id: fact.id,
            entity_id: entityId,
            source_id: source.id,
            chunk_text: factData.statement,
            type: "fact",
          },
        });

        await logMemoryEvent({
          target_type: "fact",
          target_id: fact.id,
          action: "created",
          new_value: { statement: factData.statement },
          reason: `Extracted from uploaded ${sourceType}: "${title}"`,
        });
      } catch (error) {
        console.warn("Fact creation error:", error);
      }
    }

    // Relationships
    for (const relData of extraction.relationships || []) {
      const srcId = entityMap[relData.source_entity?.toLowerCase()];
      const tgtId = entityMap[relData.target_entity?.toLowerCase()];
      if (srcId && tgtId) {
        try {
          await upsertRelationship({
            source_entity_id: srcId,
            target_entity_id: tgtId,
            relation_type: relData.relation_type,
            confidence: relData.confidence,
          });
        } catch (error) {
          console.warn("Relationship error:", error);
        }
      }
    }

    // Insights
    for (const insight of extraction.insights || []) {
      try {
        await createKnowledgeObject({
          type: "insight",
          content: insight.content,
          confidence: insight.confidence,
          obvious: insight.obvious,
        });
      } catch (error) {
        console.warn("Insight error:", error);
      }
    }

    // Upsert vectors
    try {
      if (vectorsToUpsert.length > 0) {
        await upsertVectors(vectorsToUpsert);
      }
    } catch (error) {
      console.warn("Vector upsert error:", error);
    }

    return NextResponse.json({
      sourceId: source.id,
      extractionSummary: `Extracted ${entitiesFound} entities and ${factsFound} facts from "${title}"`,
      entitiesFound,
      factsFound,
      relationshipsFound: extraction.relationships?.length || 0,
      insightsFound: extraction.insights?.length || 0,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: `Upload processing failed: ${error}` },
      { status: 500 }
    );
  }
}
