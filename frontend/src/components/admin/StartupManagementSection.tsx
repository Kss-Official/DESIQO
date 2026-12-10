"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpDown,
  Building2,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Download,
  Layers,
  Mail,
  MoreVertical,
  PauseCircle,
  Phone,
  RefreshCw,
  Rocket,
  Search,
} from "lucide-react";
import { AdminStartupItem } from "./adminData";

type SortColumn =
  | "startup"
  | "industry"
  | "owner"
  | "contact"
  | "email"
  | "registeredOn"
  | "status";

interface StartupManagementSectionProps {
  startups: AdminStartupItem[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRefresh?: () => void;
  onViewStartup: (startup: AdminStartupItem) => void;
  onToggleStartupStatus: (id: string) => void;
  onDeleteStartup?: (id: string) => void;
  onExportCsv: (rows: AdminStartupItem[]) => void;
  onShowToast: (msg: string) => void;
}

const STATUS_BADGE_MAP: Record<
  AdminStartupItem["status"],
  { bg: string; dot: string }
> = {
  Active: { bg: "bg-[#E5F7ED] text-[#15804B]", dot: "bg-[#15804B]" },
  Inactive: { bg: "bg-[#EAECEF] text-[#6B7280]", dot: "bg-[#6B7280]" },
  Pending: { bg: "bg-[#FEF3D1] text-[#D97706]", dot: "bg-[#D97706]" },
};

/**
 * Renders the full Startup Management (All Startups) view with KPI cards,
 * multi-filter toolbar, sortable 8-column table, row actions, and pagination.
 */
export function StartupManagementSection({
  startups,
  isLoading = false,
  errorMessage = null,
  onRefresh,
  onViewStartup,
  onToggleStartupStatus,
  onDeleteStartup,
  onExportCsv,
  onShowToast,
}: StartupManagementSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [industryFilter, setIndustryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "az" | "za">("newest");
  const [columnSort, setColumnSort] = useState<{
    col: SortColumn;
    dir: "asc" | "desc";
  } | null>(null);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [referenceNowMs] = useState<number>(() => Date.now());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const industries = useMemo(() => {
    const set = new Set<string>();
    startups.forEach((st) => {
      if ((st.industry || "").trim()) set.add(st.industry.trim());
    });
    return Array.from(set);
  }, [startups]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    startups.forEach((st) => {
      const m = /^([A-Za-z]{3})\s+\d{1,2},\s+(\d{4})$/.exec(st.registeredOn || "");
      if (m) set.add(`${m[1]} ${m[2]}`);
    });
    return Array.from(set);
  }, [startups]);

  const totalCount = startups.length;
  const activeCount = startups.filter((s) => s.status === "Active").length;
  const inactiveCount = startups.filter((s) => s.status === "Inactive").length;

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const todayStart = new Date(referenceNowMs);
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    const filtered = startups.filter((st) => {
      if (q) {
        const match =
          (st.company || "").toLowerCase().includes(q) ||
          (st.startupId || "").toLowerCase().includes(q) ||
          (st.owner || "").toLowerCase().includes(q) ||
          (st.email || "").toLowerCase().includes(q) ||
          (st.accountName || "").toLowerCase().includes(q) ||
          (st.accountEmail || "").toLowerCase().includes(q) ||
          (st.industry || "").toLowerCase().includes(q) ||
          (st.city || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      if (industryFilter !== "all" && st.industry !== industryFilter) {
        return false;
      }
      if (statusFilter !== "all" && st.status !== statusFilter) {
        return false;
      }
      if (dateFilter !== "all") {
        const ts = st.createdAt ? Date.parse(st.createdAt) : Date.parse(st.registeredOn || "");
        if (dateFilter === "today") {
          if (Number.isNaN(ts) || ts < todayMs) return false;
        } else if (dateFilter === "7d") {
          if (Number.isNaN(ts) || ts < referenceNowMs - 7 * 24 * 60 * 60 * 1000) return false;
        } else if (dateFilter === "30d") {
          if (Number.isNaN(ts) || ts < referenceNowMs - 30 * 24 * 60 * 60 * 1000) return false;
        } else if (!(st.registeredOn || "").includes(dateFilter.replace(" ", " ").split(" ")[0]) || !(st.registeredOn || "").includes(dateFilter.split(" ")[1] || "")) {
          return false;
        }
      }
      return true;
    });

    const list = [...filtered];
    if (columnSort) {
      const factor = columnSort.dir === "asc" ? 1 : -1;
      list.sort((a, b) => {
        const valA =
          columnSort.col === "startup" ? a.company : a[columnSort.col];
        const valB =
          columnSort.col === "startup" ? b.company : b[columnSort.col];
        return (valA || "").localeCompare(valB || "") * factor;
      });
      return list;
    }

    if (sortOrder === "oldest") {
      list.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
    } else if (sortOrder === "az") {
      list.sort((a, b) => (a.company || "").localeCompare(b.company || ""));
    } else if (sortOrder === "za") {
      list.sort((a, b) => (b.company || "").localeCompare(a.company || ""));
    } else {
      list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    }
    return list;
  }, [startups, searchQuery, industryFilter, statusFilter, dateFilter, sortOrder, columnSort, referenceNowMs]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = filteredAndSorted.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );
  const visiblePageNumbers = Array.from(
    { length: Math.max(3, totalPages) },
    (_, i) => i + 1
  ).slice(0, 5);

  const handleHeaderSort = (col: SortColumn) => {
    setColumnSort((prev) =>
      prev && prev.col === col
        ? { col, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { col, dir: "asc" }
    );
  };

  const renderSortHeader = (label: string, col: SortColumn, first = false) => (
    <th key={col} className={`py-3.5 ${first ? "pl-5 pr-3" : "px-3"} whitespace-nowrap`}>
      <button
        type="button"
        onClick={() => handleHeaderSort(col)}
        className="inline-flex items-center gap-1 font-bold text-[#590907] hover:text-[#3B0605] cursor-pointer"
      >
        <span>{label}</span>
        <ChevronsUpDown size={12} className="opacity-35" />
      </button>
    </th>
  );

  const renderActionMenu = (st: AdminStartupItem, flipMenuUp: boolean) =>
    openMenuId === st.id ? (
      <div
        className={`absolute right-0 z-30 w-40 bg-white border border-[#E5D7C4] rounded-xl shadow-lg py-1 text-left ${
          flipMenuUp ? "bottom-10 md:bottom-9" : "top-10 md:top-9"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onViewStartup(st);
            setOpenMenuId(null);
          }}
          className="w-full px-3 py-2 text-xs font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
        >
          View Details
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleStartupStatus(st.id);
            setOpenMenuId(null);
          }}
          className="w-full px-3 py-2 text-xs font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
        >
          Toggle Status
        </button>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(st.startupId);
            onShowToast(`Copied ${st.startupId}`);
            setOpenMenuId(null);
          }}
          className="w-full px-3 py-2 text-xs font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
        >
          Copy ID
        </button>
        {onDeleteStartup && !st.isDemo && st.startupId !== "DSQ-STARTUP-0001" && (
          <button
            type="button"
            onClick={() => {
              onDeleteStartup(st.id);
              setOpenMenuId(null);
            }}
            className="w-full px-3 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FDECE7] text-left cursor-pointer"
          >
            Delete Startup
          </button>
        )}
      </div>
    ) : null;

  return (
    <div ref={containerRef} className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-[26px] font-black text-[#590907] tracking-tight leading-tight">
            Startup Management
          </h1>
          <p className="text-xs sm:text-[13px] text-[#7D746B] mt-1">
            Manage registered companies, review their information and control their platform access.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF4EB] disabled:opacity-60 text-[#4B0807] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
              <span>{isLoading ? "Refreshing..." : "Refresh"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onExportCsv(filteredAndSorted)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF4EB] text-[#4B0807] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-2xl border border-[#F3C5C5] bg-[#FEF2F2] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#991B1B]">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1 rounded-lg bg-[#991B1B] text-white font-bold text-[11px] cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* 3 Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3 md:px-5 md:py-3.5 flex items-center gap-3.5 md:gap-4 shadow-2xs">
          <div className="w-10 h-10 md:w-11 md:h-11 rounded-xl bg-[#FDF4F4] text-[#590907] flex items-center justify-center shrink-0">
            <Building2 size={20} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#220709]">Total Startups</div>
            <div className="text-xl md:text-2xl font-black text-[#4B0807] leading-tight mt-0.5">
              {totalCount}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3 md:px-5 md:py-3.5 flex items-center gap-3.5 md:gap-4 shadow-2xs">
          <div className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-[#E8F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
            <Rocket size={19} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#220709]">Active Startups</div>
            <div className="text-xl md:text-2xl font-black text-[#4B0807] leading-tight mt-0.5">
              {activeCount}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3 md:px-5 md:py-3.5 flex items-center gap-3.5 md:gap-4 shadow-2xs">
          <div className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-[#FEF4D6] text-[#D97706] flex items-center justify-center shrink-0">
            <PauseCircle size={20} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#220709]">Inactive Startups</div>
            <div className="text-xl md:text-2xl font-black text-[#4B0807] leading-tight mt-0.5">
              {inactiveCount}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl p-2.5 sm:p-3 grid grid-cols-2 sm:flex sm:flex-wrap xl:flex-nowrap items-center gap-2 sm:gap-2.5 shadow-2xs">
        <div className="col-span-2 sm:flex-1 sm:min-w-[200px] border border-[#E5D7C4] rounded-xl px-3.5 py-2 flex items-center gap-2 bg-white">
          <Search size={15} className="text-[#8E857D] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by company name, startup ID..."
            aria-label="Search startups"
            className="w-full bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
          />
        </div>

        <div className="relative border border-[#E5D7C4] rounded-xl px-2.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 bg-white w-full sm:w-auto sm:shrink-0 min-w-0">
          <Building2 size={14} className="text-[#590907] shrink-0" />
          <select
            value={industryFilter}
            onChange={(e) => {
              setIndustryFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by industry"
            className="appearance-none bg-transparent outline-none text-[11.5px] sm:text-xs font-semibold text-[#220709] cursor-pointer pr-4 flex-1 min-w-0 truncate"
          >
            <option value="all">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
          <ChevronDown size={13} className="text-[#7D746B] pointer-events-none shrink-0" />
        </div>

        <div className="relative border border-[#E5D7C4] rounded-xl px-2.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 bg-white w-full sm:w-auto sm:shrink-0 min-w-0">
          <Layers size={14} className="text-[#590907] shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by status"
            className="appearance-none bg-transparent outline-none text-[11.5px] sm:text-xs font-semibold text-[#220709] cursor-pointer pr-4 flex-1 min-w-0 truncate"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Pending">Pending</option>
          </select>
          <ChevronDown size={13} className="text-[#7D746B] pointer-events-none shrink-0" />
        </div>

        <div className="relative border border-[#E5D7C4] rounded-xl px-2.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 bg-white w-full sm:w-auto sm:shrink-0 min-w-0">
          <Calendar size={14} className="text-[#590907] shrink-0" />
          <select
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by registration date"
            className="appearance-none bg-transparent outline-none text-[11.5px] sm:text-xs font-semibold text-[#220709] cursor-pointer pr-4 flex-1 min-w-0 truncate"
          >
            <option value="all">Registration Date</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <ChevronDown size={13} className="text-[#7D746B] pointer-events-none shrink-0" />
        </div>

        <div className="relative border border-[#E5D7C4] rounded-xl px-2.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 bg-white w-full sm:w-auto sm:shrink-0 min-w-0">
          <ArrowUpDown size={14} className="text-[#590907] shrink-0" />
          <select
            value={sortOrder}
            onChange={(e) => {
              setColumnSort(null);
              setSortOrder(e.target.value as "newest" | "oldest" | "az" | "za");
            }}
            aria-label="Sort startups"
            className="appearance-none bg-transparent outline-none text-[11.5px] sm:text-xs font-semibold text-[#220709] cursor-pointer pr-4 flex-1 min-w-0 truncate"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="az">Sort: A to Z</option>
            <option value="za">Sort: Z to A</option>
          </select>
          <ChevronDown size={13} className="text-[#7D746B] pointer-events-none shrink-0" />
        </div>
      </div>

      {/* Startups Directory Cards (Mobile) + Table (Tablet/Desktop) + Pagination Footer */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl overflow-hidden shadow-2xs">
        {/* Mobile Card List View (<768px) */}
        <div className="md:hidden">
          <div className="bg-[#FBF3EF] px-4 py-2.5 border-b border-[#EFE3D4] flex items-center justify-between gap-2 text-[11px] font-bold text-[#590907]">
            <span>Startups ({filteredAndSorted.length})</span>
            <span className="text-[#7D746B] font-semibold">Tap View for details</span>
          </div>

          {paginatedRows.length === 0 ? (
            <div className="py-7 px-4 text-center text-xs text-[#7D746B]">
              {isLoading && startups.length === 0
                ? "Loading registered startups..."
                : "No startups match the selected filters."}
            </div>
          ) : (
            <div className="divide-y divide-[#F4ECE1]">
              {paginatedRows.map((st, idx) => {
                const badgeStyle = STATUS_BADGE_MAP[st.status];
                const flipMenuUp =
                  idx >= paginatedRows.length - 2 && paginatedRows.length > 2;
                return (
                  <div key={st.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#220709] leading-snug break-words">
                          {st.company}
                        </div>
                        <div className="text-[11px] text-[#8E857D] mt-0.5">
                          ID: {st.startupId}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleStartupStatus(st.id)}
                        title="Tap to cycle status"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer shrink-0 ${badgeStyle.bg}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${badgeStyle.dot}`}
                        />
                        <span>{st.status}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 text-xs text-[#4A433D]">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 size={12} className="text-[#590907] shrink-0" />
                        <span className="truncate">{st.industry}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-[#220709] truncate">
                          Founder: {st.owner}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone size={12} className="text-[#590907] shrink-0" />
                        <span className="truncate">{st.contact}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail size={12} className="text-[#590907] shrink-0" />
                        <span className="break-all">{st.email}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0 text-[#6B655E]">
                        <Calendar size={12} className="text-[#590907] shrink-0" />
                        <span>Registered: {st.registeredOn}</span>
                      </div>
                    </div>

                    <div className="pt-1 flex items-center gap-2 relative">
                      <button
                        type="button"
                        onClick={() => onViewStartup(st)}
                        className="flex-1 py-2 px-3.5 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        aria-label={`More actions for ${st.company}`}
                        onClick={() =>
                          setOpenMenuId((prev) => (prev === st.id ? null : st.id))
                        }
                        className="w-9 h-9 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF1E4] inline-flex items-center justify-center text-[#7D746B] cursor-pointer shrink-0"
                      >
                        <MoreVertical size={14} />
                      </button>

                      {renderActionMenu(st, flipMenuUp)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tablet & Desktop 8-Column Table View (>=768px — unchanged) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[880px] text-left border-collapse">
            <thead>
              <tr className="bg-[#FBF3EF] text-[12px] font-bold text-[#590907] border-b border-[#EFE3D4]">
                {renderSortHeader("Startup", "startup", true)}
                {renderSortHeader("Industry", "industry")}
                {renderSortHeader("Founder", "owner")}
                {renderSortHeader("Contact", "contact")}
                {renderSortHeader("Email", "email")}
                {renderSortHeader("Registered On", "registeredOn")}
                {renderSortHeader("Status", "status")}
                <th className="py-3.5 pl-3 pr-5 text-right font-bold text-[#590907] whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4ECE1] text-xs">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-7 px-4 text-center text-xs text-[#7D746B]"
                  >
                    {isLoading && startups.length === 0
                      ? "Loading registered startups..."
                      : "No startups match the selected filters."}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((st, idx) => {
                  const badgeStyle = STATUS_BADGE_MAP[st.status];
                  const flipMenuUp =
                    idx >= paginatedRows.length - 2 && paginatedRows.length > 2;
                  return (
                    <tr
                      key={st.id}
                      className="hover:bg-[#FCF9F4] transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                        <div className="font-bold text-[13px] text-[#220709]">
                          {st.company}
                        </div>
                        <div className="text-[11px] text-[#8E857D] mt-0.5">
                          ID: {st.startupId}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-[#4A433D] whitespace-nowrap">
                        {st.industry}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[#220709] whitespace-nowrap">
                        {st.owner}
                      </td>
                      <td className="py-3.5 px-3 text-[#4A433D] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone size={12} className="text-[#590907] shrink-0" />
                          <span>{st.contact}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-[#4A433D] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail size={12} className="text-[#590907] shrink-0" />
                          <span>{st.email}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-[#6B655E] whitespace-nowrap">
                        {st.registeredOn}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleStartupStatus(st.id)}
                          title="Click to cycle status"
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${badgeStyle.bg}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${badgeStyle.dot}`}
                          />
                          <span>{st.status}</span>
                        </button>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5 relative">
                          <button
                            type="button"
                            onClick={() => onViewStartup(st)}
                            className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            aria-label={`More actions for ${st.company}`}
                            onClick={() =>
                              setOpenMenuId((prev) =>
                                prev === st.id ? null : st.id
                              )
                            }
                            className="w-8 h-8 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF1E4] inline-flex items-center justify-center text-[#7D746B] cursor-pointer"
                          >
                            <MoreVertical size={14} />
                          </button>

                          {renderActionMenu(st, flipMenuUp)}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="border-t border-[#F4ECE1] px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5 text-xs text-[#6B655E]">
            <span>Items per page:</span>
            <div className="relative inline-flex items-center border border-[#E5D7C4] rounded-xl bg-white px-2.5 py-1">
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                aria-label="Items per page"
                className="appearance-none bg-transparent pr-5 text-xs font-bold text-[#4B0807] outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown
                size={13}
                className="text-[#7D746B] pointer-events-none absolute right-2"
              />
            </div>
            <span className="text-[#7D746B]">
              {filteredAndSorted.length === 0
                ? "Showing 0 startups"
                : `Showing ${(safePage - 1) * itemsPerPage + 1}–${Math.min(
                    safePage * itemsPerPage,
                    filteredAndSorted.length
                  )} of ${filteredAndSorted.length} startups`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft size={14} />
            </button>

            {visiblePageNumbers.map((pageNum) => {
              const isCurrent = pageNum === safePage;
              const isAvailable = pageNum <= totalPages;
              return (
                <button
                  key={pageNum}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => isAvailable && setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                    isCurrent
                      ? "bg-[#590907] text-white shadow-2xs"
                      : isAvailable
                        ? "text-[#220709] hover:bg-[#FAF4EB] cursor-pointer"
                        : "text-[#4A433D] opacity-80 cursor-default"
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
