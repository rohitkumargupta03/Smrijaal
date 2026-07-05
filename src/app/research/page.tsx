"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Search,
  FileText,
  Brain,
  Filter,
  Network,
  Clock,
  Sparkles,
  CheckCircle2,
  Loader2,
  Circle,
  AlertCircle,
  XCircle,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

interface PipelineStep {
  id: string;
  label: string;
  icon: React.ElementType;
  description: string;
}

const PIPELINE_STEPS: PipelineStep[] = [
  { id: "planning", label: "Planning", icon: Brain, description: "Breaking topic into sub-queries" },
  { id: "searching", label: "Searching", icon: Search, description: "Gathering web sources" },
  { id: "ingesting", label: "Cleansing", icon: FileText, description: "Cleaning & deduplicating" },
  { id: "extracting", label: "Extracting", icon: Sparkles, description: "Extracting entities & facts" },
  { id: "filtering", label: "Filtering", icon: Filter, description: "Removing noise" },
  { id: "updating_graph", label: "Building Graph", icon: Network, description: "Updating knowledge graph" },
  { id: "reconciling_memory", label: "Memory", icon: Clock, description: "Reconciling with memory" },
  { id: "synthesizing", label: "Synthesizing", icon: FileText, description: "Generating report" },
];

function getStepStatus(
  stepId: string,
  currentStep: string
): "pending" | "running" | "completed" | "error" {
  const currentIdx = PIPELINE_STEPS.findIndex((s) => s.id === currentStep);
  const stepIdx = PIPELINE_STEPS.findIndex((s) => s.id === stepId);

  if (currentStep === "completed") return "completed";
  if (currentStep === "error") {
    return stepIdx <= currentIdx ? "error" : "pending";
  }
  if (stepIdx < currentIdx) return "completed";
  if (stepIdx === currentIdx) return "running";
  return "pending";
}

