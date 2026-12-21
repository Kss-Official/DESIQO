"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  KeyRound,
  Link2,
  Link2Off,
  Lock,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { AiContentStudioSection } from "./AiContentStudioSection";
import { AnalyticsReportsSection } from "./AnalyticsReportsSection";
import { CreatorInitialValues } from "./AiPostCreatorView";
import { BusinessProfileSection } from "./BusinessProfileSection";
import { EventCalendarSection } from "./EventCalendarSection";
import { MediaLibrarySection } from "./MediaLibrarySection";
import { MyPostsSection } from "./MyPostsSection";
import { NotificationsSection } from "./NotificationsSection";
import { PostSchedulingSection } from "./PostSchedulingSection";
import { SettingsSection } from "./SettingsSection";
import { SocialIconBadge, PlatformId } from "./SocialIconBadge";
import {
  DashboardSectionId,
  EventItem,
  GeneratedImageItem,
  NotificationItem,
  OnboardingProfileData,
  PostItem,
  SocialChannelItem,
  SocialPermissions,
  TimeRangeKey,
} from "./dashboardData";

interface SectionViewProps {
  activeSection: DashboardSectionId;
  timeRange: TimeRangeKey;
  onTimeRangeChange: (next: TimeRangeKey) => void;
  profile: OnboardingProfileData;
  onSaveProfile: (next: OnboardingProfileData) => void;
  channels: SocialChannelItem[];
  socialPermissions?: SocialPermissions | null;
  onRefreshAccounts?: () => void;
  refreshingAccounts?: boolean;
  onToggleChannel: (id: PlatformId, handle?: string) => void;
  onRefreshChannelToken?: (id: PlatformId) => void;
  refreshingChannelId?: PlatformId | null;
  onSyncChannel?: (id: PlatformId) => void;
  posts: PostItem[];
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
  events: EventItem[];
  onAddEvent: (ev: EventItem, options?: { skipPersist?: boolean }) => void;
  images: GeneratedImageItem[];
  onOpenGenerateModal?: () => void;
  onSelectImagePreview?: (img: GeneratedImageItem) => void;
  analytics?: {
    startupId?: string;
    kpis?: {
      totalPosts?: number;
      publishedPosts?: number;
      totalViews?: number;
      totalImpressions?: number;
      totalReach?: number;
      totalLikes?: number;
      totalComments?: number;
      engagementRate?: number;
    };
    dailySeries?: Array<{
      date?: string;
      dateLabel?: string;
      views?: number;
      likes?: number;
      comments?: number;
      interactions?: number;
      posts?: number;
      postsCreated?: number;
    }>;
    platformBreakdown?: Array<{
      platform: string;
      totalPosts?: number;
      total_posts?: number;
      publishedPosts?: number;
      totalViews?: number;
      views?: number;
      totalLikes?: number;
      totalComments?: number;
      totalInteractions?: number;
    }>;
    topPosts?: Array<{
      id: string;
      title: string;
      platform: string;
      status: string;
      campaign?: string;
      views: number;
      likes: number;
      comments: number;
      interactions: number;
      reach: number;
      impressions: number;
      engagementRate: number;
    }>;
    campaignBreakdown?: Array<{
      campaign: string;
      posts: number;
      publishedPosts?: number;
      views: number;
      likes: number;
      comments: number;
      reach: number;
      engagementRate: number;
    }>;
  } | null;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onToggleNotificationRead?: (id: string, unread: boolean) => void;
  onDismissNotification?: (id: string) => void;
  onNavigate: (section: DashboardSectionId) => void;
  onOpenCreator?: (initial?: CreatorInitialValues) => void;
  initialCreatorValues?: CreatorInitialValues | null;
  onClearExternalCreator?: () => void;
  onShowToast: (msg: string) => void;
}

/**
 * Renders the interactive workspace view corresponding to any secondary sidebar tab.
 */
