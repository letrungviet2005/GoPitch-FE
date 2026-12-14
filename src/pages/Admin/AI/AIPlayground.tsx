import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Database,
  History,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
} from "lucide-react";
import apiClient, { errorMessage } from "../../../services/apiClient";
import FormattedChatMessage from "../../Client/ChatBot/FormattedChatMessage";

type StageRecord = {
  id: string;
  stepNumber: number;
  stageName: string;
  purpose: string;
  algorithm: string;
  modelName?: string | null;
  sourceFile: string;
  sourceFunction: string;
  stageStatus: "success" | "fallback" | "skipped" | "error" | "idle";
  durationMs: number;
  fallbackUsed?: boolean;
  input?: unknown;
  output?: unknown;
  errorMessage?: string | null;
};

type RetrievedDoc = {
  venueId: number;
  name: string;
  sport: string;
  address: string;
  area?: string;
  minPrice?: number | null;
  distanceKm?: number | null;
  covered?: boolean;
  demoData?: boolean;
  semanticScore?: number;
  bm25Score?: number;
  rrfScore?: number;
  rerankScore?: number;
};

type PlaygroundResponse = {
  traceId: string;
  timestamp: string;
  conversationId: string;
  originalQuery: string;
  normalizedQuery: string;
  primaryIntent: string;
  intents: string[];
  confidence: number;
  mlBaseline?: { modelVersion?: string; predictedIntent?: string; confidence?: number };
  entities: Record<string, unknown>;
  hardConstraints?: Record<string, unknown>;
  softPreferences?: Record<string, unknown>;
  missingFields: string[];
  contextResolutions?: string[];
  conversationState: {
    entities?: Record<string, unknown>;
    history?: { role: string; text: string; intent?: string; timestamp?: string }[];
    lastSuggestedVenues?: Record<string, unknown>[];
    bookingStatus?: string;
    summary?: string;
  };
  retrieval: {
    enabled: boolean;
    embeddingBackend: string;
    embeddingDimension?: number;
    usesFaiss: boolean;
    corpusVersion: string;
    denseCount: number;
    sparseCount: number;
    fusedTotal: number;
    sqlFilterResult: { filteredCount: number; filterNotes: string[] };
    denseTop?: { rank: number; venueId: number; name: string; similarityScore: number }[];
    sparseTop?: { rank: number; venueId: number; name: string; bm25Score: number }[];
    rrfTop?: { venueId: number; name: string; faissRank?: number; bm25Rank?: number; rrfScore: number }[];
    documents: RetrievedDoc[];
  };
  contextUsed: Record<string, unknown>;
  functionCalls: { tool: string; ok: boolean; arguments?: unknown; result?: unknown; error?: string }[];
  stages: StageRecord[];
  finalResponse: string;
  llm: {
    usedGemini: boolean;
    model: string;
    fallbackReason?: string | null;
    tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number };
  };
  responseTimeMs: number;
};

type RagStatus = {
  ragEnabled: boolean;
  embeddingModel: string;
  embeddingBackend: string;
  embeddingDimension?: number;
  usesFaiss: boolean;
  indexedCount: number;
  corpusVersion: string;
  gemini?: { configured: boolean; available: boolean; model: string; totalCalls: number; totalTokens: number };
  mlModels?: { intentModelVersion?: string; forecastModelVersion?: string };
};

type TraceSummary = {
  traceId: string;
  conversationId: string;
  timestamp: string;
  originalQuery: string;
  primaryIntent: string;
  usedGemini: boolean;
  responseTimeMs: number;
};

type EvalReport = {
  bgeM3?: { model: string; backend: string; dimension: number; indexedVenues: number; indexBuildMs: number };
  datasetIndependence?: { evalUniqueQueries: number; trainUniqueQueries: number; exactOverlapCount: number };
  full200OfflineComparison?: {
    A_baselineLegacyIntentAcc: number;
    A_baselineAvgMs: number;
    D_nlpPipelineIntentAcc: number;
    D_nlpPipelineAvgMs: number;
  };
  retrieval19VenuesBgeM3?: Record<
    string,
    {
      cases: number;
      recallAt5: number;
      precisionAt5Strict: number;
      precisionAtRetrieved: number;
      mrr: number;
      avgReturned: number;
      avgLatencyMs: number;
    }
  >;
  liveGeminiConfigs?: Record<
    string,
    {
      sampleSize: number;
      liveGeminiCalls: number;
      intentAccuracy: number;
      taskSuccessRate: number;
      hallucinationRate: number;
      avgInternalNlpMs: number;
      avgEndToEndMs: number;
      p95EndToEndMs: number;
      avgTokensPerTurn: number;
      estimatedCostPer5TurnConvUsd: number;
    }
  >;
};

