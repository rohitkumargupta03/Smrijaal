"use client";

import { useState, useEffect, useRef } from "react";
import { motion, Variants } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Brain,
  Search,
  Database,
  Network,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  Clock,
  Sparkles,
  TrendingUp,
  MessageSquare,
  Zap,
  Code,
  Shield,
  BookOpen,
} from "lucide-react";

interface KnowledgeStats {
  entityCount: number;
  factCount: number;
  sourceCount: number;
  relationshipCount: number;
  insightCount: number;
  contradictionCount: number;
  lastUpdated: string | null;
  sessions: number;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

function AnimatedCounter({ value, duration = 1.5 }: { value: number; duration?: number }) {
  const [count, setCount] = useState(0);
  const ref = useRef<number | null>(null);

  useEffect(() => {
    if (value === 0) { setCount(0); return; }
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * value));
      if (progress < 1) ref.current = requestAnimationFrame(animate);
    };
    ref.current = requestAnimationFrame(animate);
    return () => { if (ref.current) cancelAnimationFrame(ref.current); };
  }, [value, duration]);

  return <>{count}</>;
}

const TOPIC_SUGGESTIONS = [
  "Behavioral Economics",
  "Space Exploration",
  "Climate Change",
  "Urban Planning",
  "Chocolate Manufacturing",
  "Psychology",
  "Quantum Computing",
  "Renewable Energy",
];

