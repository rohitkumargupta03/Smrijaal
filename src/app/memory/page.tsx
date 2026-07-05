"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Clock,
  Plus,
  RefreshCcw,
  AlertTriangle,
  Edit3,
  Trash2,
  Loader2,
  Filter,
  Brain,
  ChevronDown,
  ArrowRight,
} from "lucide-react";

interface MemoryEvent {
  id: string;
  target_type: string;
  target_id: string;
  action: string;
  previous_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  reason: string | null;
  created_at: string;
}

const ACTION_CONFIG: Record<
  string,
  { icon: React.ElementType; color: string; bg: string; label: string }
> = {
  created: {
    icon: Plus,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10 border-emerald-500/20",
    label: "Created",
  },
  reinforced: {
    icon: RefreshCcw,
    color: "text-teal-500",
    bg: "bg-teal-500/10 border-teal-500/20",
    label: "Reinforced",
  },
  modified: {
    icon: Edit3,
    color: "text-amber-500",
    bg: "bg-amber-500/10 border-amber-500/20",
    label: "Modified",
  },
  contradicted: {
    icon: AlertTriangle,
    color: "text-red-500",
    bg: "bg-red-500/10 border-red-500/20",
    label: "Contradicted",
  },
  deprecated: {
    icon: Trash2,
    color: "text-zinc-500",
    bg: "bg-zinc-500/10 border-zinc-500/20",
    label: "Deprecated",
  },
};

const FILTER_OPTIONS = ["All", "created", "reinforced", "modified", "contradicted", "deprecated"];

