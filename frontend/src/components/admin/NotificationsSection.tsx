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
  RefreshCw,
  Search,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import {
  AdminNotificationItem,
  AdminNotificationVariant,
  AdminStartupItem,
} from "./adminData";

type TimeFilterOption = "last30" | "last7" | "today" | "all";

interface NotificationsSectionProps {
  notifications: AdminNotificationItem[];
  startups: AdminStartupItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onNavigateSection: (
    section:
      | "all-startups"
      | "social-management"
      | "content-campaigns"
      | "analytics"
  ) => void;
  onViewStartup: (startup: AdminStartupItem) => void;
  onShowToast: (msg: string) => void;
}

const TIME_FILTER_OPTIONS: Array<{ value: TimeFilterOption; label: string }> = [
  { value: "last30", label: "Last 30 Days" },
  { value: "last7", label: "Last 7 Days" },
  { value: "today", label: "Today" },
  { value: "all", label: "All Time" },
];

const VARIANT_STYLES: Record<
  AdminNotificationVariant,
  { bg: string; text: string; badgeLabel: string }
> = {
  danger: {
    bg: "bg-[#FDEEEF]",
    text: "text-[#DC2626]",
    badgeLabel: "Critical Alert",
  },
  warning: {
    bg: "bg-[#FEF4D6]",
    text: "text-[#D97706]",
    badgeLabel: "Token Warning",
  },
  info: {
    bg: "bg-[#EBF2FE]",
    text: "text-[#2563EB]",
    badgeLabel: "Startup Onboarding",
  },
  sync: {
    bg: "bg-[#EBF2FE]",
    text: "text-[#2563EB]",
    badgeLabel: "System Sync",
  },
  clock: {
    bg: "bg-[#FEF4D6]",
    text: "text-[#D97706]",
    badgeLabel: "Queue Delay",
  },
};

function NotificationVariantIcon({
  variant,
}: {
  variant: AdminNotificationVariant;
}) {
  const style = VARIANT_STYLES[variant];
  return (
    <div
      className={`w-11 h-11 rounded-full ${style.bg} ${style.text} flex items-center justify-center shrink-0`}
    >
      {variant === "danger" && <AlertTriangle size={18} strokeWidth={2} />}
      {variant === "warning" && <Zap size={18} strokeWidth={2} />}
      {variant === "info" && <UserPlus size={18} strokeWidth={2} />}
      {variant === "sync" && <RefreshCw size={18} strokeWidth={2} />}
      {variant === "clock" && <Clock size={18} strokeWidth={2} />}
    </div>
  );
}

/**
 * Renders the Admin Portal Notifications center with search, time range filter,
 * unread filter pill, Mark All as Read action, and interactive alert cards.
 */
