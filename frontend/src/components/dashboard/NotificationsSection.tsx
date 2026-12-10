"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Eye,
  KeyRound,
  MoreVertical,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  DashboardSectionId,
  NotificationActionIcon,
  NotificationCategory,
  NotificationIconKind,
  NotificationItem,
} from "./dashboardData";

type PillFilterKey = "all" | "unread" | NotificationCategory;
type StatusFilterKey = "all" | "unread" | "read";
type TimeFilterKey = "all" | "today" | "yesterday";

interface NotificationsSectionProps {
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onToggleNotificationRead: (id: string, unread: boolean) => void;
  onDismissNotification: (id: string) => void;
  onNavigate: (section: DashboardSectionId) => void;
  onRetryPublish?: (item: NotificationItem) => void;
  onShowToast: (msg: string) => void;
}

const ICON_BADGE_MAP: Record<
  NotificationIconKind,
  { bg: string; text: string; icon: React.ReactNode }
> = {
  "post-approved": {
    bg: "bg-[#DCF4E3]",
    text: "text-[#15803D]",
    icon: <CheckCircle2 size={16} />,
  },
  "post-scheduled": {
    bg: "bg-[#F7E9DB]",
    text: "text-[#9A5B25]",
    icon: <Calendar size={15} />,
  },
  "oauth-token": {
    bg: "bg-[#FCEFD5]",
    text: "text-[#9A6312]",
    icon: <KeyRound size={15} />,
  },
  "ai-ready": {
    bg: "bg-[#ECE5FA]",
    text: "text-[#6D28D9]",
    icon: <Sparkles size={15} />,
  },
  "publishing-completed": {
    bg: "bg-[#E3EFFC]",
    text: "text-[#2563EB]",
    icon: <Clock size={15} />,
  },
  "publishing-failed": {
    bg: "bg-[#FCE7E7]",
    text: "text-[#B91C1C]",
    icon: <AlertTriangle size={15} />,
  },
  "event-added": {
    bg: "bg-[#F7E9DB]",
    text: "text-[#9A5B25]",
    icon: <Calendar size={15} />,
  },
};

function ActionButtonIcon({ kind }: { kind?: NotificationActionIcon }) {
  switch (kind) {
    case "calendar":
      return <Calendar size={12} />;
    case "refresh":
      return <RefreshCw size={12} />;
    case "external":
      return <ExternalLink size={12} />;
    case "eye":
    default:
      return <Eye size={12} />;
  }
}

interface FilterDropdownOption<T extends string> {
  value: T;
  label: string;
}

interface FilterDropdownProps<T extends string> {
  value: T;
  options: FilterDropdownOption<T>[];
  onChange: (next: T) => void;
  ariaLabel: string;
  leadingIcon?: React.ReactNode;
}

/**
 * Custom DesiQo-styled dropdown menu replacing native OS <select> popups.
 */
