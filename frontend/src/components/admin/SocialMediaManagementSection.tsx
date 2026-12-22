"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  AlertTriangle,
  BarChart2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Filter,
  Layers,
  Link2,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { SocialIconBadge } from "@/components/dashboard/SocialIconBadge";
import {
  AdminConnectedSocialAccount,
  AdminSocialPlatformRow,
  AdminStartupItem,
  TokenHealthStatus,
} from "./adminData";

interface SocialMediaManagementSectionProps {
  startups: AdminStartupItem[];
  onShowToast: (msg: string) => void;
}

interface FilterOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  id: string;
  openId: string | null;
  onToggle: (id: string) => void;
  value: string;
  options: FilterOption[];
  onChange: (val: string) => void;
  ariaLabel: string;
}

const PAGE_SIZE = 4;

const PLATFORM_OVERVIEW_CARDS: Array<{
  id: AdminSocialPlatformRow["id"];
  label: string;
}> = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "twitter", label: "Twitter" },
];

const TOKEN_HEALTH_PILL_STYLE: Record<
  TokenHealthStatus,
  { wrap: string; dot: string }
> = {
  Active: {
    wrap: "bg-[#E2F7EB] text-[#15803D]",
    dot: "bg-[#16A34A]",
  },
  "Expiring Soon": {
    wrap: "bg-[#FEF2C7] text-[#B45309]",
    dot: "bg-[#D97706]",
  },
  Expired: {
    wrap: "bg-[#FEE2E2] text-[#DC2626]",
    dot: "bg-[#DC2626]",
  },
};

function TokenHealthPill({ status }: { status: TokenHealthStatus }) {
  const style = TOKEN_HEALTH_PILL_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${style.wrap}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      <span>{status}</span>
    </span>
  );
}