export default function MemoryPage() {
  const [events, setEvents] = useState<MemoryEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [filter, setFilter] = useState("All");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const LIMIT = 50;

  useEffect(() => {
    fetchMemory(0);
  }, []);

  async function fetchMemory(pageNum: number) {
    if (pageNum === 0) setLoading(true);
    else setLoadingMore(true);

    try {
      const res = await fetch(`/api/memory/log?limit=${LIMIT}&offset=${pageNum * LIMIT}`);
      if (res.ok) {
        const data = await res.json();
        const newLogs = data.logs || [];
        
        if (pageNum === 0) {
          setEvents(newLogs);
        } else {
          setEvents((prev) => [...prev, ...newLogs]);
        }
        
        setHasMore(newLogs.length === LIMIT);
        setPage(pageNum);
      }
    } catch (error) {
      console.error("Memory fetch error:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const filteredEvents =
    filter === "All" ? events : events.filter((e) => e.action === filter);

  const actionCounts = events.reduce(
    (acc: Record<string, number>, e) => {
      acc[e.action] = (acc[e.action] || 0) + 1;
      return acc;
    },
    {}
  );

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
                Memory Timeline
              </h1>
              <p className="text-sm text-[var(--muted-foreground)]">
                How knowledge evolves — every change tracked and explained
              </p>
            </div>
          </div>
        </motion.div>

        {/* Action Summary */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-3 sm:grid-cols-5 gap-2 md:gap-3"
        >
          {Object.entries(ACTION_CONFIG).map(([action, config]) => {
            const Icon = config.icon;
            return (
              <button
                key={action}
                onClick={() => setFilter(filter === action ? "All" : action)}
                className={`p-2 md:p-3 rounded-xl border text-center transition-all ${
                  filter === action
                    ? config.bg + " border"
                    : "bg-[var(--card)] border-[var(--border)] hover:border-[var(--muted-foreground)]"
                }`}
              >
                <Icon className={`w-4 h-4 mx-auto ${config.color}`} />
                <p className={`text-base md:text-lg font-bold mt-1 ${config.color}`}>
                  {actionCounts[action] || 0}
                </p>
                <p className="text-[9px] md:text-[10px] text-[var(--muted-foreground)] truncate px-1">
                  {config.label}
                </p>
              </button>
            );
          })}
        </motion.div>

        {/* Filter */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            <Filter className="w-4 h-4 flex-shrink-0 text-[var(--muted-foreground)]" />
            <div className="flex flex-wrap gap-1">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  onClick={() => setFilter(opt)}
                  className={`px-2 py-1 md:px-3 md:py-1 rounded-lg text-xs font-medium transition-colors ${
                    filter === opt
                      ? "bg-teal-500/10 text-teal-500 border border-teal-500/20"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                  }`}
                >
                  {opt.charAt(0).toUpperCase() + opt.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <span className="sm:ml-auto text-xs text-[var(--muted-foreground)] self-end sm:self-auto">
            {filteredEvents.length} events
          </span>
        </div>

        {/* Timeline */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <Brain className="w-12 h-12 text-[var(--muted-foreground)] opacity-30 mx-auto" />
            <p className="text-sm text-[var(--muted-foreground)]">
              No memory events yet.
            </p>
            <p className="text-xs text-[var(--muted-foreground)]">
              Research a topic to start building memory.
            </p>
          </div>
        ) : (
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-[23px] top-0 bottom-0 w-px bg-[var(--border)]" />

            <div className="space-y-4">
              {filteredEvents.map((event, idx) => {
                const config = ACTION_CONFIG[event.action] || ACTION_CONFIG.created;
                const Icon = config.icon;
                const isExpanded = expandedIds.has(event.id);

                return (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="relative pl-12"
                  >
                    {/* Timeline dot */}
                    <div
                      className={`absolute left-3 w-5 h-5 rounded-full border-2 flex items-center justify-center ${config.bg}`}
                    >
                      <Icon className={`w-2.5 h-2.5 ${config.color}`} />
                    </div>

                    {/* Card */}
                    <div
                      className={`bg-[var(--card)] border rounded-xl p-4 ${
                        event.action === "contradicted"
                          ? "border-red-500/20"
                          : "border-[var(--border)]"
                      }`}
                    >
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${config.bg} ${config.color}`}
                          >
                            {config.label}
                          </span>
                          <span className="text-[10px] text-[var(--muted-foreground)] uppercase">
                            {event.target_type}
                          </span>
                        </div>
                        <span className="text-[10px] text-[var(--muted-foreground)]">
                          {new Date(event.created_at).toLocaleString()}
                        </span>
                      </div>

                      {/* Reason */}
                      {event.reason && (
                        <p className="text-sm text-[var(--foreground)] mt-2">
                          {event.reason}
                        </p>
                      )}

                      {/* Expand for diff */}
                      {(event.previous_value || event.new_value) && (
                        <button
                          onClick={() => toggleExpand(event.id)}
                          className="flex items-center gap-1 mt-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                        >
                          <ChevronDown
                            className={`w-3 h-3 transition-transform ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                          {isExpanded ? "Hide" : "Show"} details
                        </button>
                      )}

                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          className="mt-3 pt-3 border-t border-[var(--border)] overflow-hidden"
                        >
                          <div className="flex gap-4 text-xs">
                            {event.previous_value && (
                              <div className="flex-1">
                                <p className="text-[10px] uppercase tracking-wider text-red-400 mb-1">
                                  Before
                                </p>
                                <pre className="p-2 rounded bg-red-500/5 text-[var(--muted-foreground)] overflow-auto font-mono text-[11px]">
                                  {JSON.stringify(event.previous_value, null, 2)}
                                </pre>
                              </div>
                            )}
                            {event.previous_value && event.new_value && (
                              <ArrowRight className="w-4 h-4 text-[var(--muted-foreground)] self-center flex-shrink-0" />
                            )}
                            {event.new_value && (
                              <div className="flex-1">
                                <p className="text-[10px] uppercase tracking-wider text-emerald-400 mb-1">
                                  After
                                </p>
                                <pre className="p-2 rounded bg-emerald-500/5 text-[var(--muted-foreground)] overflow-auto font-mono text-[11px]">
                                  {JSON.stringify(event.new_value, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            
            {/* Load More */}
            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={() => fetchMemory(page + 1)}
                  disabled={loadingMore}
                  className="px-6 py-2 bg-[var(--card)] border border-[var(--border)] rounded-xl text-sm font-medium hover:border-teal-500/50 hover:text-teal-500 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    "Load More"
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
