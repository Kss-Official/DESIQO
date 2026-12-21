"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  AlertCircle,
  Bookmark,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  RotateCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { PlatformId, SocialIconBadge } from "./SocialIconBadge";
import {
  DashboardSectionId,
  PostItem,
  SocialChannelItem,
} from "./dashboardData";

interface PostSchedulingSectionProps {
  posts: PostItem[];
  channels?: SocialChannelItem[];
  isDemo?: boolean;
  onUpdatePostStatus: (postId: string, nextStatus: PostItem["status"]) => void;
  onPublishPost?: (postId: string) => Promise<void> | void;
  onCreatePost: (post: PostItem) => Promise<boolean | void> | boolean | void;
  onDeletePost?: (postId: string) => void;
  onReschedulePost?: (
    postId: string,
    scheduledFor: string,
    timezone?: string,
    scheduledAt?: string
  ) => Promise<boolean | void> | boolean | void;
  onNavigate: (section: DashboardSectionId) => void;
  onShowToast: (msg: string) => void;
}

interface PublishJobItem {
  id: string;
  postId: string;
  postTitle: string;
  platform: PlatformId;
  triggerSource: string;
  status: "pending" | "running" | "succeeded" | "failed";
  externalPostId?: string | null;
  externalPostUrl?: string | null;
  httpStatus?: number | null;
  latencyMs: number;
  errorMessage?: string | null;
  createdAt?: string | null;
}

type QueueStatus = "Scheduled" | "Rescheduled" | "Published" | "Failed";
type PublishMode = "once" | "custom";

interface QueueRowItem {
  id: string;
  sourcePostId?: string;
  title: string;
  version: string;
  image: string;
  platforms: PlatformId[];
  scheduledText: string;
  status: QueueStatus;
  dateBucket: "nov_dec_2026" | "jan_2027" | "all";
  errorMessage?: string;
  externalPostUrl?: string | null;
}

const DEFAULT_ACCOUNT_HANDLES: Record<PlatformId, { label: string; handle: string }> = {
  instagram: { label: "Instagram", handle: "Not connected" },
  facebook: { label: "Facebook", handle: "Not connected" },
  linkedin: { label: "LinkedIn", handle: "Not connected" },
  twitter: { label: "X (Twitter)", handle: "Not connected" },
};

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "Europe/London",
  "Asia/Dubai",
];

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function getTodayIsoAndLabel(): { iso: string; label: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const iso = `${y}-${m}-${d}`;
  return { iso, label: formatIsoDateLabel(iso) };
}

function formatIsoDateLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return "Today";
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAY_SHORT[dt.getDay()]}, ${MONTH_SHORT[dt.getMonth()]} ${String(d).padStart(2, "0")}, ${y}`;
}

function parseSlotToIsoAndTime(slotText: string): {
  iso: string;
  time: string;
} {
  const normalized = slotText.replace(/·/g, ",").trim();
  const match = normalized.match(
    /([A-Za-z]{3})\s+(\d{1,2}),\s*(\d{4})(?:,\s*(.+))?$/
  );
  if (match) {
    const mIdx = MONTH_SHORT.findIndex(
      (m) => m.toLowerCase() === match[1].toLowerCase()
    );
    const monthNum = mIdx >= 0 ? mIdx + 1 : 11;
    const dayNum = Number(match[2]) || 29;
    const yearNum = Number(match[3]) || 2026;
    return {
      iso: `${yearNum}-${String(monthNum).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`,
      time: (match[4] || "09:00 AM").trim(),
    };
  }
  return { iso: getTodayIsoAndLabel().iso, time: "09:00 AM" };
}

function to24HourTime(timeLabel: string): string {
  const trimmed = (timeLabel || "").trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return "09:00";
  let hours = Number(m[1]);
  const minutes = m[2];
  const meridiem = m[3].toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function to12HourTime(time24: string): string {
  const m = (time24 || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return "09:00 AM";
  const rawHour = Number(m[1]);
  const minutes = m[2];
  const meridiem = rawHour >= 12 ? "PM" : "AM";
  const h12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
  return `${String(h12).padStart(2, "0")}:${minutes} ${meridiem}`;
}

function DatePickerField({
  valueIso,
  onChangeIso,
  ariaLabel,
}: {
  valueIso: string;
  onChangeIso: (nextIso: string) => void;
  ariaLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const todayIso = useMemo(() => getTodayIsoAndLabel().iso, []);

  const parsedParts = useMemo(() => {
    const [y, m, d] = valueIso.split("-").map(Number);
    if (y && m && d) return { year: y, monthIndex: m - 1 };
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  }, [valueIso]);

  const [viewYear, setViewYear] = useState(parsedParts.year);
  const [viewMonthIndex, setViewMonthIndex] = useState(parsedParts.monthIndex);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const firstWeekday = new Date(viewYear, viewMonthIndex, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonthIndex + 1, 0).getDate();

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonthIndex + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonthIndex(next.getMonth());
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!open) {
            setViewYear(parsedParts.year);
            setViewMonthIndex(parsedParts.monthIndex);
          }
          setOpen((prev) => !prev);
        }}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] hover:border-[#590907]/60 focus:border-[#590907] outline-none cursor-pointer transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar size={13} className="text-[#6B655E] shrink-0" />
          <span className="truncate font-medium">
            {formatIsoDateLabel(valueIso)}
          </span>
        </span>
        <ChevronDown
          size={13}
          className={`text-[#6B655E] shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${ariaLabel} calendar`}
          className="absolute left-0 top-full mt-2 z-40 w-72 rounded-2xl border border-[#DFD2C1] bg-[#FCF8F5] p-3.5 shadow-xl space-y-3"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="w-7 h-7 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF1E4] flex items-center justify-center text-[#4B0807] cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-extrabold text-[#4B0807]">
              {MONTH_FULL[viewMonthIndex]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="w-7 h-7 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF1E4] flex items-center justify-center text-[#4B0807] cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[#7A7269]">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span key={d} className="py-1">
                {d}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <span key={`blank-${idx}`} className="h-8" />
            ))}
            {Array.from({ length: daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const cellIso = `${viewYear}-${String(viewMonthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const isSelected = cellIso === valueIso;
              const isToday = cellIso === todayIso;
              return (
                <button
                  key={cellIso}
                  type="button"
                  onClick={() => {
                    onChangeIso(cellIso);
                    setOpen(false);
                  }}
                  aria-label={formatIsoDateLabel(cellIso)}
                  aria-pressed={isSelected}
                  className={`h-8 rounded-lg text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#590907] text-[#FAF4EB] font-bold shadow-2xs"
                      : isToday
                        ? "bg-[#F3E3D3] text-[#4B0807] font-bold ring-1 ring-[#590907]/40 hover:bg-[#EADBCC]"
                        : "text-[#220709] hover:bg-[#FAF1E4]"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#EFE4D6] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onChangeIso(todayIso);
                setOpen(false);
              }}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#590907] hover:bg-[#FAF1E4] cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#6B655E] hover:bg-[#EFE4D6] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function QueuePlatformPill({ id }: { id: PlatformId }) {
  return (
    <span className="inline-flex items-center justify-center rounded-md overflow-hidden shrink-0">
      <SocialIconBadge id={id} size="sm" />
    </span>
  );
}

/**
 * Renders the Post Scheduling workspace with the 3-step publishing configurator
 * and interactive Publishing Queue & Status table.
 */
