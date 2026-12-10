"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Layers,
  Link2,
  LogIn,
  PlusCircle,
  RotateCcw,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";
import {
  AdminActivityLogItem,
  AdminAuditIconKind,
  AdminAuditLogEntry,
  AdminAuditStatus,
} from "./adminData";

interface ActivityLogsSectionProps {
  liveActivities: AdminActivityLogItem[];
  onShowToast: (msg: string) => void;
}

type DateFilterValue = "all" | "today" | "last7" | "last30";

interface DropdownOption<T extends string> {
  value: T;
  label: string;
}

interface AuditFilterDropdownProps<T extends string> {
  id: string;
  value: T;
  options: DropdownOption<T>[];
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (value: T) => void;
  leadingIcon?: React.ReactNode;
  ariaLabel: string;
  alignRight?: boolean;
}

const PAGE_SIZE = 4;

const DATE_FILTER_OPTIONS: DropdownOption<DateFilterValue>[] = [
  { value: "all", label: "Date range" },
  { value: "today", label: "Today" },
  { value: "last7", label: "Last 7 Days" },
  { value: "last30", label: "Last 30 Days" },
];

const ACTIVITY_TYPE_OPTIONS: DropdownOption<string>[] = [
  { value: "all", label: "All activity types" },
  { value: "Auth", label: "Authentication" },
  { value: "Startup", label: "Startup Management" },
  { value: "Social", label: "Social Accounts" },
  { value: "Content", label: "Content & AI" },
  { value: "System", label: "System & Reports" },
];

const STATUS_FILTER_OPTIONS: DropdownOption<string>[] = [
  { value: "all", label: "All statuses" },
  { value: "Successful", label: "Successful" },
  { value: "Failed", label: "Failed" },
];

const ACTIVITY_TYPE_LABELS: Record<AdminAuditLogEntry["activityType"], string> = {
  Auth: "Authentication",
  Startup: "Startup Management",
  Social: "Social Accounts",
  Content: "Content & AI",
  System: "System & Reports",
};