export default function Dashboard() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [stats, setStats] = useState<KnowledgeStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  async function fetchStats() {
    try {
      const res = await fetch("/api/graph");
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch {
      // Stats unavailable
    } finally {
      setLoading(false);
    }
  }

  function handleResearch(e: React.FormEvent) {
    e.preventDefault();
    if (topic.trim()) {
      router.push(`/research?topic=${encodeURIComponent(topic.trim())}`);
    }
  }

  const statCards = [
    {
      icon: Brain,
      label: "Entities",
      value: stats?.entityCount ?? 0,
      color: "text-teal-500",
      bg: "bg-teal-500/10",
      border: "group-hover:border-teal-500/30",
    },
    {
      icon: Database,
      label: "Facts",
      value: stats?.factCount ?? 0,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      border: "group-hover:border-blue-500/30",
    },
    {
      icon: Network,
      label: "Relationships",
      value: stats?.relationshipCount ?? 0,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
      border: "group-hover:border-purple-500/30",
    },
    {
      icon: Search,
      label: "Sources",
      value: stats?.sourceCount ?? 0,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      border: "group-hover:border-amber-500/30",
    },
    {
      icon: Lightbulb,
      label: "Insights",
      value: stats?.insightCount ?? 0,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      border: "group-hover:border-emerald-500/30",
    },
    {
      icon: AlertTriangle,
      label: "Contradictions",
      value: stats?.contradictionCount ?? 0,
      color: "text-red-500",
      bg: "bg-red-500/10",
      border: "group-hover:border-red-500/30",
    },
  ];

  return (
    <div className="min-h-screen bg-mesh">
      <div className="relative z-10 p-4 md:p-8">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="max-w-5xl mx-auto space-y-10"
        >
          {/* Hero Section */}
          <motion.div variants={itemVariants} className="text-center space-y-5 pt-8">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 200, delay: 0.1, duration: 0.8 }}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-teal-500/20 bg-teal-500/10 text-teal-500 text-sm font-medium"
            >
              <Sparkles className="w-4 h-4" />
              AI-Native Intelligence Workspace
            </motion.div>

            <div className="space-y-2">
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
                <span className="gradient-text">Smrijaal</span>
              </h1>
              <p className="text-xs md:text-sm text-[var(--muted-foreground)] font-medium tracking-wide">
                स्मृजाल — Memory Web
              </p>
            </div>

            <p className="text-[var(--muted-foreground)] text-lg max-w-xl mx-auto leading-relaxed">
              Enter a topic and Smrijaal will autonomously research, extract knowledge,
              build connections, and generate insights.
            </p>
          </motion.div>

          {/* Research Input */}
          <motion.form
            variants={itemVariants}
            onSubmit={handleResearch}
            className="relative max-w-2xl mx-auto"
          >
            <div className="relative group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-teal-500 via-purple-500 to-teal-500 rounded-2xl opacity-20 group-hover:opacity-40 blur-sm transition-opacity duration-500" />
              <div className="relative flex items-center bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-lg">
                <Search className="w-4 h-4 md:w-5 md:h-5 ml-3 md:ml-5 text-[var(--muted-foreground)] flex-shrink-0" />
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="What would you like to research?"
                  className="flex-1 px-3 py-3 md:px-4 md:py-4 bg-transparent text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none text-sm md:text-base min-w-0"
                />
                <motion.button
                  type="submit"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  disabled={!topic.trim()}
                  className="mr-1 md:mr-2 px-4 py-2 md:px-6 md:py-2.5 bg-gradient-to-r from-teal-600 to-teal-500 text-white rounded-xl font-medium text-xs md:text-sm flex items-center gap-1 md:gap-2 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg hover:shadow-teal-500/25 transition-all duration-300"
                >
                  <span className="hidden sm:inline">Research</span>
                  <ArrowRight className="w-3 h-3 md:w-4 md:h-4" />
                </motion.button>
              </div>
            </div>

            {/* Topic Suggestions */}
            <div className="flex flex-wrap gap-2 justify-center mt-4">
              {TOPIC_SUGGESTIONS.map((suggestion) => (
                <motion.button
                  key={suggestion}
                  type="button"
                  whileHover={{ scale: 1.05, y: -1 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setTopic(suggestion)}
                  className="px-3 py-1.5 rounded-full bg-[var(--muted)] text-xs text-[var(--muted-foreground)] hover:bg-[var(--border)] hover:text-[var(--foreground)] transition-all duration-200 border border-transparent hover:border-[var(--border)]"
                >
                  {suggestion}
                </motion.button>
              ))}
            </div>
          </motion.form>

          {/* Stats Grid */}
          <motion.div variants={itemVariants}>
            <h2 className="text-sm font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Knowledge Base Overview
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {statCards.map((stat) => {
                const Icon = stat.icon;
                return (
                  <motion.div
                    key={stat.label}
                    whileHover={{ scale: 1.03, y: -3 }}
                    className={`stat-card group cursor-default ${stat.border}`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl ${stat.bg} flex items-center justify-center transition-transform duration-300 group-hover:scale-110`}
                      >
                        <Icon className={`w-5 h-5 ${stat.color}`} />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-[var(--foreground)] tabular-nums">
                          {loading ? (
                            <span className="inline-block w-8 h-6 rounded shimmer" />
                          ) : (
                            <AnimatedCounter value={stat.value} />
                          )}
                        </p>
                        <p className="text-xs text-[var(--muted-foreground)]">
                          {stat.label}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>

          {/* Quick Actions */}
          <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <motion.button
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => router.push("/chat")}
              className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 text-left hover:border-teal-500/40 transition-all duration-300 group hover:shadow-lg hover:shadow-teal-500/5"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-teal-500/10 flex items-center justify-center group-hover:bg-teal-500/20 transition-colors duration-300">
                  <MessageSquare className="w-5 h-5 text-teal-500" />
                </div>
                <h3 className="font-semibold text-sm text-[var(--foreground)]">
                  Query Knowledge
                </h3>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                Ask questions about accumulated knowledge with full evidence traceability
              </p>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => router.push("/graph")}
              className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 text-left hover:border-purple-500/40 transition-all duration-300 group hover:shadow-lg hover:shadow-purple-500/5"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center group-hover:bg-purple-500/20 transition-colors duration-300">
                  <Network className="w-5 h-5 text-purple-500" />
                </div>
                <h3 className="font-semibold text-sm text-[var(--foreground)]">
                  Explore Graph
                </h3>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                Visualize entities, relationships, and contradictions interactively
              </p>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => router.push("/memory")}
              className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 text-left hover:border-amber-500/40 transition-all duration-300 group hover:shadow-lg hover:shadow-amber-500/5"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center group-hover:bg-amber-500/20 transition-colors duration-300">
                  <Clock className="w-5 h-5 text-amber-500" />
                </div>
                <h3 className="font-semibold text-sm text-[var(--foreground)]">
                  Memory Timeline
                </h3>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                Track how knowledge evolves — reinforcements, modifications, contradictions
              </p>
            </motion.button>
          </motion.div>

          {/* Capabilities Grid */}
          <motion.div variants={itemVariants}>
            <h2 className="text-sm font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4" />
              System Capabilities
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Autonomous Research", desc: "8-step pipeline" },
                { label: "Knowledge Graph", desc: "Entities + Relations" },
                { label: "Evolving Memory", desc: "Learn & Update" },
                { label: "Evidence Tracing", desc: "Source → Fact → Response" },
                { label: "Noise Rejection", desc: "Filter weak signals" },
                { label: "Contradiction Detection", desc: "Spot conflicts" },
                { label: "Multi-format Input", desc: "PDF, DOCX, Audio, Video" },
                { label: "Insight Generation", desc: "Obvious + Non-obvious" },
              ].map((cap) => (
                <div
                  key={cap.label}
                  className="px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-teal-500/20 transition-colors"
                >
                  <p className="text-xs font-semibold text-[var(--foreground)]">{cap.label}</p>
                  <p className="text-[10px] text-[var(--muted-foreground)] mt-0.5">{cap.desc}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Footer */}
          <motion.footer
            variants={itemVariants}
            className="mt-12 pt-8 pb-4 border-t border-[var(--border)] flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[var(--muted-foreground)]"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-500" />
              <span className="font-medium text-[var(--foreground)]">Smrijaal</span>
              <span>— Intelligence Workspace</span>
            </div>

          </motion.footer>
        </motion.div>
      </div>
    </div>
  );
}
