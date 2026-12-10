"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  LayoutGrid,
  List,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { CreatorInitialValues } from "./AiPostCreatorView";
import { PlatformId, SocialIconBadge } from "./SocialIconBadge";
import { DashboardSectionId, PostItem } from "./dashboardData";

interface MyPostsSectionProps {
  posts: PostItem[];
  onUpdatePostStatus: (postId: string, nextStatus: PostItem["status"]) => void;
  onPublishPost?: (postId: string) => Promise<void> | void;
  onCreatePost: (post: PostItem) => void;
  onDeletePost: (postId: string) => void;
  onNavigate: (section: DashboardSectionId) => void;
  onOpenCreator: (initial?: CreatorInitialValues) => void;
  onShowToast: (msg: string) => void;
}

type CategoryTab = "all" | "attention" | "scheduled" | "published";
type SortOption = "latest" | "oldest" | "title";
type DateRangeOption = "all" | "7" | "30" | "90";

const PAGE_SIZE = 6;

const PLATFORM_LABELS: Record<PlatformId, string> = {
  instagram: "Instagram",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  twitter: "Twitter",
};

const STATUS_BADGE_MAP: Record<
  PostItem["status"],
  { label: string; className: string; icon: React.ReactNode }
> = {
  approved: {
    label: "Approved",
    className: "bg-[#E4F7EA] text-[#15803D]",
    icon: <Check size={11} strokeWidth={2.5} />,
  },
  draft: {
    label: "Draft",
    className: "bg-[#EEF2F6] text-[#475569]",
    icon: <Pencil size={10} />,
  },
  pending: {
    label: "Pending Review",
    className: "bg-[#EFE8FF] text-[#6D28D9]",
    icon: <Clock size={10} />,
  },
  scheduled: {
    label: "Scheduled",
    className: "bg-[#FEF3C7] text-[#B45309]",
    icon: <Calendar size={10} />,
  },
  published: {
    label: "Published",
    className: "bg-[#DCFCE7] text-[#15803D]",
    icon: <Send size={10} />,
  },
  failed: {
    label: "Failed",
    className: "bg-[#FEE2E2] text-[#B91C1C]",
    icon: <Clock size={10} />,
  },
};

