"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  AlertTriangle,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  Gauge,
  Layers,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import {
  AdminAiAgentUsageRow,
  AdminStartupItem,
} from "./adminData";

const AGENT_CATALOG: Array<{
  id: string;
  sno: string;
  name: string;
  description: string;
  defaultModel: AdminAiAgentUsageRow["model"];
}> = [
  {
    id: "master-orchestrator",
    sno: "01",
    name: "Master Orchestrator",
    description: "Coordinates multi-agent workflows.",
    defaultModel: "Backend Logic",
  },
  {
    id: "research-event",
    sno: "02",
    name: "Research & Event Agent",
    description: "Tracks events, industry trends and insights.",
    defaultModel: "Gemini 2.5 Pro",
  },
  {
    id: "content-agent",
    sno: "03",
    name: "Content Agent",
    description: "Generates platform-specific content.",
    defaultModel: "Gemini 2.5 Pro",
  },
  {
    id: "design-agent",
    sno: "04",
    name: "Design Agent",
    description: "Creates visual variations and design assets.",
    defaultModel: "Gemini 2.5 Flash",
  },
  {
    id: "quality-compliance",
    sno: "05",
    name: "Quality & Compliance Agent",
    description: "Checks brand, policy and content compliance.",
    defaultModel: "Gemini 2.5 Pro",
  },
  {
    id: "publishing-scheduling",
    sno: "06",
    name: "Publishing & Scheduling Agent",
    description: "Schedules and publishes approved content.",
    defaultModel: "Backend Logic",
  },
  {
    id: "analytics-agent",
    sno: "07",
    name: "Analytics Agent",
    description: "Analyzes performance and engagement.",
    defaultModel: "Gemini 2.5 Flash",
  },
];

interface AiAgentsUsageSectionProps {
  startups: AdminStartupItem[];
  onShowToast: (msg: string) => void;
}

interface DropdownOption {
  value: string;
  label: string;
}

interface AgentFilterDropdownProps {
  id: string;
  openId: string | null;
  onToggle: (id: string) => void;
  value: string;
  options: DropdownOption[];
  onChange: (val: string) => void;
  ariaLabel: string;
}

