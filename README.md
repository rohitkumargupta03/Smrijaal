# Smrijaal (स्मृजाल) — AI-Native Intelligence Workspace

> **Smrijaal** = **स्मृति** (Smriti, "memory") + **जाल** (Jaal, "web/network")
> *Literally "memory-web" — a knowledge graph with evolving memory.*

A single-user AI intelligence workspace that autonomously researches topics, builds a persistent knowledge graph, evolves memory across sessions, and provides evidence-traced, grounded responses.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://typescriptlang.org)
[![Gemini](https://img.shields.io/badge/Gemini-API-4285F4?logo=google)](https://ai.google.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E?logo=supabase)](https://supabase.com)
[![Pinecone](https://img.shields.io/badge/Pinecone-Vector_DB-000?logo=pinecone)](https://pinecone.io)

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [System Design](#system-design)
- [Features](#features)
- [Data Flow](#data-flow)
- [Knowledge Graph Schema](#knowledge-graph-schema)
- [Memory Evolution Model](#memory-evolution-model)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [What Remains Unfinished](#what-remains-unfinished)
- [What I Would Improve](#what-i-would-improve)
- [Technical Debt](#technical-debt)
- [Scaling Concerns](#scaling-concerns)
- [Knowledge Quality Concerns](#knowledge-quality-concerns)
- [Future Architecture](#future-architecture)
- [License](#license)

---

## Overview

Smrijaal supports two primary workflows:

### 1. Research Mode
Given any topic, the system **autonomously**:
- Breaks the topic into research sub-queries
- Gathers web sources (via Tavily API)
- Cleanses noise and deduplicates
- Extracts structured knowledge (entities, facts, relationships, insights)
- Filters weak/noisy information with explainability
- Builds a persistent knowledge graph
- Reconciles with existing memory (reinforce / contradict / modify / deprecate)
- Generates a comprehensive research synthesis

### 2. Knowledge-Augmented Chat
Users can:
- Query accumulated knowledge with **full evidence traceability** (Response → Knowledge → Evidence → Source)
- Upload additional content (PDF, DOCX, XLSX, Images, Audio, Video, URLs, YouTube)
- Ask contextual questions grounded in memory and knowledge
- Explore contradictions, relationships, and insights
- Request fact validation

---

## Architecture

```mermaid
graph TB
    subgraph "Frontend - Next.js App Router"
        UI["Dashboard<br/>Research · Chat · Graph · Memory"]
    end

    subgraph "API Layer"
        API_RESEARCH["/api/research/start"]
        API_STATUS["/api/research/status/:id"]
        API_CHAT["/api/chat"]
        API_UPLOAD["/api/upload"]
        API_GRAPH["/api/graph"]
        API_MEMORY["/api/memory/log"]
        API_TRACE["/api/trace/:id"]
    end

    subgraph "Intelligence Layer"
        PIPELINE["Research Pipeline<br/>(8-step autonomous)"]
        LLM["Gemini API<br/>(Flash + Pro)"]
        EMBEDDINGS["Embedding Model<br/>(text-embedding-004)"]
    end

    subgraph "Data Layer"
        SUPABASE["Supabase Postgres<br/>Knowledge Graph + Memory"]
        PINECONE["Pinecone<br/>Vector Index"]
        TAVILY["Tavily API<br/>Web Search"]
    end

    UI --> API_RESEARCH & API_CHAT & API_UPLOAD & API_GRAPH & API_MEMORY
    API_RESEARCH --> PIPELINE
    API_STATUS --> PIPELINE
    PIPELINE --> LLM & EMBEDDINGS & TAVILY
    PIPELINE --> SUPABASE & PINECONE
    API_CHAT --> LLM & SUPABASE & PINECONE
    API_UPLOAD --> LLM & SUPABASE & PINECONE
    API_GRAPH --> SUPABASE
    API_MEMORY --> SUPABASE
    API_TRACE --> SUPABASE
```

---

## System Design

```mermaid
flowchart LR
    subgraph "Research Pipeline (Autonomous)"
        P1["1. Planner"] --> P2["2. Web Search"]
        P2 --> P3["3. Ingestion &<br/>Cleansing"]
        P3 --> P4["4. Extraction"]
        P4 --> P5["5. Noise Filter"]
        P5 --> P6["6. Graph Update"]
        P6 --> P7["7. Memory<br/>Reconciliation"]
        P7 --> P8["8. Synthesis"]
    end
```

### Pipeline Steps Explained

| Step | Node | Description |
|------|------|-------------|
| 1 | **Planner** | Uses Gemini to decompose a topic into diverse sub-queries with different research angles |
| 2 | **Web Search** | Queries Tavily API (or falls back to Gemini) for each sub-query, gathering 5 results per query |
| 3 | **Ingestion** | Deduplicates, filters short content (<50 chars), stores raw sources in Supabase |
| 4 | **Extraction** | Structured LLM extraction → entities, facts, relationships, insights, decisions, questions |
| 5 | **Noise Filter** | LLM-scored evaluation of each fact/insight — keeps strong signals, rejects noise with reasons |
| 6 | **Graph Update** | Upserts entities, creates facts with evidence links, builds relationships, indexes vectors |
| 7 | **Memory Reconciliation** | Compares new facts against existing knowledge → reinforce, contradict, modify, or deprecate |
| 8 | **Synthesis** | Generates a comprehensive research report from the structured knowledge |

---

## Features

### Research Mode
- ✅ Autonomous 8-step research pipeline
- ✅ Live progress tracking with animated pipeline visualization
- ✅ Noise rejection with explainability (why was information excluded?)
- ✅ Topic suggestion chips for quick start
- ✅ Memory reconciliation events visible during research

### Knowledge-Augmented Chat
- ✅ Dual retrieval: **Semantic Search** (Pinecone) + **Graph Lookup** (Supabase)
- ✅ Evidence traceability panel: Response → Fact → Evidence → Source
- ✅ File upload: PDF, DOCX, XLSX, Images, Audio, Video, URLs, YouTube
- ✅ Auto-extraction from uploaded content → knowledge graph update
- ✅ Confidence indicators on responses

### Knowledge Graph
- ✅ Interactive force-directed graph visualization (react-force-graph-2d)
- ✅ Entity filtering by type and minimum confidence
- ✅ Click-to-explore entity detail panel with facts and relationships
- ✅ Confidence-colored nodes with glow effects
- ✅ Contradiction detection (a capability difficult to achieve with vector retrieval alone)

### Evolving Memory
- ✅ Cross-session persistence (Supabase)
- ✅ Memory evolution: **Reinforcement**, **Modification**, **Contradiction**, **Deprecation**
- ✅ Timeline visualization with before/after diffs
- ✅ Filterable by action type
- ✅ Action summary dashboard with counts

### Knowledge Quality
- ✅ Confidence scores on entities, facts, and relationships
- ✅ Evidence strength and support/contradict indicators
- ✅ Noise rejection with explanation
- ✅ Contradiction surfacing

### Supported Inputs
- ✅ **PDF** — via pdf-parse
- ✅ **DOCX** — via mammoth
- ✅ **XLSX** — via xlsx
- ✅ **Images** — via Gemini Vision (OCR + description)
- ✅ **Audio** — via Gemini audio input
- ✅ **Video** — via Gemini multimodal
- ✅ **URLs** — HTML fetch + strip to text
- ✅ **YouTube** — transcript extraction via youtube-transcript

---

## Data Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Pipeline
    participant Gemini as Gemini LLM
    participant Tavily as Tavily Search
    participant Supabase as Supabase DB
    participant Pinecone as Pinecone Vectors

    User->>Frontend: Enter topic
    Frontend->>API: POST /api/research/start
    API->>API: Generate jobId
    API-->>Frontend: { jobId }
    API->>Pipeline: runResearchPipeline(topic, jobId)

    Pipeline->>Gemini: Generate sub-queries
    Gemini-->>Pipeline: sub_queries[]
    Pipeline->>Tavily: Search each sub-query
    Tavily-->>Pipeline: search_results[]
    Pipeline->>Pipeline: Deduplicate & clean
    Pipeline->>Supabase: Store sources
    Pipeline->>Gemini: Extract knowledge (structured JSON)
    Gemini-->>Pipeline: entities, facts, relationships, insights
    Pipeline->>Gemini: Score & filter noise
    Gemini-->>Pipeline: keep/reject decisions
    Pipeline->>Supabase: Upsert entities, facts, relationships, evidence
    Pipeline->>Pinecone: Index fact vectors
    Pipeline->>Gemini: Reconcile with existing memory
    Pipeline->>Supabase: Log memory events
    Pipeline->>Gemini: Generate synthesis report

    loop Every 2s
        Frontend->>API: GET /api/research/status/:jobId
        API-->>Frontend: { currentStep, logs, stats, synthesis }
    end

    Frontend->>User: Display synthesis + stats
```

---

## Knowledge Graph Schema

```mermaid
erDiagram
    SESSIONS ||--o{ SOURCES : "contains"
    SOURCES ||--o{ EVIDENCE : "provides"
    ENTITIES ||--o{ FACTS : "has"
    ENTITIES ||--o{ RELATIONSHIPS : "source"
    ENTITIES ||--o{ RELATIONSHIPS : "target"
    FACTS ||--o{ EVIDENCE : "backed by"
    KNOWLEDGE_OBJECTS }o--|| ENTITIES : "related to"
    MEMORY_LOG }o--|| FACTS : "tracks"
    MEMORY_LOG }o--|| ENTITIES : "tracks"

    SESSIONS {
        uuid id PK
        text topic
        text summary
        timestamptz created_at
    }

    SOURCES {
        uuid id PK
        text type
        text title
        text origin_url
        text raw_content
        uuid session_id FK
    }

    ENTITIES {
        uuid id PK
        text name
        text type
        text description
        float confidence
    }

    FACTS {
        uuid id PK
        text statement
        uuid entity_id FK
        float confidence
        text status
    }

    RELATIONSHIPS {
        uuid id PK
        uuid source_entity_id FK
        uuid target_entity_id FK
        text relation_type
        float confidence
    }

    EVIDENCE {
        uuid id PK
        uuid fact_id FK
        uuid source_id FK
        text excerpt
        boolean supports
        float strength
    }

    KNOWLEDGE_OBJECTS {
        uuid id PK
        text type
        text content
        float confidence
        boolean obvious
    }

    MEMORY_LOG {
        uuid id PK
        text target_type
        uuid target_id
        text action
        jsonb previous_value
        jsonb new_value
        text reason
    }
```

---

## Memory Evolution Model

The system maintains memory across sessions, not just accumulating knowledge but **actively evolving** it:

```mermaid
stateDiagram-v2
    [*] --> Active: Created
    Active --> Active: Reinforced (↑ confidence)
    Active --> Superseded: Modified (new version)
    Active --> Contradicted: Contradicted (conflicting evidence)
    Active --> Deprecated: Deprecated (no longer relevant)
    Superseded --> [*]
    Contradicted --> [*]
    Deprecated --> [*]
```

| Action | Trigger | Effect |
|--------|---------|--------|
| **Created** | New fact extracted | Added to knowledge base |
| **Reinforced** | Same fact found in new source | Confidence increased (+0.1) |
| **Modified** | Updated version of existing fact | Old fact marked "superseded" |
| **Contradicted** | Conflicting evidence found | Old fact marked "contradicted" |
| **Deprecated** | Information no longer current | Fact marked "deprecated" |

Every memory event is logged with:
- Previous state (before)
- New state (after)
- Reason for the change
- Timestamp

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Framework** | Next.js 16 (App Router, TypeScript) | Full-stack React framework |
| **Styling** | Tailwind CSS 4 | Utility-first CSS |
| **Animation** | Framer Motion | Page transitions, micro-animations |
| **LLM** | Gemini API (Flash + Pro) | Structured extraction, synthesis, chat |
| **Embeddings** | text-embedding-004 | Semantic vector embeddings |
| **Vector Search** | Pinecone | Fast similarity search for RAG |
| **Graph + Memory DB** | Supabase (PostgreSQL) | Knowledge graph storage, memory log |
| **Web Search** | Tavily API | Real-time web research |
| **Graph Visualization** | react-force-graph-2d | Interactive knowledge graph |
| **File Parsing** | pdf-parse, mammoth, xlsx | Document extraction |
| **Markdown** | react-markdown + remark-gfm | Rich response rendering |

---

## Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- API keys for: Gemini, Supabase, Pinecone, Tavily

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/smrijaal.git
cd smrijaal

# Install dependencies
npm install

# Copy environment variables
cp .env.local.example .env.local

# Fill in your API keys (see Environment Variables section)

# Run the Supabase SQL schema
# Copy src/lib/db/schema.sql and execute it in your Supabase SQL Editor

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

---

## Environment Variables

```env
# LLM
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-flash-latest          # Configurable, defaults to gemini-flash-latest
GEMINI_PRO_MODEL=gemini-3.1-pro           # Configurable, defaults to gemini-3.1-pro
GEMINI_EMBEDDING_MODEL=text-embedding-004

# Web Search
TAVILY_API_KEY=your_tavily_api_key

# Vector DB (Pinecone)
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_ENV=us-east-1
PINECONE_INDEX_NAME=smrijaal
PINECONE_ENABLED=true

# Structured DB (Supabase)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# App Config
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

> **Note:** Model names are configurable via environment variables so future deprecations don't require code changes.

---

## Project Structure

```
smrijaal/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts          # Knowledge-augmented chat API
│   │   │   ├── graph/                  # Knowledge graph API + entity detail
│   │   │   ├── memory/log/route.ts     # Memory evolution log
│   │   │   ├── research/
│   │   │   │   ├── start/route.ts      # Start research pipeline
│   │   │   │   └── status/[jobId]/     # Poll pipeline progress
│   │   │   ├── trace/[factId]/         # Evidence traceability
│   │   │   └── upload/route.ts         # File & URL upload processing
│   │   ├── chat/page.tsx               # Chat interface
│   │   ├── graph/page.tsx              # Knowledge graph explorer
│   │   ├── memory/page.tsx             # Memory evolution timeline
│   │   ├── research/page.tsx           # Research pipeline view
│   │   ├── page.tsx                    # Dashboard
│   │   ├── layout.tsx                  # Root layout with sidebar
│   │   └── globals.css                 # Design system
│   ├── components/
│   │   ├── layout/sidebar.tsx          # Navigation sidebar
│   │   └── theme-provider.tsx          # Dark/light mode
│   ├── lib/
│   │   ├── agent/
│   │   │   ├── nodes.ts               # 8 pipeline node functions
│   │   │   ├── pipeline.ts            # Pipeline orchestrator + job store
│   │   │   └── state.ts               # Pipeline state definition
│   │   ├── db/
│   │   │   ├── client.ts              # Supabase client setup
│   │   │   ├── queries.ts             # CRUD operations for knowledge graph
│   │   │   └── schema.sql             # Full database schema
│   │   ├── llm/
│   │   │   └── gemini.ts              # Gemini API client (text, structured, stream)
│   │   ├── parsers/
│   │   │   └── index.ts               # PDF, DOCX, XLSX, Image, Audio, URL, YouTube parsers
│   │   ├── prompts/
│   │   │   └── index.ts               # All LLM prompt templates
│   │   ├── utils/
│   │   │   └── error.ts               # Error formatting utility
│   │   └── vector/
│   │       └── client.ts              # Pinecone vector client
│   └── types/
│       └── index.ts                   # TypeScript type definitions
├── .env.local.example
├── package.json
├── tsconfig.json
└── README.md
```

---

## What Remains Unfinished

1. **Production Deployment** — The app has not yet been deployed to Vercel. A `next build` pass and production environment configuration are needed.
2. **Streaming Chat** — The `generateTextStream()` function exists but the chat API uses non-streaming responses. Streaming would improve perceived latency.
3. **Multi-turn Chat History** — The `generateWithHistory()` function exists but chat currently sends single messages without conversation context.
4. **Knowledge Graph Export** — No ability to export the graph as JSON, CSV, or visual PNG.
5. **User Authentication** — Designed as single-user; no auth layer.
6. **Batch Research Sessions** — Cannot compare insights across multiple research sessions.

---

## What I Would Improve

1. **Streaming Chat Responses** — Use Server-Sent Events to stream Gemini output token by token, dramatically improving perceived latency.
2. **Graph-Aware Chat** — Use multi-hop graph traversal (BFS/DFS on relationships) to answer questions like *"How is X connected to Y?"* instead of relying solely on keyword matching.
3. **Confidence Calibration** — Use evidence count and source diversity to calibrate confidence scores rather than relying purely on LLM estimates.
4. **Fact Deduplication** — Use semantic similarity (cosine distance) on fact embeddings to detect near-duplicate facts before insertion.
5. **Incremental Synthesis** — When new research runs on a previously researched topic, generate a *delta synthesis* showing only what changed.
6. **Visual Knowledge Diff** — Show graph changes between sessions (new nodes/edges highlighted, removed ones grayed out).
7. **Citation Inline Rendering** — Render citations as interactive inline markers in chat responses instead of a separate section.

---

## Technical Debt

| Area | Debt | Impact |
|------|------|--------|
| **Job Store** | Uses `globalThis` in-memory Map for pipeline job tracking | Jobs lost on server restart; needs Redis or database persistence for production |
| **Error Handling** | Parsers swallow errors with `console.warn` in upload route | Silent failures on malformed files |
| **Type Safety** | Some `any` casts in graph visualization and API handlers | Runtime type errors possible |
| **Rate Limiting** | No rate limiting on API routes | Vulnerable to abuse in production |
| **Prompt Optimization** | Extraction prompts are large and not optimized for token cost | Higher API costs than necessary |
| **Test Coverage** | No unit or integration tests | Regression risk |

---

## Scaling Concerns

| Concern | Current State | Mitigation Path |
|---------|---------------|-----------------|
| **LLM Latency** | Pipeline makes 5+ sequential Gemini calls (~15-30s total) | Parallelize independent calls (e.g., extraction + noise filter) |
| **Vector Index Size** | Pinecone free tier: 10K vectors | Upgrade to paid tier or use pgvector in Supabase |
| **Memory Log Growth** | Unbounded growth of `memory_log` table | Add retention policies, archive old events |
| **Source Storage** | Raw content stored as TEXT in Postgres (up to 50KB per source) | Move to object storage (S3/Cloudinary) for large content |
| **Concurrent Research** | Single-threaded pipeline execution | Add job queue (BullMQ/Redis) for concurrent pipelines |
| **Graph Visualization** | Client-side force simulation for all nodes | Server-side graph layout for >500 nodes, or use WebGL renderer |

---

## Knowledge Quality Concerns

1. **LLM Hallucination in Extraction** — Structured extraction relies on Gemini's JSON output; hallucinated entities or facts can enter the graph. Mitigation: cross-validate entities against source text.
2. **Confidence Score Reliability** — Confidence is LLM-estimated (0-1), not calibrated. A fact with 0.8 confidence doesn't actually mean 80% probability of being true.
3. **Noise Filter False Positives** — The noise filter may incorrectly reject valid but unusual insights. The rejected items panel provides transparency.
4. **Shallow Reconciliation** — Memory reconciliation compares a limited window (20 facts) against existing knowledge. Deep contradictions spanning many sessions may be missed.
5. **Source Quality Variance** — Web search results vary in quality. No domain reputation scoring is applied.
6. **Temporal Staleness** — Facts have no expiration mechanism. Knowledge about fast-moving domains (e.g., technology) can become outdated.

---

## Future Architecture

```mermaid
graph TB
    subgraph "Future: Multi-Tenant Cloud"
        AUTH["Auth Layer<br/>(Clerk/NextAuth)"]
        QUEUE["Job Queue<br/>(BullMQ + Redis)"]
        WORKERS["Pipeline Workers<br/>(Scalable)"]
        STREAM["SSE Streaming<br/>(Chat + Research)"]
        GRAPH_ENGINE["Graph Engine<br/>(Neo4j / pgvector)"]
        CACHE["Response Cache<br/>(Redis)"]
    end

    AUTH --> QUEUE
    QUEUE --> WORKERS
    WORKERS --> GRAPH_ENGINE
    STREAM --> CACHE
```

### Key Improvements for v2:

1. **Job Queue Architecture** — Replace in-memory job store with BullMQ + Redis for persistent, concurrent pipeline execution.
2. **Streaming Everywhere** — SSE for chat responses and real-time pipeline progress updates.
3. **Graph Database** — Migrate from Supabase relational model to Neo4j or use Supabase pgvector for native graph traversal queries.
4. **Multi-user Support** — Authentication, user-scoped knowledge bases, and shared workspaces.
5. **Plugin System** — Custom extractors, specialized prompts per domain, and user-defined entity types.
6. **Feedback Loop** — User corrections (thumbs up/down on facts) feed back into confidence calibration.

---

## License

MIT

---

<p align="center">
  <strong>Smrijaal (स्मृजाल)</strong> — Memory Web<br/>
  <em>An AI-native intelligence workspace that learns, remembers, and evolves.</em>
</p>