function parseDisplayDate(dateStr?: string): number {
  if (!dateStr) return 0;
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Renders the post card thumbnail artwork, layering sharp DesiQo poster branding
 * and promotional copy when structured poster metadata is provided.
 */
function PostPosterThumbnail({
  post,
  expanded = false,
}: {
  post: PostItem;
  expanded?: boolean;
}) {
  const isLight = post.posterVariant === "light";

  return (
    <div
      className={`relative overflow-hidden border border-[#EFE4D6] bg-[#2D0505] select-none ${
        expanded ? "w-full h-56 rounded-2xl" : "w-[104px] h-[74px] sm:w-[126px] sm:h-[88px] rounded-xl shrink-0"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={post.image}
        alt={post.title}
        className="w-full h-full object-cover"
      />

      {post.posterHeadline && (
        <div
          className={`absolute inset-0 flex flex-col justify-between ${
            expanded ? "p-5" : "p-2"
          }`}
        >
          <div className="flex items-center gap-1">
            <span
              className={`rounded flex items-center justify-center font-black ${
                expanded ? "w-5 h-5 text-[10px]" : "w-3.5 h-3.5 text-[7px]"
              } ${
                isLight
                  ? "bg-[#4B0807] text-[#FAF4EB]"
                  : "bg-white text-[#4B0807]"
              }`}
            >
              D
            </span>
            <span
              className={`font-bold tracking-wider uppercase ${
                expanded ? "text-[11px]" : "text-[7px]"
              } ${isLight ? "text-[#4B0807]" : "text-white/95"}`}
            >
              DESIQO
            </span>
          </div>

          <div className={expanded ? "max-w-[58%]" : "max-w-[78px]"}>
            <p
              className={`font-extrabold leading-[1.12] ${
                expanded ? "text-xl" : "text-[10px]"
              } ${isLight ? "text-[#1E0808]" : "text-[#FFF6EA]"}`}
            >
              {post.posterHeadline}
            </p>
            {post.posterBadge && (
              <span
                className={`inline-block rounded font-extrabold leading-none ${
                  expanded
                    ? "mt-2.5 px-3 py-1.5 text-xs"
                    : "mt-1 px-1.5 py-0.5 text-[7px]"
                } ${
                  isLight
                    ? "bg-[#590907] text-[#FAF4EB]"
                    : "bg-[#E68A1E] text-[#1E0808]"
                }`}
              >
                {post.posterBadge}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Renders the full My Posts management view with KPI summary cards, multi-filter
 * controls, grid/list layout modes, card workflow actions, and pagination.
 */
export function MyPostsSection({
  posts,
  onUpdatePostStatus,
  onPublishPost,
  onCreatePost,
  onDeletePost,
  onNavigate,
  onOpenCreator,
  onShowToast,
}: MyPostsSectionProps) {
  const [activeTab, setActiveTab] = useState<CategoryTab>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<"all" | PlatformId>(
    "all"
  );
  const [campaignFilter, setCampaignFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | PostItem["status"]>(
    "all"
  );
  const [sortBy, setSortBy] = useState<SortOption>("latest");
  const [dateRange, setDateRange] = useState<DateRangeOption>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [viewingPost, setViewingPost] = useState<PostItem | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        openMenuPostId &&
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuPostId(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [openMenuPostId]);

  const counts = useMemo(() => {
    const attention = posts.filter(
      (p) => p.status === "draft" || p.status === "pending"
    ).length;
    const scheduled = posts.filter(
      (p) => p.status === "approved" || p.status === "scheduled"
    ).length;
    const published = posts.filter((p) => p.status === "published").length;
    return {
      total: posts.length,
      attention,
      scheduled,
      published,
    };
  }, [posts]);

  const campaignOptions = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      if (p.campaign) set.add(p.campaign);
    });
    return Array.from(set);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (
        activeTab === "attention" &&
        p.status !== "draft" &&
        p.status !== "pending"
      ) {
        return false;
      }
      if (
        activeTab === "scheduled" &&
        p.status !== "approved" &&
        p.status !== "scheduled"
      ) {
        return false;
      }
      if (activeTab === "published" && p.status !== "published") {
        return false;
      }
      if (platformFilter !== "all" && p.platform !== platformFilter) {
        return false;
      }
      if (campaignFilter !== "all" && p.campaign !== campaignFilter) {
        return false;
      }
      if (statusFilter !== "all" && p.status !== statusFilter) {
        return false;
      }
      if (dateRange !== "all") {
        const limit = Number(dateRange);
        if ((p.daysWindow ?? 7) > limit) return false;
      }
      if (q) {
        const haystack =
          `${p.title} ${p.campaign || ""} ${p.tag} ${p.caption}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "oldest") {
      return [...list].sort(
        (a, b) =>
          parseDisplayDate(a.updatedAt || a.createdAt) -
          parseDisplayDate(b.updatedAt || b.createdAt)
      );
    }
    if (sortBy === "title") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [
    posts,
    activeTab,
    platformFilter,
    campaignFilter,
    statusFilter,
    dateRange,
    searchQuery,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = filteredPosts.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE;
  const pagePosts = filteredPosts.slice(startIdx, startIdx + PAGE_SIZE);
  const showingFrom = filteredPosts.length === 0 ? 0 : startIdx + 1;
  const showingTo = startIdx + pagePosts.length;

  const selectTab = (tab: CategoryTab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const renderActionButtons = (post: PostItem, compact = false) => {
    if (post.status === "approved") {
      return (
        <div className={`flex items-center gap-2 ${compact ? "" : "w-full"}`}>
          <button
            type="button"
            onClick={() => setViewingPost(post)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#220709] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Eye size={13} />
            <span>View Details</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdatePostStatus(post.id, "scheduled");
              onShowToast(`Scheduled "${post.title}" for publishing.`);
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-xs font-bold text-[#FAF4EB] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Calendar size={13} />
            <span>Schedule Post</span>
          </button>
        </div>
      );
    }

    if (post.status === "draft") {
      return (
        <button
          type="button"
          onClick={() =>
            onOpenCreator({
              title: post.title,
              platform: post.platform,
              campaign: post.campaign,
              description: post.caption,
              headline: post.title,
            })
          }
          className={`${
            compact ? "px-4" : "w-full"
          } inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[#D8B4AF] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] whitespace-nowrap transition-colors cursor-pointer`}
        >
          <Pencil size={13} />
          <span>Continue Editing</span>
        </button>
      );
    }

    if (post.status === "pending") {
      return (
        <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "w-full"}`}>
          <button
            type="button"
            onClick={() => {
              onUpdatePostStatus(post.id, "draft");
              onShowToast(
                `Changes requested for "${post.title}" — moved to Drafts.`
              );
            }}
            className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#220709] whitespace-nowrap transition-colors cursor-pointer"
          >
            <MessageSquare size={13} />
            <span>Request Changes</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdatePostStatus(post.id, "approved");
              onShowToast(`Approved "${post.title}". Ready to schedule.`);
            }}
            className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-xs font-bold text-[#FAF4EB] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Check size={13} />
            <span>Approve</span>
          </button>
        </div>
      );
    }

    if (post.status === "scheduled") {
      return (
        <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "w-full"}`}>
          <button
            type="button"
            onClick={() => setViewingPost(post)}
            className="flex-1 min-w-[104px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#220709] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Eye size={13} />
            <span>View Details</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (onPublishPost) {
                void onPublishPost(post.id);
              } else {
                onUpdatePostStatus(post.id, "published");
                onShowToast(`Published "${post.title}" now.`);
              }
            }}
            className="flex-1 min-w-[104px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-xs font-bold text-[#FAF4EB] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Send size={13} />
            <span>Publish Now</span>
          </button>
        </div>
      );
    }

    return (
      <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "w-full"}`}>
        <button
          type="button"
          onClick={() => setViewingPost(post)}
          className="flex-1 min-w-[104px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#220709] whitespace-nowrap transition-colors cursor-pointer"
        >
          <Eye size={13} />
          <span>View Details</span>
        </button>
        <button
          type="button"
          onClick={() => setViewingPost(post)}
          className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFC9B5] bg-[#FAF1E4] hover:bg-[#F2E3D0] text-xs font-bold text-[#4B0807] whitespace-nowrap transition-colors cursor-pointer"
        >
          <ExternalLink size={13} />
          <span>View Post</span>
        </button>
      </div>
    );
  };

  return (
    <div ref={menuContainerRef} className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-[22px] font-black text-[#1E0808] tracking-tight">
            My Posts
          </h1>
          <p className="text-xs text-[#6B655E] mt-0.5">
            Manage, review, edit and publish your social media content.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate("ai-studio")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Sparkles size={14} />
            <span>AI Content Studio</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCreator({})}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Create New Post</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => selectTab("all")}
          className="text-left bg-[#FAF6EF] hover:bg-[#F6EFE3] border border-[#EEDBC5] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
        >
          <div className="w-11 h-11 rounded-xl bg-[#F4DFCA] text-[#8A4E22] flex items-center justify-center shrink-0">
            <Layers size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">Total Posts</p>
            <p className="text-2xl font-black text-[#1E0808] leading-tight mt-0.5">
              {counts.total}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => selectTab("attention")}
          className="text-left bg-[#FFF9F4] hover:bg-[#FFF3E8] border border-[#F6DFC9] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
        >
          <div className="w-11 h-11 rounded-xl bg-[#FDE2CC] text-[#EA580C] flex items-center justify-center shrink-0">
            <Clock size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">Needs Attention</p>
            <p className="text-2xl font-black text-[#1E0808] leading-tight mt-0.5">
              {counts.attention}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => selectTab("scheduled")}
          className="text-left bg-[#FAF7FF] hover:bg-[#F4EEFF] border border-[#E7DAFB] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
        >
          <div className="w-11 h-11 rounded-xl bg-[#E8DDFC] text-[#7C3AED] flex items-center justify-center shrink-0">
            <Calendar size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">Scheduled</p>
            <p className="text-2xl font-black text-[#1E0808] leading-tight mt-0.5">
              {counts.scheduled}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => selectTab("published")}
          className="text-left bg-[#F3FCF6] hover:bg-[#EAF8EE] border border-[#C9EED4] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
        >
          <div className="w-11 h-11 rounded-xl bg-[#CFEED8] text-[#15803D] flex items-center justify-center shrink-0">
            <Send size={19} />
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B655E]">Published</p>
            <p className="text-2xl font-black text-[#1E0808] leading-tight mt-0.5">
              {counts.published}
            </p>
          </div>
        </button>
      </div>

      {/* Category Tabs + View Toggle Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-white border border-[#EEE2D2] rounded-2xl p-1.5 inline-flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => selectTab("all")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
              activeTab === "all"
                ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                : "border border-[#E5D7C6] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
            }`}
          >
            <LayoutGrid size={13} />
            <span>All Posts ({counts.total})</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("attention")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "attention"
                ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                : "border border-[#E5D7C6] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
            }`}
          >
            <AlertTriangle
              size={13}
              className={
                activeTab === "attention" ? "text-[#FAF4EB]" : "text-[#EA580C]"
              }
            />
            <span>Needs Attention ({counts.attention})</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("scheduled")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "scheduled"
                ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                : "border border-[#E5D7C6] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
            }`}
          >
            <Calendar
              size={13}
              className={
                activeTab === "scheduled" ? "text-[#FAF4EB]" : "text-[#7C3AED]"
              }
            />
            <span>Scheduled ({counts.scheduled})</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("published")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "published"
                ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                : "border border-[#E5D7C6] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
            }`}
          >
            <Send
              size={13}
              className={
                activeTab === "published" ? "text-[#FAF4EB]" : "text-[#15803D]"
              }
            />
            <span>Published ({counts.published})</span>
          </button>
        </div>

        {/* Grid / List View Switcher */}
        <div className="bg-white border border-[#EEE2D2] rounded-xl p-1 inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Grid view"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              viewMode === "grid"
                ? "bg-[#590907] text-[#FAF4EB]"
                : "text-[#4B0807] hover:bg-[#FAF1E4]"
            }`}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="List view"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              viewMode === "list"
                ? "bg-[#590907] text-[#FAF4EB]"
                : "text-[#4B0807] hover:bg-[#FAF1E4]"
            }`}
          >
            <List size={15} />
          </button>
        </div>
      </div>

      {/* Search & Filter Dropdown Bar */}
      <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E857D] pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search posts by title, campaign..."
            aria-label="Search posts"
            className="w-full rounded-xl border border-[#DFD2C1] bg-white pl-9 pr-3.5 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
          />
        </div>

        {/* Platform Filter */}
        <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 shrink-0 focus-within:border-[#590907]">
          <SocialIconBadge
            id={platformFilter === "all" ? "instagram" : platformFilter}
            size="sm"
            variant="clean"
          />
          <select
            value={platformFilter}
            onChange={(e) => {
              setPlatformFilter(e.target.value as "all" | PlatformId);
              setCurrentPage(1);
            }}
            aria-label="Filter by platform"
            className="appearance-none bg-transparent pl-2 pr-6 text-xs font-semibold text-[#220709] outline-none cursor-pointer"
          >
            <option value="all">Platform</option>
            <option value="instagram">Instagram</option>
            <option value="linkedin">LinkedIn</option>
            <option value="facebook">Facebook</option>
            <option value="twitter">Twitter</option>
          </select>
          <ChevronDown
            size={13}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
          />
        </div>

        {/* Campaign Filter */}
        <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 shrink-0 focus-within:border-[#590907]">
          <Layers size={13} className="text-[#8A4E22] shrink-0" />
          <select
            value={campaignFilter}
            onChange={(e) => {
              setCampaignFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by campaign"
            className="appearance-none bg-transparent pl-2 pr-6 text-xs font-semibold text-[#220709] outline-none cursor-pointer"
          >
            <option value="all">Campaign</option>
            {campaignOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
          />
        </div>

        {/* Status Filter */}
        <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 shrink-0 focus-within:border-[#590907]">
          <Tag size={13} className="text-[#C25E28] shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | PostItem["status"]);
              setCurrentPage(1);
            }}
            aria-label="Filter by status"
            className="appearance-none bg-transparent pl-2 pr-6 text-xs font-semibold text-[#220709] outline-none cursor-pointer"
          >
            <option value="all">Status</option>
            <option value="approved">Approved</option>
            <option value="draft">Draft</option>
            <option value="pending">Pending Review</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
          </select>
          <ChevronDown
            size={13}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
          />
        </div>

        {/* Sort By */}
        <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 shrink-0 focus-within:border-[#590907]">
          <ArrowDown size={13} className="text-[#4B0807] shrink-0" />
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortOption);
              setCurrentPage(1);
            }}
            aria-label="Sort posts"
            className="appearance-none bg-transparent pl-1.5 pr-6 text-xs font-semibold text-[#220709] outline-none cursor-pointer"
          >
            <option value="latest">Sort By: Latest</option>
            <option value="oldest">Sort By: Oldest</option>
            <option value="title">Sort By: Title A–Z</option>
          </select>
          <ChevronDown
            size={13}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
          />
        </div>

        {/* Date Range Filter */}
        <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 shrink-0 focus-within:border-[#590907]">
          <Calendar size={13} className="text-[#4B0807] shrink-0" />
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as DateRangeOption);
              setCurrentPage(1);
            }}
            aria-label="Filter by date range"
            className="appearance-none bg-transparent pl-2 pr-6 text-xs font-semibold text-[#220709] outline-none cursor-pointer"
          >
            <option value="all">Date Range</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </select>
          <ChevronDown
            size={13}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
          />
        </div>
      </div>

      {/* Empty Filter State */}
      {pagePosts.length === 0 ? (
        <div className="bg-white border border-[#EEE2D2] rounded-2xl p-10 text-center space-y-2.5">
          <p className="text-sm font-bold text-[#4B0807]">
            No posts match your current filters
          </p>
          <p className="text-xs text-[#6B655E]">
            Try clearing your search query or switching to All Posts.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab("all");
              setSearchQuery("");
              setPlatformFilter("all");
              setCampaignFilter("all");
              setStatusFilter("all");
              setDateRange("all");
              setCurrentPage(1);
            }}
            className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === "grid" ? (
        /* Responsive Post Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {pagePosts.map((post) => {
            const statusCfg = STATUS_BADGE_MAP[post.status];
            return (
              <div
                key={post.id}
                className="relative bg-white border border-[#EEDFCC] rounded-2xl p-4 shadow-[0_2px_8px_rgba(89,9,7,0.03)] flex flex-col justify-between"
              >
                <div>
                  {/* Card Top: Title + Options Menu */}
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-[#1E0808] truncate">
                      {post.title}
                    </h3>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuPostId((prev) =>
                            prev === post.id ? null : post.id
                          )
                        }
                        aria-label={`Post actions for ${post.title}`}
                        className="p-1.5 rounded-lg text-[#6B655E] hover:text-[#4B0807] hover:bg-[#FAF1E4] cursor-pointer"
                      >
                        <MoreVertical size={15} />
                      </button>

                      {openMenuPostId === post.id && (
                        <div className="absolute right-0 top-6 z-20 w-40 bg-white border border-[#E2D3BE] rounded-xl shadow-lg py-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuPostId(null);
                              setViewingPost(post);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[#4B0807] hover:bg-[#FAF1E4] flex items-center gap-2 cursor-pointer"
                          >
                            <Eye size={12} />
                            <span>View Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuPostId(null);
                              onOpenCreator({
                                title: post.title,
                                platform: post.platform,
                                campaign: post.campaign,
                                description: post.caption,
                                headline: post.title,
                              });
                            }}
                            className="w-full px-3 py-1.5 text-left text-[#4B0807] hover:bg-[#FAF1E4] flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil size={12} />
                            <span>Edit in Studio</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuPostId(null);
                              onCreatePost({
                                ...post,
                                id: `post-copy-${Date.now()}`,
                                title: `${post.title} (Copy)`,
                                status: "draft",
                                updatedAt: "Nov 30, 2026",
                                version: "V1",
                              });
                              onShowToast(`Duplicated "${post.title}" as draft.`);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[#4B0807] hover:bg-[#FAF1E4] flex items-center gap-2 cursor-pointer"
                          >
                            <Copy size={12} />
                            <span>Duplicate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuPostId(null);
                              onDeletePost(post.id);
                              onShowToast(`Removed "${post.title}".`);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[#B91C1C] hover:bg-[#FDECE7] flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 size={12} />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Middle: Metadata Left + Thumbnail Right */}
                  <div className="flex items-start justify-between gap-3 mt-1.5">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <SocialIconBadge
                          id={post.platform}
                          size="sm"
                          variant="clean"
                        />
                        <span className="text-xs font-medium text-[#5A534C]">
                          {PLATFORM_LABELS[post.platform]}
                        </span>
                      </div>

                      <div>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusCfg.className}`}
                        >
                          {statusCfg.icon}
                          <span>{statusCfg.label}</span>
                        </span>
                      </div>

                      <div className="space-y-1 pt-0.5 text-[11px] text-[#5A534C]">
                        <div className="flex items-center gap-1.5">
                          <FileText size={11} className="text-[#8E857D] shrink-0" />
                          <span className="truncate">
                            Created: {post.createdAt || "Nov 27, 2026"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock size={11} className="text-[#8E857D] shrink-0" />
                          <span className="truncate">
                            Updated: {post.updatedAt || "Nov 28, 2026"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Layers size={11} className="text-[#8E857D] shrink-0" />
                          <span>Version: {post.version || "V1"}</span>
                        </div>
                      </div>
                    </div>

                    <PostPosterThumbnail post={post} />
                  </div>
                </div>

                {/* Card Bottom Action Buttons */}
                <div className="mt-4 pt-1">{renderActionButtons(post)}</div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View Mode */
        <div className="space-y-3">
          {pagePosts.map((post) => {
            const statusCfg = STATUS_BADGE_MAP[post.status];
            return (
              <div
                key={post.id}
                className="bg-white border border-[#EEDFCC] rounded-2xl p-4 flex flex-wrap lg:flex-nowrap items-center justify-between gap-4 shadow-[0_2px_8px_rgba(89,9,7,0.03)]"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <PostPosterThumbnail post={post} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#1E0808] truncate">
                        {post.title}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusCfg.className}`}
                      >
                        {statusCfg.icon}
                        <span>{statusCfg.label}</span>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#5A534C]">
                      <span className="inline-flex items-center gap-1.5">
                        <SocialIconBadge
                          id={post.platform}
                          size="sm"
                          variant="clean"
                        />
                        <span>{PLATFORM_LABELS[post.platform]}</span>
                      </span>
                      <span>Created: {post.createdAt || "Nov 27, 2026"}</span>
                      <span>Updated: {post.updatedAt || "Nov 28, 2026"}</span>
                      <span>Version: {post.version || "V1"}</span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  {renderActionButtons(post, true)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Pagination Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-[#6B655E]">
          Showing{" "}
          <span className="font-bold text-[#1E0808]">
            {showingFrom} – {showingTo}
          </span>{" "}
          of{" "}
          <span className="font-bold text-[#1E0808]">
            {filteredPosts.length}
          </span>{" "}
          posts
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            aria-label="Previous posts page"
            className="w-8 h-8 rounded-full border border-[#DFD2C1] bg-white text-[#4B0807] flex items-center justify-center disabled:opacity-45 hover:bg-[#FAF1E4] cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft size={14} />
          </button>

          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
            (pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                  safePage === pageNum
                    ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                    : "text-[#4B0807] hover:bg-[#FAF1E4]"
                }`}
              >
                {pageNum}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            aria-label="Next posts page"
            className="w-8 h-8 rounded-full border border-[#DFD2C1] bg-white text-[#4B0807] flex items-center justify-center disabled:opacity-45 hover:bg-[#FAF1E4] cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* View Details / View Post Lightbox Modal */}
      {viewingPost && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingPost(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-[#1E0808]">
                  {viewingPost.title}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#590907]">
                    <SocialIconBadge
                      id={viewingPost.platform}
                      size="sm"
                      variant="clean"
                    />
                    <span>{PLATFORM_LABELS[viewingPost.platform]}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      STATUS_BADGE_MAP[viewingPost.status].className
                    }`}
                  >
                    {STATUS_BADGE_MAP[viewingPost.status].icon}
                    <span>{STATUS_BADGE_MAP[viewingPost.status].label}</span>
                  </span>
                  {viewingPost.campaign && (
                    <span className="text-[11px] text-[#6B655E]">
                      · {viewingPost.campaign}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewingPost(null)}
                aria-label="Close post details"
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <PostPosterThumbnail post={viewingPost} expanded />

            <div className="space-y-2 text-xs text-[#4A433D]">
              <p className="leading-relaxed">{viewingPost.caption}</p>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#6B655E] pt-1">
                <span>Created: {viewingPost.createdAt || "Nov 27, 2026"}</span>
                <span>Updated: {viewingPost.updatedAt || "Nov 28, 2026"}</span>
                <span>Version: {viewingPost.version || "V1"}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#EFE4D6]">
              <button
                type="button"
                onClick={() => {
                  const current = viewingPost;
                  setViewingPost(null);
                  onOpenCreator({
                    title: current.title,
                    platform: current.platform,
                    campaign: current.campaign,
                    description: current.caption,
                    headline: current.title,
                  });
                }}
                className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
              >
                Edit in Studio
              </button>
              {viewingPost.status === "approved" && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePostStatus(viewingPost.id, "scheduled");
                    setViewingPost(null);
                    onShowToast(
                      `Scheduled "${viewingPost.title}" for publishing.`
                    );
                  }}
                  className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  Schedule Post
                </button>
              )}
              {viewingPost.status === "scheduled" && (
                <button
                  type="button"
                  onClick={() => {
                    if (onPublishPost) {
                      void onPublishPost(viewingPost.id);
                    } else {
                      onUpdatePostStatus(viewingPost.id, "published");
                      onShowToast(`Published "${viewingPost.title}" now.`);
                    }
                    setViewingPost(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  Publish Now
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