function ResearchContent() {
  const searchParams = useSearchParams();
  const topicParam = searchParams.get("topic");

  const [topic, setTopic] = useState(topicParam || "");
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState("");
  const [logs, setLogs] = useState<
    { timestamp: string; step: string; level: string; message: string }[]
  >([]);
  const [synthesis, setSynthesis] = useState("");
  const [stats, setStats] = useState<Record<string, number>>({});
  const [rejectedItems, setRejectedItems] = useState<
    { type: string; content: string; reason: string }[]
  >([]);
  const [memoryEvents, setMemoryEvents] = useState<
    { action: string; targetType: string; reason: string; factStatement?: string }[]
  >([]);
  const [jobId, setJobId] = useState("");
  const [showLogs, setShowLogs] = useState(false);
  const [error, setError] = useState("");

  const pollStatus = useCallback(
    async (id: string) => {
      try {
        const res = await fetch(`/api/research/status/${id}`);
        if (!res.ok) return;

        const data = await res.json();
        setCurrentStep(data.currentStep || "");
        setLogs(data.logs || []);
        setStats(data.stats || {});
        setRejectedItems(data.rejectedItems || []);
        setMemoryEvents(data.memoryEvents || []);

        if (data.synthesis) {
          setSynthesis(data.synthesis);
        }

        if (data.error) {
          setError(data.error);
          setIsRunning(false);
          return;
        }

        if (data.currentStep === "completed") {
          setIsRunning(false);
          return;
        }

        // Continue polling
        setTimeout(() => pollStatus(id), 2000);
      } catch {
        setTimeout(() => pollStatus(id), 3000);
      }
    },
    []
  );

  async function startResearch() {
    if (!topic.trim()) return;

    setIsRunning(true);
    setCurrentStep("planning");
    setLogs([]);
    setSynthesis("");
    setStats({});
    setRejectedItems([]);
    setMemoryEvents([]);
    setError("");

    try {
      const res = await fetch("/api/research/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim() }),
      });

      const data = await res.json();

      if (data.jobId) {
        setJobId(data.jobId);
        // Start polling immediately
        pollStatus(data.jobId);
      } else {
        setError("Failed to start research pipeline");
        setIsRunning(false);
      }
    } catch (err) {
      setError(`Failed to start research: ${err}`);
      setIsRunning(false);
    }
  }

  // Auto-start if topic came from URL
  useEffect(() => {
    if (topicParam && !isRunning && !synthesis) {
      startResearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicParam]);

  return (
    <div className="min-h-screen p-8 bg-mesh">
      <div className="relative z-10 max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <Search className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
                Research Mode
              </h1>
              <p className="text-sm text-[var(--muted-foreground)]">
                Autonomous research pipeline — from topic to structured knowledge
              </p>
            </div>
          </div>
        </motion.div>

        {/* Topic Input */}
        {!isRunning && !synthesis && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <div className="flex gap-3">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && startResearch()}
                placeholder="Enter a research topic..."
                className="flex-1 px-4 py-3 bg-[var(--card)] border border-[var(--border)] rounded-xl text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] input-premium"
              />
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={startResearch}
                disabled={!topic.trim()}
                className="px-6 py-3 bg-gradient-to-r from-teal-600 to-teal-500 text-white rounded-xl font-medium flex items-center gap-2 disabled:opacity-50 shadow-lg shadow-teal-500/20 transition-all duration-300"
              >
                <Search className="w-4 h-4" />
                Start Research
              </motion.button>
            </div>
            <div className="flex flex-wrap gap-2">
              {["Behavioral Economics", "Climate Change", "Space Exploration", "Urban Planning", "Quantum Computing", "Psychology"].map((s) => (
                <button
                  key={s}
                  onClick={() => setTopic(s)}
                  className="px-3 py-1.5 rounded-full bg-[var(--muted)] text-xs text-[var(--muted-foreground)] hover:bg-[var(--border)] hover:text-[var(--foreground)] transition-all duration-200 border border-transparent hover:border-[var(--border)]"
                >
                  {s}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* Running Topic */}
        {(isRunning || synthesis) && (
          <div className="flex items-center gap-3 px-4 py-3 bg-teal-500/10 border border-teal-500/20 rounded-xl">
            <Brain className="w-5 h-5 text-teal-500" />
            <span className="text-sm font-medium text-teal-500">
              Researching: &ldquo;{topic}&rdquo;
            </span>
          </div>
        )}

        {/* Pipeline Progress */}
        {(isRunning || currentStep) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6"
          >
            <h2 className="text-sm font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-4">
              Pipeline Progress
            </h2>
            <div className="space-y-3">
              {PIPELINE_STEPS.map((step, idx) => {
                const status = getStepStatus(step.id, currentStep);
                const Icon = step.icon;

                return (
                  <motion.div
                    key={step.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className={`pipeline-step flex items-center gap-4 p-3 rounded-lg ${
                      status === "running"
                        ? "bg-teal-500/10 border border-teal-500/20 active"
                        : status === "completed"
                        ? "bg-[var(--muted)] completed"
                        : ""
                    }`}
                  >
                    {/* Status Icon */}
                    <div className="flex-shrink-0">
                      {status === "completed" ? (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring" }}
                        >
                          <CheckCircle2 className="w-5 h-5 text-teal-500" />
                        </motion.div>
                      ) : status === "running" ? (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                        >
                          <Loader2 className="w-5 h-5 text-teal-500" />
                        </motion.div>
                      ) : status === "error" ? (
                        <XCircle className="w-5 h-5 text-red-500" />
                      ) : (
                        <Circle className="w-5 h-5 text-[var(--muted-foreground)]" />
                      )}
                    </div>

                    {/* Step Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 text-[var(--muted-foreground)]" />
                        <span
                          className={`text-sm font-medium ${
                            status === "running"
                              ? "text-teal-500"
                              : status === "completed"
                              ? "text-[var(--foreground)]"
                              : "text-[var(--muted-foreground)]"
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                        {step.description}
                      </p>
                    </div>

                    {/* Step Status Badge */}
                    {status === "running" && (
                      <span className="text-xs font-medium text-teal-500 pulse-teal px-2 py-0.5 rounded-full bg-teal-500/10">
                        Running
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Stats */}
        {Object.keys(stats).length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-3 md:grid-cols-7 gap-3"
          >
            {[
              { label: "Sources", value: stats.sourcesGathered, color: "text-blue-500" },
              { label: "Entities", value: stats.entitiesExtracted, color: "text-teal-500" },
              { label: "Facts", value: stats.factsExtracted, color: "text-emerald-500" },
              { label: "Relations", value: stats.relationshipsFound, color: "text-purple-500" },
              { label: "Insights", value: stats.insightsGenerated, color: "text-amber-500" },
              { label: "Contradictions", value: stats.contradictionsDetected, color: "text-red-500" },
              { label: "Noise Rejected", value: stats.noiseRejected, color: "text-zinc-500" },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-3 text-center"
              >
                <p className={`text-xl font-bold ${s.color}`}>{s.value || 0}</p>
                <p className="text-[10px] text-[var(--muted-foreground)]">{s.label}</p>
              </div>
            ))}
          </motion.div>
        )}

        {/* Error */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500"
          >
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </motion.div>
        )}

        {/* Memory Events */}
        {memoryEvents.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6"
          >
            <h2 className="text-sm font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Memory Events
            </h2>
            <div className="space-y-2">
              {memoryEvents.map((evt, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-3 p-3 rounded-lg text-sm ${
                    evt.action === "contradicted"
                      ? "bg-red-500/10 text-red-400"
                      : evt.action === "reinforced"
                      ? "bg-teal-500/10 text-teal-400"
                      : evt.action === "modified"
                      ? "bg-amber-500/10 text-amber-400"
                      : "bg-zinc-500/10 text-zinc-400"
                  }`}
                >
                  <span className="font-mono text-xs uppercase font-bold">
                    {evt.action}
                  </span>
                  <span className="flex-1">{evt.reason}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Noise Rejection */}
        {rejectedItems.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6"
          >
            <h2 className="text-sm font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-3 flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Rejected Noise ({rejectedItems.length} items)
            </h2>
            <div className="space-y-2 max-h-40 overflow-auto">
              {rejectedItems.map((item, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-2 rounded-lg bg-zinc-500/5 text-xs"
                >
                  <XCircle className="w-3 h-3 text-zinc-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[var(--muted-foreground)]">
                      {item.content.slice(0, 100)}...
                    </p>
                    <p className="text-zinc-500 mt-0.5">Reason: {item.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Logs */}
        {logs.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden"
          >
            <button
              onClick={() => setShowLogs(!showLogs)}
              className="w-full flex items-center justify-between p-4 text-sm font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)] transition-colors"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Pipeline Logs ({logs.length})
              </span>
              {showLogs ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
            <AnimatePresence>
              {showLogs && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-4 pt-0 max-h-60 overflow-auto font-mono text-xs space-y-1">
                    {logs.map((log, i) => (
                      <div
                        key={i}
                        className={`flex gap-2 ${
                          log.level === "error"
                            ? "text-red-400"
                            : log.level === "warn"
                            ? "text-amber-400"
                            : "text-[var(--muted-foreground)]"
                        }`}
                      >
                        <span className="text-zinc-600 flex-shrink-0">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                        <span className="uppercase text-[10px] w-8 flex-shrink-0">
                          {log.level}
                        </span>
                        <span>{log.message}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Synthesis Report */}
        {synthesis && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-8"
          >
            <div className="flex items-center gap-2 mb-6">
              <Sparkles className="w-5 h-5 text-teal-500" />
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Research Synthesis
              </h2>
            </div>
            <div className="prose-smrijaal">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {synthesis}
              </ReactMarkdown>
            </div>
          </motion.div>
        )}

        {/* New Research Button */}
        {synthesis && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center"
          >
            <button
              onClick={() => {
                setTopic("");
                setSynthesis("");
                setCurrentStep("");
                setLogs([]);
                setStats({});
                setRejectedItems([]);
                setMemoryEvents([]);
                setError("");
              }}
              className="px-6 py-2.5 bg-[var(--card)] border border-[var(--border)] rounded-xl text-sm font-medium text-[var(--foreground)] hover:border-teal-500/50 transition-colors"
            >
              Start New Research
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}

export default function ResearchPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-teal-500" /></div>}>
      <ResearchContent />
    </Suspense>
  );
}