type TabKey = "pipeline" | "retrieval" | "memory" | "evaluation" | "kb" | "status";

const TABS: { key: TabKey; label: string }[] = [
  { key: "pipeline", label: "1. Live Pipeline" },
  { key: "retrieval", label: "2. Retrieval Comparison" },
  { key: "memory", label: "3. Conversation Memory" },
  { key: "evaluation", label: "4. Model Evaluation" },
  { key: "kb", label: "5. Knowledge Base" },
  { key: "status", label: "6. System Status" },
];

const SAMPLE_PROMPTS = [
  "Tìm sân cầu lông có mái che gần trường Việt Hàn, tối mai từ 7 đến 9 giờ, tổng tiền dưới 200 nghìn.",
  "Mình có 6 người, mỗi người góp 50k, tìm sân bóng đá tối mai.",
  "Trời mưa thì sân nào chơi được?",
  "toi muon choi cau long toi mai tam 7h gan truong viet han gia sinh vien",
  "Đừng đặt vội, cho xem địa chỉ trước.",
  "Tôi đã đặt sân nào rồi?",
  "Xin chào",
];

// Vị trí 21 node theo cấu trúc pipeline thực tế (song song hóa các nhánh NLP và FAISS/BM25)
const NODE_LAYOUT: { id: string; label: string; x: number; y: number }[] = [
  { id: "01_user_input", label: "01. User Input", x: 240, y: 0 },
  { id: "02_preprocessing", label: "02. Preprocessing", x: 240, y: 78 },
  { id: "03_intent_classification", label: "03. Intent Classifier", x: 20, y: 162 },
  { id: "04_entity_extraction", label: "04. Entity Extraction", x: 240, y: 162 },
  { id: "05_time_normalization", label: "05. Time Parser", x: 460, y: 162 },
  { id: "06_conversation_memory", label: "06. Conversation Memory", x: 110, y: 248 },
  { id: "07_context_resolution", label: "07. Context Resolution", x: 370, y: 248 },
  { id: "08_query_construction", label: "08. Query Construction", x: 240, y: 334 },
  { id: "09_bge_m3_embedding", label: "09. BGE-M3 (1024-dim)", x: 80, y: 418 },
  { id: "10_faiss_search", label: "10. FAISS Semantic", x: 80, y: 502 },
  { id: "11_bm25_search", label: "11. BM25 Keyword", x: 400, y: 460 },
  { id: "12_rrf_fusion", label: "12. RRF Fusion", x: 240, y: 586 },
  { id: "13_sql_filtering", label: "13. SQL Filtering", x: 240, y: 668 },
  { id: "14_reranking", label: "14. Reranking", x: 240, y: 750 },
  { id: "15_context_builder", label: "15. Context Builder", x: 110, y: 836 },
  { id: "17_function_calling", label: "17. Function Calling", x: 370, y: 836 },
  { id: "16_gemini_api", label: "16. Gemini API", x: 240, y: 922 },
  { id: "18_response_validation", label: "18. Response Validation", x: 240, y: 1006 },
  { id: "19_final_response", label: "19. Final Response", x: 240, y: 1090 },
  { id: "20_booking_service", label: "20. Booking Service", x: 60, y: 1176 },
  { id: "21_payment_service", label: "21. Payment Service", x: 420, y: 1176 },
];

const PIPELINE_EDGES: [string, string][] = [
  ["01_user_input", "02_preprocessing"],
  ["02_preprocessing", "03_intent_classification"],
  ["02_preprocessing", "04_entity_extraction"],
  ["02_preprocessing", "05_time_normalization"],
  ["03_intent_classification", "06_conversation_memory"],
  ["04_entity_extraction", "06_conversation_memory"],
  ["05_time_normalization", "07_context_resolution"],
  ["06_conversation_memory", "07_context_resolution"],
  ["07_context_resolution", "08_query_construction"],
  ["08_query_construction", "09_bge_m3_embedding"],
  ["09_bge_m3_embedding", "10_faiss_search"],
  ["08_query_construction", "11_bm25_search"],
  ["10_faiss_search", "12_rrf_fusion"],
  ["11_bm25_search", "12_rrf_fusion"],
  ["12_rrf_fusion", "13_sql_filtering"],
  ["13_sql_filtering", "14_reranking"],
  ["14_reranking", "15_context_builder"],
  ["14_reranking", "17_function_calling"],
  ["15_context_builder", "16_gemini_api"],
  ["17_function_calling", "16_gemini_api"],
  ["16_gemini_api", "18_response_validation"],
  ["18_response_validation", "19_final_response"],
  ["19_final_response", "20_booking_service"],
  ["19_final_response", "21_payment_service"],
];