export function PostSchedulingSection({
  posts,
  channels = [],
  onUpdatePostStatus,
  onPublishPost,
  onCreatePost,
  onReschedulePost,
  onNavigate,
  onShowToast,
}: PostSchedulingSectionProps) {
  const selectablePosts = useMemo(() => {
    const rank: Record<PostItem["status"], number> = {
      approved: 0,
      pending: 1,
      draft: 2,
      scheduled: 3,
      failed: 4,
      published: 5,
    };
    return [...posts]
      .filter((p) => p.status !== "published")
      .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9))
      .map((p) => ({
        id: p.id,
        title: p.title,
        status: p.status.charAt(0).toUpperCase() + p.status.slice(1),
      }));
  }, [posts]);

  const [selectedPostId, setSelectedPostId] = useState("");
  const [postDropdownOpen, setPostDropdownOpen] = useState(false);
  const schedulingRef = useRef<HTMLDivElement>(null);
  const todayDefault = useMemo(() => getTodayIsoAndLabel(), []);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (schedulingRef.current && !schedulingRef.current.contains(e.target as Node)) {
        setPostDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPostDropdownOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const [postVersion, setPostVersion] = useState("V2 (Latest)");
  const [manualAccounts, setManualAccounts] = useState<PlatformId[] | null>(null);
  const connectedAccountIds = useMemo(
    () => channels.filter((c) => c.connected).map((c) => c.id),
    [channels]
  );
  const selectedAccounts = manualAccounts ?? connectedAccountIds;

  const [publishMode, setPublishMode] = useState<PublishMode>("once");
  const [publishingDateIso, setPublishingDateIso] = useState(todayDefault.iso);
  const publishingDate = useMemo(
    () => formatIsoDateLabel(publishingDateIso),
    [publishingDateIso]
  );
  const [publishingTime, setPublishingTime] = useState("09:00 AM");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [customPlatformTimes, setCustomPlatformTimes] = useState<
    Record<PlatformId, string>
  >({
    instagram: "09:00 AM",
    facebook: "10:30 AM",
    linkedin: "12:00 PM",
    twitter: "04:00 PM",
  });

  const [queueOverrides, setQueueOverrides] = useState<
    Record<
      string,
      {
        scheduledText?: string;
        status?: QueueStatus;
        dateBucket?: QueueRowItem["dateBucket"];
      }
    >
  >({});

  // Queue state & filters derived directly from live posts (no double-state effect flicker)
  const queueItems = useMemo<QueueRowItem[]>(() => {
    return posts
      .filter((p) =>
        ["scheduled", "published", "failed"].includes(p.status)
      )
      .map((p) => {
        const qId = `q-${p.id}`;
        const ov = queueOverrides[qId];
        const scheduledText = ov?.scheduledText || p.scheduledFor || "Scheduled";
        const status: QueueStatus =
          ov?.status ||
          (p.status === "published"
            ? "Published"
            : p.status === "failed"
              ? "Failed"
              : "Scheduled");
        const dateBucket: QueueRowItem["dateBucket"] =
          ov?.dateBucket ||
          (scheduledText.includes("2027") ? "jan_2027" : "nov_dec_2026");
        return {
          id: qId,
          sourcePostId: p.id,
          title: p.title,
          version: p.version || "V1",
          image: p.image || "",
          platforms: [p.platform],
          scheduledText,
          status,
          dateBucket,
          errorMessage:
            p.status === "failed"
              ? p.publishError ||
                `${p.platform} publishing requires a connected OAuth account. Check Social Accounts and retry.`
              : undefined,
          externalPostUrl: p.externalPostUrl || null,
        };
      });
  }, [posts, queueOverrides]);
  const [publishJobs, setPublishJobs] = useState<PublishJobItem[]>([]);
  const loadPublishJobs = useCallback(async () => {
    try {
      const res = await fastapiFetch("/social/publish-jobs?limit=15");
      if (!res.ok) return;
      const data = (await res.json()) as { jobs?: PublishJobItem[] };
      if (Array.isArray(data.jobs)) {
        setPublishJobs(data.jobs);
      }
    } catch {
      // Keep existing logs
    }
  }, []);
  useEffect(() => {
    let active = true;
    fastapiFetch("/social/publish-jobs?limit=15")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { jobs?: PublishJobItem[] } | null) => {
        if (active && Array.isArray(data?.jobs)) {
          setPublishJobs(data.jobs);
        }
      })
      .catch(() => {
        // Keep existing logs
      });
    return () => {
      active = false;
    };
  }, []);
  const [queueSearch, setQueueSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState<"all" | PlatformId>(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<"all" | QueueStatus>("all");
  const [dateFilter, setDateFilter] = useState<
    "all" | "nov_dec_2026" | "jan_2027"
  >("all");

  // Modals for Reschedule / View Post / View Error
  const [rescheduleTarget, setRescheduleTarget] = useState<QueueRowItem | null>(
    null
  );
  const [rescheduleDate, setRescheduleDate] = useState(todayDefault.iso);
  const [rescheduleTime, setRescheduleTime] = useState("09:00 AM");
  const [viewPostTarget, setViewPostTarget] = useState<QueueRowItem | null>(
    null
  );
  const [errorTarget, setErrorTarget] = useState<QueueRowItem | null>(null);

  const selectedPostObj =
    selectablePosts.find((p) => p.id === selectedPostId) ||
    selectablePosts[0] ||
    null;

  const toggleAccount = (id: PlatformId) => {
    setManualAccounts((prev) => {
      const base = prev ?? connectedAccountIds;
      return base.includes(id)
        ? base.filter((item) => item !== id)
        : [...base, id];
    });
  };

  const handleScheduleOrPublish = async (targetStatus: "Scheduled" | "Published") => {
    if (!selectedPostObj) {
      onShowToast("Create or approve a post in AI Studio before scheduling.");
      return;
    }
    if (selectedAccounts.length === 0) {
      onShowToast("Please select at least one social media account.");
      return;
    }

    const matchingPost = posts.find(
      (p) => p.id === selectedPostObj.id || p.title === selectedPostObj.title
    );
    let savedCount = 0;
    const normalizedVersion = postVersion.startsWith("V1") ? "V1" : "V2";

    const operations = selectedAccounts.map(async (platformId, idx) => {
      const timeLabel =
        publishMode === "custom"
          ? customPlatformTimes[platformId] || publishingTime
          : publishingTime;
      const when =
        targetStatus === "Published"
          ? `Immediate · ${publishingDate}, ${timeLabel}`
          : `${publishingDate}, ${timeLabel}`;

      const usePrimary =
        Boolean(matchingPost) &&
        idx === 0 &&
        (matchingPost?.platform === platformId || selectedAccounts.length === 1);
      const postId = usePrimary
        ? matchingPost!.id
        : `sched-${Date.now()}-${platformId}-${idx}`;

      if (usePrimary && matchingPost) {
        const savedOk = await Promise.resolve(
          onReschedulePost?.(matchingPost.id, when, timezone)
        );
        if (savedOk === false) return;
        savedCount += 1;
        if (targetStatus === "Published" && onPublishPost) {
          try {
            await Promise.resolve(onPublishPost(matchingPost.id));
          } finally {
            void loadPublishJobs();
          }
        }
      } else {
        const savedOk = await Promise.resolve(
          onCreatePost({
            id: postId,
            title: selectedPostObj.title,
            caption:
              matchingPost?.caption ||
              `Scheduled campaign content for ${selectedPostObj.title}.`,
            platform: platformId,
            status: "scheduled",
            scheduledFor: when,
            timezone,
            image: matchingPost?.image || "",
            storageKey: matchingPost?.storageKey || null,
            aiGenerationId: matchingPost?.aiGenerationId || null,
            hashtags: matchingPost?.hashtags || [],
            campaign: matchingPost?.campaign || matchingPost?.tag || "Campaign",
            tag: matchingPost?.tag || "Campaign",
            version: normalizedVersion,
          })
        );
        if (savedOk === false) return;
        savedCount += 1;
        if (targetStatus === "Published" && onPublishPost) {
          try {
            await Promise.resolve(onPublishPost(postId));
          } finally {
            void loadPublishJobs();
          }
        }
      }
    });

    await Promise.all(operations);

    if (targetStatus !== "Published" && savedCount > 0) {
      onShowToast(
        `Scheduled "${selectedPostObj.title}" across ${savedCount} account(s) for ${publishingDate} at ${publishingTime}.`
      );
    }
  };

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return queueItems.filter((item) => {
      if (platformFilter !== "all" && !item.platforms.includes(platformFilter)) {
        return false;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (dateFilter !== "all" && item.dateBucket !== dateFilter) {
        return false;
      }
      if (q && !item.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [queueItems, queueSearch, platformFilter, statusFilter, dateFilter]);

  return (
    <div ref={schedulingRef} className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-[22px] font-black text-[#4B0807] tracking-tight">
            Post Scheduling
          </h1>
          <p className="text-xs text-[#6B655E] mt-0.5">
            Schedule, manage and publish your approved social media content.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("event-calendar")}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] shadow-2xs transition-colors cursor-pointer"
        >
          <Calendar size={14} />
          <span>View Event Calendar</span>
        </button>
      </div>

      {/* Main 3-Step Scheduler Card */}
      <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-6">
        {/* Step 1: Select Approved Post */}
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#4B0807]">
                Select Approved Post
              </h2>
              <p className="text-[11px] text-[#7A7269]">
                Choose an approved post to schedule.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Approved Post Select */}
            <div className="relative">
              <label className="block text-[11px] font-semibold text-[#5A534C] mb-1.5">
                Approved Post Select
              </label>
              <button
                type="button"
                onClick={() => {
                  if (selectablePosts.length > 0) {
                    setPostDropdownOpen((o) => !o);
                  } else {
                    onNavigate("ai-studio");
                  }
                }}
                aria-haspopup="listbox"
                aria-expanded={postDropdownOpen}
                aria-label="Approved Post Select"
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2.5 text-xs text-[#220709] outline-none hover:border-[#B78B82] cursor-pointer"
              >
                {selectedPostObj ? (
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">
                      {selectedPostObj.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#E4F7EA] text-[#15803D] text-[10px] font-bold shrink-0">
                      {selectedPostObj.status}
                    </span>
                  </span>
                ) : (
                  <span className="text-[#7A7269] truncate">
                    No posts ready yet — create a post in AI Studio
                  </span>
                )}
                <ChevronDown size={14} className="text-[#6B655E] shrink-0" />
              </button>

              {postDropdownOpen && selectablePosts.length > 0 && (
                <div
                  role="listbox"
                  className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-[#E2D3BE] rounded-xl shadow-lg py-1"
                >
                  {selectablePosts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedPostId(item.id);
                        setPostDropdownOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-[#FAF1E4] cursor-pointer ${
                        selectedPostObj?.id === item.id
                          ? "bg-[#FAF6EF] font-bold text-[#4B0807]"
                          : "text-[#220709]"
                      }`}
                    >
                      <span className="truncate">{item.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#E4F7EA] text-[#15803D] text-[10px] font-bold shrink-0">
                        {item.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Post Version */}
            <div>
              <label className="block text-[11px] font-semibold text-[#5A534C] mb-1.5">
                Post Version
              </label>
              <div className="relative">
                <select
                  value={postVersion}
                  onChange={(e) => setPostVersion(e.target.value)}
                  aria-label="Post Version"
                  className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2.5 pr-8 text-xs font-medium text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                >
                  <option value="V2 (Latest)">V2 (Latest)</option>
                  <option value="V1 (Initial)">V1 (Initial)</option>
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Step 2: Select Social Media Accounts */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#4B0807]">
                  Select Social Media Accounts
                </h2>
                <p className="text-[11px] text-[#7A7269]">
                  Choose the platforms and accounts to publish on.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("social-accounts")}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
            >
              <span>Manage Accounts</span>
              <ExternalLink size={11} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(["instagram", "facebook", "linkedin", "twitter"] as PlatformId[]).map(
              (platformId) => {
                const defaults = DEFAULT_ACCOUNT_HANDLES[platformId];
                const channel = channels.find((c) => c.id === platformId);
                const checked = selectedAccounts.includes(platformId);
                const isConnected = Boolean(channel?.connected);
                const handleText =
                  channel?.handle && channel.handle !== "Not connected"
                    ? channel.handle
                    : isConnected
                      ? defaults.handle
                      : "Not connected";

                return (
                  <button
                    key={platformId}
                    type="button"
                    onClick={() => toggleAccount(platformId)}
                    aria-pressed={checked}
                    className={`text-left rounded-2xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2.5 bg-white ${
                      checked
                        ? "border-[#590907] ring-1 ring-[#590907]/15 shadow-2xs"
                        : "border-[#EEE2D2] hover:border-[#DFC9B5]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <SocialIconBadge id={platformId} size="md" />
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                          checked
                            ? "bg-[#590907] border-[#590907] text-[#FAF4EB]"
                            : "border-[#D6C7B5] bg-white"
                        }`}
                      >
                        {checked && <Check size={11} strokeWidth={3} />}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-[#220709]">
                        {channel?.name || defaults.label}
                      </p>
                      <p className="text-[11px] text-[#7A7269] truncate mt-0.5">
                        {handleText}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isConnected ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                      <span
                        className={
                          isConnected ? "text-emerald-700" : "text-amber-700"
                        }
                      >
                        {isConnected ? "Connected" : "Connect required"}
                      </span>
                    </div>
                  </button>
                );
              }
            )}
          </div>
        </div>

        {/* Step 3: Schedule Publishing */}
        <div className="space-y-3.5">
          <div className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#4B0807]">
                Schedule Publishing
              </h2>
              <p className="text-[11px] text-[#7A7269]">
                Set the date, time and publishing options.
              </p>
            </div>
          </div>

          {/* Publish Once vs Custom Time */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPublishMode("once")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                publishMode === "once"
                  ? "bg-[#590907] text-[#FAF4EB] shadow-2xs"
                  : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                  publishMode === "once"
                    ? "border-[#FAF4EB]"
                    : "border-[#B8AA9D]"
                }`}
              >
                {publishMode === "once" && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FAF4EB]" />
                )}
              </span>
              <span>Publish Once</span>
            </button>

            <button
              type="button"
              onClick={() => setPublishMode("custom")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                publishMode === "custom"
                  ? "bg-[#590907] text-[#FAF4EB] shadow-2xs font-bold"
                  : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                  publishMode === "custom"
                    ? "border-[#FAF4EB]"
                    : "border-[#B8AA9D]"
                }`}
              >
                {publishMode === "custom" && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FAF4EB]" />
                )}
              </span>
              <span>Custom Time per Platform</span>
            </button>
          </div>

          {/* Publishing Date / Time / Timezone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#5A534C] mb-1">
                Publishing Date
              </label>
              <DatePickerField
                valueIso={publishingDateIso}
                onChangeIso={setPublishingDateIso}
                ariaLabel="Publishing Date"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#5A534C] mb-1">
                Publishing Time
              </label>
              <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 focus-within:border-[#590907]">
                <Clock size={13} className="text-[#6B655E] shrink-0" />
                <input
                  type="time"
                  value={to24HourTime(publishingTime)}
                  onChange={(e) => {
                    if (e.target.value) {
                      setPublishingTime(to12HourTime(e.target.value));
                    }
                  }}
                  aria-label="Publishing Time"
                  className="w-full bg-transparent pl-2 text-xs text-[#220709] outline-none cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#5A534C] mb-1">
                Timezone
              </label>
              <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 focus-within:border-[#590907]">
                <Globe size={13} className="text-[#6B655E] shrink-0" />
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  aria-label="Timezone"
                  className="w-full appearance-none bg-transparent pl-2 pr-6 text-xs text-[#220709] outline-none cursor-pointer"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                />
              </div>
            </div>
          </div>

          {/* Optional Custom Per-Platform Slots */}
          {publishMode === "custom" && selectedAccounts.length > 0 && (
            <div className="rounded-xl border border-[#E5D7C4] bg-white p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {selectedAccounts.map((pid) => (
                <div key={pid}>
                  <label className="block text-[10px] font-bold text-[#4B0807] mb-1">
                    {DEFAULT_ACCOUNT_HANDLES[pid].label} Time
                  </label>
                  <input
                    type="time"
                    value={to24HourTime(customPlatformTimes[pid])}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const formatted = to12HourTime(e.target.value);
                      setCustomPlatformTimes((prev) => ({
                        ...prev,
                        [pid]: formatted,
                      }));
                    }}
                    aria-label={`${DEFAULT_ACCOUNT_HANDLES[pid].label} Time`}
                    className="w-full rounded-lg border border-[#DFD2C1] bg-[#FCF9F5] px-2.5 py-1.5 text-xs text-[#220709] outline-none cursor-pointer"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Action Buttons + Save as Draft */}
          <div className="pt-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleScheduleOrPublish("Scheduled")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <Calendar size={13} />
                <span>Schedule Post</span>
              </button>

              <button
                type="button"
                onClick={() => void handleScheduleOrPublish("Published")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[#4B0807] text-xs font-bold transition-colors cursor-pointer"
              >
                <Send size={13} />
                <span>Publish Now</span>
              </button>
            </div>

            <div>
              <button
                type="button"
                onClick={async () => {
                  if (!selectedPostObj) {
                    onShowToast("Create a post before saving a draft.");
                    return;
                  }
                  const matchingPost = posts.find(
                    (p) =>
                      p.id === selectedPostObj.id ||
                      p.title === selectedPostObj.title
                  );
                  const savedOk = await Promise.resolve(
                    onCreatePost({
                      id: `draft-${Date.now()}`,
                      title: selectedPostObj.title,
                      caption:
                        matchingPost?.caption ||
                        `Saved draft schedule for ${selectedPostObj.title}.`,
                      platform: selectedAccounts[0] || matchingPost?.platform || "instagram",
                      status: "draft",
                      scheduledFor: `${publishingDate}, ${publishingTime}`,
                      timezone,
                      image: matchingPost?.image || "",
                      storageKey: matchingPost?.storageKey || null,
                      aiGenerationId: matchingPost?.aiGenerationId || null,
                      hashtags: matchingPost?.hashtags || [],
                      campaign: matchingPost?.campaign || matchingPost?.tag || "Campaign",
                      tag: matchingPost?.tag || "Campaign",
                      version: postVersion.startsWith("V1") ? "V1" : "V2",
                    })
                  );
                  if (savedOk !== false) {
                    onShowToast(`Saved "${selectedPostObj.title}" as draft.`);
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A534C] hover:text-[#4B0807] cursor-pointer"
              >
                <Bookmark size={12} />
                <span>Save as Draft</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Publishing Queue & Status Card */}
      <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <span className="w-7 h-7 rounded-lg bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0 mt-0.5">
            <Layers size={15} />
          </span>
          <div>
            <h2 className="text-sm sm:text-[15px] font-black text-[#4B0807]">
              Publishing Queue &amp; Status ({filteredQueue.length})
            </h2>
            <p className="text-[11px] text-[#7A7269]">
              Track your scheduled, publishing and published posts.
            </p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px] w-full sm:w-auto">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E857D] pointer-events-none"
            />
            <input
              type="text"
              value={queueSearch}
              onChange={(e) => setQueueSearch(e.target.value)}
              placeholder="Search by post title..."
              aria-label="Search queue by post title"
              className="w-full rounded-xl border border-[#DFD2C1] bg-white pl-9 pr-3.5 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={platformFilter}
              onChange={(e) =>
                setPlatformFilter(e.target.value as "all" | PlatformId)
              }
              aria-label="Filter queue by platform"
              className="appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 pr-8 text-xs font-semibold text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
            >
              <option value="all">All Platforms</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
              <option value="linkedin">LinkedIn</option>
              <option value="twitter">X (Twitter)</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | QueueStatus)
              }
              aria-label="Filter queue by status"
              className="appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 pr-8 text-xs font-semibold text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
            >
              <option value="all">Status</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Rescheduled">Rescheduled</option>
              <option value="Published">Published</option>
              <option value="Failed">Failed</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>

          <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 max-w-full min-w-0 sm:shrink-0 focus-within:border-[#590907]">
            <Calendar size={13} className="text-[#4B0807] shrink-0" />
            <select
              value={dateFilter}
              onChange={(e) =>
                setDateFilter(
                  e.target.value as "all" | "nov_dec_2026" | "jan_2027"
                )
              }
              aria-label="Filter queue by date window"
              className="appearance-none bg-transparent pl-2 pr-6 text-xs font-semibold text-[#220709] outline-none cursor-pointer max-w-full truncate"
            >
              <option value="all">All Dates</option>
              <option value="nov_dec_2026">This Period</option>
              <option value="jan_2027">2027</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>
        </div>

        {/* Queue Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EFE4D6] text-[11px] font-bold text-[#6B655E]">
                <th className="py-2.5 pr-3">Post</th>
                <th className="py-2.5 px-3">Platforms</th>
                <th className="py-2.5 px-3">Scheduled Date &amp; Time</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE4D6] text-xs">
              {filteredQueue.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-xs text-[#7A7269]"
                  >
                    No scheduled queue entries match your current filter.
                  </td>
                </tr>
              ) : (
                filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF4EB]/60">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        {item.image ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-10 h-10 rounded-lg object-cover border border-[#E5D7C4] shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[#F5EDE1] border border-[#E5D7C4] flex items-center justify-center text-[#590907] shrink-0">
                            <FileText size={16} />
                          </div>
                        )}
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-[#220709] truncate">
                            {item.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#EFE4D6] text-[#6B5A4E] text-[10px] font-bold shrink-0">
                            {item.version}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        {item.platforms.map((pid) => (
                          <QueuePlatformPill key={pid} id={pid} />
                        ))}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-[#4A433D] whitespace-nowrap">
                      {item.scheduledText}
                    </td>

                    <td className="py-3 px-3">
                      {item.status === "Scheduled" && (
                        <span className="inline-flex px-3 py-1 rounded-full bg-[#E6EAFF] text-[#3B4CCA] text-[11px] font-bold">
                          Scheduled
                        </span>
                      )}
                      {item.status === "Rescheduled" && (
                        <span className="inline-flex px-3 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] text-[11px] font-bold">
                          Rescheduled
                        </span>
                      )}
                      {item.status === "Published" && (
                        <span className="inline-flex px-3 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
                          Published
                        </span>
                      )}
                      {item.status === "Failed" && (
                        <span className="inline-flex px-3 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-bold">
                          Failed
                        </span>
                      )}
                    </td>

                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      {(item.status === "Scheduled" ||
                        item.status === "Rescheduled") && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const parsed = parseSlotToIsoAndTime(
                                item.scheduledText
                              );
                              setRescheduleTarget(item);
                              setRescheduleDate(parsed.iso);
                              setRescheduleTime(parsed.time);
                            }}
                            className="px-3 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] cursor-pointer"
                          >
                            Reschedule
                          </button>
                          {onPublishPost && (
                            <button
                              type="button"
                              onClick={() => {
                                const postId = item.sourcePostId || item.id.replace(/^q-/, "");
                                void Promise.resolve(onPublishPost(postId)).finally(() => {
                                  void loadPublishJobs();
                                });
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-[11px] font-bold cursor-pointer"
                            >
                              <Send size={10} />
                              <span>Publish Now</span>
                            </button>
                          )}
                        </div>
                      )}

                      {item.status === "Published" && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewPostTarget(item)}
                            className="px-3.5 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] cursor-pointer"
                          >
                            View Post
                          </button>
                          {item.externalPostUrl && (
                            <a
                              href={item.externalPostUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[11px] font-bold text-[#590907]"
                            >
                              <ExternalLink size={11} />
                              <span>Live</span>
                            </a>
                          )}
                        </div>
                      )}

                      {item.status === "Failed" && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setErrorTarget(item)}
                            className="px-3 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] cursor-pointer"
                          >
                            View Error
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const postId = item.sourcePostId || item.id.replace(/^q-/, "");
                              if (onPublishPost) {
                                void onPublishPost(postId);
                              } else {
                                onUpdatePostStatus(postId, "scheduled");
                                onShowToast(
                                  `Re-queued "${item.title}" for publishing.`
                                );
                              }
                            }}
                            className="px-3 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Publishing Dispatch History */}
      <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-[15px] font-black text-[#4B0807]">
              Publish Dispatch History ({publishJobs.length})
            </h2>
            <p className="text-[11px] text-[#7A7269]">
              Execution logs for manual and scheduled social publishing attempts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadPublishJobs()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] cursor-pointer"
          >
            <RotateCw size={11} />
            <span>Refresh Logs</span>
          </button>
        </div>

        {publishJobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E2D3BE] bg-white/70 px-4 py-5 text-center text-xs text-[#7A7269]">
            No publish dispatch jobs recorded yet for this workspace.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EFE4D6] text-[11px] font-bold text-[#6B655E]">
                  <th className="py-2 pr-3">Post</th>
                  <th className="py-2 px-3">Platform</th>
                  <th className="py-2 px-3">Trigger</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Latency</th>
                  <th className="py-2 pl-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE4D6]">
                {publishJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#220709] truncate max-w-[200px]">
                      {job.postTitle}
                    </td>
                    <td className="py-2.5 px-3 capitalize text-[#5A534C]">
                      {job.platform}
                    </td>
                    <td className="py-2.5 px-3 capitalize text-[#5A534C]">
                      {job.triggerSource}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          job.status === "succeeded"
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : job.status === "failed"
                              ? "bg-[#FEE2E2] text-[#B91C1C]"
                              : "bg-[#E6EAFF] text-[#3B4CCA]"
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#5A534C]">
                      {job.latencyMs}ms
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      {job.externalPostUrl ? (
                        <a
                          href={job.externalPostUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#590907] hover:underline"
                        >
                          <ExternalLink size={11} />
                          <span>View Post</span>
                        </a>
                      ) : (
                        <span className="text-[11px] text-[#7A7269] truncate max-w-[180px] inline-block align-middle">
                          {job.errorMessage || (job.httpStatus ? `HTTP ${job.httpStatus}` : "Recorded")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRescheduleTarget(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#4B0807]">
                Reschedule Post
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                aria-label="Close reschedule dialog"
                className="p-1 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-xs text-[#5A534C]">
              Update scheduled publish slot for{" "}
              <span className="font-bold text-[#4B0807]">
                {rescheduleTarget.title}
              </span>
              :
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#5A534C] mb-1">
                  New Publishing Date
                </label>
                <DatePickerField
                  valueIso={rescheduleDate}
                  onChangeIso={setRescheduleDate}
                  ariaLabel="New publishing date"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#5A534C] mb-1">
                  New Publishing Time
                </label>
                <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 focus-within:border-[#590907]">
                  <Clock size={13} className="text-[#6B655E] shrink-0" />
                  <input
                    type="time"
                    value={to24HourTime(rescheduleTime)}
                    onChange={(e) => {
                      if (e.target.value) {
                        setRescheduleTime(to12HourTime(e.target.value));
                      }
                    }}
                    aria-label="New publishing time"
                    className="w-full bg-transparent pl-2 text-xs text-[#220709] outline-none cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#EFE4D6] bg-white px-3.5 py-2 flex items-center justify-between text-[11px]">
              <span className="text-[#6B655E]">Updated Slot:</span>
              <span className="font-bold text-[#4B0807]">
                {formatIsoDateLabel(rescheduleDate)}, {rescheduleTime}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white text-xs font-bold text-[#4B0807] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const formattedSlot = `${formatIsoDateLabel(rescheduleDate)}, ${rescheduleTime}`;
                  const nextBucket: QueueRowItem["dateBucket"] =
                    rescheduleDate.startsWith("2027")
                      ? "jan_2027"
                      : "nov_dec_2026";

                  const linkedPostId =
                    rescheduleTarget.sourcePostId ||
                    posts.find((p) => p.title === rescheduleTarget.title)?.id;
                  if (linkedPostId) {
                    const savedOk = await Promise.resolve(
                      onReschedulePost?.(linkedPostId, formattedSlot, timezone)
                    );
                    if (savedOk === false) return;
                  }

                  setQueueOverrides((prev) => ({
                    ...prev,
                    [rescheduleTarget.id]: {
                      scheduledText: formattedSlot,
                      status: "Rescheduled",
                      dateBucket: nextBucket,
                    },
                  }));

                  onShowToast(
                    `Rescheduled "${rescheduleTarget.title}" to ${formattedSlot} (Rescheduled).`
                  );
                  setRescheduleTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Published Post Modal */}
      {viewPostTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewPostTarget(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#4B0807]">
                {viewPostTarget.title}
              </h3>
              <button
                type="button"
                onClick={() => setViewPostTarget(null)}
                aria-label="Close post view dialog"
                className="p-1 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewPostTarget.image}
              alt={viewPostTarget.title}
              className="w-full h-44 rounded-2xl object-cover border border-[#E5D7C4]"
            />
            <div className="flex items-center justify-between text-xs text-[#5A534C]">
              <span>Published: {viewPostTarget.scheduledText}</span>
              <div className="flex items-center gap-2">
                {viewPostTarget.externalPostUrl && (
                  <a
                    href={viewPostTarget.externalPostUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#DFC9B5] bg-white text-[#590907] font-bold text-[11px]"
                  >
                    <ExternalLink size={11} />
                    <span>Open Live</span>
                  </a>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] font-bold text-[11px]">
                  Published
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Error Modal */}
      {errorTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setErrorTarget(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[#B91C1C]">
                <AlertCircle size={16} />
                <span>Publishing Error — {errorTarget.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorTarget(null)}
                aria-label="Close error dialog"
                className="p-1 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-xs text-[#4A433D] bg-[#FEE2E2]/55 border border-[#FCA5A5]/60 rounded-xl p-3 leading-relaxed">
              {errorTarget.errorMessage ||
                "Temporary publishing gateway timeout. Click Retry to dispatch again."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setErrorTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white text-xs font-bold text-[#4B0807] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = errorTarget;
                  const postId =
                    target.sourcePostId || target.id.replace(/^q-/, "");
                  setErrorTarget(null);
                  if (onPublishPost) {
                    void onPublishPost(postId);
                  } else {
                    onUpdatePostStatus(postId, "scheduled");
                    onShowToast(`Re-queued "${target.title}" for publishing.`);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                <RotateCw size={12} />
                <span>Retry Now</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