function FilterDropdown<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  leadingIcon,
}: FilterDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex items-center gap-2 rounded-xl border bg-white px-3.5 py-2 text-xs font-semibold text-[#4B0807] transition-colors cursor-pointer whitespace-nowrap ${
          open
            ? "border-[#590907] shadow-2xs"
            : "border-[#DFD2C1] hover:border-[#C7B39B]"
        }`}
      >
        {leadingIcon}
        <span>{selected.label}</span>
        <ChevronDown
          size={13}
          className={`text-[#6B655E] transition-transform duration-150 ${
            open ? "rotate-180 text-[#590907]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1.5 z-40 min-w-[144px] bg-[#FAF4EB] border border-[#E2D3BE] rounded-xl shadow-[0_12px_28px_rgba(89,9,7,0.14)] p-1.5 space-y-0.5"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#590907] text-[#FAF4EB] font-bold"
                    : "text-[#4B0807] font-medium hover:bg-[#EFE4D6]"
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check size={12} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Renders the Customer Portal Notifications center with summary KPI cards,
 * category/status pills, search & time filters, Today/Yesterday grouping,
 * row action buttons, and contextual item menus.
 */
export function NotificationsSection({
  notifications,
  onMarkAllRead,
  onToggleNotificationRead,
  onDismissNotification,
  onNavigate,
  onRetryPublish,
  onShowToast,
}: NotificationsSectionProps) {
  const [activePill, setActivePill] = useState<PillFilterKey>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey>("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilterKey>("all");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenuId(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

  const counts = useMemo(() => {
    let unread = 0;
    let approvals = 0;
    let oauth = 0;
    let eventsAi = 0;

    for (const item of notifications) {
      if (item.unread) unread += 1;
      if (item.category === "approvals") approvals += 1;
      else if (item.category === "oauth") oauth += 1;
      else if (item.category === "events-ai") eventsAi += 1;
    }

    return {
      total: notifications.length,
      unread,
      approvals,
      oauth,
      eventsAi,
    };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return notifications.filter((item) => {
      if (activePill === "unread" && !item.unread) return false;
      if (
        activePill !== "all" &&
        activePill !== "unread" &&
        item.category !== activePill
      ) {
        return false;
      }

      if (statusFilter === "unread" && !item.unread) return false;
      if (statusFilter === "read" && item.unread) return false;

      const resolvedGroup = item.group ?? "today";
      if (timeFilter !== "all" && resolvedGroup !== timeFilter) return false;

      if (query) {
        const haystack =
          `${item.title} ${item.detail} ${item.actionLabel ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [notifications, activePill, statusFilter, timeFilter, searchQuery]);

  const todayItems = useMemo(
    () =>
      filteredNotifications.filter(
        (item) => (item.group ?? "today") === "today"
      ),
    [filteredNotifications]
  );

  const yesterdayItems = useMemo(
    () =>
      filteredNotifications.filter((item) => item.group === "yesterday"),
    [filteredNotifications]
  );

  const handleRowAction = (item: NotificationItem) => {
    setOpenMenuId(null);
    if (item.unread) {
      onToggleNotificationRead(item.id, false);
    }

    if (item.actionLabel === "Retry") {
      if (onRetryPublish) {
        onRetryPublish(item);
      } else {
        onNavigate("post-scheduling");
      }
      return;
    }

    onNavigate(item.targetSection);
  };

  const renderGroupCard = (
    heading: string,
    items: NotificationItem[]
  ) => {
    if (items.length === 0) return null;

    return (
      <section
        aria-label={heading}
        className="bg-white border border-[#E7D8C7] rounded-2xl shadow-2xs overflow-visible"
      >
        <div className="bg-[#EFE1D2] border-b border-[#E7D8C7] px-5 py-2.5 rounded-t-2xl">
          <h2 className="text-xs font-bold text-[#4B0807]">
            {heading} ({items.length})
          </h2>
        </div>

        <div className="divide-y divide-[#F1E6D8]">
          {items.map((item) => {
            const badge =
              ICON_BADGE_MAP[item.iconKind ?? "post-approved"] ??
              ICON_BADGE_MAP["post-approved"];
            const isMenuOpen = openMenuId === item.id;

            return (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-[#FCF9F5] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {item.unread && (
                    <span
                      className="w-2 h-2 rounded-full bg-[#7A1210] shrink-0"
                      aria-label="Unread notification"
                    />
                  )}

                  <div
                    className={`w-9 h-9 rounded-full ${badge.bg} ${badge.text} flex items-center justify-center shrink-0`}
                  >
                    {badge.icon}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#4B0807] leading-snug">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#6B655E] mt-0.5 truncate">
                      {item.detail}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 ml-auto">
                  <span className="text-[11px] font-medium text-[#7A7269] whitespace-nowrap">
                    {item.time}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleRowAction(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#590907]/45 hover:bg-[#FAF1E4] text-[#4B0807] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ActionButtonIcon kind={item.actionIcon} />
                    <span>{item.actionLabel ?? "View Details"}</span>
                  </button>

                  <div
                    ref={isMenuOpen ? menuContainerRef : undefined}
                    className="relative"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      aria-label={`More actions for ${item.title}`}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      className="p-1.5 rounded-lg text-[#7A7269] hover:text-[#4B0807] hover:bg-[#F5ECE0] transition-colors cursor-pointer"
                    >
                      <MoreVertical size={14} />
                    </button>

                    {isMenuOpen && (
                      <div
                        role="menu"
                        aria-label="Notification actions"
                        className="absolute right-0 top-full mt-1 z-30 w-44 bg-[#FAF4EB] border border-[#E2D3BE] rounded-xl shadow-[0_12px_28px_rgba(89,9,7,0.14)] py-1 text-xs"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onToggleNotificationRead(item.id, !item.unread);
                            setOpenMenuId(null);
                            onShowToast(
                              item.unread
                                ? `Marked "${item.title}" as read.`
                                : `Marked "${item.title}" as unread.`
                            );
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-[#EFE4D6]/80 text-[#4B0807] font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          <Check size={13} />
                          <span>
                            {item.unread ? "Mark as Read" : "Mark as Unread"}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleRowAction(item)}
                          className="w-full text-left px-3.5 py-2 hover:bg-[#EFE4D6]/80 text-[#4B0807] font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          <ActionButtonIcon kind={item.actionIcon} />
                          <span>{item.actionLabel ?? "View Details"}</span>
                        </button>
                        <div className="my-1 border-t border-[#E5D7C4]" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onDismissNotification(item.id);
                            setOpenMenuId(null);
                            onShowToast("Notification dismissed.");
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-[#EFE4D6]/80 text-[#B91C1C] font-semibold flex items-center gap-2 cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Dismiss</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div>
        <h1 className="text-xl sm:text-[22px] font-black text-[#4B0807] tracking-tight">
          Notifications
        </h1>
        <p className="text-xs text-[#6B655E] mt-0.5">
          Stay updated on approvals, publishing, account alerts and key
          activities.
        </p>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-full bg-[#F5E3DF] text-[#590907] flex items-center justify-center shrink-0">
            <Bell size={18} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#590907]">
              All Notifications
            </p>
            <p className="text-2xl font-black text-[#4B0807] leading-tight mt-0.5">
              {counts.total}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-full bg-[#DCF4E3] text-[#15803D] flex items-center justify-center shrink-0">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#15703A]">
              Approvals &amp; Publishing
            </p>
            <p className="text-2xl font-black text-[#14532D] leading-tight mt-0.5">
              {counts.approvals}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-full bg-[#FCEFD5] text-[#9A6312] flex items-center justify-center shrink-0">
            <KeyRound size={18} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#9A6312]">
              OAuth &amp; Tokens
            </p>
            <p className="text-2xl font-black text-[#713F12] leading-tight mt-0.5">
              {counts.oauth}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-full bg-[#ECE5FA] text-[#5B3BA8] flex items-center justify-center shrink-0">
            <Calendar size={18} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#5B3BA8]">
              Events &amp; AI
            </p>
            <p className="text-2xl font-black text-[#3B2378] leading-tight mt-0.5">
              {counts.eventsAi}
            </p>
          </div>
        </div>
      </div>

      {/* Category & Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setActivePill("all")}
          className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
            activePill === "all"
              ? "bg-[#590907] border-[#590907] text-[#FAF4EB]"
              : "bg-white border-[#DFC9B5] text-[#4B0807] hover:bg-[#FAF1E4]"
          }`}
        >
          All ({counts.total})
        </button>

        <button
          type="button"
          onClick={() => setActivePill("unread")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
            activePill === "unread"
              ? "bg-[#590907] border-[#590907] text-[#FAF4EB]"
              : "bg-white border-[#DFC9B5] text-[#4B0807] hover:bg-[#FAF1E4]"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              activePill === "unread" ? "bg-[#FAF4EB]" : "bg-[#8B1A18]"
            }`}
          />
          <span>Unread ({counts.unread})</span>
        </button>

        <button
          type="button"
          onClick={() => setActivePill("approvals")}
          className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
            activePill === "approvals"
              ? "bg-[#590907] border-[#590907] text-[#FAF4EB]"
              : "bg-white border-[#DFC9B5] text-[#4B0807] hover:bg-[#FAF1E4]"
          }`}
        >
          Approvals &amp; Publishing ({counts.approvals})
        </button>

        <button
          type="button"
          onClick={() => setActivePill("oauth")}
          className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
            activePill === "oauth"
              ? "bg-[#590907] border-[#590907] text-[#FAF4EB]"
              : "bg-white border-[#DFC9B5] text-[#4B0807] hover:bg-[#FAF1E4]"
          }`}
        >
          OAuth &amp; Tokens ({counts.oauth})
        </button>

        <button
          type="button"
          onClick={() => setActivePill("events-ai")}
          className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
            activePill === "events-ai"
              ? "bg-[#590907] border-[#590907] text-[#FAF4EB]"
              : "bg-white border-[#DFC9B5] text-[#4B0807] hover:bg-[#FAF1E4]"
          }`}
        >
          Events &amp; AI ({counts.eventsAi})
        </button>
      </div>

      {/* Search, Status/Time Selects & Mark All as Read */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E857D] pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notifications..."
            aria-label="Search notifications"
            className="w-full rounded-xl border border-[#DFD2C1] bg-white pl-9 pr-3.5 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
          />
        </div>

        <FilterDropdown<StatusFilterKey>
          value={statusFilter}
          onChange={setStatusFilter}
          ariaLabel="Filter notifications by status"
          options={[
            { value: "all", label: "All Status" },
            { value: "unread", label: "Unread" },
            { value: "read", label: "Read" },
          ]}
        />

        <FilterDropdown<TimeFilterKey>
          value={timeFilter}
          onChange={setTimeFilter}
          ariaLabel="Filter notifications by time"
          leadingIcon={<Calendar size={13} className="text-[#4B0807] shrink-0" />}
          options={[
            { value: "all", label: "All Time" },
            { value: "today", label: "Today" },
            { value: "yesterday", label: "Yesterday" },
          ]}
        />

        <button
          type="button"
          onClick={onMarkAllRead}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#590907]/45 hover:bg-[#FAF1E4] text-[#4B0807] text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0"
        >
          <Check size={13} strokeWidth={2.5} />
          <span>Mark All as Read</span>
        </button>
      </div>

      {/* Grouped Notifications Lists */}
      {todayItems.length === 0 && yesterdayItems.length === 0 ? (
        <div className="bg-white border border-[#E7D8C7] rounded-2xl p-8 text-center shadow-2xs">
          <p className="text-sm font-bold text-[#4B0807]">
            No notifications match your filters
          </p>
          <p className="text-xs text-[#7A7269] mt-1">
            Try clearing your search or switching back to All notifications.
          </p>
          <button
            type="button"
            onClick={() => {
              setActivePill("all");
              setStatusFilter("all");
              setTimeFilter("all");
              setSearchQuery("");
            }}
            className="mt-3 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {renderGroupCard("Today", todayItems)}
          {renderGroupCard("Yesterday", yesterdayItems)}
        </div>
      )}
    </div>
  );
}
