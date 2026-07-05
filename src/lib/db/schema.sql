-- ============================================================
-- SMRIJAAL AI — Supabase Database Schema
-- Knowledge Graph + Memory + Evidence Traceability
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- Sessions: for cross-session memory continuity
-- ============================================================
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT,
  summary TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Sources: every piece of raw input
-- ============================================================
CREATE TABLE sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT CHECK (type IN ('url','pdf','docx','xlsx','image','audio','video','youtube','search_result')),
  title TEXT,
  origin_url TEXT,
  file_url TEXT,
  raw_content TEXT,
  fetched_at TIMESTAMPTZ DEFAULT NOW(),
  session_id UUID REFERENCES sessions(id) ON DELETE SET NULL
);

CREATE INDEX idx_sources_session ON sources(session_id);
CREATE INDEX idx_sources_type ON sources(type);

-- ============================================================
-- Entities: knowledge graph nodes
-- ============================================================
CREATE TABLE entities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('person','organization','concept','place','event','technology','theory','process','metric','other')),
  description TEXT,
  confidence FLOAT DEFAULT 0.5,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_entities_name ON entities(name);
CREATE INDEX idx_entities_type ON entities(type);

-- ============================================================
-- Facts: atomic knowledge statements
-- ============================================================
CREATE TABLE facts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  statement TEXT NOT NULL,
  entity_id UUID REFERENCES entities(id) ON DELETE SET NULL,
  confidence FLOAT DEFAULT 0.5,
  status TEXT CHECK (status IN ('active','deprecated','contradicted','superseded')) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_facts_entity ON facts(entity_id);
CREATE INDEX idx_facts_status ON facts(status);

-- ============================================================
-- Relationships: graph edges between entities
-- ============================================================
CREATE TABLE relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_entity_id UUID REFERENCES entities(id) ON DELETE CASCADE,
  target_entity_id UUID REFERENCES entities(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL,
  confidence FLOAT DEFAULT 0.5,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_rel_source ON relationships(source_entity_id);
CREATE INDEX idx_rel_target ON relationships(target_entity_id);
CREATE INDEX idx_rel_type ON relationships(relation_type);

-- ============================================================
-- Evidence: links facts to sources (traceability)
-- ============================================================
CREATE TABLE evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fact_id UUID REFERENCES facts(id) ON DELETE CASCADE,
  source_id UUID REFERENCES sources(id) ON DELETE CASCADE,
  excerpt TEXT,
  supports BOOLEAN DEFAULT TRUE,
  strength FLOAT DEFAULT 0.5,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_evidence_fact ON evidence(fact_id);
CREATE INDEX idx_evidence_source ON evidence(source_id);

-- ============================================================
-- Knowledge Objects: decisions, questions, insights
-- ============================================================
CREATE TABLE knowledge_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT CHECK (type IN ('decision','question','insight')),
  content TEXT NOT NULL,
  related_entity_ids UUID[],
  confidence FLOAT DEFAULT 0.5,
  obvious BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ko_type ON knowledge_objects(type);

-- ============================================================
-- Memory Log: evolution tracking (audit trail)
-- ============================================================
CREATE TABLE memory_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT CHECK (target_type IN ('fact','entity','relationship')),
  target_id UUID,
  action TEXT CHECK (action IN ('created','reinforced','modified','contradicted','deprecated')),
  previous_value JSONB,
  new_value JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_memory_target ON memory_log(target_type, target_id);
CREATE INDEX idx_memory_action ON memory_log(action);
CREATE INDEX idx_memory_created ON memory_log(created_at DESC);

-- ============================================================
-- Useful Views for the application
-- ============================================================

-- Knowledge stats view
CREATE OR REPLACE VIEW knowledge_stats AS
SELECT
  (SELECT COUNT(*) FROM entities) AS entity_count,
  (SELECT COUNT(*) FROM facts WHERE status = 'active') AS active_fact_count,
  (SELECT COUNT(*) FROM facts) AS total_fact_count,
  (SELECT COUNT(*) FROM sources) AS source_count,
  (SELECT COUNT(*) FROM relationships) AS relationship_count,
  (SELECT COUNT(*) FROM knowledge_objects WHERE type = 'insight') AS insight_count,
  (SELECT COUNT(*) FROM facts WHERE status = 'contradicted') AS contradiction_count,
  (SELECT COUNT(*) FROM sessions) AS session_count,
  (SELECT MAX(updated_at) FROM facts) AS last_updated;

-- Entity with fact count view
CREATE OR REPLACE VIEW entity_summary AS
SELECT
  e.*,
  COUNT(DISTINCT f.id) AS fact_count,
  COUNT(DISTINCT r1.id) + COUNT(DISTINCT r2.id) AS relationship_count
FROM entities e
LEFT JOIN facts f ON f.entity_id = e.id AND f.status = 'active'
LEFT JOIN relationships r1 ON r1.source_entity_id = e.id
LEFT JOIN relationships r2 ON r2.target_entity_id = e.id
GROUP BY e.id;
