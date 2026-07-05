// ============================================================
// SMRIJAAL AI — Chat API
// POST: Knowledge-augmented chat with citations
// ============================================================
import { NextRequest, NextResponse } from "next/server";
import { generateText } from "@/lib/llm/gemini";
import { semanticSearch } from "@/lib/vector/client";
import { getServerSupabase } from "@/lib/db/client";
import {
  CHAT_SYSTEM_PROMPT,
  buildChatPrompt,
} from "@/lib/prompts";

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    // 1. Semantic search in Pinecone
    let vectorResults: { id: string; score: number; metadata: { chunk_text: string; fact_id?: string; entity_id?: string } }[] = [];
    try {
      vectorResults = await semanticSearch(message, 10);
    } catch (error) {
      console.warn("Vector search failed:", error);
    }

    // 2. Graph lookup in Supabase
    const db = getServerSupabase();
    let graphContext = "";

    try {
      // Search entities by name
      const { data: entities } = await db
        .from("entities")
        .select("*, facts:facts(*, evidence:evidence(*, source:sources(*)))")
        .ilike("name", `%${message.split(" ").slice(0, 3).join("%")}%`)
        .limit(5);

      if (entities && entities.length > 0) {
        graphContext = entities
          .map((e: Record<string, unknown>) => {
            const facts = (e.facts as Record<string, unknown>[]) || [];
            const factLines = facts
              .filter((f: Record<string, unknown>) => f.status === "active")
              .map(
                (f: Record<string, unknown>) =>
                  `  - [${f.id}] (confidence: ${f.confidence}): ${f.statement}`
              )
              .join("\n");
            return `Entity: ${e.name} (${e.type})\n  Description: ${e.description}\n  Facts:\n${factLines}`;
          })
          .join("\n\n");
      }
    } catch (error) {
      console.warn("Graph lookup failed:", error);
    }

    // 3. Build knowledge context from both sources
    const vectorContext = vectorResults
      .map((r) => `[Vector Match, score=${r.score.toFixed(2)}]: ${r.metadata.chunk_text}`)
      .join("\n");

    const knowledgeContext = [graphContext, vectorContext]
      .filter(Boolean)
      .join("\n\n---\n\n");

    // 4. Get memory context (recent memory events)
    let memoryContext = "";
    try {
      const { data: memoryLog } = await db
        .from("memory_log")
        .select()
        .order("created_at", { ascending: false })
        .limit(10);

      if (memoryLog && memoryLog.length > 0) {
        memoryContext = memoryLog
          .map(
            (m: Record<string, unknown>) =>
              `[${m.action}] ${m.target_type}: ${m.reason}`
          )
          .join("\n");
      }
    } catch (error) {
      console.warn("Memory lookup failed:", error);
    }

    // 5. Generate response with Gemini
    const response = await generateText(
      buildChatPrompt(message, knowledgeContext, memoryContext),
      CHAT_SYSTEM_PROMPT
    );

    // 6. Extract citations from response
    const citationRegex = /\[citation:([^\]]+)\]/g;
    const citations: { factId: string; statement: string }[] = [];
    let match;
    while ((match = citationRegex.exec(response)) !== null) {
      citations.push({ factId: match[1], statement: "" });
    }

    return NextResponse.json({
      message: {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response,
        citations,
        timestamp: new Date().toISOString(),
      },
      knowledgeUsed: vectorResults.length + (graphContext ? 1 : 0),
      sourcesSearched: vectorResults.length,
    });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json(
      { error: "Failed to generate response" },
      { status: 500 }
    );
  }
}