function nodeStyleByStatus(status: string, selected: boolean, isReplayCursor: boolean): React.CSSProperties {
  const base: React.CSSProperties = {
    width: 185,
    padding: "8px 10px",
    borderRadius: 10,
    fontSize: 12,
    fontWeight: 600,
    borderWidth: selected ? 2.5 : 1.5,
    borderStyle: "solid",
    boxShadow: selected ? "0 0 0 3px rgba(5,150,105,0.25)" : "0 1px 3px rgba(15,23,42,0.08)",
    transition: "all 0.15s ease",
  };
  if (isReplayCursor) {
    return { ...base, background: "#eff6ff", borderColor: "#2563eb", color: "#1e3a8a" };
  }
  switch (status) {
    case "success":
      return { ...base, background: "#ecfdf5", borderColor: "#059669", color: "#065f46" };
    case "fallback":
      return { ...base, background: "#fffbeb", borderColor: "#d97706", color: "#92400e" };
    case "error":
      return { ...base, background: "#fef2f2", borderColor: "#dc2626", color: "#991b1b" };
    case "skipped":
      return { ...base, background: "#f8fafc", borderColor: "#cbd5e1", color: "#94a3b8", borderStyle: "dashed" };
    default:
      return { ...base, background: "#f1f5f9", borderColor: "#94a3b8", color: "#475569" };
  }
}

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, { label: string; cls: string }> = {
    ONLINE: { label: "ONLINE", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    success: { label: "THÀNH CÔNG", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    FALLBACK: { label: "FALLBACK", cls: "bg-amber-100 text-amber-800 border-amber-200" },
    fallback: { label: "FALLBACK", cls: "bg-amber-100 text-amber-800 border-amber-200" },
    OFFLINE: { label: "OFFLINE", cls: "bg-slate-200 text-slate-700 border-slate-300" },
    skipped: { label: "BỎ QUA", cls: "bg-slate-100 text-slate-500 border-slate-200" },
    ERROR: { label: "LỖI", cls: "bg-red-100 text-red-700 border-red-200" },
    error: { label: "LỖI", cls: "bg-red-100 text-red-700 border-red-200" },
  };
  const m = map[status] || { label: status.toUpperCase(), cls: "bg-slate-100 text-slate-700 border-slate-200" };
  return <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${m.cls}`}>{m.label}</span>;
};

const AIPlayground: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>("pipeline");
  const [fullscreen, setFullscreen] = useState(false);
  const [conversationId, setConversationId] = useState(() => `pg-${Date.now()}`);
  const [input, setInput] = useState("");
  const [useRag, setUseRag] = useState(true);
  const [useGemini, setUseGemini] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [error, setError] = useState("");

  const [ragStatus, setRagStatus] = useState<RagStatus | null>(null);
  const [evalReport, setEvalReport] = useState<EvalReport | null>(null);
  const [recentTraces, setRecentTraces] = useState<TraceSummary[]>([]);
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [trace, setTrace] = useState<PlaygroundResponse | null>(null);
  const [selectedStageId, setSelectedStageId] = useState<string>("01_user_input");
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [jsonExpanded, setJsonExpanded] = useState(true);

  const loadMetadata = useCallback(async () => {
    try {
      const [stRes, trRes, evRes] = await Promise.allSettled([
        apiClient.get("/admin/ai/rag/status"),
        apiClient.get("/admin/ai/traces"),
        apiClient.get("/admin/ai/evaluation"),
      ]);
      if (stRes.status === "fulfilled") {
        setRagStatus((stRes.value.data?.data ?? stRes.value.data) as RagStatus);
      }
      if (trRes.status === "fulfilled") {
        const body = trRes.value.data?.data ?? trRes.value.data;
        setRecentTraces(Array.isArray(body?.traces) ? body.traces : []);
      }
      if (evRes.status === "fulfilled") {
        const body = evRes.value.data?.data ?? evRes.value.data;
        if (body?.available && body?.report) setEvalReport(body.report as EvalReport);
      }
    } catch {
      // ignore initial metadata failures
    }
  }, []);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    if (replayIndex === null || !trace?.stages) return;
    if (replayIndex >= trace.stages.length) {
      setReplayIndex(null);
      return;
    }
    setSelectedStageId(trace.stages[replayIndex].id);
    const id = window.setTimeout(() => setReplayIndex((i) => (i === null ? null : i + 1)), 450);
    return () => window.clearTimeout(id);
  }, [replayIndex, trace]);

  const handleReindex = async () => {
    try {
      setReindexing(true);
      setError("");
      await apiClient.post("/admin/ai/rag/reindex");
      await loadMetadata();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setReindexing(false);
    }
  };

  const sendQuery = async (textToSend: string, reset = false) => {
    const q = textToSend.trim();
    if (!q || busy) return;
    try {
      setBusy(true);
      setError("");
      setReplayIndex(null);
      const { data } = await apiClient.post("/admin/ai/playground", {
        message: q,
        conversationId,
        useRag,
        useGemini,
        reset,
      });
      const res = (data?.data ?? data) as PlaygroundResponse;
      setTrace(res);
      setSelectedStageId("12_rrf_fusion");
      setMessages((prev) => [
        ...(reset ? [] : prev),
        { role: "user", text: q },
        { role: "assistant", text: res.finalResponse },
      ]);
      setInput("");
      void loadMetadata();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const openSavedTrace = async (traceId: string) => {
    try {
      setBusy(true);
      setError("");
      const { data } = await apiClient.get(`/admin/ai/traces/${traceId}`);
      const res = (data?.data ?? data) as PlaygroundResponse;
      setTrace(res);
      setSelectedStageId("01_user_input");
      setMessages([
        { role: "user", text: res.originalQuery },
        { role: "assistant", text: res.finalResponse },
      ]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resetSession = () => {
    setConversationId(`pg-${Date.now()}`);
    setMessages([]);
    setTrace(null);
    setReplayIndex(null);
    setError("");
  };

  const stageMap = useMemo(() => {
    const m = new Map<string, StageRecord>();
    for (const s of trace?.stages || []) m.set(s.id, s);
    return m;
  }, [trace]);

  const flowNodes: Node[] = useMemo(() => {
    return NODE_LAYOUT.map((n) => {
      const st = stageMap.get(n.id);
      const status = st?.stageStatus || "idle";
      const isReplayCursor =
        replayIndex !== null && trace?.stages?.[replayIndex]?.id === n.id;
      return {
        id: n.id,
        position: { x: n.x, y: n.y },
        data: {
          label: (
            <div className="text-left leading-tight">
              <div className="truncate">{n.label}</div>
              <div className="text-[10px] font-normal opacity-80 mt-0.5 flex justify-between">
                <span>{status === "idle" ? "chờ" : status}</span>
                {st && st.durationMs > 0 && <span>{st.durationMs} ms</span>}
              </div>
            </div>
          ),
        },
        style: nodeStyleByStatus(status, selectedStageId === n.id, isReplayCursor),
      };
    });
  }, [stageMap, selectedStageId, replayIndex, trace]);

  const flowEdges: Edge[] = useMemo(() => {
    return PIPELINE_EDGES.map(([source, target]) => {
      const s = stageMap.get(source)?.stageStatus;
      const t = stageMap.get(target)?.stageStatus;
      const active =
        (s === "success" || s === "fallback") &&
        (t === "success" || t === "fallback");
      return {
        id: `${source}-${target}`,
        source,
        target,
        animated: active,
        markerEnd: { type: MarkerType.ArrowClosed, color: active ? "#059669" : "#cbd5e1" },
        style: { stroke: active ? "#059669" : "#cbd5e1", strokeWidth: active ? 2 : 1.2 },
      };
    });
  }, [stageMap]);

  const selectedStage = stageMap.get(selectedStageId) || null;

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-50 bg-slate-50 overflow-y-auto p-4 sm:p-5 space-y-4"
          : "space-y-4"
      }
    >
      {/* Top Bar */}
      <header className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-xs tracking-tight shrink-0">
            GO PITCH
          </span>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
              AI Playground — Trực quan hóa Pipeline NLP & Hybrid RAG
            </h1>
            <p className="text-xs text-slate-600 truncate">
              {trace ? `Trace: ${trace.traceId} · ${trace.responseTimeMs} ms · ${trace.llm.model}` : "Chọn câu hỏi mẫu hoặc nhập câu hỏi để quan sát luồng xử lý thực tế"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {recentTraces.length > 0 && (
            <div className="inline-flex items-center gap-1.5 border border-slate-200 rounded-lg px-2 py-1 bg-slate-50">
              <History size={13} className="text-slate-500" />
              <select
                aria-label="Mở lại trace đã lưu"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) void openSavedTrace(e.target.value);
                }}
                className="bg-transparent text-xs text-slate-700 focus:outline-none max-w-[180px]"
              >
                <option value="">Mở trace gần đây ({recentTraces.length})</option>
                {recentTraces.map((t) => (
                  <option key={t.traceId} value={t.traceId}>
                    {t.traceId} · {t.originalQuery.slice(0, 26)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            disabled={reindexing}
            onClick={() => void handleReindex()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-50"
          >
            <Database size={14} />
            {reindexing ? "Đang đồng bộ..." : "Reindex FAISS"}
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold"
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            {fullscreen ? "Thoát trình chiếu" : "Trình chiếu"}
          </button>
        </div>
      </header>

      {/* 6 Tabs Navigation */}
      <nav aria-label="AI Playground Tabs" className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-xl p-1.5">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === t.key
                ? "bg-emerald-600 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* TAB 1: LIVE PIPELINE — 3 KHU VỰC (25% / 45% / 30%) */}
      {activeTab === "pipeline" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* LEFT 25% (3 cols): CHATBOT TƯƠNG TÁC */}
          <section className="xl:col-span-3 bg-white border border-slate-200 rounded-2xl flex flex-col h-[740px] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">Chatbot Tương tác</span>
              <button
                type="button"
                onClick={resetSession}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium"
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>

            <div className="px-3.5 py-2 border-b border-slate-100 flex items-center gap-4 text-xs text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={useRag} onChange={(e) => setUseRag(e.target.checked)} />
                <span>Hybrid RAG</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={useGemini} onChange={(e) => setUseGemini(e.target.checked)} />
                <span>Gemini API</span>
              </label>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {messages.length === 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Câu hỏi mẫu:</p>
                  {SAMPLE_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={busy}
                      onClick={() => void sendQuery(q)}
                      className="w-full text-left text-xs px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-emerald-50 text-slate-800 border border-slate-200 hover:border-emerald-300 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl px-3 py-2 text-xs ${
                    m.role === "user" ? "bg-emerald-600 text-white ml-5" : "bg-slate-100 text-slate-800 mr-4"
                  }`}
                >
                  {m.role === "user" ? m.text : <FormattedChatMessage text={m.text} />}
                </div>
              ))}
              {busy && (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <RefreshCw size={12} className="animate-spin" /> Đang chạy pipeline thực tế...
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuery(input);
              }}
              className="p-2.5 border-t border-slate-200 flex gap-1.5 bg-white"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nhập câu hỏi tiếng Việt..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
              >
                <Send size={13} /> Run
              </button>
            </form>
          </section>

          {/* CENTER 45% (5 cols): SƠ ĐỒ AI INTERACTIVE 21 NODE */}
          <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl flex flex-col h-[740px] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800">Sơ đồ Pipeline (21 Node thực tế)</span>
                {replayIndex !== null && (
                  <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold text-[11px]">
                    Đang phát lại trace đã ghi nhận ({replayIndex + 1}/{trace?.stages?.length || 21})
                  </span>
                )}
              </div>
              {trace && (
                <button
                  type="button"
                  onClick={() => setReplayIndex(0)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  <Play size={12} /> Replay Trace
                </button>
              )}
            </div>

            {/* Chú giải màu trạng thái */}
            <div className="px-3.5 py-1.5 border-b border-slate-100 flex flex-wrap gap-3 text-[11px] text-slate-600 bg-white">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Thành công</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Fallback</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Đang phát lại</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Bỏ qua</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Lỗi</span>
            </div>

            <div className="flex-1 min-h-0">
              <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                fitView
                onNodeClick={(_, node) => setSelectedStageId(node.id)}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="#e2e8f0" gap={18} />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>
          </section>

          {/* RIGHT 30% (4 cols): NODE INSPECTOR */}
          <section className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl flex flex-col h-[740px] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">
                Chi tiết Node {selectedStage ? `#${selectedStage.stepNumber}` : ""}
              </span>
              {selectedStage && <StatusBadge status={selectedStage.stageStatus} />}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {!selectedStage ? (
                <p className="text-slate-500">
                  Chạy một câu hỏi bên trái rồi bấm vào bất kỳ node nào trên sơ đồ để xem thuật toán, input, output và thời gian xử lý thực tế.
                </p>
              ) : (
                <>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-slate-900">{selectedStage.stageName}</h2>
                    <p className="text-slate-600">{selectedStage.purpose}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-[10px] uppercase text-slate-500 font-semibold">Thuật toán</p>
                      <p className="font-semibold text-slate-800 mt-0.5">{selectedStage.algorithm}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-[10px] uppercase text-slate-500 font-semibold">Thời gian</p>
                      <p className="font-bold text-emerald-700 mt-0.5">{selectedStage.durationMs} ms</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-[10px] uppercase text-slate-500 font-semibold">File & Function</p>
                      <p className="font-mono text-[11px] text-slate-800 mt-0.5 break-all">
                        {selectedStage.sourceFile} :: {selectedStage.sourceFunction}()
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-[10px] uppercase text-slate-500 font-semibold">Model / Backend</p>
                      <p className="font-semibold text-slate-800 mt-0.5 break-all">
                        {selectedStage.modelName || "Rule / System"}
                      </p>
                    </div>
                  </div>

                  {selectedStage.errorMessage && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                      Cảnh báo / Fallback: {selectedStage.errorMessage}
                    </div>
                  )}

                  {/* Bảng chuyên biệt cho Entity Extraction */}
                  {selectedStage.id === "04_entity_extraction" && trace && (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-1.5 border-b border-slate-200">Thực thể</th>
                            <th className="px-3 py-1.5 border-b border-slate-200">Giá trị</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(trace.entities).map(([k, v]) => (
                            <tr key={k} className="border-b border-slate-100">
                              <td className="px-3 py-1.5 font-mono font-semibold text-slate-700">{k}</td>
                              <td className="px-3 py-1.5 text-slate-900">{JSON.stringify(v)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Bảng chuyên biệt cho RRF */}
                  {selectedStage.id === "12_rrf_fusion" && trace?.retrieval?.rrfTop && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] bg-emerald-50 text-emerald-900 px-2.5 py-1.5 rounded border border-emerald-200">
                        RRF(d) = 0.55 / (60 + rank_FAISS) + 0.45 / (60 + rank_BM25)
                      </p>
                      <table className="w-full text-left border border-slate-200 rounded-lg overflow-hidden">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-2 py-1">Sân</th>
                            <th className="px-2 py-1">FAISS</th>
                            <th className="px-2 py-1">BM25</th>
                            <th className="px-2 py-1">RRF</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trace.retrieval.rrfTop.map((r) => (
                            <tr key={r.venueId} className="border-t border-slate-100">
                              <td className="px-2 py-1 font-medium">{r.name}</td>
                              <td className="px-2 py-1 font-mono">#{r.faissRank ?? "-"}</td>
                              <td className="px-2 py-1 font-mono">#{r.bm25Rank ?? "-"}</td>
                              <td className="px-2 py-1 font-mono font-bold text-emerald-700">{r.rrfScore}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* JSON Viewer mở rộng/thu gọn */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setJsonExpanded((v) => !v)}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      {jsonExpanded ? "Thu gọn Input / Output JSON" : "Mở rộng Input / Output JSON"}
                    </button>
                    {jsonExpanded && (
                      <>
                        <div>
                          <p className="font-semibold text-slate-600 mb-1">Input (đã lọc PII):</p>
                          <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-200 overflow-x-auto text-[11px] max-h-44">
                            {JSON.stringify(selectedStage.input ?? {}, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-600 mb-1">Output (đã lọc PII):</p>
                          <pre className="p-2.5 rounded-lg bg-slate-900 text-emerald-300 overflow-x-auto text-[11px] max-h-56">
                            {JSON.stringify(selectedStage.output ?? {}, null, 2)}
                          </pre>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: RETRIEVAL COMPARISON */}
      {activeTab === "retrieval" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <h2 className="text-base font-bold text-slate-900">
            So sánh trực tiếp Semantic Search (BGE-M3 + FAISS) · BM25 · RRF · Reranking
          </h2>
          {!trace ? (
            <p className="text-slate-500">Hãy chạy một câu hỏi tìm sân ở Tab 1 để xem bảng so sánh truy xuất.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-3 space-y-2">
                <p className="font-bold text-slate-800">FAISS Semantic Top-5 ({trace.retrieval.embeddingBackend})</p>
                {(trace.retrieval.denseTop || []).map((d) => (
                  <div key={d.venueId} className="flex justify-between py-1 border-b border-slate-100">
                    <span>#{d.rank} · {d.name}</span>
                    <span className="font-mono font-bold text-emerald-700">{d.similarityScore}</span>
                  </div>
                ))}
              </div>

              <div className="border border-slate-200 rounded-xl p-3 space-y-2">
                <p className="font-bold text-slate-800">BM25 Keyword Top-5 (BM25Okapi)</p>
                {(trace.retrieval.sparseTop || []).map((d) => (
                  <div key={d.venueId} className="flex justify-between py-1 border-b border-slate-100">
                    <span>#{d.rank} · {d.name}</span>
                    <span className="font-mono font-bold text-blue-700">{d.bm25Score}</span>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-2 border border-slate-200 rounded-xl p-3 space-y-2 overflow-x-auto">
                <p className="font-bold text-slate-800">
                  Kết quả sau Hybrid RRF + SQL Filter ({trace.retrieval.sqlFilterResult.filteredCount}) + Reranking
                </p>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-3">ID</th>
                      <th className="py-1.5 pr-3">Sân</th>
                      <th className="py-1.5 pr-3">Môn</th>
                      <th className="py-1.5 pr-3">Semantic</th>
                      <th className="py-1.5 pr-3">BM25</th>
                      <th className="py-1.5 pr-3">RRF</th>
                      <th className="py-1.5">Rerank Final</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trace.retrieval.documents.map((d) => (
                      <tr key={d.venueId} className="border-b border-slate-100">
                        <td className="py-1.5 pr-3 font-mono">#{d.venueId}</td>
                        <td className="py-1.5 pr-3 font-semibold text-slate-900">{d.name}</td>
                        <td className="py-1.5 pr-3">{d.sport}</td>
                        <td className="py-1.5 pr-3 font-mono">{d.semanticScore}</td>
                        <td className="py-1.5 pr-3 font-mono">{d.bm25Score}</td>
                        <td className="py-1.5 pr-3 font-mono">{d.rrfScore}</td>
                        <td className="py-1.5 font-mono font-bold text-emerald-700">{d.rerankScore}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CONVERSATION MEMORY */}
      {activeTab === "memory" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <h2 className="text-base font-bold text-slate-900">Dialogue State Tracking & Lịch sử hội thoại</h2>
          {!trace ? (
            <p className="text-slate-500">Chưa có phiên hội thoại nào được chạy.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="font-bold text-slate-700">Các trường ngữ cảnh hiện tại</p>
                <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 overflow-x-auto text-[11px]">
                  {JSON.stringify(
                    {
                      conversationId: trace.conversationId,
                      bookingStatus: trace.conversationState.bookingStatus,
                      entities: trace.conversationState.entities,
                      contextResolutions: trace.contextResolutions,
                      summary: trace.conversationState.summary,
                    },
                    null,
                    2,
                  )}
                </pre>
              </div>
              <div className="space-y-2">
                <p className="font-bold text-slate-700">Lịch sử qua từng lượt</p>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {(trace.conversationState.history || []).map((h, i) => (
                    <div key={i} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50">
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <strong className="uppercase">{h.role}</strong>
                        <span>{h.intent || ""}</span>
                      </div>
                      <p className="text-slate-800">{h.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MODEL EVALUATION */}
      {activeTab === "evaluation" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Kết quả Đánh giá Thực tế (200 câu Held-out · 0% Overlap)</h2>
              <p className="text-slate-500">
                Đọc trực tiếp từ <code>evaluation/latest_benchmark_report.json</code> (BGE-M3 1024-dim + Gemini gemini-3.5-flash-lite).
              </p>
            </div>
            {evalReport?.datasetIndependence && (
              <span className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                Overlap với tập Train: {evalReport.datasetIndependence.exactOverlapCount} câu (0%)
              </span>
            )}
          </div>

          {!evalReport ? (
            <p className="text-slate-500">Chưa tìm thấy tệp báo cáo đánh giá.</p>
          ) : (
            <div className="space-y-5">
              {/* Biểu đồ so sánh Retrieval */}
              {evalReport.retrieval19VenuesBgeM3 && (
                <div className="space-y-2.5">
                  <h3 className="font-bold text-slate-800">So sánh Truy xuất (19 sân · BGE-M3 1024-dim · 108 câu)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {Object.entries(evalReport.retrieval19VenuesBgeM3).map(([k, v]) => (
                      <div key={k} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <p className="font-bold text-slate-900">{k}</p>
                        {[
                          ["Recall@5", v.recallAt5],
                          ["Precision@5 (Strict /5)", v.precisionAt5Strict],
                          ["Precision@Retrieved", v.precisionAtRetrieved],
                          ["MRR", v.mrr],
                        ].map(([lbl, val]) => (
                          <div key={String(lbl)} className="space-y-0.5">
                            <div className="flex justify-between">
                              <span>{lbl}</span>
                              <span className="font-mono font-bold">{(Number(val) * 100).toFixed(1)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full bg-emerald-600 rounded-full"
                                style={{ width: `${Math.min(100, Number(val) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                        <p className="text-[11px] text-slate-500 pt-1">
                          Avg Returned: {v.avgReturned} · Avg Latency: {v.avgLatencyMs} ms
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bảng so sánh Live Gemini B / C / D */}
              {evalReport.liveGeminiConfigs && (
                <div className="overflow-x-auto">
                  <h3 className="font-bold text-slate-800 mb-2">So sánh cấu hình Live Gemini API (30 câu phân tầng 10 nhóm)</h3>
                  <table className="w-full text-left border border-slate-200 rounded-xl overflow-hidden">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="p-2.5">Cấu hình</th>
                        <th className="p-2.5">Intent Acc</th>
                        <th className="p-2.5">Task Success</th>
                        <th className="p-2.5">Hallucination</th>
                        <th className="p-2.5">Internal NLP</th>
                        <th className="p-2.5">End-to-End</th>
                        <th className="p-2.5">Avg Tokens</th>
                        <th className="p-2.5">Cost / 5-Turn</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(evalReport.liveGeminiConfigs).map(([name, cfg]) => (
                        <tr key={name} className="border-t border-slate-100">
                          <td className="p-2.5 font-semibold text-slate-900">{name}</td>
                          <td className="p-2.5 font-mono">{(cfg.intentAccuracy * 100).toFixed(1)}%</td>
                          <td className="p-2.5 font-mono text-emerald-700 font-bold">{(cfg.taskSuccessRate * 100).toFixed(1)}%</td>
                          <td className="p-2.5 font-mono">{(cfg.hallucinationRate * 100).toFixed(1)}%</td>
                          <td className="p-2.5 font-mono">{cfg.avgInternalNlpMs} ms</td>
                          <td className="p-2.5 font-mono">{cfg.avgEndToEndMs} ms</td>
                          <td className="p-2.5 font-mono">{cfg.avgTokensPerTurn}</td>
                          <td className="p-2.5 font-mono">${cfg.estimatedCostPer5TurnConvUsd}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: KNOWLEDGE BASE */}
      {activeTab === "kb" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Kho tri thức Hybrid RAG (Knowledge Base)</h2>
            <button
              type="button"
              disabled={reindexing}
              onClick={() => void handleReindex()}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
            >
              {reindexing ? "Đang cập nhật..." : "Đồng bộ & Reindex ngay"}
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Tổng địa điểm công khai</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{ragStatus?.indexedCount ?? 0}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Số chiều Vector (BGE-M3)</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{ragStatus?.embeddingDimension ?? 1024}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Index Version (SHA-256)</p>
              <p className="text-sm font-mono font-bold text-slate-900 mt-2">{ragStatus?.corpusVersion || "Chưa đồng bộ"}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Embedding Backend</p>
              <p className="text-xs font-bold text-slate-900 mt-2 break-all">{ragStatus?.embeddingBackend || "Chưa khởi tạo"}</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SYSTEM STATUS */}
      {activeTab === "status" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
          <h2 className="text-base font-bold text-slate-900">Trạng thái thành phần hệ thống AI</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                name: "Gemini API",
                detail: ragStatus?.gemini?.model || "gemini-3.5-flash-lite",
                status: ragStatus?.gemini?.available ? "ONLINE" : "FALLBACK",
              },
              {
                name: "BGE-M3 Embedding",
                detail: `${ragStatus?.embeddingBackend || "BAAI/bge-m3"} (${ragStatus?.embeddingDimension ?? 1024}d)`,
                status: ragStatus?.embeddingBackend?.includes("fallback") ? "FALLBACK" : "ONLINE",
              },
              {
                name: "FAISS Vector Store",
                detail: `${ragStatus?.indexedCount ?? 0} vectors (IndexFlatIP)`,
                status: ragStatus?.usesFaiss ? "ONLINE" : "OFFLINE",
              },
              { name: "BM25 Retriever", detail: "BM25Okapi (Vi + ASCII)", status: "ONLINE" },
              { name: "ML intent-v2", detail: ragStatus?.mlModels?.intentModelVersion || "intent-v2", status: "ONLINE" },
              { name: "ML booking-v2", detail: ragStatus?.mlModels?.forecastModelVersion || "booking-v2", status: "ONLINE" },
              { name: "Conversation Memory", detail: "Dialogue State Tracking", status: "ONLINE" },
              { name: "Backend & Database", detail: "Spring Boot + SQL", status: ragStatus ? "ONLINE" : "ERROR" },
            ].map((item) => (
              <div key={item.name} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900">{item.name}</p>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-slate-600 break-all">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIPlayground;