export function NotificationsSection({
  notifications,
  startups,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigateSection,
  onViewStartup,
  onShowToast,
}: NotificationsSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilterOption>("last30");
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedNotif, setSelectedNotif] =
    useState<AdminNotificationItem | null>(null);

  const timeDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (
        timeDropdownRef.current &&
        !timeDropdownRef.current.contains(e.target as Node)
      ) {
        setTimeMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTimeMenuOpen(false);
        setSelectedNotif(null);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const activeTimeLabel =
    TIME_FILTER_OPTIONS.find((opt) => opt.value === timeFilter)?.label ??
    "Last 30 Days";

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((item) => {
      if (unreadOnly && !item.unread) return false;
      if (timeFilter === "today" && item.dateGroup !== "today") return false;
      if (
        timeFilter === "last7" &&
        item.dateGroup !== "today" &&
        item.dateGroup !== "last7"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.startup.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
      );
    });
  }, [notifications, searchQuery, timeFilter, unreadOnly]);

  const handleNotificationAction = (
    e: React.MouseEvent,
    item: AdminNotificationItem
  ) => {
    e.stopPropagation();
    onMarkNotificationRead(item.id);

    if (item.actionTarget === "social-management") {
      onNavigateSection("social-management");
      onShowToast(`Opened Social Media Management for ${item.startup}.`);
      return;
    }

    if (item.actionTarget === "content-campaigns") {
      onNavigateSection("content-campaigns");
      onShowToast(`Opened Publishing Queue for ${item.startup}.`);
      return;
    }

    if (item.actionTarget === "all-startups") {
      const matched = startups.find(
        (s) => s.company.toLowerCase() === item.startup.toLowerCase()
      );
      if (matched) {
        onNavigateSection("all-startups");
        onViewStartup(matched);
      } else {
        onNavigateSection("all-startups");
      }
      return;
    }

    setSelectedNotif(item);
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3.5">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[26px] font-black text-[#220709] tracking-tight leading-tight">
            Notifications
          </h1>
          <p className="text-xs sm:text-[13px] text-[#7D746B] mt-1">
            Stay updated on important activities, alerts and system updates
            across all startups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setUnreadOnly((prev) => !prev)}
            aria-pressed={unreadOnly}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold shadow-2xs transition-colors cursor-pointer whitespace-nowrap ${
              unreadOnly
                ? "bg-[#FAF2E7] border-[#590907] text-[#590907]"
                : "bg-white border-[#E5D7C4] hover:bg-[#FAF4EB] text-[#220709]"
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Bell size={14} className="text-[#220709]" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
              )}
            </span>
            <span>{unreadCount} Unread</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onMarkAllNotificationsRead();
              setUnreadOnly(false);
              onShowToast("All admin notifications marked as read.");
            }}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-55 disabled:cursor-default"
          >
            <CheckCircle2 size={14} />
            <span>Mark All as Read</span>
          </button>
        </div>
      </div>

      {/* Search & Time Range Filter Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1 min-w-0 bg-white border border-[#EDE0D0] rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xs focus-within:border-[#C7B39B]">
          <Search size={15} className="text-[#590907] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notifications..."
            aria-label="Search notifications"
            className="w-full bg-transparent outline-none text-xs sm:text-[13px] text-[#220709] placeholder:text-[#8E857D]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="text-[#8E857D] hover:text-[#220709] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div ref={timeDropdownRef} className="relative shrink-0">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={timeMenuOpen}
            aria-label="Filter notifications by timeframe"
            onClick={() => setTimeMenuOpen((prev) => !prev)}
            className="w-full sm:w-auto min-w-[162px] bg-white border border-[#EDE0D0] hover:border-[#D9C7B1] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-semibold text-[#220709] shadow-2xs transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Calendar size={14} className="text-[#220709] shrink-0" />
              <span>{activeTimeLabel}</span>
            </span>
            <ChevronDown
              size={14}
              className={`text-[#6B655E] transition-transform ${
                timeMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {timeMenuOpen && (
            <ul
              role="listbox"
              aria-label="Notification timeframe options"
              className="absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] z-30 w-full sm:w-44 rounded-2xl bg-white border border-[#E5D7C4] shadow-lg py-1.5"
            >
              {TIME_FILTER_OPTIONS.map((opt) => {
                const selected = timeFilter === opt.value;
                return (
                  <li key={opt.value} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => {
                        setTimeFilter(opt.value);
                        setTimeMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between cursor-pointer ${
                        selected
                          ? "bg-[#FAF3EA] text-[#590907] font-bold"
                          : "text-[#220709] hover:bg-[#FCF8F2]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check size={12} className="text-[#590907]" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="bg-white border border-[#EDE0D0] rounded-2xl p-8 text-center shadow-2xs space-y-2">
            <Bell size={22} className="mx-auto text-[#8A7E73]" />
            <p className="text-xs font-bold text-[#4B0807]">
              {unreadOnly ? "No unread notifications" : "No notifications found"}
            </p>
            <p className="text-[11px] text-[#7A7269]">
              Try adjusting your search keyword or date range filter.
            </p>
          </div>
        ) : (
          filteredNotifications.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                if (item.unread) onMarkNotificationRead(item.id);
              }}
              className={`bg-white border rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-2xs transition-colors cursor-pointer ${
                item.unread
                  ? "border-[#E9DAC6] hover:border-[#D9C4AA]"
                  : "border-[#EDE0D0] hover:border-[#DFCFC0] opacity-90"
              }`}
            >
              {/* Left: Circular Badge + Title + Startup/Detail */}
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                <NotificationVariantIcon variant={item.variant} />

                <div className="min-w-0 flex-1">
                  <h2 className="text-[13.5px] sm:text-sm font-bold text-[#220709] leading-snug">
                    {item.title}
                  </h2>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 text-xs mt-0.5 min-w-0">
                    <span className="font-semibold text-[#220709] shrink-0">
                      {item.startup}
                    </span>
                    <span className="text-[#8E857D] shrink-0">•</span>
                    <span
                      title={item.detail}
                      className="text-[#7D746B] truncate min-w-0"
                    >
                      {item.detail}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Timestamp + Optional Outlined Action Button */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-3 sm:gap-5 shrink-0 pl-14 sm:pl-0">
                <span className="text-xs text-[#7D746B] whitespace-nowrap">
                  {item.time}
                </span>

                {item.actionLabel && (
                  <button
                    type="button"
                    onClick={(e) => handleNotificationAction(e, item)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF4EB] text-xs font-bold text-[#4B0807] whitespace-nowrap shadow-2xs transition-colors cursor-pointer"
                  >
                    <span>{item.actionLabel}</span>
                    <ExternalLink size={12} />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Alert Details Modal (for "View Details") */}
      {selectedNotif && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setSelectedNotif(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Notification alert details"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#EDE0D0] rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <NotificationVariantIcon variant={selectedNotif.variant} />
                <div className="min-w-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      VARIANT_STYLES[selectedNotif.variant].bg
                    } ${VARIANT_STYLES[selectedNotif.variant].text}`}
                  >
                    {VARIANT_STYLES[selectedNotif.variant].badgeLabel}
                  </span>
                  <h3 className="text-base font-black text-[#220709] mt-1">
                    {selectedNotif.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close notification details"
                onClick={() => setSelectedNotif(null)}
                className="w-8 h-8 rounded-xl border border-[#E5D7C4] flex items-center justify-center text-[#4B0807] hover:bg-[#FAF4EB] cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="border border-[#EDE0D0] rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#6B655E]">Startup</span>
                <span className="font-bold text-[#220709]">
                  {selectedNotif.startup}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#6B655E]">Detected</span>
                <span className="font-semibold text-[#220709]">
                  {selectedNotif.time}
                </span>
              </div>
              <div className="pt-2 border-t border-[#F4ECE1]">
                <p className="text-[11px] font-bold text-[#590907] mb-1">
                  Alert Summary
                </p>
                <p className="text-xs text-[#4A433D] leading-relaxed">
                  {selectedNotif.detail}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="px-4 py-2 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-xs font-bold text-[#4B0807] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedNotif(null);
                  onNavigateSection("social-management");
                }}
                className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                Reconnect Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
