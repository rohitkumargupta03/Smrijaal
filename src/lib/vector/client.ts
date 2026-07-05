// ============================================================
// SMRIJAAL AI — Pinecone Vector Client
// Embedding + semantic search for knowledge chunks
// ============================================================
import { Pinecone } from "@pinecone-database/pinecone";

let pineconeClient: Pinecone | null = null;

function getPineconeClient(): Pinecone {
  if (!pineconeClient) {
    pineconeClient = new Pinecone({
      apiKey: process.env.PINECONE_API_KEY!,
    });
  }
  return pineconeClient;
}

function getIndex() {
  const indexName = process.env.PINECONE_INDEX_NAME || "smrijaalai";
  return getPineconeClient().index(indexName);
}

// ============================================================
// Embed text using Gemini embedding API
// ============================================================
export async function generateEmbedding(text: string): Promise<number[]> {
  const model = process.env.GEMINI_EMBEDDING_MODEL || "text-embedding-004";
  const apiKey = process.env.GEMINI_API_KEY;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text }] },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Embedding API error: ${response.statusText}`);
  }

  const data = await response.json();
  return data.embedding.values;
}

// ============================================================
// Upsert vectors to Pinecone
// ============================================================
export async function upsertVectors(
  vectors: {
    id: string;
    text: string;
    metadata: {
      source_id?: string;
      fact_id?: string;
      entity_id?: string;
      chunk_text: string;
      type?: string;
    };
  }[]
) {
  if (process.env.PINECONE_ENABLED !== "true") return;

  const index = getIndex();
  const batchSize = 100;

  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize);
    const records = await Promise.all(
      batch.map(async (v) => {
        const embedding = await generateEmbedding(v.text);
        return {
          id: v.id,
          values: embedding,
          metadata: v.metadata,
        };
      })
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await index.upsert(records as any);
  }
}

// ============================================================
// Semantic search in Pinecone
// ============================================================
export async function semanticSearch(
  query: string,
  topK = 10,
  filter?: Record<string, unknown>
): Promise<
  {
    id: string;
    score: number;
    metadata: {
      source_id?: string;
      fact_id?: string;
      entity_id?: string;
      chunk_text: string;
      type?: string;
    };
  }[]
> {
  if (process.env.PINECONE_ENABLED !== "true") return [];

  const embedding = await generateEmbedding(query);
  const index = getIndex();

  const results = await index.query({
    vector: embedding,
    topK,
    includeMetadata: true,
    filter,
  });

  return (results.matches || []).map((match) => ({
    id: match.id,
    score: match.score || 0,
    metadata: (match.metadata as {
      source_id?: string;
      fact_id?: string;
      entity_id?: string;
      chunk_text: string;
      type?: string;
    }) || { chunk_text: "" },
  }));
}

// ============================================================
// Delete vectors by filter
// ============================================================
export async function deleteVectors(ids: string[]) {
  if (process.env.PINECONE_ENABLED !== "true") return;
  const index = getIndex();
  await index.deleteMany(ids);
}