function AuditFilterDropdown<T extends string>({
  id,
  value,
  options,
  isOpen,
  onToggle,
  onSelect,
  leadingIcon,
  ariaLabel,
  alignRight = false,
}: AuditFilterDropdownProps<T>) {
  const activeOption =
    options.find((opt) => opt.value === value) ?? options[0];
  const isFiltered = value !== "all";

  return (
    <div className="relative min-w-0">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={onToggle}
        className={`w-full xl:w-auto rounded-xl border px-3 py-2 flex items-center justify-between gap-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          isFiltered || isOpen
            ? "border-[#590907] bg-[#FCF7F0] text-[#590907]"
            : "border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-[#220709]"
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          {leadingIcon}
          <span className="truncate">{activeOption?.label}</span>
        </span>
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
          className={`absolute ${
            alignRight ? "right-0" : "left-0"
          } top-[calc(100%+6px)] z-40 min-w-full w-max max-w-[240px] rounded-2xl bg-white border border-[#E5D7C4] shadow-[0_12px_28px_rgba(34,7,9,0.12)] py-1.5`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => onSelect(opt.value)}
                  className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-3 cursor-pointer ${
                    selected
                      ? "bg-[#FAF3EA] text-[#590907] font-bold"
                      : "text-[#220709] hover:bg-[#FCF8F2]"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && (
                    <Check size={12} className="text-[#590907] shrink-0" />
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

function renderActivityIcon(kind: AdminAuditIconKind, status: AdminAuditStatus) {
  if (status === "Failed" || kind === "alert") {
    return <AlertTriangle size={15} className="text-[#DC2626] shrink-0" />;
  }
  switch (kind) {
    case "signin":
      return <LogIn size={15} className="text-[#590907] shrink-0" />;
    case "startup-added":
      return <PlusCircle size={15} className="text-[#590907] shrink-0" />;
    case "social-linked":
      return <Link2 size={15} className="text-[#590907] shrink-0" />;
    case "content":
      return <Sparkles size={15} className="text-[#590907] shrink-0" />;
    default:
      return <Layers size={15} className="text-[#590907] shrink-0" />;
  }
}

function resolveDateBucket(dateIso?: string): AdminAuditLogEntry["dateBucket"] {
  if (!dateIso) return "today";
  const ts = Date.parse(dateIso);
  if (Number.isNaN(ts)) return "today";
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (ts >= startOfToday) return "today";
  const diffDays = (Date.now() - ts) / (1000 * 60 * 60 * 24);
  if (diffDays <= 7) return "last7";
  if (diffDays <= 30) return "last30";
  return "older";
}

function mapLiveActivityToAuditEntry(act: AdminActivityLogItem): AdminAuditLogEntry {
  const iconKind: AdminAuditIconKind =
    act.category === "Startup"
      ? "startup-added"
      : act.category === "Social"
        ? "social-linked"
        : act.category === "Agent"
          ? "content"
          : "system";

  return {
    id: act.id,
    dateTime: act.timestamp,
    dateBucket: resolveDateBucket(act.dateIso),
    user: act.actor || "Platform Admin",
    activity: act.title,
    activityType:
      act.category === "Agent"
        ? "Content"
        : act.category === "Startup"
          ? "Startup"
          : act.category === "Social"
            ? "Social"
            : "System",
    iconKind,
    startup: act.startupName || "Platform",
    description: act.description || act.title,
    status: act.status || "Successful",
  };
}

/**
 * Admin Activity Logs table, summary KPI cards, interactive filters, CSV export, and pagination.
 */
export function ActivityLogsSection({
  liveActivities,
  onShowToast,
}: ActivityLogsSectionProps) {
  const filterBarRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilterValue>("all");
  const [startupFilter, setStartupFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [openMenu, setOpenMenu] = useState<
    "date" | "startup" | "type" | "status" | null
  >(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEntry, setSelectedEntry] = useState<AdminAuditLogEntry | null>(
    null
  );

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        filterBarRef.current &&
        !filterBarRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setSelectedEntry(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const allLogs = useMemo<AdminAuditLogEntry[]>(() => {
    const seen = new Set<string>();
    const unique: AdminAuditLogEntry[] = [];
    for (const item of liveActivities) {
      if (!item?.id || seen.has(item.id)) continue;
      seen.add(item.id);
      unique.push(mapLiveActivityToAuditEntry(item));
    }
    return unique;
  }, [liveActivities]);

  const totalCount = allLogs.length;
  const successfulCount = useMemo(
    () => allLogs.filter((item) => item.status === "Successful").length,
    [allLogs]
  );
  const failedCount = useMemo(
    () => allLogs.filter((item) => item.status === "Failed").length,
    [allLogs]
  );

  const startupDropdownOptions = useMemo<DropdownOption<string>[]>(() => {
    const seen = new Set<string>();
    for (const item of allLogs) {
      seen.add(item.startup);
    }
    return [
      { value: "all", label: "All startups" },
      ...Array.from(seen).map((name) => ({ value: name, label: name })),
    ];
  }, [allLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLogs.filter((entry) => {
      if (dateFilter === "today" && entry.dateBucket !== "today") {
        return false;
      }
      if (
        dateFilter === "last7" &&
        entry.dateBucket !== "today" &&
        entry.dateBucket !== "last7"
      ) {
        return false;
      }
      if (dateFilter === "last30" && entry.dateBucket === "older") {
        return false;
      }
      if (startupFilter !== "all" && entry.startup !== startupFilter) {
        return false;
      }
      if (typeFilter !== "all" && entry.activityType !== typeFilter) {
        return false;
      }
      if (statusFilter !== "all" && entry.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.user.toLowerCase().includes(q) ||
        entry.activity.toLowerCase().includes(q) ||
        entry.startup.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.status.toLowerCase().includes(q) ||
        ACTIVITY_TYPE_LABELS[entry.activityType].toLowerCase().includes(q)
      );
    });
  }, [allLogs, searchQuery, dateFilter, startupFilter, typeFilter, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    dateFilter !== "all" ||
    startupFilter !== "all" ||
    typeFilter !== "all" ||
    statusFilter !== "all";

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedLogs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredLogs.slice(start, start + PAGE_SIZE);
  }, [filteredLogs, safePage]);

  const visiblePages = useMemo(() => {
    const maxButtons = 5;
    if (totalPages <= maxButtons) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const start = Math.max(
      1,
      Math.min(safePage - 2, totalPages - maxButtons + 1)
    );
    return Array.from({ length: maxButtons }, (_, i) => start + i);
  }, [safePage, totalPages]);

  const startItem =
    filteredLogs.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(safePage * PAGE_SIZE, filteredLogs.length);

  const handleResetFilters = () => {
    setSearchQuery("");
    setDateFilter("all");
    setStartupFilter("all");
    setTypeFilter("all");
    setStatusFilter("all");
    setOpenMenu(null);
    setCurrentPage(1);
  };

  const handleExportCsv = () => {
    const headers = [
      "Date & Time",
      "User",
      "Activity",
      "Type",
      "Startup",
      "Status",
      "Description",
    ];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csvLines = [
      headers.join(","),
      ...filteredLogs.map((row) =>
        [
          row.dateTime,
          row.user,
          row.activity,
          ACTIVITY_TYPE_LABELS[row.activityType],
          row.startup,
          row.status,
          row.description,
        ]
          .map(escapeCell)
          .join(",")
      ),
    ];

    const blob = new Blob([csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "desiqo-activity-logs.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast(`Exported ${filteredLogs.length} activity log entries to CSV.`);
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[26px] font-black text-[#220709] tracking-tight leading-tight">
            Activity Logs
          </h1>
          <p className="text-xs sm:text-[13px] text-[#7D746B] mt-1">
            Monitor administrator and platform activity.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF4EB] text-[#220709] text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Download size={14} />
          <span>Export CSV</span>
        </button>
      </div>

      {/* 3 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 md:gap-4">
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-5 py-4 flex items-center gap-4 shadow-2xs">
          <div className="w-11 h-11 rounded-full bg-[#F5E9E6] text-[#590907] flex items-center justify-center shrink-0">
            <Layers size={19} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#220709]">
              Total Activities
            </div>
            <div className="text-2xl font-black text-[#4B0807] leading-tight mt-0.5 tabular-nums">
              {totalCount}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-5 py-4 flex items-center gap-4 shadow-2xs">
          <div className="w-11 h-11 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0">
            <CheckCircle2 size={19} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#220709]">Successful</div>
            <div className="text-2xl font-black text-[#4B0807] leading-tight mt-0.5 tabular-nums">
              {successfulCount}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-5 py-4 flex items-center gap-4 shadow-2xs">
          <div className="w-11 h-11 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertTriangle size={19} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#220709]">Failed</div>
            <div className="text-2xl font-black text-[#4B0807] leading-tight mt-0.5 tabular-nums">
              {failedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Main Activity Logs Container (no overflow-hidden on outer wrapper so dropdown menus stay unclipped) */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl shadow-2xs">
        {/* Search & Filters Toolbar */}
        <div
          ref={filterBarRef}
          className="relative z-20 p-4 flex flex-col xl:flex-row xl:items-center gap-2.5"
        >
          <div
            onClick={() => searchInputRef.current?.focus()}
            className="flex-1 min-w-0 flex items-center gap-2 rounded-xl border border-[#E5D7C4] bg-white px-3.5 py-2 focus-within:border-[#590907] transition-colors cursor-text"
          >
            <Search size={14} className="text-[#7D746B] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by user, activity or startup.."
              aria-label="Search activity logs"
              className="w-full min-w-0 bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="text-[#8E857D] hover:text-[#220709] cursor-pointer shrink-0"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:flex xl:items-center gap-2.5 shrink-0">
            <AuditFilterDropdown
              id="activity-date-filter"
              value={dateFilter}
              options={DATE_FILTER_OPTIONS}
              isOpen={openMenu === "date"}
              onToggle={() =>
                setOpenMenu((prev) => (prev === "date" ? null : "date"))
              }
              onSelect={(val) => {
                setDateFilter(val);
                setOpenMenu(null);
                setCurrentPage(1);
              }}
              leadingIcon={
                <Calendar size={14} className="text-[#590907] shrink-0" />
              }
              ariaLabel="Filter by date range"
            />

            <AuditFilterDropdown
              id="activity-startup-filter"
              value={startupFilter}
              options={startupDropdownOptions}
              isOpen={openMenu === "startup"}
              onToggle={() =>
                setOpenMenu((prev) => (prev === "startup" ? null : "startup"))
              }
              onSelect={(val) => {
                setStartupFilter(val);
                setOpenMenu(null);
                setCurrentPage(1);
              }}
              ariaLabel="Filter by startup"
            />

            <AuditFilterDropdown
              id="activity-type-filter"
              value={typeFilter}
              options={ACTIVITY_TYPE_OPTIONS}
              isOpen={openMenu === "type"}
              onToggle={() =>
                setOpenMenu((prev) => (prev === "type" ? null : "type"))
              }
              onSelect={(val) => {
                setTypeFilter(val);
                setOpenMenu(null);
                setCurrentPage(1);
              }}
              ariaLabel="Filter by activity type"
            />

            <AuditFilterDropdown
              id="activity-status-filter"
              value={statusFilter}
              options={STATUS_FILTER_OPTIONS}
              isOpen={openMenu === "status"}
              onToggle={() =>
                setOpenMenu((prev) => (prev === "status" ? null : "status"))
              }
              onSelect={(val) => {
                setStatusFilter(val);
                setOpenMenu(null);
                setCurrentPage(1);
              }}
              ariaLabel="Filter by status"
              alignRight
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="sm:col-span-2 lg:col-span-4 xl:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] hover:bg-[#FAF3EA] text-xs font-bold text-[#590907] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="rounded-b-2xl overflow-hidden">
          {/* Mobile Card View (<768px) */}
          <div className="md:hidden">
            <div className="bg-[#FDF5F1] px-4 py-2.5 border-y border-[#EFE3D4] flex items-center justify-between text-[11px] font-bold text-[#590907]">
              <span>Activity Logs ({filteredLogs.length})</span>
              <span className="text-[#7D746B] font-semibold">
                Tap row for details
              </span>
            </div>

            {paginatedLogs.length === 0 ? (
              <div className="py-8 px-4 text-center space-y-2">
                <p className="text-xs font-semibold text-[#7D746B]">
                  No activity logs match the selected filters.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-bold text-[#590907] hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#F4ECE1]">
                {paginatedLogs.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedEntry(entry)}
                    className="w-full text-left p-4 space-y-2.5 hover:bg-[#FCF9F4] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {renderActivityIcon(entry.iconKind, entry.status)}
                        <span className="font-bold text-[13px] text-[#220709] leading-snug break-words">
                          {entry.activity}
                        </span>
                      </div>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EFECE7] text-[#220709] text-[11px] font-semibold shrink-0">
                        {entry.startup}
                      </span>
                    </div>

                    <p className="text-xs text-[#574F47] leading-relaxed">
                      {entry.description}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7D746B]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#220709]">
                        <User size={12} className="text-[#6B655E]" />
                        {entry.user}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar size={12} className="text-[#7D746B]" />
                        {entry.dateTime}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tablet & Desktop Table View (>=768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FDF5F1] border-y border-[#EFE3D4]">
                  <th className="py-3.5 pl-5 pr-3 text-xs font-bold text-[#590907] whitespace-nowrap">
                    Date &amp; time
                  </th>
                  <th className="py-3.5 px-3 text-xs font-bold text-[#590907] whitespace-nowrap">
                    User
                  </th>
                  <th className="py-3.5 px-3 text-xs font-bold text-[#590907] whitespace-nowrap">
                    Activity
                  </th>
                  <th className="py-3.5 px-3 text-xs font-bold text-[#590907] whitespace-nowrap">
                    Startup
                  </th>
                  <th className="py-3.5 pl-3 pr-5 text-xs font-bold text-[#590907]">
                    Description
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4ECE1]">
                {paginatedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-5 text-center">
                      <p className="text-xs font-semibold text-[#7D746B]">
                        No activity logs match the selected filters.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-2 text-xs font-bold text-[#590907] hover:underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  paginatedLogs.map((entry) => (
                    <tr
                      key={entry.id}
                      onClick={() => setSelectedEntry(entry)}
                      className="hover:bg-[#FCF9F4] transition-colors cursor-pointer"
                    >
                      <td className="py-4 pl-5 pr-3 whitespace-nowrap text-[12.5px] text-[#220709]">
                        <div className="inline-flex items-center gap-2">
                          <Calendar
                            size={14}
                            className="text-[#7D746B] shrink-0"
                          />
                          <span>{entry.dateTime}</span>
                        </div>
                      </td>
                      <td className="py-4 px-3 whitespace-nowrap text-[12.5px] text-[#220709]">
                        <div className="inline-flex items-center gap-2">
                          <User size={14} className="text-[#6B655E] shrink-0" />
                          <span>{entry.user}</span>
                        </div>
                      </td>
                      <td className="py-4 px-3 whitespace-nowrap text-[12.5px] font-bold text-[#220709]">
                        <div className="inline-flex items-center gap-2">
                          {renderActivityIcon(entry.iconKind, entry.status)}
                          <span>{entry.activity}</span>
                        </div>
                      </td>
                      <td className="py-4 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EFECE7] text-[#220709] text-[11.5px] font-semibold">
                          {entry.startup}
                        </span>
                      </td>
                      <td className="py-4 pl-3 pr-5 text-[12.5px] text-[#220709] min-w-[220px]">
                        {entry.description}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-4 sm:px-5 py-4 border-t border-[#F4ECE1] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-[#7D746B] font-medium">
              {filteredLogs.length === 0
                ? "Showing 0 activities"
                : `Showing ${startItem} – ${endItem} of ${filteredLogs.length} activities`}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                aria-label="Previous page"
                className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white text-[#7D746B] hover:bg-[#FAF4EB] hover:text-[#220709] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default"
              >
                <ChevronLeft size={14} />
              </button>

              {visiblePages.map((pageNum) => {
                const isActive = pageNum === safePage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    aria-current={isActive ? "page" : undefined}
                    className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#590907] text-[#FAF4EB] border border-[#590907] shadow-2xs"
                        : "bg-white border border-[#E5D7C4] text-[#220709] hover:bg-[#FAF4EB]"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safePage === totalPages}
                aria-label="Next page"
                className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white text-[#220709] hover:bg-[#FAF4EB] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Activity Detail Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Activity log details"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#EDE0D0] rounded-2xl p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    selectedEntry.status === "Failed"
                      ? "bg-[#FEE2E2] text-[#DC2626]"
                      : "bg-[#F5E9E6] text-[#590907]"
                  }`}
                >
                  {renderActivityIcon(
                    selectedEntry.iconKind,
                    selectedEntry.status
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-[#220709] truncate">
                    {selectedEntry.activity}
                  </h3>
                  <p className="text-[11px] text-[#7D746B]">
                    {selectedEntry.dateTime}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg border border-[#E5D7C4] text-[#7D746B] hover:text-[#220709] hover:bg-[#FAF4EB] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FCF9F4] border border-[#EDE0D0] p-3.5 text-xs">
              <div>
                <div className="text-[10.5px] font-semibold text-[#7D746B]">
                  Actor / User
                </div>
                <div className="font-bold text-[#220709] mt-0.5">
                  {selectedEntry.user}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-[#7D746B]">
                  Startup
                </div>
                <div className="font-bold text-[#220709] mt-0.5">
                  {selectedEntry.startup}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-[#7D746B]">
                  Category
                </div>
                <div className="font-bold text-[#220709] mt-0.5">
                  {ACTIVITY_TYPE_LABELS[selectedEntry.activityType]}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-[#7D746B]">
                  Status
                </div>
                <div className="mt-0.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      selectedEntry.status === "Failed"
                        ? "bg-[#FEE2E2] text-[#DC2626]"
                        : "bg-[#DCFCE7] text-[#15803D]"
                    }`}
                  >
                    {selectedEntry.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-xs text-[#574F47] leading-relaxed">
              <div className="text-[10.5px] font-semibold text-[#7D746B] mb-1">
                Description
              </div>
              {selectedEntry.description}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