function FilterDropdown({
  id,
  openId,
  onToggle,
  value,
  options,
  onChange,
  ariaLabel,
}: FilterDropdownProps) {
  const isOpen = openId === id;
  const selectedOption =
    options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div className="relative min-w-[140px]">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={() => onToggle(id)}
        className={`w-full border rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
          isOpen
            ? "border-[#590907] bg-[#FCF8F2] text-[#4B0807] shadow-2xs"
            : "border-[#E5D7C4] bg-white hover:bg-[#FCF9F4] text-[#220709]"
        }`}
      >
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown
          size={13}
          className={`text-[#7D746B] shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-[#590907]" : ""
          }`}
        />
      </button>

      {isOpen && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl bg-white border border-[#E5D7C4] shadow-[0_12px_28px_rgba(89,9,7,0.12)] py-1.5 max-h-60 overflow-y-auto"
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

/**
 * Splits "03 Dec 2026, 10:24 AM" onto two compact table lines cleanly.
 */
function formatLastSyncLines(raw: string): [string, string | null] {
  const parts = raw.split(",");
  if (parts.length >= 2) {
    return [`${parts[0].trim()},`, parts.slice(1).join(",").trim()];
  }
  return [raw, null];
}

function formatCurrentSyncStamp(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timePart = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

/**
 * Renders the Admin Portal Social Media Management workspace matching the
 * reference design: hero banner, Account Overview, Platform Overview,
 * Connected Social Accounts table with search/filters/pagination, Add Account modal,
 * and the right-side Social account details drawer.
 */
export function SocialMediaManagementSection({
  startups,
  onShowToast,
}: SocialMediaManagementSectionProps) {
  const filterBarRef = useRef<HTMLDivElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  const [accounts, setAccounts] = useState<AdminConnectedSocialAccount[]>([]);
  const [heroLastSync, setHeroLastSync] = useState("Live Sync");
  const [refreshingAccounts, setRefreshingAccounts] = useState(false);

  const fetchAdminSocialAccounts = React.useCallback(async () => {
    const res = await fastapiFetch("/admin/social-accounts");
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      accounts?: AdminConnectedSocialAccount[];
    } | null;
    return Array.isArray(data?.accounts) ? data.accounts : null;
  }, []);

  useEffect(() => {
    let active = true;
    fetchAdminSocialAccounts()
      .then((nextAccounts) => {
        if (!active || !nextAccounts) return;
        setAccounts(nextAccounts);
        if (nextAccounts.length > 0 && nextAccounts[0].lastSync) {
          setHeroLastSync(nextAccounts[0].lastSync);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fetchAdminSocialAccounts]);

  const handleManualRefreshAccounts = async () => {
    setRefreshingAccounts(true);
    try {
      const nextAccounts = await fetchAdminSocialAccounts();
      if (nextAccounts) {
        setAccounts(nextAccounts);
        if (nextAccounts.length > 0 && nextAccounts[0].lastSync) {
          setHeroLastSync(nextAccounts[0].lastSync);
        }
        onShowToast("Connected social accounts refreshed.");
      }
    } catch {
      onShowToast("Could not refresh social accounts.");
    } finally {
      setRefreshingAccounts(false);
    }
  };

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [startupFilter, setStartupFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [healthFilter, setHealthFilter] = useState("all");
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Platform Integration Enable Toggle
  const [enabledPlatforms, setEnabledPlatforms] = useState<
    Record<AdminSocialPlatformRow["id"], boolean>
  >({
    instagram: true,
    facebook: true,
    linkedin: true,
    twitter: true,
  });

  // Row Overflow Menu & View Drawer & Add Manual Modal
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [viewingAccountId, setViewingAccountId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add Account Modal Form
  const [newStartup, setNewStartup] = useState(startups[0]?.company ?? "");
  const [newPlatform, setNewPlatform] =
    useState<AdminSocialPlatformRow["id"]>("instagram");
  const [newHandle, setNewHandle] = useState("");
  const [newFollowers, setNewFollowers] = useState("2500");
  const [newPublished, setNewPublished] = useState("6");

  const viewingAccount = useMemo(
    () => accounts.find((acc) => acc.id === viewingAccountId) ?? null,
    [accounts, viewingAccountId]
  );

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (filterBarRef.current && !filterBarRef.current.contains(target)) {
        setOpenDropdown(null);
      }
      if (actionMenuRef.current && !actionMenuRef.current.contains(target)) {
        setOpenRowMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setOpenRowMenuId(null);
        setViewingAccountId(null);
        setAddModalOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const startupOptions: FilterOption[] = useMemo(() => {
    const unique = new Set<string>();
    accounts.forEach((acc) => unique.add(acc.startup));
    startups.forEach((st) => unique.add(st.company));
    return [
      { value: "all", label: "All Startups" },
      ...[...unique].map((name) => ({ value: name, label: name })),
    ];
  }, [accounts, startups]);

  const platformOptions: FilterOption[] = [
    { value: "all", label: "All Platforms" },
    { value: "instagram", label: "Instagram" },
    { value: "facebook", label: "Facebook" },
    { value: "linkedin", label: "LinkedIn" },
    { value: "twitter", label: "Twitter" },
  ];

  const healthOptions: FilterOption[] = [
    { value: "all", label: "All Token Health" },
    { value: "Active", label: "Active" },
    { value: "Expiring Soon", label: "Expiring Soon" },
    { value: "Expired", label: "Expired" },
  ];

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (
        q &&
        !acc.startup.toLowerCase().includes(q) &&
        !acc.startupId.toLowerCase().includes(q) &&
        !acc.accountHandle.toLowerCase().includes(q) &&
        !acc.platformLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (startupFilter !== "all" && acc.startup !== startupFilter) return false;
      if (platformFilter !== "all" && acc.platformId !== platformFilter) {
        return false;
      }
      if (healthFilter !== "all" && acc.status !== healthFilter) return false;
      return true;
    });
  }, [accounts, searchQuery, startupFilter, platformFilter, healthFilter]);

  // Overview KPI Metrics
  const totalConnected = accounts.length;
  const activeAccountsCount = accounts.filter(
    (a) => a.status === "Active"
  ).length;
  const expiredTokensCount = accounts.filter(
    (a) => a.status === "Expired"
  ).length;
  const failedAccountsCount = accounts.filter((a) => a.syncFailed).length;

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(filteredAccounts.length / PAGE_SIZE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filteredAccounts.slice(startIdx, startIdx + PAGE_SIZE);
  const showingFrom = filteredAccounts.length === 0 ? 0 : startIdx + 1;
  const showingTo = startIdx + paginatedRows.length;

  const visiblePageNumbers = useMemo(() => {
    const windowSize = 3;
    const startPage = Math.max(
      1,
      Math.min(safePage - 1, Math.max(1, totalPages - windowSize + 1))
    );
    const pages: number[] = [];
    for (
      let p = startPage;
      p < startPage + windowSize && p <= totalPages;
      p += 1
    ) {
      pages.push(p);
    }
    return pages.length > 0 ? pages : [1];
  }, [safePage, totalPages]);

  const handleClearFilters = () => {
    setSearchQuery("");
    setStartupFilter("all");
    setPlatformFilter("all");
    setHealthFilter("all");
    setCurrentPage(1);
    setOpenDropdown(null);
  };

  const handleTogglePlatformEnabled = (
    id: AdminSocialPlatformRow["id"],
    label: string
  ) => {
    const next = !enabledPlatforms[id];
    setEnabledPlatforms((prev) => ({ ...prev, [id]: next }));
    onShowToast(`${label} integration ${next ? "enabled" : "paused"}.`);
  };

  const handleRefreshAccount = async (acc: AdminConnectedSocialAccount) => {
    const stamp = formatCurrentSyncStamp();
    setOpenRowMenuId(null);
    try {
      const res = await fastapiFetch(`/admin/social-accounts/${encodeURIComponent(acc.id)}/refresh`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        setupRequired?: boolean;
        reauthRequired?: boolean;
        message?: string;
        account?: { token_health?: TokenHealthStatus; connection_status?: string };
      } | null;

      const nextHealth: TokenHealthStatus =
        data?.account?.token_health || (data?.reauthRequired ? "Expired" : "Active");

      setAccounts((prev) =>
        prev.map((row) =>
          row.id === acc.id
            ? {
                ...row,
                status: nextHealth,
                syncFailed: Boolean(data?.reauthRequired || !res.ok),
                lastSync: stamp,
              }
            : row
        )
      );
      setHeroLastSync(stamp);
      onShowToast(
        data?.message || `Refreshed ${acc.accountHandle} (${acc.platformLabel}).`
      );
    } catch {
      onShowToast(`Failed to refresh ${acc.accountHandle} (${acc.platformLabel}).`);
    }
  };

  const handleDisconnectAccount = (acc: AdminConnectedSocialAccount) => {
    fastapiFetch(`/admin/social-accounts/${encodeURIComponent(acc.id)}/disconnect`, {
      method: "POST",
    }).catch(() => {});
    setAccounts((prev) => prev.filter((row) => row.id !== acc.id));
    setOpenRowMenuId(null);
    if (viewingAccountId === acc.id) {
      setViewingAccountId(null);
    }
    onShowToast(`Disconnected ${acc.accountHandle} from ${acc.startup}.`);
  };

  const handleExportCsv = () => {
    const headers = [
      "Startup",
      "Startup ID",
      "Platform",
      "Account Handle",
      "Token Health",
      "Followers",
      "Published",
      "Last Sync",
    ];
    const escapeCell = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;
    const csvLines = [
      headers.join(","),
      ...filteredAccounts.map((r) =>
        [
          r.startup,
          r.startupId,
          r.platformLabel,
          r.accountHandle,
          r.status,
          r.followers,
          r.published,
          r.syncFailed ? "Sync Failed" : r.lastSync,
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
    link.setAttribute("download", "desiqo-connected-social-accounts.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast(`Exported ${filteredAccounts.length} social account(s) to CSV.`);
  };

  const handleAddAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const handle = newHandle.trim();
    if (!handle) return;
    const matched = accounts.find((a) => a.startup === newStartup);
    const matchedDir = startups.find((s) => s.company === newStartup);
    const platformLabelMap: Record<AdminSocialPlatformRow["id"], string> = {
      instagram: "Instagram",
      facebook: "Facebook",
      linkedin: "LinkedIn",
      twitter: "Twitter",
    };
    const stamp = formatCurrentSyncStamp();
    const created: AdminConnectedSocialAccount = {
      id: `soc-${Date.now()}`,
      startup: newStartup,
      startupId: matched?.startupId || matchedDir?.startupId || "DSQ-STR-009",
      avatarBg: matched?.avatarBg || "bg-[#590907] text-[#FAF4EB]",
      platformId: newPlatform,
      platformLabel: platformLabelMap[newPlatform],
      accountHandle: handle,
      followers: Math.max(0, Number(newFollowers) || 0),
      published: Math.max(0, Number(newPublished) || 0),
      lastSync: stamp,
      status: "Active",
    };
    setAccounts((prev) => [created, ...prev]);
    setNewHandle("");
    setAddModalOpen(false);
    setCurrentPage(1);
    setHeroLastSync(stamp);
    onShowToast(`Added ${handle} (${created.platformLabel}) for ${newStartup}.`);
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div>
        <h1 className="text-2xl sm:text-[26px] font-black text-[#220709] tracking-tight leading-tight">
          Social Media Management
        </h1>
        <p className="text-xs sm:text-[13px] text-[#7D746B] mt-1">
          Monitor connected social accounts, authentication health and publishing
          activity across all startups.
        </p>
      </div>

      {/* Hero Banner Card */}
      <div className="bg-[#F9EFE4] border border-[#EFE1D1] rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0">
          {/* 5-Icon Cluster Box */}
          <div className="bg-[#F3E4D4] border border-[#EAD7C4] rounded-2xl px-4 py-3 shrink-0 self-start sm:self-auto">
            <div className="flex items-center justify-center gap-2">
              <SocialIconBadge id="instagram" size="md" />
              <SocialIconBadge id="facebook" size="md" />
            </div>
            <div className="flex items-center justify-center gap-2 mt-2">
              <SocialIconBadge id="linkedin" size="md" />
              {/* YouTube Badge */}
              <span
                aria-label="YouTube"
                className="w-8 h-8 rounded-xl bg-[#FF0000] text-white flex items-center justify-center shadow-xs shrink-0"
              >
                <svg
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M9.75 15.02V8.98L15.4 12l-5.65 3.02Z" />
                </svg>
              </span>
              <SocialIconBadge id="twitter" size="md" />
            </div>
          </div>

          <div className="min-w-0">
            <h2 className="text-base sm:text-[17px] font-extrabold text-[#590907] tracking-tight">
              Manage All Startup Social Accounts
            </h2>
            <p className="text-xs text-[#6B655E] mt-1 max-w-xl leading-relaxed">
              Track connections, token health, and sync status for Instagram,
              Facebook, LinkedIn, YouTube and X accounts in one place.
            </p>
          </div>
        </div>

        <div className="lg:border-l lg:border-[#E5D4C1] lg:pl-6 flex items-center gap-3 shrink-0">
          <span className="w-8 h-8 rounded-full bg-[#F2E2D0] text-[#590907] flex items-center justify-center shrink-0">
            <Clock size={15} />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[#7D746B]">
              Last Sync
            </div>
            <div className="text-xs font-extrabold text-[#220709] whitespace-nowrap mt-0.5">
              {heroLastSync}
            </div>
          </div>
        </div>
      </div>

      {/* Account Overview */}
      <div className="space-y-2.5">
        <h2 className="text-[13px] font-extrabold text-[#590907] tracking-tight">
          Account Overview
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* Total Connected */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
            <div className="w-11 h-11 rounded-full bg-[#FDEEEF] text-[#9E2A3B] flex items-center justify-center shrink-0">
              <Layers size={18} strokeWidth={2} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#6B655E]">
                Total Connected
              </div>
              <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
                {totalConnected}
              </div>
            </div>
          </div>

          {/* Active Accounts */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
            <div className="w-11 h-11 rounded-full bg-[#E8F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} strokeWidth={2} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#6B655E]">
                Active Accounts
              </div>
              <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
                {activeAccountsCount}
              </div>
            </div>
          </div>

          {/* Expired Tokens */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
            <div className="w-11 h-11 rounded-full bg-[#FDEEEF] text-[#B91C1C] flex items-center justify-center shrink-0">
              <AlertTriangle size={18} strokeWidth={2} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#6B655E]">
                Expired Tokens
              </div>
              <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
                {expiredTokensCount}
              </div>
            </div>
          </div>

          {/* Failed Accounts */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
            <div className="w-11 h-11 rounded-full bg-[#FDEEEF] text-[#DC2626] flex items-center justify-center shrink-0">
              <XCircle size={18} strokeWidth={2} />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#6B655E]">
                Failed Accounts
              </div>
              <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
                {failedAccountsCount}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Platform Overview */}
      <div className="space-y-2.5">
        <h2 className="text-[13px] font-extrabold text-[#590907] tracking-tight">
          Platform Overview
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {PLATFORM_OVERVIEW_CARDS.map((card) => {
            const isEnabled = enabledPlatforms[card.id];
            const displayCount = accounts.filter(
              (a) => a.platformId === card.id
            ).length;

            return (
              <div
                key={card.id}
                className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SocialIconBadge id={card.id} size="md" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#220709] leading-snug truncate">
                      {card.label}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleTogglePlatformEnabled(card.id, card.label)
                      }
                      className={`mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                        isEnabled
                          ? "bg-[#DCF5E6] text-[#15803D] hover:bg-[#CBEED9]"
                          : "bg-[#F3ECE2] text-[#7D746B] hover:bg-[#E7DDD0]"
                      }`}
                    >
                      {isEnabled ? "Enabled" : "Paused"}
                    </button>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-lg font-black text-[#4B0807] leading-none">
                    {displayCount}
                  </div>
                  <div className="text-[11px] text-[#7D746B] mt-1">
                    Accounts
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Connected Social Accounts Panel */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl p-4 shadow-2xs space-y-3.5">
        {/* Top Action Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-[#590907]" />
            <h2 className="text-[15px] font-extrabold text-[#590907]">
              Connected Social Accounts
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={refreshingAccounts}
              onClick={() => void handleManualRefreshAccounts()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF4EB] disabled:opacity-60 text-[#220709] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw
                size={13}
                className={`text-[#590907] ${refreshingAccounts ? "animate-spin" : ""}`}
              />
              <span>{refreshingAccounts ? "Refreshing..." : "Refresh"}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF4EB] text-[#220709] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <Download size={13} className="text-[#590907]" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Account (Manual)</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div
          ref={filterBarRef}
          className="flex flex-wrap items-center gap-2.5"
        >
          <div className="relative flex-1 min-w-[210px]">
            <Search
              size={14}
              className="text-[#8E857D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by startup, account handle or s..."
              aria-label="Search social accounts"
              className="w-full rounded-xl border border-[#E5D7C4] bg-white pl-9 pr-3 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
            />
          </div>

          <FilterDropdown
            id="startup"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={startupFilter}
            options={startupOptions}
            onChange={(val) => {
              setStartupFilter(val);
              setCurrentPage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter by startup"
          />

          <FilterDropdown
            id="platform"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={platformFilter}
            options={platformOptions}
            onChange={(val) => {
              setPlatformFilter(val);
              setCurrentPage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter by platform"
          />

          <FilterDropdown
            id="health"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={healthFilter}
            options={healthOptions}
            onChange={(val) => {
              setHealthFilter(val);
              setCurrentPage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter by token health"
          />

          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-xs font-bold text-[#220709] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Filter size={13} className="text-[#590907]" />
            <span>Clear Filters</span>
          </button>
        </div>

        {/* Table */}
        <div
          ref={actionMenuRef}
          className="border border-[#F1E6D8] rounded-2xl overflow-x-auto"
        >
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-[#FDF4F2] border-b border-[#F3E5DE] text-[11px] font-bold text-[#590907]">
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">Startup</th>
                <th className="py-3 px-3 whitespace-nowrap">Platform</th>
                <th className="py-3 px-3 whitespace-nowrap">Account Handle</th>
                <th className="py-3 px-3 whitespace-nowrap">Token Health</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">
                  Followers
                </th>
                <th className="py-3 px-3 text-center whitespace-nowrap">
                  Published
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Last Sync</th>
                <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F6EEE4] text-xs bg-white">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-7 text-center text-xs font-medium text-[#7D746B]"
                  >
                    No connected social accounts match the current filters.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((acc, idx) => {
                  const [dateLine, timeLine] = formatLastSyncLines(
                    acc.lastSync
                  );
                  const menuOpen = openRowMenuId === acc.id;
                  const flipMenuUp =
                    idx >= paginatedRows.length - 2 && paginatedRows.length > 2;

                  return (
                    <tr
                      key={acc.id}
                      className="hover:bg-[#FCF9F4] transition-colors"
                    >
                      {/* Startup Avatar + Name + Code */}
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${acc.avatarBg}`}
                          >
                            {acc.startup.charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-[#220709] leading-snug">
                              {acc.startup}
                            </div>
                            <div className="text-[10px] text-[#8E857D] mt-0.5">
                              {acc.startupId}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Platform */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 font-semibold text-[#220709]">
                          <SocialIconBadge id={acc.platformId} size="sm" />
                          <span>{acc.platformLabel}</span>
                        </div>
                      </td>

                      {/* Account Handle */}
                      <td className="py-3.5 px-3 font-medium text-[#220709] whitespace-nowrap">
                        {acc.accountHandle}
                      </td>

                      {/* Token Health */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <TokenHealthPill status={acc.status} />
                      </td>

                      {/* Followers */}
                      <td className="py-3.5 px-3 text-center font-bold text-[#220709] whitespace-nowrap">
                        {acc.followers.toLocaleString()}
                      </td>

                      {/* Published */}
                      <td className="py-3.5 px-3 text-center font-bold text-[#220709] whitespace-nowrap">
                        {acc.published}
                      </td>

                      {/* Last Sync */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {acc.syncFailed ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#DC2626]">
                            <AlertTriangle size={12} />
                            <span>Sync Failed</span>
                          </span>
                        ) : (
                          <div className="text-[11px] text-[#6B655E] leading-tight">
                            <div>{dateLine}</div>
                            {timeLine && <div>{timeLine}</div>}
                          </div>
                        )}
                      </td>

                      {/* Actions: View + Overflow Menu */}
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5 relative">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              setViewingAccountId(acc.id);
                            }}
                            className="px-3 py-1 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-[11px] font-bold text-[#220709] transition-colors cursor-pointer"
                          >
                            View
                          </button>

                          <button
                            type="button"
                            aria-label={`More actions for ${acc.accountHandle}`}
                            onClick={() =>
                              setOpenRowMenuId((prev) =>
                                prev === acc.id ? null : acc.id
                              )
                            }
                            className="w-7 h-7 rounded-lg text-[#7D746B] hover:text-[#220709] hover:bg-[#F5ECE0] inline-flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <MoreVertical size={14} />
                          </button>

                          {menuOpen && (
                            <div
                              className={`absolute right-0 z-30 w-44 rounded-xl bg-white border border-[#E5D7C4] shadow-lg py-1 text-left ${
                                flipMenuUp
                                  ? "bottom-[calc(100%+4px)]"
                                  : "top-[calc(100%+4px)]"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenRowMenuId(null);
                                  setViewingAccountId(acc.id);
                                }}
                                className="w-full px-3.5 py-2 text-xs font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
                              >
                                View details
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRefreshAccount(acc)}
                                className="w-full px-3.5 py-2 text-xs font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
                              >
                                Refresh account
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDisconnectAccount(acc)}
                                className="w-full px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] text-left cursor-pointer"
                              >
                                Disconnect account
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Count & Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-[#6B655E]">
            Showing {showingFrom} – {showingTo} of {filteredAccounts.length}{" "}
            accounts
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous social accounts page"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft size={14} />
            </button>

            {visiblePageNumbers.map((pageNum) => {
              const isCurrent = pageNum === safePage;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    isCurrent
                      ? "bg-[#590907] text-white shadow-2xs"
                      : "border border-[#E5D7C4] bg-white text-[#220709] hover:bg-[#FAF4EB]"
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              type="button"
              aria-label="Next social accounts page"
              disabled={safePage >= totalPages}
              onClick={() =>
                setCurrentPage((p) => Math.min(totalPages, p + 1))
              }
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Add Account (Manual) Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-[#4B0807]">
                  Add Social Account (Manual)
                </h3>
                <p className="text-[11px] text-[#6B655E] mt-0.5">
                  Connect an organization social handle to monitor token health
                  and publishing metrics.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Add Account modal"
                onClick={() => setAddModalOpen(false)}
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddAccountSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Startup
                </label>
                <select
                  value={newStartup}
                  onChange={(e) => setNewStartup(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none"
                >
                  {startupOptions
                    .filter((opt) => opt.value !== "all")
                    .map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Platform
                  </label>
                  <select
                    value={newPlatform}
                    onChange={(e) =>
                      setNewPlatform(
                        e.target.value as AdminSocialPlatformRow["id"]
                      )
                    }
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none"
                  >
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="twitter">Twitter</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Account Handle
                  </label>
                  <input
                    type="text"
                    required
                    value={newHandle}
                    onChange={(e) => setNewHandle(e.target.value)}
                    placeholder="@brand.handle"
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Followers
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newFollowers}
                    onChange={(e) => setNewFollowers(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Published Posts
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newPublished}
                    onChange={(e) => setNewPublished(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white text-xs font-bold text-[#4B0807] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Social account details Centered Modal Card */}
      {viewingAccount && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setViewingAccountId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Social account details"
            className="w-full max-w-[560px] max-h-[90dvh] bg-white border border-[#EDE0D0] rounded-3xl shadow-2xl p-6 sm:p-7 flex flex-col gap-5 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-black text-[#220709] tracking-tight">
                Social account details
              </h2>
              <button
                type="button"
                aria-label="Close social account details"
                onClick={() => setViewingAccountId(null)}
                className="w-9 h-9 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] flex items-center justify-center text-[#4B0807] cursor-pointer transition-colors shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Card 1: Account Summary */}
              <div className="border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 bg-white">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <SocialIconBadge id={viewingAccount.platformId} size="lg" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#220709] leading-snug break-words">
                      {viewingAccount.accountHandle}
                    </div>
                    <div className="text-xs text-[#6B655E] mt-0.5">
                      {viewingAccount.platformLabel}
                    </div>
                    <div className="text-xs text-[#7D746B] mt-1">
                      {viewingAccount.startup} · {viewingAccount.startupId}
                    </div>
                  </div>
                </div>

                <TokenHealthPill status={viewingAccount.status} />
              </div>

              {/* Card 2: Account status */}
              <div className="border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 space-y-4 bg-white">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#590907]">
                  <Link2 size={15} />
                  <span>Account status</span>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#6B655E] font-medium">
                    Token health
                  </span>
                  <TokenHealthPill status={viewingAccount.status} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#6B655E] font-medium">Last sync</span>
                  {viewingAccount.syncFailed ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#DC2626]">
                      <AlertTriangle size={12} />
                      <span>Sync Failed</span>
                    </span>
                  ) : (
                    <span className="font-bold text-[#220709]">
                      {viewingAccount.lastSync}
                    </span>
                  )}
                </div>
              </div>

              {/* Card 3: Account activity */}
              <div className="border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 space-y-4 bg-white">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#590907]">
                  <BarChart2 size={15} />
                  <span>Account activity</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="border border-[#EDE0D0] rounded-xl px-4 py-3.5 flex items-center gap-3 bg-white">
                    <Users size={16} className="text-[#590907] shrink-0" />
                    <div>
                      <div className="text-[11px] text-[#6B655E] font-medium">
                        Followers
                      </div>
                      <div className="text-base font-black text-[#4B0807] leading-tight mt-0.5">
                        {viewingAccount.followers.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="border border-[#EDE0D0] rounded-xl px-4 py-3.5 flex items-center gap-3 bg-white">
                    <Layers size={16} className="text-[#590907] shrink-0" />
                    <div>
                      <div className="text-[11px] text-[#6B655E] font-medium">
                        Published posts
                      </div>
                      <div className="text-base font-black text-[#4B0807] leading-tight mt-0.5">
                        {viewingAccount.published}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => handleRefreshAccount(viewingAccount)}
                className="w-full py-3 px-4 rounded-xl bg-[#590907] hover:bg-[#420605] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Refresh account</span>
              </button>

              <button
                type="button"
                onClick={() => handleDisconnectAccount(viewingAccount)}
                className="w-full py-2 text-xs font-bold text-[#590907] hover:text-[#3B0605] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Disconnect account</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
