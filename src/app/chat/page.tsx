"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Send,
  Paperclip,
  Link2,
  Loader2,
  Bot,
  User,
  Info,
  ExternalLink,
  FileText,
  X,
  Upload,
  Shield,
  Sparkles,
} from "lucide-react";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: { factId: string; statement: string }[];
  timestamp: string;
  knowledgeUsed?: number;
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="w-8 h-8 rounded-full bg-teal-500/10 flex items-center justify-center">
        <Bot className="w-4 h-4 text-teal-500" />
      </div>
      <div className="chat-bubble-assistant px-4 py-4 flex items-center gap-3">
        <div className="flex gap-1.5">
          <span className="typing-dot" />
          <span className="typing-dot" />
          <span className="typing-dot" />
        </div>
        <span className="text-xs text-[var(--muted-foreground)]">
          Searching knowledge base...
        </span>
      </div>
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadUrl, setUploadUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState("");
  const [selectedTrace, setSelectedTrace] = useState<string | null>(null);
  const [traceData, setTraceData] = useState<Record<string, unknown> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend() {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMsg = {
      id: crypto.randomUUID(),
      role: "user",
      content: input.trim(),
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage.content }),
      });

      const data = await res.json();

      if (data.message) {
        setMessages((prev) => [
          ...prev,
          {
            ...data.message,
            knowledgeUsed: data.knowledgeUsed,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Sorry, I encountered an error. Please try again.",
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadResult("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      setUploadResult(
        data.extractionSummary ||
          `Uploaded: ${data.entitiesFound} entities, ${data.factsFound} facts`
      );

      // Add system message about upload
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `📄 **File Uploaded:** ${file.name}\n\n${data.extractionSummary || `Extracted ${data.entitiesFound} entities and ${data.factsFound} facts.`}\n\nThe knowledge base has been updated. You can now ask questions about this content.`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch {
      setUploadResult("Upload failed. Please try again.");
    } finally {
      setIsUploading(false);
      setShowUpload(false);
    }
  }

  async function handleUrlUpload() {
    if (!uploadUrl.trim()) return;

    setIsUploading(true);
    setUploadResult("");

    try {
      const formData = new FormData();
      formData.append("url", uploadUrl.trim());

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      setUploadResult(data.extractionSummary);

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `🔗 **URL Processed:** ${uploadUrl}\n\n${data.extractionSummary || `Extracted ${data.entitiesFound} entities and ${data.factsFound} facts.`}\n\nKnowledge base updated.`,
          timestamp: new Date().toISOString(),
        },
      ]);

      setUploadUrl("");
    } catch {
      setUploadResult("URL processing failed.");
    } finally {
      setIsUploading(false);
      setShowUpload(false);
    }
  }

  async function loadTrace(factId: string) {
    setSelectedTrace(factId);
    try {
      const res = await fetch(`/api/trace/${factId}`);
      const data = await res.json();
      setTraceData(data.trace);
    } catch {
      setTraceData(null);
    }
  }

  return (
    <div className="flex h-screen">
      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b border-[var(--border)] px-6 py-4 bg-[var(--card)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-md shadow-teal-500/20">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-[var(--foreground)]">
                  Knowledge Chat
                </h1>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Query your knowledge base with evidence traceability
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowUpload(!showUpload)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--muted)] text-sm text-[var(--foreground)] hover:bg-[var(--border)] transition-colors border border-transparent hover:border-[var(--border)]"
            >
              <Upload className="w-4 h-4" />
              Upload
            </button>
          </div>
        </div>

        {/* Upload Panel */}
        <AnimatePresence>
          {showUpload && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-[var(--border)] overflow-hidden bg-[var(--card)]"
            >
              <div className="p-4 space-y-3">
                <div className="flex gap-3">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 p-4 border-2 border-dashed border-[var(--border)] rounded-xl text-sm text-[var(--muted-foreground)] hover:border-teal-500/50 hover:text-teal-500 transition-all duration-300 hover:bg-teal-500/5"
                  >
                    <Paperclip className="w-4 h-4" />
                    Upload File (PDF, DOCX, XLSX, Image, Audio, Video)
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.xlsx,.xls,.png,.jpg,.jpeg,.gif,.webp,.mp3,.wav,.mp4,.webm"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-[var(--muted)] rounded-xl">
                    <Link2 className="w-4 h-4 text-[var(--muted-foreground)]" />
                    <input
                      type="text"
                      value={uploadUrl}
                      onChange={(e) => setUploadUrl(e.target.value)}
                      placeholder="Paste a URL or YouTube link..."
                      className="flex-1 bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none"
                    />
                  </div>
                  <button
                    onClick={handleUrlUpload}
                    disabled={!uploadUrl.trim() || isUploading}
                    className="px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-500 text-white rounded-xl text-sm font-medium disabled:opacity-50 shadow-md shadow-teal-500/10"
                  >
                    {isUploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Process"
                    )}
                  </button>
                  <button
                    onClick={() => setShowUpload(false)}
                    className="p-2 rounded-xl hover:bg-[var(--muted)] text-[var(--muted-foreground)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {uploadResult && (
                  <p className="text-xs text-teal-500 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    {uploadResult}
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages */}
        <div className="flex-1 overflow-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-5 opacity-70">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-500/20 to-teal-600/10 flex items-center justify-center">
                <Bot className="w-8 h-8 text-teal-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[var(--foreground)]">
                  Ask anything about your knowledge base
                </h2>
                <p className="text-sm text-[var(--muted-foreground)] mt-1 max-w-md">
                  I&apos;ll answer using accumulated knowledge with citations. Upload files or URLs to add new information.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 justify-center max-w-lg">
                {[
                  "What do we know about this topic?",
                  "What are the key contradictions?",
                  "Show me the main relationships",
                  "What evidence supports this?",
                  "Summarize all insights",
                  "What questions remain open?",
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setInput(suggestion)}
                    className="px-3 py-1.5 rounded-full bg-[var(--muted)] text-xs text-[var(--muted-foreground)] hover:bg-[var(--border)] hover:text-[var(--foreground)] transition-all duration-200 border border-transparent hover:border-[var(--border)]"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`flex gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="w-8 h-8 rounded-full bg-teal-500/10 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-teal-500" />
                </div>
              )}

              <div
                className={`max-w-[70%] ${
                  msg.role === "user" ? "chat-bubble-user" : "chat-bubble-assistant"
                } px-4 py-3`}
              >
                <div className="prose-smrijaal text-sm">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {msg.content}
                  </ReactMarkdown>
                </div>

                {/* Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[var(--border)]">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5 flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      Citations
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {msg.citations.map((cite, i) => (
                        <button
                          key={i}
                          onClick={() => loadTrace(cite.factId)}
                          className="px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-500 text-[10px] font-mono hover:bg-teal-500/20 transition-colors"
                        >
                          [{cite.factId.slice(0, 8)}]
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Knowledge indicator */}
                {msg.knowledgeUsed && msg.knowledgeUsed > 0 && (
                  <div className="mt-2 flex items-center gap-1.5 text-[10px] text-teal-500">
                    <Shield className="w-3 h-3" />
                    <span>Grounded in {msg.knowledgeUsed} knowledge sources</span>
                  </div>
                )}
              </div>

              {msg.role === "user" && (
                <div className="w-8 h-8 rounded-full bg-[var(--muted)] flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-[var(--foreground)]" />
                </div>
              )}
            </motion.div>
          ))}

          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <TypingIndicator />
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="border-t border-[var(--border)] p-4 bg-[var(--card)]">
          <div className="flex gap-3 items-end max-w-3xl mx-auto">
            <div className="flex-1 relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask a question about your knowledge..."
                rows={1}
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--border)] rounded-xl text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none resize-none input-premium"
              />
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="p-3 bg-gradient-to-r from-teal-600 to-teal-500 text-white rounded-xl disabled:opacity-50 shadow-lg shadow-teal-500/20 hover:shadow-teal-500/30 transition-shadow"
            >
              <Send className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>

      {/* Trace Panel */}
      <AnimatePresence>
        {selectedTrace && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 380, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="border-l border-[var(--border)] bg-[var(--card)] overflow-hidden"
          >
            <div className="p-4 h-full overflow-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-[var(--foreground)] flex items-center gap-2">
                  <Info className="w-4 h-4 text-teal-500" />
                  Evidence Trace
                </h3>
                <button
                  onClick={() => {
                    setSelectedTrace(null);
                    setTraceData(null);
                  }}
                  className="p-1 rounded hover:bg-[var(--muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {traceData ? (
                <div className="space-y-4">
                  {/* Fact */}
                  <div className="p-3 bg-teal-500/10 border border-teal-500/20 rounded-xl">
                    <p className="text-[10px] uppercase tracking-wider text-teal-500 mb-1 flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      Fact
                    </p>
                    <p className="text-sm text-[var(--foreground)]">
                      {(traceData as { fact?: { statement?: string } }).fact?.statement}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="badge badge-teal">
                        Confidence:{" "}
                        {((traceData as { fact?: { confidence?: number } }).fact?.confidence ?? 0 * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  {/* Arrow */}
                  <div className="flex justify-center text-[var(--muted-foreground)] text-lg">↓</div>

                  {/* Evidence */}
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted-foreground)] flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      Evidence
                    </p>
                    {((traceData as { evidence?: { excerpt?: string; supports?: boolean; strength?: number; source?: { title?: string; origin_url?: string } }[] }).evidence || []).map(
                      (ev, i) => (
                        <div
                          key={i}
                          className={`p-3 rounded-xl border text-xs ${
                            ev.supports
                              ? "bg-green-500/5 border-green-500/20"
                              : "bg-red-500/5 border-red-500/20"
                          }`}
                        >
                          <p className="text-[var(--foreground)] italic">
                            &ldquo;{ev.excerpt}&rdquo;
                          </p>
                          <div className="mt-2 flex items-center justify-between">
                            <span
                              className={`text-[10px] font-semibold ${
                                ev.supports ? "text-green-500" : "text-red-500"
                              }`}
                            >
                              {ev.supports ? "✓ Supports" : "✗ Contradicts"}
                            </span>
                            <span className="text-[10px] text-[var(--muted-foreground)]">
                              Strength: {((ev.strength || 0) * 100).toFixed(0)}%
                            </span>
                          </div>

                          {/* Source */}
                          {ev.source && (
                            <div className="mt-2 pt-2 border-t border-[var(--border)]">
                              <div className="flex items-center gap-1">
                                <FileText className="w-3 h-3 text-[var(--muted-foreground)]" />
                                <span className="text-[10px] text-[var(--muted-foreground)] truncate">
                                  {ev.source.title}
                                </span>
                                {ev.source.origin_url && (
                                  <a
                                    href={ev.source.origin_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-auto"
                                  >
                                    <ExternalLink className="w-3 h-3 text-teal-500" />
                                  </a>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-teal-500" />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