export function DashboardSecondarySection({
  activeSection,
  timeRange,
  onTimeRangeChange,
  profile,
  onSaveProfile,
  channels,
  socialPermissions = null,
  onRefreshAccounts,
  refreshingAccounts = false,
  onToggleChannel,
  onRefreshChannelToken,
  refreshingChannelId = null,
  onSyncChannel,
  posts,
  onUpdatePostStatus,
  onPublishPost,
  onCreatePost,
  onDeletePost,
  onReschedulePost,
  events,
  onAddEvent,
  images,
  analytics,
  notifications,
  onMarkAllRead,
  onToggleNotificationRead,
  onDismissNotification,
  onNavigate,
  onOpenCreator,
  initialCreatorValues,
  onClearExternalCreator,
  onShowToast,
}: SectionViewProps) {
  const [platformFilter, setPlatformFilter] = useState<
    "all" | "connected" | "not-connected"
  >("all");
  const [managingChannelId, setManagingChannelId] =
    useState<PlatformId | null>(null);
  const [connectionsInfoOpen, setConnectionsInfoOpen] = useState(false);
  const manageMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!managingChannelId) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        manageMenuRef.current &&
        !manageMenuRef.current.contains(e.target as Node)
      ) {
        setManagingChannelId(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setManagingChannelId(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [managingChannelId]);

  if (activeSection === "business-profile") {
    return (
      <BusinessProfileSection
        profile={profile}
        onSaveProfile={onSaveProfile}
        onNavigate={onNavigate}
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSection === "social-accounts") {
    const canManageAccounts = socialPermissions?.canConnect ?? true;
    const canRefreshAccounts = socialPermissions?.canRefresh ?? true;
    const canDisconnectAccounts = socialPermissions?.canDisconnect ?? true;
    const connectedCount = channels.filter((ch) => ch.connected).length;
    const attentionCount = channels.filter(
      (ch) =>
        ch.connectionStatus === "error" ||
        ch.connectionStatus === "expired" ||
        (ch.connected &&
          (ch.tokenHealth === "Expiring Soon" || ch.tokenHealth === "Expired"))
    ).length;
    const notConnectedCount = channels.length - connectedCount;

    const filteredChannels = channels.filter((ch) => {
      if (platformFilter === "connected") return ch.connected;
      if (platformFilter === "not-connected") return !ch.connected;
      return true;
    });

    const summaryCards = [
      {
        label: "Connected",
        sublabel: "Accounts linked and active",
        count: connectedCount,
        iconBg: "bg-[#E2F3E5] text-[#15803D]",
        icon: <Link2 size={18} />,
      },
      {
        label: "Needs Attention",
        sublabel: "Reconnect or update access",
        count: attentionCount,
        iconBg: "bg-[#FEE9D4] text-[#D97706]",
        icon: <Clock size={18} />,
      },
      {
        label: "Not Connected",
        sublabel: "Platforms you can connect",
        count: notConnectedCount,
        iconBg: "bg-[#FDE5DC] text-[#DC2626]",
        icon: <Link2Off size={18} />,
      },
    ];

    const securityFeatures = [
      {
        title: "Secure OAuth",
        subtitle: "Authentication",
        icon: <Lock size={14} className="text-[#590907] shrink-0 mt-0.5" />,
      },
      {
        title: "Automatic",
        subtitle: "Token Refresh",
        icon: (
          <RefreshCw size={14} className="text-[#590907] shrink-0 mt-0.5" />
        ),
      },
      {
        title: "Reconnect",
        subtitle: "When Authorization Expires",
        icon: (
          <ShieldCheck size={14} className="text-[#590907] shrink-0 mt-0.5" />
        ),
      },
    ];

    return (
      <div className="space-y-6">
        {/* Page Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#4B0807] tracking-tight">
            Social Media Accounts
          </h1>
          <p className="text-xs text-[#6B655E] mt-1">
            Connect and manage your social media accounts to publish and schedule
            content through DesiQo.
          </p>
        </div>

        {/* 3 Connection Summary KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {summaryCards.map((card) => (
            <div
              key={card.label}
              className="bg-[#FAF5F0] border border-[#EADBCC] rounded-2xl px-5 py-4 flex items-center gap-4 shadow-2xs"
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}
              >
                {card.icon}
              </div>
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-2xl font-black text-[#220709] leading-none">
                  {card.count}
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-bold text-[#4B0807]">
                    {card.label}
                  </p>
                  <p className="text-[11px] text-[#7A7269] mt-0.5 truncate">
                    {card.sublabel}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Platforms Subheader & Filter */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-black text-[#4B0807]">
              Your Social Platforms
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {onRefreshAccounts && (
                <button
                  type="button"
                  disabled={refreshingAccounts}
                  onClick={onRefreshAccounts}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD2C1] bg-white hover:bg-[#FAF1E4] disabled:opacity-60 px-3.5 py-1.5 text-xs font-semibold text-[#4B0807] transition-colors cursor-pointer"
                >
                  <RefreshCw
                    size={12}
                    className={refreshingAccounts ? "animate-spin" : ""}
                  />
                  <span>{refreshingAccounts ? "Refreshing..." : "Refresh Status"}</span>
                </button>
              )}
              <div className="relative">
                <select
                  value={platformFilter}
                  onChange={(e) =>
                    setPlatformFilter(
                      e.target.value as "all" | "connected" | "not-connected"
                    )
                  }
                  aria-label="Filter social platforms"
                  className="appearance-none rounded-full border border-[#DFD2C1] bg-white px-4 py-1.5 pr-8 text-xs font-semibold text-[#4B0807] outline-none focus:border-[#590907] cursor-pointer"
                >
                  <option value="all">All Platforms</option>
                  <option value="connected">Connected</option>
                  <option value="not-connected">Not Connected</option>
                </select>
                <ChevronDown
                  size={13}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                />
              </div>
            </div>
          </div>

          {/* 2x2 Platform Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredChannels.map((ch) => {
              const isRefreshing = refreshingChannelId === ch.id;
              return ch.connected ? (
                <div
                  key={ch.id}
                  className="rounded-2xl border border-[#EFE3D5] bg-white bg-[radial-gradient(ellipse_at_90%_95%,#EAF5EA_0%,#F6FBF5_38%,rgba(255,255,255,0)_74%)] p-5 shadow-2xs flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <SocialIconBadge id={ch.id} size="lg" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-[#4B0807] leading-tight">
                            {ch.cardTitle}
                          </h3>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E4F4E7] text-[#15803D] text-[11px] font-semibold whitespace-nowrap shrink-0">
                            <Check size={11} strokeWidth={2.5} />
                            <span>Connected</span>
                          </span>
                          {isRefreshing && (
                            <span
                              role="status"
                              aria-live="polite"
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F3E3D3] text-[#590907] text-[10px] font-bold whitespace-nowrap"
                            >
                              <RefreshCw size={10} className="animate-spin" />
                              <span>Refreshing...</span>
                            </span>
                          )}
                          {!isRefreshing && ch.tokenHealth && ch.tokenHealth !== "Active" && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                                ch.tokenHealth === "Expired"
                                  ? "bg-[#FEE2E2] text-[#B91C1C]"
                                  : "bg-[#FEF3C7] text-[#B45309]"
                              }`}
                            >
                              {ch.tokenHealth}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#6B655E] mt-1.5 leading-relaxed max-w-[235px]">
                          {ch.description}
                        </p>
                      </div>
                    </div>

                    {canManageAccounts ? (
                      <div
                        ref={managingChannelId === ch.id ? manageMenuRef : undefined}
                        className="relative shrink-0"
                      >
                        <button
                          type="button"
                          disabled={isRefreshing}
                          onClick={() =>
                            setManagingChannelId((prev) =>
                              prev === ch.id ? null : ch.id
                            )
                          }
                          aria-haspopup="menu"
                          aria-expanded={managingChannelId === ch.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFD2C1] bg-[#FAF7F2]/80 hover:bg-[#FAF1E4] disabled:opacity-65 disabled:cursor-not-allowed text-xs font-semibold text-[#4B0807] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isRefreshing ? (
                            <RefreshCw size={13} className="animate-spin text-[#590907]" />
                          ) : (
                            <Settings size={13} className="text-[#6B655E]" />
                          )}
                          <span>{isRefreshing ? "Refreshing..." : "Manage"}</span>
                        </button>

                        {managingChannelId === ch.id && (
                          <div
                            role="menu"
                            aria-label={`${ch.name} account actions`}
                            className="absolute right-0 top-full mt-1.5 z-20 w-44 rounded-xl border border-[#E2D3BE] bg-[#FAF4EB] shadow-md py-1 text-xs overflow-hidden"
                          >
                            <button
                              type="button"
                              disabled={isRefreshing}
                              onClick={() => {
                                setManagingChannelId(null);
                                if (onSyncChannel) {
                                  onSyncChannel(ch.id);
                                } else {
                                  onShowToast(
                                    `${ch.name} account synced successfully.`
                                  );
                                }
                              }}
                              className="w-full text-left px-3.5 py-2 hover:bg-[#EFE4D6]/80 disabled:opacity-60 text-[#4B0807] font-medium flex items-center gap-2 cursor-pointer"
                            >
                              <RefreshCw size={12} />
                              <span>Sync Account</span>
                            </button>
                            {canRefreshAccounts && (
                              <button
                                type="button"
                                disabled={isRefreshing}
                                onClick={() => {
                                  setManagingChannelId(null);
                                  onRefreshChannelToken?.(ch.id);
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-[#EFE4D6]/80 disabled:opacity-60 text-[#4B0807] font-medium flex items-center gap-2 cursor-pointer"
                              >
                                <KeyRound size={12} />
                                <span>{isRefreshing ? "Refreshing..." : "Refresh Token"}</span>
                              </button>
                            )}
                            {canDisconnectAccounts && (
                              <button
                                type="button"
                                onClick={() => {
                                  setManagingChannelId(null);
                                  onToggleChannel(ch.id);
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-[#EFE4D6]/80 text-[#B91C1C] font-semibold flex items-center gap-2 cursor-pointer"
                              >
                                <Link2Off size={12} />
                                <span>Disconnect</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-xl border border-[#DFD2C1] bg-[#FAF7F2] text-[10px] font-semibold text-[#6B655E] shrink-0 whitespace-nowrap">
                        Shared Workspace
                      </span>
                    )}
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-[#F2E7DC] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold flex items-center justify-center shrink-0">
                        {(ch.subHandle || ch.handle || ch.name)
                          .replace(/^@/, "")
                          .charAt(0)
                          .toUpperCase() || "S"}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <p className="text-xs font-bold text-[#4B0807] truncate">
                          {ch.handle}
                        </p>
                        <p className="text-[11px] text-[#7A7269] truncate">
                          {ch.pageName ? `${ch.subHandle} · Page: ${ch.pageName}` : ch.subHandle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Calendar
                        size={14}
                        className="text-[#7A7269] shrink-0"
                      />
                      <div className="leading-tight text-left">
                        <p className="text-[10px] text-[#7A7269]">
                          Last Synced
                        </p>
                        <p className="text-[11px] font-bold text-[#4B0807]">
                          {ch.lastSynced}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key={ch.id}
                  className="rounded-2xl border border-[#EFE3D5] bg-white bg-[radial-gradient(ellipse_at_90%_95%,#FFF5F1_0%,#FFF9F6_40%,rgba(255,255,255,0)_74%)] p-5 shadow-2xs flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="pt-0.5 shrink-0">
                      <SocialIconBadge id={ch.id} size="lg" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[#4B0807] leading-snug">
                          {ch.cardTitle}
                        </h3>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FDE7E1] to-[#FDF4F0] text-[#B91C1C] text-[11px] font-semibold whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                          <span>Not Connected</span>
                        </span>
                      </div>
                      <p className="text-xs text-[#6B655E] mt-1 leading-relaxed max-w-[215px]">
                        {ch.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    {canManageAccounts ? (
                      <button
                        type="button"
                        onClick={() => onToggleChannel(ch.id)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Link2 size={13} />
                        <span>Connect Account</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFD2C1] bg-[#FAF7F2] text-[11px] font-semibold text-[#6B655E]">
                        <Lock size={12} />
                        <span>Owner Connects Account</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Connection & Security Banner */}
        <section className="rounded-2xl border border-[#EFE0CE] bg-[#FBEFE3] px-5 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-2xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#E8D2B5] text-[#4B0807] flex items-center justify-center shrink-0">
              <ShieldCheck size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#4B0807] leading-tight">
                Connection &amp; Security
              </h3>
              <p className="text-[11px] text-[#6B5A4E] max-w-[235px] leading-snug mt-0.5">
                Your accounts are connected securely and managed through the
                official platforms.
              </p>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden lg:block h-10 w-[1px] bg-[#E5D3BE] shrink-0"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-5 flex-1 text-xs">
            {securityFeatures.map((feat) => (
              <div key={feat.title} className="flex items-start gap-2">
                {feat.icon}
                <div className="leading-tight">
                  <p className="text-xs font-bold text-[#4B0807]">
                    {feat.title}
                  </p>
                  <p className="text-[11px] text-[#7A685B] mt-0.5">
                    {feat.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div
            aria-hidden="true"
            className="hidden lg:block h-10 w-[1px] bg-[#E5D3BE] shrink-0"
          />

          <button
            type="button"
            onClick={() => setConnectionsInfoOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#590907]/70 hover:bg-[#F3E2CE] text-xs font-bold text-[#4B0807] transition-colors text-center cursor-pointer max-w-full sm:shrink-0"
          >
            <span>Learn about account connections</span>
            <ArrowRight size={13} />
          </button>
        </section>

        {/* Account Connections & Security Info Dialog */}
        {connectionsInfoOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setConnectionsInfoOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Account Connections & Security"
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#E8D2B5] text-[#4B0807] flex items-center justify-center shrink-0">
                    <ShieldCheck size={19} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-[#4B0807]">
                      Account Connections &amp; Security
                    </h3>
                    <p className="text-[11px] text-[#6B655E] mt-0.5">
                      {connectedCount} of {channels.length} channels currently
                      linked via official OAuth 2.0.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConnectionsInfoOpen(false)}
                  aria-label="Close connections info"
                  className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="rounded-2xl border border-[#EEE2D2] bg-white p-3.5 flex items-start gap-3">
                  <Lock size={15} className="text-[#590907] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#4B0807]">
                      Secure OAuth 2.0 Authentication
                    </p>
                    <p className="text-[11px] text-[#6B655E] mt-0.5 leading-relaxed">
                      DesiQo connects directly through official platform OAuth
                      flows on Instagram, Facebook, LinkedIn, and X — we never
                      view or store your account passwords.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#EEE2D2] bg-white p-3.5 flex items-start gap-3">
                  <RefreshCw
                    size={15}
                    className="text-[#590907] shrink-0 mt-0.5"
                  />
                  <div>
                    <p className="font-bold text-[#4B0807]">
                      Encrypted Automatic Token Refresh
                    </p>
                    <p className="text-[11px] text-[#6B655E] mt-0.5 leading-relaxed">
                      Access tokens are stored encrypted and refreshed
                      automatically in the background so your scheduled campaigns
                      publish smoothly on time.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#EEE2D2] bg-white p-3.5 flex items-start gap-3">
                  <ShieldCheck
                    size={15}
                    className="text-[#590907] shrink-0 mt-0.5"
                  />
                  <div>
                    <p className="font-bold text-[#4B0807]">
                      Instant Permission Control &amp; Reconnect
                    </p>
                    <p className="text-[11px] text-[#6B655E] mt-0.5 leading-relaxed">
                      Use Manage Account or Disconnect on any channel card to
                      revoke publishing permissions or refresh authorization at
                      any time.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConnectionsInfoOpen(false)}
                  className="px-5 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSection === "ai-studio") {
    return (
      <AiContentStudioSection
        channels={channels}
        posts={posts}
        onCreatePost={onCreatePost}
        onDeletePost={onDeletePost}
        onUpdatePostStatus={onUpdatePostStatus}
        onPublishPost={onPublishPost}
        onNavigate={onNavigate}
        onShowToast={onShowToast}
        initialCreatorValues={initialCreatorValues}
        onClearExternalCreator={onClearExternalCreator}
      />
    );
  }

  if (activeSection === "my-posts") {
    return (
      <MyPostsSection
        posts={posts}
        onUpdatePostStatus={onUpdatePostStatus}
        onPublishPost={onPublishPost}
        onCreatePost={onCreatePost}
        onDeletePost={onDeletePost || (() => {})}
        onNavigate={onNavigate}
        onOpenCreator={
          onOpenCreator ||
          (() => {
            onNavigate("ai-studio");
          })
        }
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSection === "post-scheduling") {
    return (
      <PostSchedulingSection
        posts={posts}
        channels={channels}
        isDemo={profile.startupId === "DSQ-STARTUP-0001"}
        onUpdatePostStatus={onUpdatePostStatus}
        onPublishPost={onPublishPost}
        onCreatePost={onCreatePost}
        onReschedulePost={onReschedulePost}
        onNavigate={onNavigate}
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSection === "event-calendar") {
    return (
      <EventCalendarSection
        events={events}
        onAddEvent={onAddEvent}
        onOpenCreator={
          onOpenCreator ||
          (() => {
            onNavigate("ai-studio");
          })
        }
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSection === "media-library") {
    return (
      <MediaLibrarySection
        extraGeneratedImages={images}
        profile={profile}
        onNavigate={onNavigate}
        onOpenCreator={
          onOpenCreator ||
          (() => {
            onNavigate("ai-studio");
          })
        }
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSection === "analytics") {
    return (
      <AnalyticsReportsSection
        timeRange={timeRange}
        onTimeRangeChange={onTimeRangeChange}
        posts={posts}
        channels={channels}
        analytics={analytics}
        isDemo={profile.startupId === "DSQ-STARTUP-0001"}
        onNavigate={onNavigate}
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSection === "notifications") {
    return (
      <NotificationsSection
        notifications={notifications}
        onMarkAllRead={onMarkAllRead}
        onToggleNotificationRead={
          onToggleNotificationRead || (() => {})
        }
        onDismissNotification={onDismissNotification || (() => {})}
        onNavigate={onNavigate}
        onRetryPublish={() => onNavigate("post-scheduling")}
        onShowToast={onShowToast}
      />
    );
  }

  // Settings
  return (
    <SettingsSection
      profile={profile}
      onSaveProfile={onSaveProfile}
      channels={channels}
      onNavigate={onNavigate}
      onShowToast={onShowToast}
    />
  );
}