function AgentFilterDropdown({
  id,
  openId,
  onToggle,
  value,
  options,
  onChange,
  ariaLabel,
}: AgentFilterDropdownProps) {
  const isOpen = openId === id;
  const current = options.find((o) => o.value === value) ?? options[0];

  return (
    <div className="relative min-w-[128px] max-w-full flex-1 sm:flex-none shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={() => onToggle(id)}
        className={`w-full border rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
          isOpen
            ? "border-[#590907] bg-[#FCF8F2] text-[#4B0807]"
            : "border-[#E5D7C4] bg-white hover:bg-[#FCF9F4] text-[#220709]"
        }`}
      >
        <span className="truncate">{current?.label}</span>
        <ChevronDown
          size={13}
          className={`text-[#7D746B] shrink-0 transition-transform ${
            isOpen ? "rotate-180 text-[#590907]" : ""
          }`}
        />
      </button>

      {isOpen && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 top-[calc(100%+6px)] z-30 w-max min-w-full max-w-[min(220px,calc(100vw-36px))] rounded-2xl bg-white border border-[#E5D7C4] shadow-[0_12px_28px_rgba(89,9,7,0.12)] py-1.5 max-h-60 overflow-y-auto"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => onChange(opt.value)}
                  className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#FAF3EA] text-[#590907] font-bold"
                      : "text-[#220709] hover:bg-[#FCF8F2] font-medium"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && (
                    <Check size={13} className="text-[#590907] shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const MODEL_BADGE_MAP: Record<AdminAiAgentUsageRow["model"], string> = {
  "Backend Logic":
    "bg-[#EDF1F5] border border-[#D7DFE8] text-[#475569]",
  "Gemini 2.5 Pro":
    "bg-[#F3EEFF] border border-[#DFD2FC] text-[#6D28D9]",
  "Gemini 2.5 Flash":
    "bg-[#EAF3FF] border border-[#CCE0FD] text-[#1D4ED8]",
};

/**
 * Renders the AI Agents & Usage section matching the reference layout:
 * 6 summary KPI cards, AI Agent Usage filter toolbar & 9-column grouped token table,
 * pagination strip, and AI Model & Usage Configuration panel.
 */
export function AiAgentsUsageSection({
  startups,
  onShowToast,
}: AiAgentsUsageSectionProps) {
  const filterRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [startupFilter, setStartupFilter] = useState("all");
  const [agentFilter, setAgentFilter] = useState("all");
  const [modelFilter, setModelFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState("all");
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState("Syncing...");
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Configuration State
  const [activeModel, setActiveModel] = useState<
    "Gemini 2.5 Pro" | "Gemini 2.5 Flash"
  >("Gemini 2.5 Pro");
  const [globalDailyLimit, setGlobalDailyLimit] = useState("10,000,000 Tokens");
  const [startupDailyLimit, setStartupDailyLimit] = useState("1,000,000 Tokens");
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [draftModel, setDraftModel] = useState(activeModel);
  const [draftGlobalLimit, setDraftGlobalLimit] = useState(globalDailyLimit);
  const [draftStartupLimit, setDraftStartupLimit] = useState(startupDailyLimit);
  const [liveSummary, setLiveSummary] = useState<{
    totalAgents: number;
    activeAgents: number;
    failedRuns: number;
    totalRequests: number;
    totalTokens: number;
    estimatedCostUsd: number;
  } | null>(null);
  const [liveByAgent, setLiveByAgent] = useState<
    Array<{
      agent_id: string;
      provider?: string;
      model_name?: string;
      requests: number;
      input_tokens: number;
      output_tokens: number;
      total_tokens: number;
      est_cost: number;
      avg_latency_ms: number;
    }>
  >([]);
  const [recentRuns, setRecentRuns] = useState<
    Array<{
      id: string;
      startupId: string;
      startupName: string;
      agentId: string;
      provider?: string;
      modelName?: string;
      inputTokens?: number;
      outputTokens?: number;
      totalTokens: number;
      estimatedCostUsd: number;
      latencyMs: number;
      status: string;
      createdAt?: string | null;
    }>
  >([]);
  const [configuredProviderCount, setConfiguredProviderCount] = useState<number>(0);
  const [referenceNowMs, setReferenceNowMs] = useState<number>(() => Date.now());

  const applyAiUsagePayload = React.useCallback(
    (data: {
      summary?: {
        totalAgents: number;
        activeAgents: number;
        failedRuns: number;
        totalRequests: number;
        totalTokens: number;
        estimatedCostUsd: number;
      };
      byAgent?: Array<{
        agent_id: string;
        provider?: string;
        model_name?: string;
        requests: number;
        input_tokens: number;
        output_tokens: number;
        total_tokens: number;
        est_cost: number;
        avg_latency_ms: number;
      }>;
      recentRuns?: Array<{
        id: string;
        startupId: string;
        startupName: string;
        agentId: string;
        provider?: string;
        modelName?: string;
        inputTokens?: number;
        outputTokens?: number;
        totalTokens: number;
        estimatedCostUsd: number;
        latencyMs: number;
        status: string;
        createdAt?: string | null;
      }>;
      providers?: Array<{ key: string; configured?: boolean }>;
      config?: {
        activeAiModel?: string;
        globalDailyTokenLimit?: number;
        startupDailyTokenLimit?: number;
      };
    }) => {
      if (data?.summary) setLiveSummary(data.summary);
      if (Array.isArray(data?.byAgent)) setLiveByAgent(data.byAgent);
      if (Array.isArray(data?.recentRuns)) setRecentRuns(data.recentRuns);
      if (Array.isArray(data?.providers)) {
        setConfiguredProviderCount(
          data.providers.filter((p) => Boolean(p.configured)).length
        );
      }
      if (data?.config) {
        const m = data.config.activeAiModel;
        if (m === "Gemini 2.5 Pro" || m === "Gemini 2.5 Flash") {
          setActiveModel(m);
          setDraftModel(m);
        }
        if (data.config.globalDailyTokenLimit) {
          const g = `${data.config.globalDailyTokenLimit.toLocaleString("en-US")} Tokens`;
          setGlobalDailyLimit(g);
          setDraftGlobalLimit(g);
        }
        if (data.config.startupDailyTokenLimit) {
          const s = `${data.config.startupDailyTokenLimit.toLocaleString("en-US")} Tokens`;
          setStartupDailyLimit(s);
          setDraftStartupLimit(s);
        }
      }
      setReferenceNowMs(Date.now());
      const nowLabel = new Date().toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      setLastUpdated(nowLabel);
    },
    []
  );

  const loadAiUsage = React.useCallback(
    async (showToastOnDone = false) => {
      setIsRefreshing(true);
      try {
        const res = await fastapiFetch("/admin/ai-usage");
        const data = res.ok ? await res.json() : null;
        if (data) applyAiUsagePayload(data);
        if (showToastOnDone) {
          onShowToast("Refreshed live AI agent usage metrics.");
        }
      } catch {
        if (showToastOnDone) {
          onShowToast("Failed to refresh AI agent usage.");
        }
      } finally {
        setIsRefreshing(false);
      }
    },
    [applyAiUsagePayload, onShowToast]
  );

  useEffect(() => {
    let active = true;
    fastapiFetch("/admin/ai-usage")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) applyAiUsagePayload(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyAiUsagePayload]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setConfigModalOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const startupOptions: DropdownOption[] = useMemo(
    () => [
      { value: "all", label: "All Startups" },
      ...startups.map((st) => ({ value: st.company, label: st.company })),
    ],
    [startups]
  );

  const agentOptions: DropdownOption[] = [
    { value: "all", label: "All Agents" },
    ...AGENT_CATALOG.map((row) => ({
      value: row.name,
      label: row.name,
    })),
  ];

  const modelOptions: DropdownOption[] = [
    { value: "all", label: "All Models" },
    { value: "Gemini 2.5 Pro", label: "Gemini 2.5 Pro" },
    { value: "Gemini 2.5 Flash", label: "Gemini 2.5 Flash" },
  ];

  const timeOptions: DropdownOption[] = [
    { value: "all", label: "All Time" },
    { value: "today", label: "Today" },
    { value: "7d", label: "Last 7 Days" },
    { value: "30d", label: "Last 30 Days" },
  ];

  const usageRows = useMemo<AdminAiAgentUsageRow[]>(() => {
    const useRunFilter = startupFilter !== "all" || timeFilter !== "all";
    const now = referenceNowMs;
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const windowCutoff =
      timeFilter === "today"
        ? todayStart.getTime()
        : timeFilter === "7d"
          ? now - 7 * 24 * 60 * 60 * 1000
          : timeFilter === "30d"
            ? now - 30 * 24 * 60 * 60 * 1000
            : 0;

    const aggregatedFromRuns = new Map<
      string,
      {
        model_name?: string;
        requests: number;
        input_tokens: number;
        output_tokens: number;
        total_tokens: number;
        est_cost: number;
        latency_sum: number;
      }
    >();

    if (useRunFilter) {
      for (const run of recentRuns) {
        if (startupFilter !== "all" && run.startupName !== startupFilter) continue;
        if (windowCutoff > 0 && run.createdAt) {
          const ts = Date.parse(run.createdAt);
          if (!Number.isNaN(ts) && ts < windowCutoff) continue;
        }
        const cur = aggregatedFromRuns.get(run.agentId) || {
          model_name: run.modelName,
          requests: 0,
          input_tokens: 0,
          output_tokens: 0,
          total_tokens: 0,
          est_cost: 0,
          latency_sum: 0,
        };
        cur.requests += 1;
        cur.input_tokens += run.inputTokens ?? 0;
        cur.output_tokens += run.outputTokens ?? 0;
        cur.total_tokens += run.totalTokens ?? 0;
        cur.est_cost += run.estimatedCostUsd ?? 0;
        cur.latency_sum += run.latencyMs ?? 0;
        aggregatedFromRuns.set(run.agentId, cur);
      }
    }

    const byId = new Map(liveByAgent.map((r) => [r.agent_id, r]));
    return AGENT_CATALOG.map((base) => {
      const slugGuess = base.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const match = useRunFilter
        ? (() => {
            const agg = aggregatedFromRuns.get(base.id) || aggregatedFromRuns.get(slugGuess);
            return agg
              ? {
                  model_name: agg.model_name,
                  requests: agg.requests,
                  input_tokens: agg.input_tokens,
                  output_tokens: agg.output_tokens,
                  total_tokens: agg.total_tokens,
                  est_cost: agg.est_cost,
                  avg_latency_ms:
                    agg.requests > 0 ? Math.round(agg.latency_sum / agg.requests) : 0,
                }
              : undefined;
          })()
        : byId.get(base.id) ||
          liveByAgent.find(
            (r) =>
              r.agent_id === slugGuess ||
              base.name.toLowerCase().includes(r.agent_id.replace(/-/g, " "))
          );

      if (!match) {
        return {
          id: base.id,
          sno: base.sno,
          name: base.name,
          description: base.description,
          model: base.defaultModel,
          requests: 0,
          inputTokens: "0",
          outputTokens: "0",
          totalTokens: "0",
          estCost: "$0.0000",
          avgLatency: "0ms",
          startup: startupFilter === "all" ? "All Startups" : startupFilter,
          timeRange: "today",
        };
      }
      const resolvedModel: AdminAiAgentUsageRow["model"] =
        match.model_name === "Gemini 2.5 Flash"
          ? "Gemini 2.5 Flash"
          : match.model_name === "Gemini 2.5 Pro"
            ? "Gemini 2.5 Pro"
            : base.defaultModel;
      return {
        id: base.id,
        sno: base.sno,
        name: base.name,
        description: base.description,
        model: resolvedModel,
        requests: match.requests,
        inputTokens: match.input_tokens.toLocaleString("en-US"),
        outputTokens: match.output_tokens.toLocaleString("en-US"),
        totalTokens: match.total_tokens.toLocaleString("en-US"),
        estCost: `$${match.est_cost.toFixed(4)}`,
        avgLatency: `${match.avg_latency_ms}ms`,
        startup: startupFilter === "all" ? "All Startups" : startupFilter,
        timeRange: "today",
      };
    });
  }, [liveByAgent, recentRuns, startupFilter, timeFilter, referenceNowMs]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return usageRows.filter((row) => {
      if (
        q &&
        !row.name.toLowerCase().includes(q) &&
        !row.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (agentFilter !== "all" && row.name !== agentFilter) {
        return false;
      }
      if (modelFilter !== "all" && row.model !== modelFilter) {
        return false;
      }
      return true;
    });
  }, [usageRows, searchQuery, agentFilter, modelFilter]);

  const handleRefresh = () => {
    void loadAiUsage(true);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const gStr = draftGlobalLimit.trim() || "10,000,000 Tokens";
    const sStr = draftStartupLimit.trim() || "1,000,000 Tokens";
    const gNum = Number(gStr.replace(/[^0-9]/g, "")) || 10000000;
    const sNum = Number(sStr.replace(/[^0-9]/g, "")) || 1000000;

    setActiveModel(draftModel);
    setGlobalDailyLimit(gStr);
    setStartupDailyLimit(sStr);
    setConfigModalOpen(false);
    fastapiFetch("/admin/settings", {
      method: "PUT",
      body: JSON.stringify({
        activeAiModel: draftModel,
        globalDailyTokenLimit: gNum,
        startupDailyTokenLimit: sNum,
      }),
    }).catch(() => {});
    onShowToast("Saved AI model & daily token usage configuration.");
  };

  return (
    <div className="space-y-4">
      {/* Page Title & Subtitle */}
      <div>
        <h1 className="text-2xl sm:text-[26px] font-black text-[#4B0807] tracking-tight leading-tight">
          AI Agents &amp; Usage
        </h1>
        <p className="text-[13px] text-[#7D746B] mt-0.5">
          Monitor AI agent activity, API consumption, token usage and estimated costs across registered startups.
        </p>
      </div>

      {/* 6 Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B655E]">
            <Users size={13} className="text-[#590907] shrink-0" />
            <span>Total AI Agents</span>
          </div>
          <div className="text-xl font-black text-[#4B0807] leading-tight mt-1.5">
            {liveSummary?.totalAgents ?? 7}
          </div>
        </div>

        <div className="bg-white border border-[#CBEBD8] rounded-2xl px-4 py-3.5 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#15804B]">
            <CheckCircle2 size={13} className="text-[#15804B] shrink-0" />
            <span>Active Agents</span>
          </div>
          <div className="text-xl font-black text-[#4B0807] leading-tight mt-1.5">
            {liveSummary?.activeAgents ?? 7}
          </div>
        </div>

        <div className="bg-white border border-[#F3D4D4] rounded-2xl px-4 py-3.5 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#B91C1C]">
            <AlertTriangle size={13} className="text-[#B91C1C] shrink-0" />
            <span>Failed / Errors</span>
          </div>
          <div className="text-xl font-black text-[#4B0807] leading-tight mt-1.5">
            {liveSummary?.failedRuns ?? 0}
          </div>
        </div>

        <div className="bg-white border border-[#DDD6F8] rounded-2xl px-4 py-3.5 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5B47B0]">
            <Layers size={13} className="text-[#6D4AFF] shrink-0" />
            <span>Total API Requests</span>
          </div>
          <div className="text-xl font-black text-[#4B0807] leading-tight mt-1.5">
            {(liveSummary?.totalRequests ?? 0).toLocaleString("en-US")}
          </div>
        </div>

        <div className="bg-white border border-[#F2DFBE] rounded-2xl px-4 py-3.5 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#B47812]">
            <Database size={13} className="text-[#C77D0A] shrink-0" />
            <span>Total Tokens Used</span>
          </div>
          <div className="text-xl font-black text-[#4B0807] leading-tight mt-1.5">
            {(liveSummary?.totalTokens ?? 0) >= 1_000_000
              ? `${((liveSummary?.totalTokens ?? 0) / 1_000_000).toFixed(2)}M`
              : (liveSummary?.totalTokens ?? 0).toLocaleString("en-US")}
          </div>
        </div>

        <div className="bg-white border border-[#EED9C5] rounded-2xl px-4 py-3.5 shadow-2xs">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8C4F20]">
            <Box size={13} className="text-[#A15B25] shrink-0" />
            <span>Configured Models</span>
          </div>
          <div className="text-xl font-black text-[#4B0807] leading-tight mt-1.5">
            {configuredProviderCount}
          </div>
        </div>
      </div>

      {/* Main Card: AI Agent Usage */}
      <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 shadow-2xs space-y-3.5">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-bold text-[#590907]">
            <Cpu size={16} />
            <h2>AI Agent Usage</h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6B655E]">
              <Clock size={12} className="text-[#590907]" />
              <span>Last Updated: {lastUpdated}</span>
            </span>

            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <RefreshCw
                size={13}
                className={isRefreshing ? "animate-spin" : ""}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* 5-Control Filter Bar */}
        <div
          ref={filterRef}
          className="relative z-20 flex flex-wrap xl:flex-nowrap items-center gap-2.5"
        >
          <div className="flex-1 min-w-[200px] border border-[#E5D7C4] rounded-xl px-3.5 py-2 flex items-center gap-2 bg-white">
            <Search size={14} className="text-[#8E857D] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search agent by name..."
              aria-label="Search agent by name"
              className="w-full bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
            />
          </div>

          <AgentFilterDropdown
            id="startup"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={startupFilter}
            options={startupOptions}
            onChange={(val) => {
              setStartupFilter(val);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter AI usage by startup"
          />

          <AgentFilterDropdown
            id="agent"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={agentFilter}
            options={agentOptions}
            onChange={(val) => {
              setAgentFilter(val);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter by agent"
          />

          <AgentFilterDropdown
            id="model"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={modelFilter}
            options={modelOptions}
            onChange={(val) => {
              setModelFilter(val);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter by model"
          />

          <AgentFilterDropdown
            id="time"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={timeFilter}
            options={timeOptions}
            onChange={(val) => {
              setTimeFilter(val);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter by time period"
          />
        </div>

        {/* 9-Column Table with Grouped Tokens Header */}
        <div className="border border-[#EFE3D4] rounded-2xl overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse">
            <thead>
              <tr className="bg-[#FBF3EF] text-[11.5px] font-bold text-[#590907]">
                <th
                  rowSpan={2}
                  className="py-2.5 pl-4 pr-2 border-b border-[#EFE3D4] whitespace-nowrap align-middle"
                >
                  S.No
                </th>
                <th
                  rowSpan={2}
                  className="py-2.5 px-3 border-b border-[#EFE3D4] whitespace-nowrap align-middle"
                >
                  AI Agent
                </th>
                <th
                  rowSpan={2}
                  className="py-2.5 px-3 border-b border-[#EFE3D4] whitespace-nowrap align-middle"
                >
                  Model
                </th>
                <th
                  rowSpan={2}
                  className="py-2.5 px-3 border-b border-[#EFE3D4] text-center whitespace-nowrap align-middle"
                >
                  Requests
                </th>
                <th
                  colSpan={3}
                  className="py-1.5 px-3 text-center border-b border-[#EBD8C8] whitespace-nowrap"
                >
                  Tokens
                </th>
                <th
                  rowSpan={2}
                  className="py-2.5 px-3 border-b border-[#EFE3D4] text-center whitespace-nowrap align-middle"
                >
                  <div className="leading-tight">
                    <div>Est.</div>
                    <div>Cost</div>
                  </div>
                </th>
                <th
                  rowSpan={2}
                  className="py-2.5 pl-3 pr-4 border-b border-[#EFE3D4] text-center whitespace-nowrap align-middle"
                >
                  <div className="leading-tight">
                    <div>Avg.</div>
                    <div>Latency</div>
                  </div>
                </th>
              </tr>
              <tr className="bg-[#FBF3EF] text-[11px] font-bold text-[#590907] border-b border-[#EFE3D4]">
                <th className="py-1.5 px-3 text-center whitespace-nowrap">
                  Input
                </th>
                <th className="py-1.5 px-3 text-center whitespace-nowrap">
                  Output
                </th>
                <th className="py-1.5 px-3 text-center whitespace-nowrap">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4ECE1] text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-7 px-4 text-center text-xs text-[#7D746B]"
                  >
                    No AI agents match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-[#FCF9F4] transition-colors"
                  >
                    <td className="py-3.5 pl-4 pr-2 font-medium text-[#6B655E] whitespace-nowrap">
                      {row.sno}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-[#220709] text-[12.5px]">
                        {row.name}
                      </div>
                      <div className="text-[11px] text-[#7A7269] mt-0.5">
                        {row.description}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold ${
                          MODEL_BADGE_MAP[row.model]
                        }`}
                      >
                        {row.model}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center font-semibold text-[#220709] whitespace-nowrap">
                      {row.requests.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-3 text-center text-[#6B655E] whitespace-nowrap">
                      {row.inputTokens}
                    </td>
                    <td className="py-3.5 px-3 text-center text-[#6B655E] whitespace-nowrap">
                      {row.outputTokens}
                    </td>
                    <td className="py-3.5 px-3 text-center font-bold text-[#220709] whitespace-nowrap">
                      {row.totalTokens}
                    </td>
                    <td className="py-3.5 px-3 text-center font-medium text-[#220709] whitespace-nowrap">
                      {row.estCost}
                    </td>
                    <td className="py-3.5 pl-3 pr-4 text-center font-medium text-[#220709] whitespace-nowrap">
                      {row.avgLatency}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#6B655E]">
            {filteredRows.length === 0
              ? `Showing 0 of ${AGENT_CATALOG.length} agents`
              : `Showing 1 – ${filteredRows.length} of ${AGENT_CATALOG.length} agents`}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous agent page"
              disabled
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white opacity-50 inline-flex items-center justify-center text-[#7D746B]"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              className="w-8 h-8 rounded-lg bg-[#590907] text-white text-xs font-bold shadow-2xs"
            >
              1
            </button>
            <button
              type="button"
              aria-label="Next agent page"
              disabled
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white opacity-50 inline-flex items-center justify-center text-[#7D746B]"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Bottom Card: AI Model & Usage Configuration */}
      <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setDraftModel(activeModel);
              setDraftGlobalLimit(globalDailyLimit);
              setDraftStartupLimit(startupDailyLimit);
              setConfigModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] transition-colors cursor-pointer"
          >
            <Settings size={14} />
            <span>Manage Configuration</span>
          </button>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center gap-4">
          <div className="flex items-center gap-3.5 xl:w-[300px] shrink-0">
            <div className="w-11 h-11 rounded-xl bg-[#FAF0E6] text-[#590907] flex items-center justify-center shrink-0">
              <Settings size={19} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#590907]">
                AI Model &amp; Usage Configuration
              </h2>
              <p className="text-[11px] text-[#6B655E] mt-0.5 leading-snug">
                Manage the active AI model, usage limits and access settings for all startups.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            <div className="rounded-xl bg-[#FCF8F2] border border-[#EDE0D0] px-3.5 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B655E]">
                <Sparkles size={12} className="text-[#590907]" />
                <span>Active Model</span>
              </div>
              <div className="relative mt-2">
                <select
                  aria-label="Active AI model"
                  value={activeModel}
                  onChange={(e) => {
                    const next = e.target.value as
                      | "Gemini 2.5 Pro"
                      | "Gemini 2.5 Flash";
                    setActiveModel(next);
                    setDraftModel(next);
                    fastapiFetch("/admin/settings", {
                      method: "PUT",
                      body: JSON.stringify({ activeAiModel: next }),
                    }).catch(() => {});
                    onShowToast(`Active model switched to ${next}.`);
                  }}
                  className="w-full appearance-none rounded-lg border border-[#E5D7C4] bg-white px-3 py-1.5 pr-7 text-xs font-bold text-[#220709] outline-none cursor-pointer"
                >
                  <option value="Gemini 2.5 Pro">Gemini 2.5 Pro</option>
                  <option value="Gemini 2.5 Flash">Gemini 2.5 Flash</option>
                </select>
                <ChevronDown
                  size={12}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D746B] pointer-events-none"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#FCF8F2] border border-[#EDE0D0] px-3.5 py-3 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B655E]">
                <Gauge size={12} className="text-[#590907]" />
                <span>Global Daily Limit</span>
              </div>
              <p className="text-sm font-black text-[#4B0807] mt-2">
                {globalDailyLimit}
              </p>
            </div>

            <div className="rounded-xl bg-[#FCF8F2] border border-[#EDE0D0] px-3.5 py-3 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B655E]">
                <User size={12} className="text-[#590907]" />
                <span>Per-Startup Daily Limit</span>
              </div>
              <p className="text-sm font-black text-[#4B0807] mt-2">
                {startupDailyLimit}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Manage AI Configuration Modal */}
      {configModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfigModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Manage AI Configuration"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#4B0807]">
                Manage AI Configuration
              </h3>
              <button
                type="button"
                aria-label="Close configuration dialog"
                onClick={() => setConfigModalOpen(false)}
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Active Model
                </label>
                <select
                  value={draftModel}
                  onChange={(e) =>
                    setDraftModel(
                      e.target.value as "Gemini 2.5 Pro" | "Gemini 2.5 Flash"
                    )
                  }
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs font-semibold text-[#220709] outline-none focus:border-[#590907]"
                >
                  <option value="Gemini 2.5 Pro">Gemini 2.5 Pro</option>
                  <option value="Gemini 2.5 Flash">Gemini 2.5 Flash</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Global Daily Limit
                </label>
                <input
                  type="text"
                  value={draftGlobalLimit}
                  onChange={(e) => setDraftGlobalLimit(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Per-Startup Daily Limit
                </label>
                <input
                  type="text"
                  value={draftStartupLimit}
                  onChange={(e) => setDraftStartupLimit(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  Save Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
