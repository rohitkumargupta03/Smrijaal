"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import {
  Network,
  X,
  Filter,
  Loader2,
  AlertTriangle,
  ChevronRight,
  ExternalLink,
  Brain,
  Link2,
  Shield,
} from "lucide-react";

// Dynamic import for react-force-graph (no SSR)
const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full">
      <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
    </div>
  ),
});

interface GraphNode {
  id: string;
  name: string;
  type: string;
  confidence: number;
  factCount: number;
  val: number;
  color: string;
  x?: number;
  y?: number;
}

interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
  relation_type: string;
  confidence: number;
}

interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

interface EntityDetail {
  id: string;
  name: string;
  type: string;
  description: string;
  confidence: number;
  facts: { id: string; statement: string; confidence: number; status: string }[];
  outgoing_relationships: {
    relation_type: string;
    confidence: number;
    target_entity: { id: string; name: string; type: string };
  }[];
  incoming_relationships: {
    relation_type: string;
    confidence: number;
    source_entity: { id: string; name: string; type: string };
  }[];
}

const ENTITY_TYPES = [
  "All Types",
  "concept",
  "person",
  "organization",
  "place",
  "event",
  "technology",
  "theory",
  "process",
  "metric",
];

export default function GraphPage() {
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], links: [] });
  const [loading, setLoading] = useState(true);
  const [selectedEntity, setSelectedEntity] = useState<EntityDetail | null>(null);
  const [entityLoading, setEntityLoading] = useState(false);
  const [filterType, setFilterType] = useState("All Types");
  const [minConfidence, setMinConfidence] = useState(0);
  const graphRef = useRef<{ d3Force: (name: string) => { strength: (n: number) => void } } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  useEffect(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setDimensions({ width: rect.width, height: rect.height });
    }
    const handleResize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setDimensions({ width: rect.width, height: rect.height });
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const fetchGraph = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType !== "All Types") params.set("entityType", filterType);
      if (minConfidence > 0) params.set("minConfidence", String(minConfidence));

      const res = await fetch(`/api/graph?${params}`);
      if (res.ok) {
        const data = await res.json();
        setGraphData(data.graph || { nodes: [], links: [] });
      }
    } catch (error) {
      console.error("Graph fetch error:", error);
    } finally {
      setLoading(false);
    }
  }, [filterType, minConfidence]);

  useEffect(() => {
    fetchGraph();
  }, [fetchGraph]);

  async function loadEntityDetail(entityId: string) {
    setEntityLoading(true);
    try {
      const res = await fetch(`/api/graph/${entityId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedEntity(data.entity);
      }
    } catch (error) {
      console.error("Entity fetch error:", error);
    } finally {
      setEntityLoading(false);
    }
  }

  function getConfidenceClass(confidence: number): string {
    if (confidence >= 0.7) return "confidence-high";
    if (confidence >= 0.4) return "confidence-medium";
    return "confidence-low";
  }

  return (
    <div className="flex h-screen">
      {/* Graph Canvas */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b border-[var(--border)] px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center">
                <Network className="w-4 h-4 text-purple-500" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-[var(--foreground)]">
                  Knowledge Graph Explorer
                </h1>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {graphData.nodes.length} entities · {graphData.links.length}{" "}
                  relationships
                </p>
              </div>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-[var(--muted-foreground)]" />
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--muted)] text-sm text-[var(--foreground)] outline-none border border-[var(--border)]"
                >
                  {ENTITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--muted-foreground)]">
                  Min Confidence:
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={minConfidence}
                  onChange={(e) => setMinConfidence(parseFloat(e.target.value))}
                  className="w-20 accent-teal-500"
                />
                <span className="text-xs text-[var(--foreground)] font-mono w-8">
                  {(minConfidence * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Graph */}
        <div ref={containerRef} className="flex-1 relative bg-[var(--background)]">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
            </div>
          ) : graphData.nodes.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center space-y-3">
              <Network className="w-12 h-12 text-[var(--muted-foreground)] opacity-30" />
              <p className="text-sm text-[var(--muted-foreground)]">
                No knowledge graph data yet.
              </p>
              <p className="text-xs text-[var(--muted-foreground)]">
                Start a research session to build your knowledge graph.
              </p>
            </div>
          ) : (
            <ForceGraph2D
              ref={graphRef as React.MutableRefObject<never>}
              graphData={graphData as any}
              width={dimensions.width}
              height={dimensions.height}
              nodeLabel={(node: any) =>
                `${node.name} (${node.type}) — ${(node.confidence * 100).toFixed(0)}% confidence, ${node.factCount} facts`
              }
              nodeColor={(node: any) => node.color}
              nodeRelSize={4}
              nodeVal={(node: any) => node.val}
              linkLabel={(link: any) =>
                `${link.relation_type} (${(link.confidence * 100).toFixed(0)}%)`
              }
              linkColor={() => "rgba(148, 163, 184, 0.3)"}
              linkWidth={(link: any) => Math.max(1, link.confidence * 3)}
              linkDirectionalArrowLength={4}
              linkDirectionalArrowRelPos={1}
              onNodeClick={(node: any) => loadEntityDetail(node.id)}
              backgroundColor="transparent"
              nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
                const label = node.name;
                const fontSize = Math.max(10 / globalScale, 2);
                const nodeSize = Math.sqrt(node.val) * 2;

                // Node circle
                ctx.beginPath();
                ctx.arc(node.x || 0, node.y || 0, nodeSize, 0, 2 * Math.PI);
                ctx.fillStyle = node.color;
                ctx.fill();

                // Glow effect
                ctx.shadowBlur = 8;
                ctx.shadowColor = node.color;
                ctx.beginPath();
                ctx.arc(node.x || 0, node.y || 0, nodeSize, 0, 2 * Math.PI);
                ctx.fill();
                ctx.shadowBlur = 0;

                // Label
                if (globalScale > 0.5) {
                  ctx.font = `${fontSize}px Inter, sans-serif`;
                  ctx.textAlign = "center";
                  ctx.textBaseline = "top";
                  ctx.fillStyle = "rgba(255,255,255,0.85)";
                  ctx.fillText(label, node.x || 0, (node.y || 0) + nodeSize + 3);
                }
              }}
            />
          )}

          {/* Legend */}
          <div className="absolute bottom-4 left-4 bg-[var(--card)] border border-[var(--border)] rounded-lg p-3 space-y-1.5">
            <p className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)] font-semibold">
              Confidence
            </p>
            {[
              { label: "High (≥70%)", color: "#14b8a6" },
              { label: "Medium (40-70%)", color: "#f59e0b" },
              { label: "Low (<40%)", color: "#71717a" },
              { label: "Contradicted", color: "#ef4444" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-[10px] text-[var(--muted-foreground)]">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Entity Detail Panel */}
      <AnimatePresence>
        {selectedEntity && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 380, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="border-l border-[var(--border)] bg-[var(--card)] overflow-hidden"
          >
            <div className="p-4 h-full overflow-auto space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[var(--foreground)]">
                    {selectedEntity.name}
                  </h2>
                  <span className="inline-block px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 text-[10px] font-medium uppercase">
                    {selectedEntity.type}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedEntity(null)}
                  className="p-1 rounded hover:bg-[var(--muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Description */}
              {selectedEntity.description && (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {selectedEntity.description}
                </p>
              )}

              {/* Confidence */}
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[var(--muted-foreground)]" />
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${getConfidenceClass(
                    selectedEntity.confidence
                  )}`}
                >
                  {(selectedEntity.confidence * 100).toFixed(0)}% confidence
                </span>
              </div>

              {/* Facts */}
              {selectedEntity.facts && selectedEntity.facts.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-2 flex items-center gap-1">
                    <Brain className="w-3 h-3" />
                    Facts ({selectedEntity.facts.length})
                  </h3>
                  <div className="space-y-2">
                    {selectedEntity.facts.map((fact) => (
                      <div
                        key={fact.id}
                        className={`p-3 rounded-lg text-xs border ${
                          fact.status === "contradicted"
                            ? "border-red-500/20 bg-red-500/5"
                            : "border-[var(--border)] bg-[var(--muted)]"
                        }`}
                      >
                        <p className="text-[var(--foreground)]">{fact.statement}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] ${getConfidenceClass(
                              fact.confidence
                            )}`}
                          >
                            {(fact.confidence * 100).toFixed(0)}%
                          </span>
                          {fact.status !== "active" && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] confidence-contradicted">
                              {fact.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Relationships */}
              {(selectedEntity.outgoing_relationships?.length > 0 ||
                selectedEntity.incoming_relationships?.length > 0) && (
                <div>
                  <h3 className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-2 flex items-center gap-1">
                    <Link2 className="w-3 h-3" />
                    Relationships
                  </h3>
                  <div className="space-y-1.5">
                    {selectedEntity.outgoing_relationships?.map((rel, i) => (
                      <button
                        key={`out-${i}`}
                        onClick={() => loadEntityDetail(rel.target_entity.id)}
                        className="w-full flex items-center gap-2 p-2 rounded-lg bg-[var(--muted)] hover:bg-[var(--border)] transition-colors text-xs"
                      >
                        <span className="text-[var(--foreground)] font-medium">
                          {selectedEntity.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-teal-500/10 text-teal-500 text-[10px]">
                          {rel.relation_type}
                        </span>
                        <ChevronRight className="w-3 h-3 text-[var(--muted-foreground)]" />
                        <span className="text-[var(--foreground)]">
                          {rel.target_entity.name}
                        </span>
                      </button>
                    ))}
                    {selectedEntity.incoming_relationships?.map((rel, i) => (
                      <button
                        key={`in-${i}`}
                        onClick={() => loadEntityDetail(rel.source_entity.id)}
                        className="w-full flex items-center gap-2 p-2 rounded-lg bg-[var(--muted)] hover:bg-[var(--border)] transition-colors text-xs"
                      >
                        <span className="text-[var(--foreground)]">
                          {rel.source_entity.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 text-[10px]">
                          {rel.relation_type}
                        </span>
                        <ChevronRight className="w-3 h-3 text-[var(--muted-foreground)]" />
                        <span className="text-[var(--foreground)] font-medium">
                          {selectedEntity.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {entityLoading && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/20 z-50">
          <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
        </div>
      )}
    </div>
  );
}
