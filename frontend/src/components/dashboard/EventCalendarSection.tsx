"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CloudUpload,
  Columns,
  FileText,
  Gift,
  Hourglass,
  Landmark,
  Layers,
  Megaphone,
  Plus,
  Settings,
  Sparkles,
  ThumbsUp,
  TrendingUp,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { CreatorInitialValues } from "./AiPostCreatorView";
import { EventItem } from "./dashboardData";
import { fastapiFetch } from "@/lib/api/fastapi";

interface EventCalendarSectionProps {
  events: EventItem[];
  onAddEvent: (ev: EventItem, options?: { skipPersist?: boolean }) => void;
  onOpenCreator: (initial?: CreatorInitialValues) => void;
  onShowToast: (msg: string) => void;
}

type CalendarViewMode = "month" | "week" | "day";
type CategoryFilter =
  | "all"
  | "Festival"
  | "Campaign"
  | "Product Launch"
  | "Brand Event";

interface OpportunityCard {
  id: string;
  title: string;
  dateLabel: string;
  description: string;
  image: string;
  campaignCategory: string;
}

const MONTH_NAMES = [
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

const SHORT_MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_OPTIONS = [
  { key: "2026-10", label: "October 2026", year: 2026, month: 9 },
  { key: "2026-11", label: "November 2026", year: 2026, month: 10 },
  { key: "2026-12", label: "December 2026", year: 2026, month: 11 },
  { key: "2027-01", label: "January 2027", year: 2027, month: 0 },
  { key: "2027-02", label: "February 2027", year: 2027, month: 1 },
  { key: "2027-03", label: "March 2027", year: 2027, month: 2 },
  { key: "2027-04", label: "April 2027", year: 2027, month: 3 },
  { key: "2027-05", label: "May 2027", year: 2027, month: 4 },
  { key: "2027-06", label: "June 2027", year: 2027, month: 5 },
  { key: "2027-07", label: "July 2027", year: 2027, month: 6 },
  { key: "2027-08", label: "August 2027", year: 2027, month: 7 },
  { key: "2027-09", label: "September 2027", year: 2027, month: 8 },
  { key: "2027-10", label: "October 2027", year: 2027, month: 9 },
  { key: "2027-11", label: "November 2027", year: 2027, month: 10 },
  { key: "2027-12", label: "December 2027", year: 2027, month: 11 },
];

const OPPORTUNITY_CARDS: OpportunityCard[] = [
  {
    id: "opp-nye",
    title: "New Year Campaign",
    dateLabel: "Thu, Jan 01, 2027",
    description: "Kickstart the new year with a special brand campaign.",
    image: "/images/dashboard/opp-new-year.jpg",
    campaignCategory: "Product Launch",
  },
  {
    id: "opp-republic",
    title: "Republic Day",
    dateLabel: "Mon, Jan 26, 2027",
    description: "Run a patriotic campaign to engage your audience.",
    image: "/images/dashboard/opp-republic-day.jpg",
    campaignCategory: "Announcement",
  },
  {
    id: "opp-valentine",
    title: "Valentine's Day",
    dateLabel: "Sun, Feb 14, 2027",
    description: "A perfect occasion for special offers and engagement.",
    image: "/images/dashboard/opp-valentines-day.jpg",
    campaignCategory: "Festival / Offer",
  },
  {
    id: "opp-holi",
    title: "Holi Festival",
    dateLabel: "Thu, Mar 04, 2027",
    description: "Celebrate the festival of colors with a vibrant campaign.",
    image: "/images/dashboard/opp-holi-festival.jpg",
    campaignCategory: "Festival / Offer",
  },
];

const EXTRA_OPPORTUNITY_CARDS: OpportunityCard[] = [
  {
    id: "opp-pongal",
    title: "Makar Sankranti & Pongal",
    dateLabel: "Thu, Jan 14, 2027",
    description:
      "Celebrate harvest traditions with warm festive greetings and bundles.",
    image: "/images/dashboard/generated-diwali.jpg",
    campaignCategory: "Festival / Offer",
  },
  {
    id: "opp-womens-day",
    title: "International Women's Day",
    dateLabel: "Mon, Mar 08, 2027",
    description:
      "Spotlight inspiring founders, stories, and curated gift editions.",
    image: "/images/dashboard/generated-brand-story.jpg",
    campaignCategory: "Brand Story",
  },
];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function resolveEventIso(ev: EventItem): string {
  if (ev.dateIso) return ev.dateIso;
  const idx = SHORT_MONTHS.indexOf(ev.month.toUpperCase());
  const monthNum = idx >= 0 ? idx : 11;
  const dayNum = Math.max(1, Math.min(31, Number(ev.day) || 1));
  return toIsoDate(2026, monthNum, dayNum);
}

type StatusFilter = "all" | "upcoming" | "in_progress" | "completed";

function getEventPillStyle(ev: EventItem): {
  badgeClass: string;
  icon: React.ReactNode;
} {
  const tone = ev.badgeTone;
  if (tone === "maroon" || (!tone && ev.category === "Festival")) {
    return {
      badgeClass:
        "bg-[#590907] border border-[#590907] text-[#FAF4EB] shadow-2xs",
      icon: <Landmark size={11} className="shrink-0" />,
    };
  }
  if (tone === "orange" || (!tone && ev.category === "Campaign")) {
    return {
      badgeClass: "bg-[#FEF0E1] border border-[#F7CFA7] text-[#C25E28]",
      icon: <Gift size={11} className="shrink-0" />,
    };
  }
  if (tone === "purple" || (!tone && ev.category === "Brand Event")) {
    return {
      badgeClass: "bg-[#F2ECFE] border border-[#D9C7FB] text-[#6D28D9]",
      icon:
        ev.title === "Holi Teaser" ? (
          <Gift size={11} className="shrink-0" />
        ) : (
          <TrendingUp size={11} className="shrink-0" />
        ),
    };
  }
  return {
    badgeClass: "bg-[#E7F8ED] border border-[#BBE7CA] text-[#15803D]",
    icon: <Megaphone size={11} className="shrink-0" />,
  };
}

/**
 * Renders the Customer Portal Event Calendar with KPI metrics, interactive
 * Month/Week/Day views, category filtering, event creation, and AI suggestions.
 */
export function EventCalendarSection({
  events,
  onAddEvent,
  onOpenCreator,
  onShowToast,
}: EventCalendarSectionProps) {
  const initialNow = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(initialNow.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialNow.getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState(
    toIsoDate(
      initialNow.getFullYear(),
      initialNow.getMonth(),
      initialNow.getDate()
    )
  );
  const hasUserNavigatedRef = useRef(false);
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDate, setDraftDate] = useState(
    toIsoDate(
      initialNow.getFullYear(),
      initialNow.getMonth(),
      initialNow.getDate()
    )
  );
  const [draftCategory, setDraftCategory] =
    useState<EventItem["category"]>("Campaign");
  const [draftTime, setDraftTime] = useState("12:00 PM");
  const [draftDescription, setDraftDescription] = useState("");

  // Upload Calendar Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadYear, setUploadYear] = useState(String(initialNow.getFullYear()));
  const [uploadCalendarType, setUploadCalendarType] = useState("Campaign Calendar");
  const [uploadedCalendarFile, setUploadedCalendarFile] = useState<File | null>(null);
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadAdditionalOpen, setUploadAdditionalOpen] = useState(true);
  const [uploadDragActive, setUploadDragActive] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingCalendar, setUploadingCalendar] = useState(false);
  const uploadFileInputRef = useRef<HTMLInputElement | null>(null);

  const dynamicMonthOptions = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; year: number; month: number }
    >();
    MONTH_OPTIONS.forEach((opt) => map.set(opt.key, opt));
    const currentKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
    if (!map.has(currentKey)) {
      map.set(currentKey, {
        key: currentKey,
        label: `${MONTH_NAMES[viewMonth]} ${viewYear}`,
        year: viewYear,
        month: viewMonth,
      });
    }
    events.forEach((ev) => {
      const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(ev.dateIso || "");
      if (m) {
        const yr = Number(m[1]);
        const mo = Number(m[2]) - 1;
        if (yr >= 2020 && mo >= 0 && mo <= 11) {
          const key = `${yr}-${String(mo + 1).padStart(2, "0")}`;
          if (!map.has(key)) {
            map.set(key, {
              key,
              label: `${MONTH_NAMES[mo]} ${yr}`,
              year: yr,
              month: mo,
            });
          }
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [events, viewYear, viewMonth]);

  useEffect(() => {
    if (hasUserNavigatedRef.current || events.length === 0) return;
    const currentPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
    const hasEventInCurrentMonth = events.some((ev) =>
      (ev.dateIso || "").startsWith(currentPrefix)
    );
    if (hasEventInCurrentMonth) return;

    const dated = events
      .filter((ev) => /^\d{4}-\d{2}-\d{2}$/.test(ev.dateIso || ""))
      .sort((a, b) => (a.dateIso || "").localeCompare(b.dateIso || ""));
    if (dated.length === 0) return;

    const targetIso = dated[0].dateIso!;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(targetIso);
    if (m) {
      setViewYear(Number(m[1]));
      setViewMonth(Math.max(0, Math.min(11, Number(m[2]) - 1)));
      setSelectedDateIso(targetIso);
    }
  }, [events, viewYear, viewMonth]);

  const kpis = useMemo(() => {
    const upcoming = events.filter(
      (e) => !e.status || e.status === "upcoming"
    ).length;
    const inProgress = events.filter((e) => e.status === "in_progress").length;
    const completed = events.filter((e) => e.status === "completed").length;
    return {
      total: events.length,
      upcoming,
      inProgress,
      completed,
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (statusFilter !== "all") {
        const resolvedStatus = ev.status || "upcoming";
        if (resolvedStatus !== statusFilter) return false;
      }
      if (categoryFilter === "all") return true;
      if (categoryFilter === "Product Launch") {
        return ev.category === "Product Launch" || ev.category === "Launch";
      }
      return ev.category === categoryFilter;
    });
  }, [events, categoryFilter, statusFilter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventItem[]>();
    filteredEvents.forEach((ev) => {
      const iso = resolveEventIso(ev);
      const list = map.get(iso) || [];
      list.push(ev);
      map.set(iso, list);
    });
    return map;
  }, [filteredEvents]);

  // Build Monday-first month grid cells
  const monthGrid = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday=0 .. Sunday=6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const totalCells = Math.ceil((startOffset + totalDays) / 7) * 7;

    const cells: Array<{
      key: string;
      dayNum: number | null;
      iso: string | null;
    }> = [];

    for (let i = 0; i < totalCells; i++) {
      const dayNumber = i - startOffset + 1;
      if (dayNumber < 1 || dayNumber > totalDays) {
        cells.push({ key: `empty-${i}`, dayNum: null, iso: null });
      } else {
        cells.push({
          key: `day-${dayNumber}`,
          dayNum: dayNumber,
          iso: toIsoDate(viewYear, viewMonth, dayNumber),
        });
      }
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Build 7-day week around selectedDateIso
  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDateIso.split("-").map(Number);
    const anchor = new Date(y || 2026, (m || 11) - 1, d || 29);
    const mondayOffset = (anchor.getDay() + 6) % 7;
    const monday = new Date(anchor);
    monday.setDate(anchor.getDate() - mondayOffset);

    return Array.from({ length: 7 }, (_, i) => {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      return {
        label: WEEKDAYS[i],
        dayNum: cur.getDate(),
        monthLabel: SHORT_MONTHS[cur.getMonth()],
        iso: toIsoDate(cur.getFullYear(), cur.getMonth(), cur.getDate()),
      };
    });
  }, [selectedDateIso]);

  const stepPeriod = (delta: number) => {
    hasUserNavigatedRef.current = true;
    if (viewMode === "month") {
      const d = new Date(viewYear, viewMonth + delta, 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      setSelectedDateIso(toIsoDate(d.getFullYear(), d.getMonth(), 1));
      return;
    }

    const [y, m, dNum] = selectedDateIso.split("-").map(Number);
    const anchor = new Date(y || 2026, (m || 11) - 1, dNum || 29);
    anchor.setDate(anchor.getDate() + (viewMode === "week" ? delta * 7 : delta));
    setViewYear(anchor.getFullYear());
    setViewMonth(anchor.getMonth());
    setSelectedDateIso(
      toIsoDate(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())
    );
  };

  const jumpToToday = () => {
    hasUserNavigatedRef.current = true;
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateIso(
      toIsoDate(now.getFullYear(), now.getMonth(), now.getDate())
    );
    setStatusFilter("all");
  };

  const openAddModalForDate = (dateIso?: string) => {
    setDraftDate(dateIso || selectedDateIso);
    setDraftTitle("");
    setDraftCategory("Campaign");
    setDraftTime("12:00 PM");
    setDraftDescription("");
    setAddModalOpen(true);
  };

  const handleSaveNewEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    const [y, m, d] = (draftDate || "2026-11-29").split("-").map(Number);
    const monthStr = SHORT_MONTHS[(m || 11) - 1] || "NOV";
    const dayStr = String(d || 29).padStart(2, "0");

    onAddEvent({
      id: `ev-${Date.now()}`,
      month: monthStr,
      day: dayStr,
      dateIso: draftDate,
      title: draftTitle.trim(),
      category: draftCategory,
      status: "upcoming",
      time: draftTime.trim() || "12:00 PM",
      description:
        draftDescription.trim() || "Scheduled campaign milestone in DesiQo.",
    });

    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
      setSelectedDateIso(draftDate);
    }
    setAddModalOpen(false);
    onShowToast(`Added "${draftTitle.trim()}" to Event Calendar.`);
  };

  const openUploadModal = () => {
    setUploadYear("2026");
    setUploadCalendarType("Campaign Calendar");
    setUploadedCalendarFile(null);
    setUploadDescription("");
    setUploadAdditionalOpen(true);
    setUploadDragActive(false);
    setUploadError(null);
    setUploadModalOpen(true);
  };

  const handleSelectUploadFile = (file: File | undefined | null) => {
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const isSupported =
      lowerName.endsWith(".pdf") ||
      lowerName.endsWith(".doc") ||
      lowerName.endsWith(".docx") ||
      lowerName.endsWith(".csv");
    if (!isSupported) {
      setUploadError(
        "Unsupported file format. Accepted formats: PDF, DOC, DOCX, or CSV."
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("File exceeds the 10 MB maximum size limit.");
      return;
    }
    setUploadError(null);
    setUploadedCalendarFile(file);
  };

  const handleUploadDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setUploadDragActive(false);
    const droppedFile = e.dataTransfer.files?.[0];
    handleSelectUploadFile(droppedFile);
  };

  const handleSubmitUploadCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingCalendar) return;
    if (!uploadedCalendarFile) {
      setUploadError("Please upload a calendar file before submitting.");
      return;
    }
    setUploadingCalendar(true);

    const baseTitle = uploadedCalendarFile.name.replace(/\.[^.]+$/, "");
    const mappedCategory: EventItem["category"] =
      uploadCalendarType === "Festival Calendar"
        ? "Festival"
        : uploadCalendarType === "Product Launch Calendar"
          ? "Product Launch"
          : "Campaign";

    const parsedYear = Number(uploadYear) || viewYear;
    const targetMonth = viewMonth;
    const targetDay = String(new Date().getDate()).padStart(2, "0");
    const dateIso = `${parsedYear}-${String(targetMonth + 1).padStart(2, "0")}-${targetDay}`;

    try {
      const formData = new FormData();
      formData.append("file", uploadedCalendarFile);
      formData.append("calendarType", uploadCalendarType);
      formData.append("calendarYear", uploadYear);
      if (uploadDescription.trim()) {
        formData.append("description", uploadDescription.trim());
      }
      const res = await fastapiFetch("/events/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
        setUploadError(
          errBody.detail || "Upload failed. Ensure file is PDF, DOC, DOCX, or CSV (Max 10 MB)."
        );
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          events?: Array<{
            id: string;
            month: string;
            day: string;
            dateIso?: string | null;
            title: string;
            category: EventItem["category"];
            status?: EventItem["status"];
            time: string;
            description: string;
          }>;
        };
        if (data.events?.length) {
          data.events.forEach((ev) =>
            onAddEvent(
              {
                id: ev.id,
                month: ev.month || SHORT_MONTHS[targetMonth] || "NOV",
                day: ev.day || targetDay,
                dateIso: ev.dateIso || dateIso,
                title: ev.title,
                category: ev.category || mappedCategory,
                status: ev.status || "upcoming",
                time: ev.time || "09:00 AM",
                description: ev.description,
              },
              { skipPersist: true }
            )
          );
          hasUserNavigatedRef.current = true;
          const firstIso = data.events[0]?.dateIso || dateIso;
          const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(firstIso);
          if (isoMatch) {
            setViewYear(Number(isoMatch[1]));
            setViewMonth(Math.max(0, Math.min(11, Number(isoMatch[2]) - 1)));
            setSelectedDateIso(firstIso);
          } else {
            setViewYear(parsedYear);
            setSelectedDateIso(dateIso);
          }
          setUploadModalOpen(false);
          onShowToast(
            `Uploaded "${uploadedCalendarFile.name}" (${data.events.length} calendar item(s) synced).`
          );
          return;
        }
      }
    } catch {
      // Fallback below if upload request failed
    } finally {
      setUploadingCalendar(false);
    }

    onAddEvent({
      id: `cal-${Date.now()}`,
      month: SHORT_MONTHS[targetMonth] || "NOV",
      day: targetDay,
      dateIso,
      title: baseTitle,
      category: mappedCategory,
      status: "upcoming",
      time: "09:00 AM",
      description:
        uploadDescription.trim() ||
        `${uploadCalendarType} (${uploadYear}) imported from ${uploadedCalendarFile.name}.`,
    });

    setViewYear(parsedYear);
    setSelectedDateIso(dateIso);
    setUploadModalOpen(false);
    onShowToast(
      `Uploaded "${uploadedCalendarFile.name}" (${uploadCalendarType} • ${uploadYear}).`
    );
  };

  const monthKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
  const visibleOpportunities = showAllSuggestions
    ? [...OPPORTUNITY_CARDS, ...EXTRA_OPPORTUNITY_CARDS]
    : OPPORTUNITY_CARDS;

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-[22px] font-black text-[#4B0807] tracking-tight">
            Event Calendar
          </h1>
          <p className="text-xs text-[#6B655E] mt-0.5 max-w-md leading-relaxed">
            Plan your marketing activities, manage festivals and create
            AI-powered campaigns for important occasions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openUploadModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#590907]/30 hover:border-[#590907]/60 hover:bg-[#FAF1E4] text-[#4B0807] text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Upload size={14} />
            <span>Upload Calendar</span>
          </button>

          <button
            type="button"
            onClick={() => openAddModalForDate()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          aria-pressed={statusFilter === "all"}
          className={`text-left bg-[#FAF6EF] hover:bg-[#F5ECE0] border rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer ${
            statusFilter === "all"
              ? "border-[#EEDBC5]"
              : "border-[#EEDBC5] opacity-85"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-[#F4DFCA] text-[#8A4E22] flex items-center justify-center shrink-0">
            <Calendar size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">Total Events</p>
            <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
              {kpis.total}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === "upcoming" ? "all" : "upcoming"
            )
          }
          aria-pressed={statusFilter === "upcoming"}
          className={`text-left bg-[#FFF9F2] hover:bg-[#FFF2E2] border rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer ${
            statusFilter === "upcoming"
              ? "border-[#D97706] ring-1 ring-[#D97706]/30"
              : "border-[#F6DFC9]"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-[#FDE2CC] text-[#D97706] flex items-center justify-center shrink-0">
            <Hourglass size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">
              Upcoming Events
            </p>
            <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
              {kpis.upcoming}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === "in_progress" ? "all" : "in_progress"
            )
          }
          aria-pressed={statusFilter === "in_progress"}
          className={`text-left bg-[#FAF7FF] hover:bg-[#F2ECFF] border rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer ${
            statusFilter === "in_progress"
              ? "border-[#7C3AED] ring-1 ring-[#7C3AED]/30"
              : "border-[#E7DAFB]"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-[#E8DDFC] text-[#7C3AED] flex items-center justify-center shrink-0">
            <Layers size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">
              Campaigns in Progress
            </p>
            <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
              {kpis.inProgress}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === "completed" ? "all" : "completed"
            )
          }
          aria-pressed={statusFilter === "completed"}
          className={`text-left bg-[#F3FCF6] hover:bg-[#E7F8ED] border rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer ${
            statusFilter === "completed"
              ? "border-[#15803D] ring-1 ring-[#15803D]/30"
              : "border-[#C9EED4]"
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-[#CFEED8] text-[#15803D] flex items-center justify-center shrink-0">
            <ThumbsUp size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">
              Completed Campaigns
            </p>
            <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
              {kpis.completed}
            </p>
          </div>
        </button>
      </div>

      {/* Main Interactive Calendar Card */}
      <section className="bg-white border border-[#EEE2D2] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        {/* Calendar Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              aria-label="Previous period"
              className="w-8 h-8 rounded-lg border border-[#E5D7C6] bg-white hover:bg-[#FAF1E4] text-[#4B0807] flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              aria-label="Next period"
              className="w-8 h-8 rounded-lg border border-[#E5D7C6] bg-white hover:bg-[#FAF1E4] text-[#4B0807] flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>

            <div className="relative inline-flex items-center">
              <select
                value={monthKey}
                onChange={(e) => {
                  const opt = dynamicMonthOptions.find(
                    (o) => o.key === e.target.value
                  );
                  if (opt) {
                    hasUserNavigatedRef.current = true;
                    setViewYear(opt.year);
                    setViewMonth(opt.month);
                    setSelectedDateIso(toIsoDate(opt.year, opt.month, 1));
                  }
                }}
                aria-label="Select month and year"
                className="appearance-none bg-transparent pl-2 pr-6 py-1 text-sm font-black text-[#4B0807] outline-none cursor-pointer"
              >
                {dynamicMonthOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="absolute right-1 top-1/2 -translate-y-1/2 text-[#4B0807] pointer-events-none"
              />
            </div>

            <button
              type="button"
              onClick={jumpToToday}
              className="px-3 py-1.5 rounded-lg border border-[#E5D7C6] bg-[#FAF6EF] hover:bg-[#EFE4D6] text-xs font-semibold text-[#4B0807] cursor-pointer"
            >
              Today
            </button>
          </div>

          {/* Month / Week / Day View Switcher */}
          <div className="bg-[#FAF6EF] border border-[#E5D7C6] rounded-xl p-1 inline-flex items-center gap-1">
            {(
              [
                { id: "month", label: "Month", icon: <Calendar size={12} /> },
                { id: "week", label: "Week", icon: <Columns size={12} /> },
                { id: "day", label: "Day", icon: <Clock size={12} /> },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === m.id
                    ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                    : "text-[#4B0807] hover:bg-[#EFE4D6]/60 font-semibold"
                }`}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div
          role="group"
          aria-label="Event category filters"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            aria-pressed={categoryFilter === "all"}
            className={`px-3.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
              categoryFilter === "all"
                ? "bg-[#590907] text-[#FAF4EB]"
                : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
            }`}
          >
            All Events
          </button>

          {(
            [
              {
                id: "Festival",
                dotClass: "bg-[#B91C1C]",
              },
              {
                id: "Campaign",
                dotClass: "bg-[#EA580C]",
              },
              {
                id: "Product Launch",
                dotClass: "bg-[#16A34A]",
              },
              {
                id: "Brand Event",
                dotClass: "bg-[#7C3AED]",
              },
            ] as const
          ).map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setCategoryFilter(active ? "all" : cat.id)
                }
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#590907] text-[#FAF4EB]"
                    : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    active ? "bg-[#FAF4EB]" : cat.dotClass
                  }`}
                />
                <span>{cat.id}</span>
              </button>
            );
          })}
        </div>

        {/* Calendar Grid Area */}
        {viewMode === "month" && (
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              {/* Day Headers */}
              <div className="grid grid-cols-7 border-b border-[#EFE4D6]">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="py-2 text-center text-xs font-semibold text-[#5A534C]"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Date Cells */}
              <div className="grid grid-cols-7 border-l border-[#EFE4D6]">
                {monthGrid.map((cell) => {
                  if (!cell.iso || cell.dayNum === null) {
                    return (
                      <div
                        key={cell.key}
                        className="min-h-[84px] sm:min-h-[90px] border-r border-b border-[#EFE4D6] bg-white"
                      />
                    );
                  }

                  const cellEvents = eventsByDate.get(cell.iso) || [];
                  const isSelected = selectedDateIso === cell.iso;

                  return (
                    <div
                      key={cell.key}
                      onClick={() => setSelectedDateIso(cell.iso!)}
                      className={`min-h-[84px] sm:min-h-[90px] p-1.5 sm:p-2 border-r border-b border-[#EFE4D6] flex flex-col justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? "ring-2 ring-inset ring-[#590907] bg-[#FDF8F4] relative z-10"
                          : "bg-white hover:bg-[#FCF8F3]"
                      }`}
                    >
                      <span className="text-xs font-semibold text-[#3D2E28] leading-none">
                        {String(cell.dayNum).padStart(2, "0")}
                      </span>

                      <div className="space-y-1 mt-1.5">
                        {cellEvents.map((ev) => {
                          const style = getEventPillStyle(ev);
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDateIso(cell.iso!);
                                setSelectedEvent(ev);
                              }}
                              title={`${ev.title} (${ev.time})`}
                              className={`w-full rounded-md px-1.5 py-1 text-[10px] font-semibold flex items-center gap-1 truncate text-left transition-opacity hover:opacity-90 cursor-pointer ${style.badgeClass}`}
                            >
                              {style.icon}
                              <span className="truncate">{ev.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {viewMode === "week" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
            {weekDays.map((wd) => {
              const dayEvents = eventsByDate.get(wd.iso) || [];
              const isSelected = wd.iso === selectedDateIso;
              return (
                <div
                  key={wd.iso}
                  onClick={() => setSelectedDateIso(wd.iso)}
                  className={`rounded-xl border p-2.5 min-h-[140px] flex flex-col gap-2 cursor-pointer ${
                    isSelected
                      ? "border-[#590907] bg-[#FDF8F4]"
                      : "border-[#EFE4D6] bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#F2E9DC] pb-1.5">
                    <span className="text-[11px] font-bold text-[#6B655E]">
                      {wd.label}
                    </span>
                    <span className="text-xs font-black text-[#4B0807]">
                      {wd.monthLabel} {String(wd.dayNum).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {dayEvents.length === 0 ? (
                      <p className="text-[10px] text-[#9E958C]">No events</p>
                    ) : (
                      dayEvents.map((ev) => {
                        const style = getEventPillStyle(ev);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEvent(ev);
                            }}
                            className={`w-full rounded-md px-2 py-1 text-[10px] font-semibold flex items-center gap-1 text-left cursor-pointer ${style.badgeClass}`}
                          >
                            {style.icon}
                            <span className="truncate">{ev.title}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {viewMode === "day" && (
          <div className="rounded-xl border border-[#EFE4D6] bg-[#FCF9F5] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#4B0807]">
                Events on {selectedDateIso}
              </p>
              <button
                type="button"
                onClick={() => openAddModalForDate(selectedDateIso)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#590907] text-[#FAF4EB] text-[11px] font-bold cursor-pointer"
              >
                <Plus size={12} />
                <span>Add on This Date</span>
              </button>
            </div>
            {(eventsByDate.get(selectedDateIso) || []).length === 0 ? (
              <p className="text-xs text-[#6B655E]">
                No scheduled events on this date yet.
              </p>
            ) : (
              <div className="space-y-2">
                {(eventsByDate.get(selectedDateIso) || []).map((ev) => {
                  const style = getEventPillStyle(ev);
                  return (
                    <div
                      key={ev.id}
                      className="bg-white border border-[#EEE2D2] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${style.badgeClass}`}
                          >
                            {style.icon}
                            <span>{ev.category}</span>
                          </span>
                          <span className="text-[11px] text-[#8E857D]">
                            {ev.time}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#4B0807]">
                          {ev.title}
                        </p>
                        <p className="text-[11px] text-[#6B655E]">
                          {ev.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className="px-3 py-1.5 rounded-lg border border-[#DFC9B5] text-xs font-bold text-[#4B0807] hover:bg-[#FAF1E4] cursor-pointer shrink-0"
                      >
                        Details
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Suggested Campaign Opportunities */}
      <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
              <Wand2 size={15} />
            </span>
            <div>
              <h2 className="text-sm sm:text-[15px] font-black text-[#4B0807]">
                Suggested Campaign Opportunities
              </h2>
              <p className="text-xs text-[#6B655E] mt-0.5">
                Upcoming festivals and occasions you can plan for.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAllSuggestions((prev) => !prev)}
            className="text-xs font-bold text-[#4B0807] hover:underline whitespace-nowrap cursor-pointer"
          >
            {showAllSuggestions
              ? "Show Less ↑"
              : "View All Suggestions →"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-4">
          {visibleOpportunities.map((opp) => (
            <div
              key={opp.id}
              className="bg-white border border-[#EEE2D2] rounded-2xl p-3 flex flex-col justify-between shadow-2xs"
            >
              <div>
                <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#F7EFE4] border border-[#EFE4D6]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={opp.image}
                    alt={opp.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <h3 className="text-xs sm:text-[13px] font-bold text-[#4B0807] mt-3">
                  {opp.title}
                </h3>

                <div className="flex items-center gap-1.5 text-[11px] text-[#6B655E] mt-1">
                  <Calendar size={11} className="text-[#8E857D] shrink-0" />
                  <span>{opp.dateLabel}</span>
                </div>

                <p className="text-[11px] text-[#5A534C] mt-2 leading-relaxed">
                  {opp.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onOpenCreator({
                    title: opp.title,
                    headline: opp.title,
                    category: opp.campaignCategory,
                    campaign: opp.title,
                    description: opp.description,
                  })
                }
                className="mt-3.5 w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#8A4E4C]/55 bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] transition-colors cursor-pointer"
              >
                <Sparkles size={12} />
                <span>Create Campaign</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Add Event Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[#4B0807]">
                <Calendar size={16} />
                <span>Add Campaign Event</span>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close add event dialog"
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveNewEvent} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Event Title <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g. Winter Clearance Campaign"
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Time
                  </label>
                  <input
                    type="text"
                    value={draftTime}
                    onChange={(e) => setDraftTime(e.target.value)}
                    placeholder="12:00 PM"
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Category
                </label>
                <select
                  value={draftCategory}
                  onChange={(e) =>
                    setDraftCategory(e.target.value as EventItem["category"])
                  }
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                >
                  <option value="Festival">Festival</option>
                  <option value="Campaign">Campaign</option>
                  <option value="Product Launch">Product Launch</option>
                  <option value="Brand Event">Brand Event</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder="Campaign objective, channels, and deliverables..."
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Calendar Modal */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setUploadModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-calendar-heading"
            className="w-full max-w-[590px] max-h-[90dvh] overflow-y-auto bg-[#FAF6F1] border border-[#E5D7C4] rounded-[26px] p-5 sm:p-6 shadow-2xl space-y-4 sm:space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#EFE4D6]">
              <div className="flex items-start gap-3.5">
                <div className="relative w-11 h-11 rounded-full bg-[#FBEAE8] text-[#4B0807] flex items-center justify-center shrink-0">
                  <Calendar size={20} />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#F3C8C3] border-2 border-[#FAF6F1] text-[#590907] flex items-center justify-center"
                  >
                    <ArrowUp size={10} strokeWidth={2.75} />
                  </span>
                </div>

                <div>
                  <h2
                    id="upload-calendar-heading"
                    className="text-lg sm:text-[19px] font-black text-[#4B0807] leading-tight"
                  >
                    Upload Calendar
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[#7A7269] mt-0.5">
                    Upload your campaign calendar to plan and schedule events.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                aria-label="Close upload calendar dialog"
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitUploadCalendar} className="space-y-4 text-xs">
              {/* Row 1: Year + Calendar Type (No Company Name field) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#4B0807] mb-1.5">
                    Year <span className="text-[#C8372D]">*</span>
                  </label>
                  <div className="relative">
                    <select
                      aria-label="Year"
                      value={uploadYear}
                      onChange={(e) => setUploadYear(e.target.value)}
                      className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2.5 pr-9 text-xs font-medium text-[#220709] outline-none focus:border-[#590907] transition-colors cursor-pointer"
                    >
                      <option value="2025">2025</option>
                      <option value="2026">2026</option>
                      <option value="2027">2027</option>
                      <option value="2028">2028</option>
                    </select>
                    <ChevronDown
                      size={14}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B0807] pointer-events-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4B0807] mb-1.5">
                    Calendar Type <span className="text-[#C8372D]">*</span>
                  </label>
                  <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white focus-within:border-[#590907] transition-colors">
                    <Calendar
                      size={14}
                      className="ml-3.5 text-[#4B0807] shrink-0 pointer-events-none"
                    />
                    <select
                      aria-label="Calendar Type"
                      value={uploadCalendarType}
                      onChange={(e) => setUploadCalendarType(e.target.value)}
                      className="w-full appearance-none bg-transparent pl-2.5 pr-9 py-2.5 text-xs font-medium text-[#220709] outline-none cursor-pointer"
                    >
                      <option value="Campaign Calendar">Campaign Calendar</option>
                      <option value="Editorial Calendar">Editorial Calendar</option>
                      <option value="Festival Calendar">Festival Calendar</option>
                      <option value="Product Launch Calendar">
                        Product Launch Calendar
                      </option>
                    </select>
                    <ChevronDown
                      size={14}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4B0807] pointer-events-none"
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Upload File Drag & Drop Area */}
              <div>
                <label className="block text-xs font-bold text-[#4B0807] mb-1.5">
                  Upload File <span className="text-[#C8372D]">*</span>
                </label>

                <input
                  ref={uploadFileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.csv"
                  onChange={(e) => handleSelectUploadFile(e.target.files?.[0])}
                  className="hidden"
                />

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => uploadFileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      uploadFileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setUploadDragActive(true);
                  }}
                  onDragLeave={() => setUploadDragActive(false)}
                  onDrop={handleUploadDrop}
                  className={`rounded-2xl border-[1.5px] border-dashed px-6 py-5 sm:py-6 flex items-center justify-center gap-4 transition-colors cursor-pointer ${
                    uploadDragActive
                      ? "border-[#590907] bg-[#FAF0E8]"
                      : "border-[#DFCFC0] bg-[#FCF9F4] hover:border-[#590907]/45"
                  }`}
                >
                  <div className="w-13 h-13 rounded-full bg-[#FBE5E3] text-[#590907] flex items-center justify-center shrink-0">
                    {uploadedCalendarFile ? (
                      <FileText size={22} />
                    ) : (
                      <CloudUpload size={22} />
                    )}
                  </div>

                  {uploadedCalendarFile ? (
                    <div className="min-w-0 text-left">
                      <p className="text-xs sm:text-[13px] font-bold text-[#4B0807] truncate max-w-[290px]">
                        {uploadedCalendarFile.name}
                      </p>
                      <p className="text-[11px] text-[#6B655E] mt-0.5">
                        {Math.max(1, Math.round(uploadedCalendarFile.size / 1024))} KB
                        {" • "}
                        <span className="text-[#590907] font-semibold underline">
                          Click to replace file
                        </span>
                      </p>
                    </div>
                  ) : (
                    <div className="text-left">
                      <p className="text-xs sm:text-[13px] font-bold text-[#4B0807]">
                        Drag &amp; drop your calendar file here
                      </p>
                      <p className="text-xs text-[#6B655E] mt-0.5">
                        or click to browse
                      </p>
                      <p className="text-[11px] text-[#8E857D] mt-1">
                        Supports: PDF, DOC, DOCX, CSV &nbsp;•&nbsp; Max size: 10 MB
                      </p>
                    </div>
                  )}
                </div>

                {uploadError && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#B91C1C]">
                    {uploadError}
                  </p>
                )}
              </div>

              {/* Row 3: Collapsible Additional Details (Optional) */}
              <div className="rounded-2xl border border-[#ECE0D2] bg-[#FAF4EB]/65 p-4">
                <button
                  type="button"
                  onClick={() => setUploadAdditionalOpen((prev) => !prev)}
                  aria-expanded={uploadAdditionalOpen}
                  className="w-full flex items-center justify-between gap-2 text-xs font-bold text-[#4B0807] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Settings size={15} className="text-[#4B0807]" />
                    <span>Additional Details (Optional)</span>
                  </span>
                  {uploadAdditionalOpen ? (
                    <ChevronUp size={15} className="text-[#6B655E]" />
                  ) : (
                    <ChevronDown size={15} className="text-[#6B655E]" />
                  )}
                </button>

                {uploadAdditionalOpen && (
                  <div className="mt-3.5">
                    <label className="block text-xs font-bold text-[#4B0807] mb-1.5">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={uploadDescription}
                      onChange={(e) => setUploadDescription(e.target.value)}
                      placeholder="Add a brief note about this calendar..."
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2.5 text-xs text-[#220709] placeholder:text-[#9A9086] outline-none focus:border-[#590907] transition-colors resize-y"
                    />
                  </div>
                )}
              </div>

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={uploadingCalendar}
                  onClick={() => setUploadModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-[#590907]/35 bg-white hover:bg-[#FAF1E4] disabled:opacity-60 text-xs font-bold text-[#4B0807] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingCalendar}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#590907] hover:bg-[#3B0605] disabled:opacity-60 text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Upload size={14} />
                  <span>{uploadingCalendar ? "Uploading..." : "Upload Calendar"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event Detail Lightbox Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-semibold ${
                    getEventPillStyle(selectedEvent).badgeClass
                  }`}
                >
                  {getEventPillStyle(selectedEvent).icon}
                  <span>{selectedEvent.category}</span>
                </span>
                <h3 className="text-base font-black text-[#4B0807] mt-2">
                  {selectedEvent.title}
                </h3>
                <p className="text-[11px] text-[#6B655E] mt-0.5">
                  {selectedEvent.month} {selectedEvent.day} · {selectedEvent.time}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-[#4A433D] leading-relaxed">
              {selectedEvent.description}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFE4D6]">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white text-xs font-bold text-[#4B0807] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const ev = selectedEvent;
                  setSelectedEvent(null);
                  onOpenCreator({
                    title: ev.title,
                    headline: ev.title,
                    category: ev.category,
                    description: ev.description,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                <Sparkles size={12} />
                <span>Create Campaign in Studio</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
