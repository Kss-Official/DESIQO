"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import {
  clearActiveWorkspaceId,
  clearFastApiTokenCache,
  fastapiFetch,
  getActiveWorkspaceId,
  setActiveWorkspaceId,
} from "@/lib/api/fastapi";
import { NotificationsRealtimeBridge } from "@/components/providers/NotificationsRealtimeBridge";
import type { LiveNotificationRow } from "@/lib/neon/realtime-queries";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Box,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MoreHorizontal,
  PenSquare,
  Plus,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Wand2,
  X,
} from "lucide-react";
import { CreatorInitialValues } from "@/components/dashboard/AiPostCreatorView";
import { EngagementChartCard } from "@/components/dashboard/EngagementChart";
import { DashboardSecondarySection } from "@/components/dashboard/DashboardSections";
import { PlatformId, SocialIconBadge } from "@/components/dashboard/SocialIconBadge";
import {
  AgentItem,
  BUSINESS_PROFILE_DEFAULTS,
  DashboardSectionId,
  DEFAULT_SOCIAL_ACCOUNTS,
  EventItem,
  GeneratedImageItem,
  INITIAL_AGENTS,
  INITIAL_EVENTS,
  INITIAL_GENERATED_IMAGES,
  INITIAL_NOTIFICATIONS,
  INITIAL_POSTS,
  NotificationItem,
  OnboardingProfileData,
  PostItem,
  SocialChannelItem,
  SocialPermissions,
  TIME_RANGE_OPTIONS,
  TimeRangeKey,
  WorkspaceMembershipItem,
} from "@/components/dashboard/dashboardData";

type RemoteSocialAccount = {
  id: PlatformId;
  startupId?: string | null;
  name: string;
  cardTitle: string;
  description: string;
  handle?: string;
  accountName?: string;
  followers?: number;
  connected?: boolean;
  connectionStatus?: "connected" | "disconnected" | "expired" | "error";
  lastSynced?: string;
  tokenHealth?: "Active" | "Expiring Soon" | "Expired";
  oauthConfigured?: boolean;
  setupMessage?: string;
  pageName?: string | null;
  hasPublishTarget?: boolean;
};

function mapRemoteSocialAccounts(
  remoteAccounts: RemoteSocialAccount[],
  isDemoWorkspace: boolean
): SocialChannelItem[] {
  return DEFAULT_SOCIAL_ACCOUNTS.map((baseCh) => {
    const remote = remoteAccounts.find((a) => a.id === baseCh.id);
    if (!remote) {
      return isDemoWorkspace
        ? baseCh
        : {
          ...baseCh,
          handle: "Not connected",
          subHandle: "Not linked",
          followers: "0 followers",
          connected: false,
          connectionStatus: "disconnected",
          lastSynced: "Not connected",
        };
    }
    return {
      ...baseCh,
      startupId: remote.startupId || null,
      handle: remote.handle || (isDemoWorkspace ? baseCh.handle : "Not connected"),
      subHandle:
        remote.accountName || (isDemoWorkspace ? baseCh.subHandle : "Not linked"),
      followers:
        typeof remote.followers === "number" && remote.followers > 0
          ? `${remote.followers} followers`
          : remote.connected
            ? "Connected"
            : "0 followers",
      connected: Boolean(remote.connected),
      connectionStatus:
        remote.connectionStatus || (remote.connected ? "connected" : "disconnected"),
      lastSynced:
        remote.lastSynced || (remote.connected ? "Just synced" : "Not connected"),
      tokenHealth: remote.tokenHealth,
      oauthConfigured: remote.oauthConfigured,
      setupMessage: remote.setupMessage,
      pageName: remote.pageName || null,
      hasPublishTarget: Boolean(remote.hasPublishTarget),
    };
  });
}

const CATEGORY_BADGE_STYLE: Record<EventItem["category"], string> = {
  Festival: "bg-[#FAF0E1] text-[#8A5A2B]",
  Campaign: "bg-[#FCECD6] text-[#B36715]",
  Launch: "bg-[#FCE8EA] text-[#9E1B3B]",
  "Product Launch": "bg-[#E7F8ED] text-[#15803D]",
  "Brand Event": "bg-[#F2ECFE] text-[#6D28D9]",
};

const AGENT_ICON_MAP: Record<string, React.ReactNode> = {
  "master-orchestrator": <Sparkles size={15} />,
  "research-event-agent": <Calendar size={15} />,
  "content-agent": <FileText size={15} />,
  "design-agent": <PenSquare size={15} />,
  "quality-compliance-agent": <ShieldCheck size={15} />,
  "publishing-scheduling-agent": <Send size={15} />,
  "analytics-agent": <BarChart3 size={15} />,
};

function AgentIcon({ id }: { id: string }) {
  return <>{AGENT_ICON_MAP[id] ?? <Sparkles size={15} />}</>;
}

/**
 * Customer Dashboard workspace displaying AI Content Agents, KPI metrics,
 * social engagement analytics, upcoming events, connected accounts, and generated media.
 */
export default function DashboardPage() {
  const router = useRouter();
  const mainRef = useRef<HTMLElement>(null);
  const bellMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const summaryLoadedRef = useRef(false);
  const socialAccountsLoadedRef = useRef(false);
  const refreshingChannelRef = useRef<PlatformId | null>(null);
  const [refreshingChannelId, setRefreshingChannelId] =
    useState<PlatformId | null>(null);
  const [refreshingAccounts, setRefreshingAccounts] = useState(false);
  const [socialPermissions, setSocialPermissions] =
    useState<SocialPermissions | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceMembershipItem[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [memberRole, setMemberRole] = useState<"startup_owner" | "startup_member">("startup_owner");
  const [switchingWorkspace, setSwitchingWorkspace] = useState(false);

  const [activeSection, setActiveSection] =
    useState<DashboardSectionId>("dashboard");
  const [timeRange, setTimeRange] = useState<TimeRangeKey>("30d");
  const [agentStartIndex, setAgentStartIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationMenuOpen, setNotificationMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [profile, setProfile] = useState<OnboardingProfileData>({
    ownerName: "",
    companyName: "",
    industry: "",
    companyEmail: "",
    contactNumber: "",
    companyAddress: "",
    city: "",
    country: "",
    websiteUrl: "",
    businessDescription: "",
    productsServices: "",
    targetAudience: "",
    businessGoals: "",
    brandColors: [...BUSINESS_PROFILE_DEFAULTS.brandColors],
    brandFont: BUSINESS_PROFILE_DEFAULTS.brandFont,
    preferredLanguage: BUSINESS_PROFILE_DEFAULTS.preferredLanguage,
    contentTone: BUSINESS_PROFILE_DEFAULTS.contentTone,
    brandGuidelinesText: "",
    preferredPlatforms: [],
    lastSavedAt: "",
    startupId: "",
  });

  const [agents, setAgents] = useState<AgentItem[]>(INITIAL_AGENTS);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [onboardingGateStatus, setOnboardingGateStatus] = useState<
    "checking" | "allowed" | "redirecting"
  >("checking");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [channels, setChannels] = useState<SocialChannelItem[]>(() =>
    DEFAULT_SOCIAL_ACCOUNTS.map((ch) => ({
      ...ch,
      handle: "Not connected",
      subHandle: "Not linked",
      followers: "0 followers",
      connected: false,
      lastSynced: "Not connected",
    }))
  );

  // Modals for interactive media generation & preview
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [newVisualTitle, setNewVisualTitle] = useState("");
  const [newVisualPrompt, setNewVisualPrompt] = useState("");
  const [previewImage, setPreviewImage] = useState<GeneratedImageItem | null>(
    null
  );
  const [studioCreatorValues, setStudioCreatorValues] =
    useState<CreatorInitialValues | null>(null);
  const [liveAnalytics, setLiveAnalytics] = useState<{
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
  } | null>(null);

  const isDemoWorkspace = profile.startupId === "DSQ-STARTUP-0001";
  const todayBannerLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "2-digit",
        year: "numeric",
      }),
    []
  );
  const shortDateToday = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      }),
    []
  );

  useEffect(() => {
    router.prefetch("/");
  }, [router]);

  type DashboardSummaryPayload = {
    startupId?: string;
    startup?: {
      id?: string;
      onboardingCompleted?: boolean;
      subscriptionPlan?: string;
      billingCycle?: string;
    };
    workspaces?: WorkspaceMembershipItem[];
    profile?: OnboardingProfileData | null;
    posts?: Array<{
      id: string;
      title: string;
      caption?: string;
      platform: PlatformId;
      status: PostItem["status"];
      scheduled_for?: string | null;
      image_url?: string | null;
      storage_key?: string | null;
      ai_generation_id?: string | null;
      hashtags?: string[];
      campaign?: string;
      post_version?: string;
      views_count?: number;
      likes_count?: number;
      comments_count?: number;
      publish_error?: string | null;
      external_post_id?: string | null;
      external_post_url?: string | null;
      scheduled_at?: string | null;
      timezone?: string | null;
      publish_attempts?: number;
      created_at?: string;
      updated_at?: string;
    }>;
    events?: Array<{
      id: string;
      month: string;
      day: string;
      title: string;
      category: EventItem["category"];
      time: string;
      description: string;
      dateIso?: string | null;
      status?: EventItem["status"];
    }>;
    socialAccounts?: RemoteSocialAccount[];
    socialPermissions?: SocialPermissions | null;
    memberRole?: "startup_owner" | "startup_member";
    notifications?: Array<{
      id: string;
      title: string;
      detail: string;
      category?: NotificationItem["category"];
      icon_kind?: NotificationItem["iconKind"];
      unread: boolean;
    }>;
    latestImages?: Array<{
      id: string;
      title: string;
      assetType?: string;
      mimeType?: string;
      url?: string | null;
      eventTag?: string;
      createdAt?: string;
    }>;
    settings?: {
      agentsState?: Record<string, boolean>;
    };
  };

  const applyDashboardSummary = useCallback(
    (summary: DashboardSummaryPayload | null) => {
      if (!summary) return;
      const demoWorkspace = summary.startupId === "DSQ-STARTUP-0001";
      const ownerNeedsOnboarding =
        (summary.memberRole ?? "startup_owner") === "startup_owner" &&
        !demoWorkspace &&
        summary.startup?.onboardingCompleted === false;

      if (ownerNeedsOnboarding) {
        try {
          window.localStorage.removeItem("desiqo_onboarding_profile");
        } catch {
          // Ignore storage cleanup errors
        }
        setOnboardingGateStatus("redirecting");
        router.replace("/onboarding");
        return;
      }

      setOnboardingGateStatus("allowed");
      summaryLoadedRef.current = true;

      if (Array.isArray(summary.workspaces)) {
        setWorkspaces(summary.workspaces);
      }
      if (summary.memberRole) {
        setMemberRole(summary.memberRole);
      }
      if (summary.startupId) {
        setActiveWorkspaceId(summary.startupId, currentUserId);
      }

      if (summary.profile) {
        setProfile((prev) => ({
          ...prev,
          ...summary.profile,
          startupId: summary.startupId || summary.profile?.startupId || prev.startupId,
        }));
      } else if (demoWorkspace) {
        setProfile((prev) => ({
          ...prev,
          ...BUSINESS_PROFILE_DEFAULTS,
          brandColors: [...BUSINESS_PROFILE_DEFAULTS.brandColors],
          preferredPlatforms: [...BUSINESS_PROFILE_DEFAULTS.preferredPlatforms],
          startupId: summary.startupId || "DSQ-STARTUP-0001",
        }));
      } else if (summary.startupId) {
        setProfile((prev) => ({ ...prev, startupId: summary.startupId }));
      }

      if (Array.isArray(summary.posts) && summary.posts.length > 0) {
        setPosts(
          summary.posts.map((p) => ({
            id: p.id,
            title: p.title,
            caption: p.caption || "",
            platform: p.platform || "instagram",
            status: p.status || "pending",
            scheduledFor: p.scheduled_for || "Unscheduled",
            image:
              p.image_url ||
              (demoWorkspace ? "/images/dashboard/generated-diwali.jpg" : ""),
            storageKey: p.storage_key || null,
            aiGenerationId: p.ai_generation_id || null,
            hashtags: Array.isArray(p.hashtags) ? p.hashtags : [],
            tag: p.campaign || "Campaign",
            campaign: p.campaign || "Campaign",
            version: p.post_version || "V1",
            viewsCount: Number(p.views_count || 0),
            likesCount: Number(p.likes_count || 0),
            commentsCount: Number(p.comments_count || 0),
            publishError: p.publish_error || null,
            externalPostId: p.external_post_id || null,
            externalPostUrl: p.external_post_url || null,
            scheduledAt: p.scheduled_at || null,
            timezone: p.timezone || "Asia/Kolkata",
            publishAttempts: Number(p.publish_attempts || 0),
            createdAt: p.created_at
              ? new Date(p.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
                year: "numeric",
              })
              : "Recently",
            updatedAt: p.updated_at
              ? new Date(p.updated_at).toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
                year: "numeric",
              })
              : "Recently",
          }))
        );
      } else {
        setPosts(demoWorkspace ? INITIAL_POSTS : []);
      }

      if (Array.isArray(summary.events) && summary.events.length > 0) {
        setEvents(
          summary.events.map((ev) => ({
            id: ev.id,
            month: ev.month || "EVENT",
            day: ev.day || "--",
            title: ev.title,
            category: ev.category || "Campaign",
            time: ev.time || "10:00 AM",
            description: ev.description || "",
            dateIso: ev.dateIso || undefined,
            status: ev.status || "upcoming",
          }))
        );
      } else {
        setEvents(demoWorkspace ? INITIAL_EVENTS : []);
      }

      if (summary.socialPermissions) {
        setSocialPermissions(summary.socialPermissions);
      }

      if (Array.isArray(summary.socialAccounts) && summary.socialAccounts.length > 0) {
        socialAccountsLoadedRef.current = true;
        setChannels(mapRemoteSocialAccounts(summary.socialAccounts, demoWorkspace));
      } else if (demoWorkspace) {
        setChannels(DEFAULT_SOCIAL_ACCOUNTS);
      }

      if (Array.isArray(summary.notifications) && summary.notifications.length > 0) {
        setNotifications(
          summary.notifications.map((n) => ({
            id: n.id,
            title: n.title,
            detail: n.detail,
            time: "Synced",
            unread: Boolean(n.unread),
            targetSection: "notifications",
            category: n.category || "events-ai",
            group: "today",
            iconKind: n.icon_kind || "ai-ready",
          }))
        );
      } else {
        setNotifications(demoWorkspace ? INITIAL_NOTIFICATIONS : []);
      }

      const nonDocImages = Array.isArray(summary.latestImages)
        ? summary.latestImages.filter((im) => {
          if (!im.url) return false;
          const lowerTitle = (im.title || "").toLowerCase();
          const lowerAssetType = (im.assetType || "").toLowerCase();
          const lowerMime = (im.mimeType || "").toLowerCase();
          if (lowerAssetType === "brand asset") return false;
          if (lowerMime && !lowerMime.startsWith("image/")) return false;
          if (/\.(pdf|doc|docx|csv|xlsx)$/i.test(lowerTitle)) return false;
          return true;
        })
        : [];
      if (nonDocImages.length > 0) {
        setGeneratedImages(
          nonDocImages.map((im) => ({
            id: im.id,
            title: im.title,
            image: im.url as string,
            prompt: im.eventTag || "Campaign visual",
            createdAt: "Uploaded",
            aspect: "4:3",
          }))
        );
      } else {
        setGeneratedImages(demoWorkspace ? INITIAL_GENERATED_IMAGES : []);
      }

      const agentsState = summary.settings?.agentsState;
      if (agentsState && Object.keys(agentsState).length > 0) {
        setAgents((prev) =>
          prev.map((a) =>
            typeof agentsState[a.id] === "boolean"
              ? { ...a, active: agentsState[a.id] }
              : a
          )
        );
      }
    },
    [currentUserId, router]
  );

  useEffect(() => {
    let active = true;
    fastapiFetch("/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            startupId?: string;
            isPlatformAdmin?: boolean;
            memberRole?: "startup_owner" | "startup_member";
            onboardingCompleted?: boolean;
            isDemo?: boolean;
            workspaces?: WorkspaceMembershipItem[];
            user?: { id?: string; name?: string | null; email?: string | null };
          } | null
        ) => {
          if (!active || !data?.user) return;
          if (
            !data.isPlatformAdmin &&
            data.memberRole === "startup_owner" &&
            !data.isDemo &&
            data.onboardingCompleted === false
          ) {
            try {
              window.localStorage.removeItem("desiqo_onboarding_profile");
            } catch {
              // Ignore storage cleanup errors
            }
            setOnboardingGateStatus("redirecting");
            router.replace("/onboarding");
            return;
          }
          setOnboardingGateStatus("allowed");
          const uid = data.user.id || null;
          setCurrentUserId(uid);
          if (Array.isArray(data.workspaces)) {
            setWorkspaces(data.workspaces);
          }
          if (data.memberRole) {
            setMemberRole(data.memberRole);
          }
          const storedWs = getActiveWorkspaceId(uid);
          if (
            data.startupId &&
            (!storedWs ||
              (Array.isArray(data.workspaces) &&
                !data.workspaces.some((w) => w.startupId === storedWs)))
          ) {
            setActiveWorkspaceId(data.startupId, uid);
          }
          if (data.startupId) {
            try {
              const savedRaw = window.localStorage.getItem(
                "desiqo_onboarding_profile"
              );
              if (savedRaw) {
                const parsed = JSON.parse(savedRaw) as { startupId?: string };
                if (parsed.startupId && parsed.startupId !== data.startupId) {
                  window.localStorage.removeItem("desiqo_onboarding_profile");
                  window.localStorage.removeItem("desiqo_onboarding_draft");
                }
              }
            } catch {
              // Ignore storage cleanup errors
            }
          }
          setProfile((prev) => ({
            ...prev,
            startupId: data.startupId || prev.startupId,
            ownerName: data.user?.name || prev.ownerName,
            companyEmail: data.user?.email || prev.companyEmail,
          }));
        }
      )
      .catch(() => { });

    fastapiFetch("/dashboard/summary")
      .then((res) => (res.ok ? res.json() : null))
      .then((summary: DashboardSummaryPayload | null) => {
        if (!active || !summary) return;
        applyDashboardSummary(summary);
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, [applyDashboardSummary, router]);

  useEffect(() => {
    let active = true;
    fastapiFetch(`/analytics?range=${encodeURIComponent(timeRange)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setLiveAnalytics(data);
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [timeRange]);

  const handleRealtimeNotificationsSync = useCallback(
    (rows: readonly LiveNotificationRow[]) => {
      const toCategory = (raw: string): NotificationItem["category"] => {
        if (raw === "approvals" || raw === "oauth" || raw === "events-ai") {
          return raw;
        }
        return "events-ai";
      };
      const mapped: NotificationItem[] = rows.map((row) => ({
        id: row.id,
        title: row.title,
        detail: row.detail,
        time: "Live via Neon",
        unread: row.unread,
        targetSection: "notifications",
        category: toCategory(row.category),
        group: "today",
        iconKind:
          (row.icon_kind as NotificationItem["iconKind"]) || "ai-ready",
      }));
      setNotifications((prev) => {
        const liveIds = new Set(mapped.map((m) => m.id));
        const localOnly = prev.filter(
          (item) => !liveIds.has(item.id) && !item.id.startsWith("notif-pg-")
        );
        return [...mapped, ...localOnly];
      });
    },
    []
  );

  const refreshSocialAccounts = useCallback(
    async (options?: { retries?: number; showSuccessToast?: boolean }) => {
      const maxRetries = options?.retries ?? 0;
      setRefreshingAccounts(true);
      try {
        for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
          try {
            const res = await fastapiFetch("/social/accounts");
            if (res.ok) {
              const data = (await res.json().catch(() => null)) as {
                startupId?: string;
                accounts?: RemoteSocialAccount[];
                permissions?: SocialPermissions | null;
              } | null;
              if (data?.permissions) {
                setSocialPermissions(data.permissions);
              }
              if (Array.isArray(data?.accounts)) {
                socialAccountsLoadedRef.current = true;
                const demo = (data.startupId || "") === "DSQ-STARTUP-0001";
                setChannels(mapRemoteSocialAccounts(data.accounts, demo));
                if (options?.showSuccessToast) {
                  setToastMessage("Social account status refreshed.");
                }
                return true;
              }
            }
          } catch {
            // Retry below when attempts remain
          }
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
          }
        }
        if (options?.showSuccessToast) {
          setToastMessage("Could not refresh social accounts right now.");
        }
        return false;
      } finally {
        setRefreshingAccounts(false);
      }
    },
    []
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("error") === "admin_forbidden") {
          setToastMessage(
            "Admin Portal access is restricted to authorized platform administrators."
          );
        }
        const sectionParam = params.get("section") as DashboardSectionId | null;
        if (sectionParam) {
          setActiveSection(sectionParam);
          try {
            window.sessionStorage.setItem("desiqo_dashboard_section", sectionParam);
          } catch {
            // Ignore storage write errors
          }
        } else {
          const savedSection = window.sessionStorage.getItem(
            "desiqo_dashboard_section"
          ) as DashboardSectionId | null;
          if (savedSection) {
            setActiveSection(savedSection);
          }
        }
        const oauthStatus = params.get("oauth");
        const oauthPlatform = params.get("platform");
        const oauthReason = params.get("reason");
        const hasOauthReturn = Boolean(oauthStatus && oauthPlatform);
        if (oauthStatus && oauthPlatform) {
          setToastMessage(
            oauthStatus === "success"
              ? `${oauthPlatform.toUpperCase()} account connected securely via OAuth.`
              : oauthStatus === "setup_required"
                ? `${oauthPlatform.toUpperCase()} OAuth requires platform app credentials in backend env.`
                : oauthReason === "instagram_already_connected"
                  ? "This Instagram account is already connected to another workspace. Ask your workspace Admin/Owner to add you as a team member to share it."
                  : `${oauthPlatform.toUpperCase()} OAuth error (${oauthReason || "failed"}).`
          );
        }
        if (
          params.has("oauth") ||
          params.has("platform") ||
          params.has("reason") ||
          params.get("error") === "admin_forbidden"
        ) {
          const cleaned = new URLSearchParams(params.toString());
          cleaned.delete("oauth");
          cleaned.delete("platform");
          cleaned.delete("reason");
          if (cleaned.get("error") === "admin_forbidden") {
            cleaned.delete("error");
          }
          const qs = cleaned.toString();
          const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
          window.history.replaceState(null, "", nextUrl);
        }

        if (oauthStatus === "success") {
          try {
            const rawSaved = window.localStorage.getItem("desiqo_onboarding_profile");
            if (rawSaved) {
              const parsed = JSON.parse(rawSaved) as OnboardingProfileData;
              if (parsed.connectedAccounts) {
                delete parsed.connectedAccounts;
                window.localStorage.setItem(
                  "desiqo_onboarding_profile",
                  JSON.stringify(parsed)
                );
              }
            }
          } catch {
            // Ignore localStorage cleanup errors
          }
          void refreshSocialAccounts({ retries: 2 });
        }

        const savedProfileRaw = window.localStorage.getItem(
          "desiqo_onboarding_profile"
        );
        const signupRaw = window.sessionStorage.getItem("desiqo_signup_user");
        let merged: OnboardingProfileData = {};

        if (signupRaw) {
          const parsedSignup = JSON.parse(signupRaw) as {
            name?: string;
            email?: string;
          };
          if (parsedSignup.name) merged.ownerName = parsedSignup.name;
          if (parsedSignup.email) merged.companyEmail = parsedSignup.email;
        }

        if (savedProfileRaw) {
          const parsedProfile = JSON.parse(
            savedProfileRaw
          ) as OnboardingProfileData;
          merged = { ...merged, ...parsedProfile };
        }

        if (!window.localStorage.getItem("desiqo_linkedin_seeded_v1")) {
          const basePlatforms =
            merged.preferredPlatforms && merged.preferredPlatforms.length > 0
              ? merged.preferredPlatforms
              : [...BUSINESS_PROFILE_DEFAULTS.preferredPlatforms];
          if (!basePlatforms.includes("linkedin")) {
            merged.preferredPlatforms = [...basePlatforms, "linkedin"];
            if (savedProfileRaw) {
              window.localStorage.setItem(
                "desiqo_onboarding_profile",
                JSON.stringify(merged)
              );
            }
          }
          window.localStorage.setItem("desiqo_linkedin_seeded_v1", "1");
        }

        if (Object.keys(merged).length > 0) {
          setProfile((prev) => ({ ...prev, ...merged }));
          if (
            !summaryLoadedRef.current &&
            !socialAccountsLoadedRef.current &&
            !hasOauthReturn &&
            merged.connectedAccounts
          ) {
            setChannels((prev) =>
              prev.map((ch) => {
                const handle = merged.connectedAccounts?.[ch.id];
                return handle
                  ? { ...ch, connected: true, handle, lastSynced: "Connected" }
                  : {
                    ...ch,
                    connected: false,
                    handle: "Not connected",
                    subHandle: "Not linked",
                    followers: "0 followers",
                    lastSynced: "Not connected",
                  };
              })
            );
          }
        }
      } catch {
        // Fall back to default seed state if storage is unavailable
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [refreshSocialAccounts]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (bellMenuRef.current && !bellMenuRef.current.contains(target)) {
        setNotificationMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotificationMenuOpen(false);
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const showToast = (msg: string, durationMs = 3000) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, durationMs);
  };

  const handleSaveProfile = (next: OnboardingProfileData) => {
    setProfile(next);
    try {
      window.localStorage.setItem(
        "desiqo_onboarding_profile",
        JSON.stringify(next)
      );
    } catch {
      // Ignore storage write errors
    }
    fastapiFetch("/profile", {
      method: "PUT",
      body: JSON.stringify(next),
    }).catch(() => { });
  };

  const handleUpdatePostStatus = (
    postId: string,
    nextStatus: PostItem["status"]
  ) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, status: nextStatus, updatedAt: shortDateToday }
          : p
      )
    );
    fastapiFetch("/posts", {
      method: "PATCH",
      body: JSON.stringify({ id: postId, status: nextStatus }),
    }).catch(() => { });
    showToast(`Post status updated to ${nextStatus}.`);
  };

  const handlePublishPost = async (postId: string) => {
    try {
      const res = await fastapiFetch(
        `/posts/${encodeURIComponent(postId)}/publish`,
        { method: "POST" }
      );
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        published?: boolean;
        setupRequired?: boolean;
        connectionRequired?: boolean;
        reauthRequired?: boolean;
        status?: PostItem["status"];
        message?: string;
        detail?: string;
        externalPostId?: string | null;
        externalPostUrl?: string | null;
        post?: {
          id: string;
          status: PostItem["status"];
          scheduled_for?: string | null;
          external_post_id?: string | null;
          external_post_url?: string | null;
          publish_error?: string | null;
          publish_attempts?: number;
          platform?: PlatformId;
        };
      } | null;

      if (res.ok && data?.published) {
        const srv = data.post;
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                ...p,
                status: "published",
                scheduledFor: srv?.scheduled_for || "Published just now",
                externalPostId: data.externalPostId || srv?.external_post_id || p.externalPostId || null,
                externalPostUrl: data.externalPostUrl || srv?.external_post_url || p.externalPostUrl || null,
                publishError: null,
                publishAttempts: srv?.publish_attempts ?? (p.publishAttempts || 0) + 1,
                updatedAt: shortDateToday,
              }
              : p
          )
        );
        showToast(data.message || "Post published successfully.");
        return;
      }

      const nextStatus = data?.post?.status || data?.status;
      if (nextStatus || data?.post?.publish_error || !res.ok) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                ...p,
                status: (nextStatus || (!res.ok && res.status >= 429 ? "failed" : p.status)) as PostItem["status"],
                publishError: data?.post?.publish_error ?? data?.detail ?? data?.message ?? p.publishError,
                updatedAt: shortDateToday,
              }
              : p
          )
        );
      }
      showToast(
        data?.message ||
        data?.detail ||
        "Setup required: Connect a social media account with OAuth credentials before publishing."
      );
    } catch {
      showToast("Failed to reach publishing service.");
    }
  };

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    fastapiFetch(`/posts?id=${encodeURIComponent(postId)}`, {
      method: "DELETE",
    }).catch(() => { });
  };

  const handleReschedulePost = async (
    postId: string,
    scheduledFor: string,
    timezone?: string,
    scheduledAt?: string
  ): Promise<boolean> => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
            ...p,
            status: "scheduled",
            scheduledFor,
            timezone: timezone || p.timezone,
            scheduledAt: scheduledAt || p.scheduledAt,
            updatedAt: shortDateToday,
          }
          : p
      )
    );
    try {
      const res = await fastapiFetch("/posts", {
        method: "PATCH",
        body: JSON.stringify({
          id: postId,
          status: "scheduled",
          scheduledFor,
          ...(timezone ? { timezone } : {}),
          ...(scheduledAt ? { scheduledAt } : {}),
        }),
      });
      if (!res.ok) {
        showToast("Could not save updated schedule to backend.");
        return false;
      }
      const data = (await res.json().catch(() => null)) as {
        post?: {
          scheduled_for?: string;
          scheduled_at?: string | null;
          timezone?: string;
          status?: PostItem["status"];
        };
      } | null;
      if (data?.post) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                ...p,
                status: data.post?.status || p.status,
                scheduledFor: data.post?.scheduled_for || p.scheduledFor,
                scheduledAt: data.post?.scheduled_at ?? p.scheduledAt,
                timezone: data.post?.timezone || p.timezone,
              }
              : p
          )
        );
      }
      return true;
    } catch {
      showToast("Could not save updated schedule to backend.");
      return false;
    }
  };

  const formatSyncTimestamp = () => {
    const now = new Date();
    const datePart = now.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
    const timePart = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${datePart} at ${timePart}`;
  };

  const handleToggleChannel = async (id: PlatformId) => {
    const target = channels.find((ch) => ch.id === id);
    if (!target) return;

    if (target.connected) {
      try {
        const res = await fastapiFetch(`/social/accounts/${id}/disconnect`, {
          method: "POST",
        });
        if (res.ok) {
          setChannels((prev) =>
            prev.map((ch) =>
              ch.id === id
                ? { ...ch, connected: false, lastSynced: "Disconnected" }
                : ch
            )
          );
          showToast(`${target.name} account disconnected.`);
          return;
        }
      } catch {
        // Fall through
      }
      showToast(`Could not disconnect ${target.name}.`);
      return;
    }

    try {
      const res = await fastapiFetch(`/social/oauth/${id}/authorize`, {
        method: "POST",
        body: JSON.stringify({
          action: "connect",
          redirectAfter: "/dashboard?section=social-accounts",
        }),
      });
      const data = (await res.json()) as {
        configured?: boolean;
        setupRequired?: boolean;
        authorizationUrl?: string;
        message?: string;
      };
      if (data.configured && data.authorizationUrl) {
        window.location.assign(data.authorizationUrl);
        return;
      }
      showToast(
        data.message ||
        `Setup required: Configure OAuth credentials for ${target.name}.`
      );
    } catch {
      showToast(`Failed to start ${target.name} OAuth flow.`);
    }
  };

  const handleRefreshChannelToken = async (id: PlatformId) => {
    const target = channels.find((ch) => ch.id === id);
    if (!target || refreshingChannelRef.current === id) return;
    refreshingChannelRef.current = id;
    setRefreshingChannelId(id);
    try {
      const res = await fastapiFetch(`/social/oauth/${id}/refresh`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        refreshed?: boolean;
        reauthRequired?: boolean;
        setupRequired?: boolean;
        missingEnvVars?: string[];
        authorizationUrl?: string;
        message?: string;
        detail?: string;
        account?: {
          lastSynced?: string;
          tokenHealth?: "Active" | "Expiring Soon" | "Expired";
          connected?: boolean;
        };
      } | null;

      if (res.status === 401) {
        showToast(
          data?.detail ||
          `Your session expired. Please sign in again to refresh ${target.name} tokens.`,
          6000
        );
        return;
      }
      if (res.status === 403) {
        showToast(
          data?.detail ||
          `Workspace owner access is required to refresh ${target.name} OAuth tokens.`,
          6000
        );
        return;
      }
      if (res.status >= 500) {
        showToast(
          data?.detail ||
          data?.message ||
          `${target.name} token refresh failed due to a backend/database error (HTTP ${res.status}). Please retry.`,
          6000
        );
        return;
      }
      if (!res.ok || !data) {
        showToast(
          data?.detail ||
          data?.message ||
          `Failed to refresh ${target.name} token (HTTP ${res.status}).`,
          6000
        );
        return;
      }
      if (data.reauthRequired && data.authorizationUrl) {
        showToast(`Redirecting to ${target.name} authorization...`, 4000);
        window.location.assign(data.authorizationUrl);
        return;
      }
      if (data.setupRequired) {
        const missingList =
          Array.isArray(data.missingEnvVars) && data.missingEnvVars.length > 0
            ? data.missingEnvVars.join(" and ")
            : "";
        showToast(
          data.message ||
          (missingList
            ? `Setup required: Configure ${missingList} to refresh ${target.name} tokens.`
            : `Setup required to refresh ${target.name} token.`),
          6000
        );
        return;
      }
      if (data.refreshed) {
        const refreshedAt = data.account?.lastSynced || formatSyncTimestamp();
        const nextHealth = data.account?.tokenHealth || "Active";
        setChannels((prev) =>
          prev.map((ch) =>
            ch.id === id
              ? {
                ...ch,
                connected: data.account?.connected ?? ch.connected,
                lastSynced: refreshedAt,
                tokenHealth: nextHealth,
              }
              : ch
          )
        );
        showToast(`${target.name} OAuth access token refreshed securely.`);
        return;
      }
      showToast(
        data.message || `Could not refresh ${target.name} token.`,
        6000
      );
    } catch {
      showToast(
        `Network or server error while refreshing ${target.name} token. Please retry.`,
        6000
      );
    } finally {
      if (refreshingChannelRef.current === id) {
        refreshingChannelRef.current = null;
      }
      setRefreshingChannelId((cur) => (cur === id ? null : cur));
    }
  };

  const handleSyncChannel = async (id: PlatformId) => {
    const target = channels.find((ch) => ch.id === id);
    if (!target) return;
    try {
      const res = await fastapiFetch(`/social/accounts/${id}/sync`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        synced?: boolean;
        setupRequired?: boolean;
        reauthRequired?: boolean;
        message?: string;
        account?: {
          handle?: string;
          accountName?: string;
          followers?: number;
          lastSynced?: string;
          tokenHealth?: "Active" | "Expiring Soon" | "Expired";
        };
      } | null;
      if (data?.ok && data?.account) {
        setChannels((prev) =>
          prev.map((ch) =>
            ch.id === id
              ? {
                ...ch,
                handle: data.account?.handle || ch.handle,
                subHandle: data.account?.accountName || ch.subHandle,
                followers:
                  typeof data.account?.followers === "number" && data.account.followers > 0
                    ? `${data.account.followers} followers`
                    : ch.followers,
                lastSynced: data.account?.lastSynced || formatSyncTimestamp(),
                tokenHealth: data.account?.tokenHealth || "Active",
              }
              : ch
          )
        );
        showToast(`${target.name} metrics and token health synced.`);
        return;
      }
      showToast(
        data?.message ||
        `Setup required: Configure OAuth credentials to sync live ${target.name} metrics.`
      );
    } catch {
      showToast(`Failed to sync ${target.name} account.`);
    }
  };

  const handleToggleAgent = (agentId: string) => {
    setAgents((prev) => {
      const next = prev.map((a) =>
        a.id === agentId ? { ...a, active: !a.active } : a
      );
      const agentsState = Object.fromEntries(next.map((a) => [a.id, a.active]));
      fastapiFetch("/settings", {
        method: "PUT",
        body: JSON.stringify({ agentsState }),
      }).catch(() => { });
      return next;
    });
  };

  const handleCreateVisual = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newVisualTitle.trim() || "Festive Brand Visual";
    const prompt =
      newVisualPrompt.trim() ||
      "Warm luxury social campaign poster in DesiQo brand palette";

    try {
      const res = await fastapiFetch("/ai/generate", {
        method: "POST",
        body: JSON.stringify({ topic: title, prompt, platform: "instagram" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        setupRequired?: boolean;
        message?: string;
        detail?: string;
        generation?: { id: string; imageUrl?: string | null; prompt?: string };
      };
      if (data.setupRequired) {
        setGenerateModalOpen(false);
        showToast(
          data.message ||
          "Setup required: Configure Gemini, OpenAI, or Neon AI Gateway credentials to generate visuals."
        );
        return;
      }
      if (!res.ok) {
        showToast(data.detail || "AI generation request could not be completed.");
        return;
      }
      if (data.generation?.imageUrl) {
        const created: GeneratedImageItem = {
          id: data.generation.id,
          title,
          image: data.generation.imageUrl,
          prompt,
          createdAt: "Just now",
          aspect: "4:3",
        };
        setGeneratedImages((prev) => [created, ...prev]);
        setNewVisualTitle("");
        setNewVisualPrompt("");
        setGenerateModalOpen(false);
        showToast(`Generated visual "${title}" added to Media Library.`);
      }
    } catch {
      showToast("Failed to reach FastAPI AI generation endpoint.");
    }
  };

  const handleSwitchWorkspace = async (nextStartupId: string) => {
    if (!nextStartupId || nextStartupId === profile.startupId || switchingWorkspace) {
      return;
    }
    const targetWs = workspaces.find((w) => w.startupId === nextStartupId);
    if (!targetWs) return;

    setSwitchingWorkspace(true);
    setActiveWorkspaceId(nextStartupId, currentUserId);
    try {
      window.localStorage.removeItem("desiqo_onboarding_profile");
      window.localStorage.removeItem("desiqo_onboarding_draft");
    } catch {
      // Ignore storage cleanup errors
    }

    try {
      const [summaryRes, analyticsRes] = await Promise.all([
        fastapiFetch("/dashboard/summary"),
        fastapiFetch(`/analytics?range=${encodeURIComponent(timeRange)}`),
      ]);
      if (summaryRes.ok) {
        const summary = (await summaryRes.json().catch(() => null)) as DashboardSummaryPayload | null;
        if (summary) {
          applyDashboardSummary(summary);
        }
      }
      if (analyticsRes.ok) {
        const analyticsData = await analyticsRes.json().catch(() => null);
        if (analyticsData) {
          setLiveAnalytics(analyticsData);
        }
      }
      await refreshSocialAccounts({ retries: 1 });
      setToastMessage(
        `Switched workspace to ${targetWs.name} (${targetWs.memberRole === "startup_member" ? "Team Member" : "Owner"
        }).`
      );
    } catch {
      showToast("Failed to switch workspace. Please retry.");
    } finally {
      setSwitchingWorkspace(false);
    }
  };

  const handleLogout = async () => {
    clearFastApiTokenCache();
    clearActiveWorkspaceId();
    await authClient.signOut().catch(() => { });
    try {
      window.sessionStorage.removeItem("desiqo_signup_user");
      window.sessionStorage.removeItem("desiqo_dashboard_section");
    } catch {
      // Ignore storage cleanup errors
    }
    router.replace("/");
  };

  const ownerDisplayName = profile.ownerName?.trim() || "Kuruva Mahesh";
  const ownerInitial = ownerDisplayName.charAt(0).toUpperCase() || "K";

  const activeRangeDays = useMemo(
    () =>
      TIME_RANGE_OPTIONS.find((opt) => opt.value === timeRange)?.days ?? 30,
    [timeRange]
  );

  const periodPosts = useMemo(
    () => posts.filter((p) => (p.daysWindow ?? 7) <= activeRangeDays),
    [posts, activeRangeDays]
  );

  const pendingCount = useMemo(
    () => periodPosts.filter((p) => p.status === "pending").length,
    [periodPosts]
  );
  const approvedCount = useMemo(
    () => periodPosts.filter((p) => p.status === "approved").length,
    [periodPosts]
  );
  const scheduledCount = useMemo(
    () =>
      periodPosts.filter(
        (p) => p.status === "scheduled" || p.status === "approved"
      ).length,
    [periodPosts]
  );
  const publishedCount = useMemo(
    () => periodPosts.filter((p) => p.status === "published").length,
    [periodPosts]
  );
  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const visibleEvents = useMemo(() => events.slice(0, 3), [events]);

  const visibleImages = useMemo(
    () => generatedImages.slice(0, 4),
    [generatedImages]
  );

  const navItems: Array<{
    id: DashboardSectionId;
    label: string;
    icon: React.ReactNode;
  }> = [
      { id: "dashboard", label: "Dashboard", icon: <LayoutGrid size={16} /> },
      {
        id: "business-profile",
        label: "Business Profile",
        icon: <Building2 size={16} />,
      },
      {
        id: "social-accounts",
        label: "Social Media Accounts",
        icon: <Share2 size={16} />,
      },
      { id: "ai-studio", label: "AI Content Studio", icon: <Sparkles size={16} /> },
      {
        id: "my-posts",
        label: "My Posts",
        icon: <FileText size={16} />,
      },
      {
        id: "event-calendar",
        label: "Event Calendar",
        icon: <Calendar size={16} />,
      },
      {
        id: "post-scheduling",
        label: "Post Scheduling",
        icon: <Clock size={16} />,
      },
      {
        id: "media-library",
        label: "Media Library",
        icon: <ImageIcon size={16} />,
      },
      {
        id: "analytics",
        label: "Analytics & Reports",
        icon: <BarChart3 size={16} />,
      },
      {
        id: "notifications",
        label: "Notifications",
        icon: <Bell size={16} />,
      },
      { id: "settings", label: "Settings", icon: <Settings size={16} /> },
    ];

  const navigateSection = (id: DashboardSectionId) => {
    setStudioCreatorValues(null);
    setActiveSection(id);
    setMobileMenuOpen(false);
    setNotificationMenuOpen(false);
    setProfileMenuOpen(false);
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
      mainRef.current.scrollLeft = 0;
    }
    try {
      window.sessionStorage.setItem("desiqo_dashboard_section", id);
    } catch {
      // Ignore storage write errors
    }
  };

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col justify-between bg-[#F7EFE4] border-r border-[#EAE0D0]">
      {/* Brand Header */}
      <div className="pt-5 pb-4 px-5 flex items-center justify-between lg:justify-center shrink-0">
        <button
          type="button"
          onClick={() => navigateSection("dashboard")}
          aria-label="Go to Dashboard home"
          className="inline-block transition-transform duration-200 hover:scale-105 cursor-pointer"
        >
          <Image
            src="/images/desiqo-logo.png"
            alt="DesiQo"
            width={132}
            height={38}
            priority
            className="h-8 w-auto object-contain"
          />
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close sidebar navigation"
          className="lg:hidden p-1.5 rounded-lg text-[#590907] hover:bg-[#EDE1D0] cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation List */}
      <nav
        aria-label="Dashboard Sidebar"
        className="flex-1 min-h-0 overflow-y-auto scroll-smooth px-3 py-1.5 space-y-0.5"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateSection(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-xl text-xs transition-all cursor-pointer ${isActive
                ? "bg-gradient-to-r from-[#590907] to-[#3B0605] text-[#FAF4EB] font-semibold shadow-sm"
                : "text-[#6D6259] hover:bg-[#EFE3D2]/80 hover:text-[#4B0807] font-medium"
                }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className={isActive ? "text-[#FAF4EB]" : "text-[#8A7E73]"}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Logout Link */}
      <div className="p-2.5 border-t border-[#E6D9C7] shrink-0">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-bold text-[#590907] hover:bg-[#EFE3D2]/80 transition-colors cursor-pointer"
        >
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  if (onboardingGateStatus !== "allowed") {
    return (
      <div className="fixed inset-0 w-full h-dvh flex items-center justify-center bg-[#FBF7F1] text-[#220709] px-4">
        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-6 py-5 shadow-[0_8px_24px_rgba(89,9,7,0.06)] text-center space-y-2 max-w-sm w-full">
          <p className="text-sm font-black text-[#4B0807]">
            {onboardingGateStatus === "redirecting"
              ? "Complete Onboarding Required"
              : "Loading Your Workspace..."}
          </p>
          <p className="text-xs text-[#6B655E]">
            {onboardingGateStatus === "redirecting"
              ? "Redirecting you to complete your mandatory onboarding steps..."
              : "Verifying your workspace setup and connected social accounts."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-full h-dvh flex overflow-hidden bg-[#FBF7F1] text-[#220709] selection:bg-[#590907] selection:text-[#FAF4EB]">
      <NotificationsRealtimeBridge
        startupId={profile.startupId || "DSQ-STARTUP-0001"}
        onSync={handleRealtimeNotificationsSync}
      />
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-[228px] xl:w-[244px] shrink-0 h-full">
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[250px] max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Top Application Header */}
        <header className="relative z-30 h-14 shrink-0 w-full min-w-0 bg-[#FBF7F1] border-b border-[#EFE4D6] px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-3">
          {/* Left: Mobile Menu Button + Multi-Workspace Switcher */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl bg-white border border-[#E8DCCB] text-[#590907] hover:bg-[#FAF1E4] cursor-pointer shrink-0"
            >
              <Menu size={18} />
            </button>

            {workspaces.length > 1 && (
              <div className="flex items-center gap-2 rounded-full border border-[#E2D3BE] bg-white px-3 py-1.5 shadow-2xs min-w-0 max-w-[260px] sm:max-w-[340px]">
                <Building2 size={14} className="text-[#590907] shrink-0" />
                <select
                  aria-label="Active workspace"
                  disabled={switchingWorkspace}
                  value={profile.startupId || workspaces[0]?.startupId || ""}
                  onChange={(e) => void handleSwitchWorkspace(e.target.value)}
                  className="min-w-0 bg-transparent text-xs font-bold text-[#4B0807] outline-none cursor-pointer truncate pr-1"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.startupId} value={ws.startupId}>
                      {ws.name} (
                      {ws.memberRole === "startup_member" ? "Team Member" : "Owner"})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Right: Notification Bell & Profile Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notification Bell Wrapper */}
            <div ref={bellMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationMenuOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                aria-haspopup="dialog"
                aria-expanded={notificationMenuOpen}
                className={`relative p-2 rounded-full transition-colors cursor-pointer ${notificationMenuOpen
                  ? "bg-[#F3E8D8] text-[#590907]"
                  : "hover:bg-[#F3E8D8] text-[#4B0807]"
                  }`}
              >
                <Bell size={18} />
                {unreadNotificationCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#C81E1E] ring-2 ring-[#FBF7F1]" />
                )}
              </button>

              {notificationMenuOpen && (
                <div
                  role="dialog"
                  aria-label="Recent notifications"
                  className="fixed sm:absolute right-3 sm:right-0 top-[60px] sm:top-full sm:mt-2 z-50 w-[calc(100vw-24px)] sm:w-[356px] max-w-[360px] bg-[#FAF5ED] border border-[#E2D3BE] rounded-2xl shadow-[0_14px_34px_rgba(89,9,7,0.16)] overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-[#EFE4D6] flex items-center justify-between gap-2 bg-[#FAF4EB]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#4B0807]">
                        Notifications
                      </span>
                      {unreadNotificationCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#590907] text-[#FAF4EB] text-[10px] font-bold">
                          {unreadNotificationCount}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotifications((prev) =>
                              prev.map((n) => ({ ...n, unread: false }))
                            );
                            fastapiFetch("/notifications", {
                              method: "PATCH",
                              body: JSON.stringify({
                                startupId: profile.startupId || "DSQ-STARTUP-0001",
                                markAllRead: true,
                              }),
                            }).catch(() => { });
                            showToast("All notifications marked as read.");
                          }}
                          className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotificationMenuOpen(false)}
                        aria-label="Close notifications"
                        className="p-1 rounded-full text-[#6B655E] hover:text-[#4B0807] hover:bg-[#EDE1D0] transition-colors cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-[320px] overflow-y-auto divide-y divide-[#F4ECE0] bg-white">
                    {notifications.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((n) =>
                              n.id === item.id ? { ...n, unread: false } : n
                            )
                          );
                          fastapiFetch("/notifications", {
                            method: "PATCH",
                            body: JSON.stringify({ id: item.id, unread: false }),
                          }).catch(() => { });
                          navigateSection(item.targetSection);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-[#FCF8F2] transition-colors flex items-start gap-2.5 cursor-pointer"
                      >
                        <div className="w-7 h-7 rounded-lg bg-[#FAF2E7] text-[#590907] flex items-center justify-center shrink-0 mt-0.5">
                          <Bell size={13} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[#4B0807] leading-snug">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#6B655E] mt-0.5 line-clamp-2 leading-snug">
                            {item.detail}
                          </p>
                          <span className="inline-block text-[10px] text-[#8E857D] mt-1">
                            {item.time}
                          </span>
                        </div>
                        {item.unread && (
                          <span className="w-2 h-2 rounded-full bg-[#C81E1E] shrink-0 mt-1.5" />
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="px-4 py-2.5 border-t border-[#EFE4D6] bg-[#FAF4EB] flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => navigateSection("notifications")}
                      className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
                    >
                      View all notifications →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown Wrapper */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotificationMenuOpen(false);
                }}
                aria-label="Profile menu"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                className={`flex items-center gap-2.5 pl-1 pr-1.5 py-1 rounded-full transition-colors cursor-pointer ${profileMenuOpen ? "bg-[#F3E8D8]/90" : "hover:bg-[#F3E8D8]/70"
                  }`}
              >
                <span className="w-9 h-9 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold flex items-center justify-center shrink-0 shadow-xs">
                  {ownerInitial}
                </span>
                <div className="hidden sm:block text-left leading-tight max-w-[140px]">
                  <p className="text-xs font-bold text-[#4B0807] truncate">
                    {ownerDisplayName}
                  </p>
                  <p className="text-[10px] text-[#7A7269]">
                    {memberRole === "startup_member" ? "Team Member" : "Company Admin"}
                  </p>
                </div>
                <ChevronDown
                  size={14}
                  className={`hidden sm:block text-[#7A7269] transition-transform duration-150 ${profileMenuOpen ? "rotate-180" : ""
                    }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="User profile menu"
                  className="fixed sm:absolute right-3 sm:right-0 top-[60px] sm:top-full sm:mt-2 z-50 w-56 max-w-[calc(100vw-24px)] bg-[#FAF4EB] border border-[#E2D3BE] rounded-2xl shadow-[0_14px_34px_rgba(89,9,7,0.16)] overflow-hidden text-xs"
                >
                  <div className="px-4 py-3 border-b border-[#E5D7C4] bg-[#FAF4EB]">
                    <p className="text-xs font-bold text-[#4B0807] truncate">
                      {ownerDisplayName}
                    </p>
                    <p className="text-[10px] text-[#7A7269] truncate">
                      {profile.companyEmail || "Company Admin"}
                    </p>
                  </div>

                  <div className="bg-[#FAF4EB] py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateSection("settings")}
                      className="w-full text-left px-4 py-2 hover:bg-[#EFE4D6]/80 transition-colors text-[#4B0807] font-medium flex items-center gap-2.5 cursor-pointer"
                    >
                      <Settings size={14} className="text-[#8A7E73]" />
                      <span>Settings</span>
                    </button>
                    <div className="my-1 border-t border-[#E5D7C4]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 hover:bg-[#EFE4D6]/80 transition-colors text-[#9E1B18] font-semibold flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut size={14} />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main
          ref={mainRef}
          className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden scroll-smooth overscroll-contain px-3.5 sm:px-6 lg:px-7 py-3 sm:py-3.5"
        >
          {toastMessage && (
            <div className="sticky top-0 z-40 mb-3 px-4 py-2 rounded-xl bg-[#4B0807] text-[#FAF4EB] text-xs font-semibold flex items-center justify-between shadow-sm">
              <span>{toastMessage}</span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {activeSection !== "dashboard" ? (
            <div className="w-full min-w-0">
              <DashboardSecondarySection
                activeSection={activeSection}
                timeRange={timeRange}
                onTimeRangeChange={setTimeRange}
                profile={profile}
                onSaveProfile={handleSaveProfile}
                channels={channels}
                socialPermissions={socialPermissions}
                onRefreshAccounts={() =>
                  void refreshSocialAccounts({ retries: 1, showSuccessToast: true })
                }
                refreshingAccounts={refreshingAccounts}
                onToggleChannel={handleToggleChannel}
                onRefreshChannelToken={handleRefreshChannelToken}
                refreshingChannelId={refreshingChannelId}
                onSyncChannel={handleSyncChannel}
                posts={posts}
                onUpdatePostStatus={handleUpdatePostStatus}
                onPublishPost={handlePublishPost}
                onCreatePost={async (newPost) => {
                  setPosts((prev) => {
                    const exists = prev.some((p) => p.id === newPost.id);
                    if (exists) {
                      return prev.map((p) =>
                        p.id === newPost.id
                          ? {
                            ...p,
                            ...newPost,
                            updatedAt: shortDateToday,
                          }
                          : p
                      );
                    }
                    return [
                      {
                        createdAt: shortDateToday,
                        updatedAt: shortDateToday,
                        version: "V1",
                        campaign: newPost.tag || "Campaign",
                        ...newPost,
                      },
                      ...prev,
                    ];
                  });
                  try {
                    const res = await fastapiFetch("/posts", {
                      method: "POST",
                      body: JSON.stringify({
                        id: newPost.id,
                        ...(profile.startupId ? { startupId: profile.startupId } : {}),
                        title: newPost.title,
                        platform: newPost.platform,
                        status: newPost.status,
                        caption: newPost.caption || "",
                        scheduledFor: newPost.scheduledFor || null,
                        scheduledAt: newPost.scheduledAt || null,
                        timezone: newPost.timezone || "Asia/Kolkata",
                        imageUrl: newPost.image || null,
                        storageKey: newPost.storageKey || null,
                        aiGenerationId: newPost.aiGenerationId || null,
                        hashtags: newPost.hashtags || [],
                        campaign: newPost.campaign || newPost.tag || "Campaign",
                        postVersion: newPost.version || "V1",
                      }),
                    });
                    if (!res.ok) {
                      showToast("Could not save scheduled post to backend.");
                      return false;
                    }
                    const data = (await res.json().catch(() => null)) as {
                      post?: {
                        scheduled_for?: string;
                        scheduled_at?: string | null;
                        timezone?: string;
                        status?: PostItem["status"];
                      };
                    } | null;
                    if (data?.post) {
                      setPosts((prev) =>
                        prev.map((p) =>
                          p.id === newPost.id
                            ? {
                              ...p,
                              status: data.post?.status || p.status,
                              scheduledFor: data.post?.scheduled_for || p.scheduledFor,
                              scheduledAt: data.post?.scheduled_at ?? p.scheduledAt,
                              timezone: data.post?.timezone || p.timezone,
                            }
                            : p
                        )
                      );
                    }
                    return true;
                  } catch {
                    showToast("Could not save scheduled post to backend.");
                    return false;
                  }
                }}
                onDeletePost={handleDeletePost}
                onReschedulePost={handleReschedulePost}
                events={events}
                onAddEvent={(ev, options) => {
                  setEvents((prev) => {
                    const isRealParsedEvent = !ev.title.startsWith("Calendar Schedule (");
                    const cleaned = isRealParsedEvent
                      ? prev.filter(
                        (item) =>
                          !(
                            item.id.startsWith("evt-doc-") &&
                            item.title.startsWith("Calendar Schedule (")
                          )
                      )
                      : prev;
                    const withoutDup = cleaned.filter((item) => item.id !== ev.id);
                    return [ev, ...withoutDup];
                  });
                  if (!options?.skipPersist) {
                    fastapiFetch("/events", {
                      method: "POST",
                      body: JSON.stringify(ev),
                    }).catch(() => { });
                  }
                }}
                images={generatedImages}
                analytics={liveAnalytics}
                onOpenGenerateModal={() => setGenerateModalOpen(true)}
                onSelectImagePreview={(img) => setPreviewImage(img)}
                notifications={notifications}
                onMarkAllRead={() => {
                  setNotifications((prev) =>
                    prev.map((n) => ({ ...n, unread: false }))
                  );
                  fastapiFetch("/notifications", {
                    method: "PATCH",
                    body: JSON.stringify({
                      ...(profile.startupId ? { startupId: profile.startupId } : {}),
                      markAllRead: true,
                    }),
                  }).catch(() => { });
                  showToast("All notifications marked as read.");
                }}
                onToggleNotificationRead={(id, unread) => {
                  setNotifications((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, unread } : n))
                  );
                  fastapiFetch("/notifications", {
                    method: "PATCH",
                    body: JSON.stringify({ id, unread }),
                  }).catch(() => { });
                }}
                onDismissNotification={(id) => {
                  setNotifications((prev) => prev.filter((n) => n.id !== id));
                  fastapiFetch(`/notifications?id=${encodeURIComponent(id)}`, {
                    method: "DELETE",
                  }).catch(() => { });
                }}
                onNavigate={navigateSection}
                onOpenCreator={(initial) => {
                  navigateSection("ai-studio");
                  setStudioCreatorValues(initial || {});
                }}
                initialCreatorValues={studioCreatorValues}
                onClearExternalCreator={() => setStudioCreatorValues(null)}
                onShowToast={showToast}
              />
            </div>
          ) : (
            <div className="w-full min-w-0 space-y-3">
              {/* Row 1: Greeting + Date & Quick Actions */}
              <div className="flex flex-col xl:flex-row xl:flex-wrap xl:items-center justify-between gap-2.5 min-w-0">
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-[26px] font-black text-[#4B0807] tracking-tight leading-tight break-words">
                    Good Morning, {ownerDisplayName} 👋
                  </h1>
                  <p className="text-xs text-[#6B655E] mt-0.5">
                    Here&apos;s what&apos;s happening with your brand today.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E8DCCB] text-[11px] font-medium text-[#6B655E] shadow-2xs whitespace-nowrap">
                    <Calendar size={13} className="text-[#8E857D]" />
                    <span>{todayBannerLabel}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateSection("ai-studio")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#590907]/25 hover:bg-[#FAF1E4] text-[#4B0807] text-[11px] font-bold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Wand2 size={13} />
                    <span>Prepare Upcoming Posts</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateSection("my-posts")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#590907] to-[#3B0605] hover:from-[#6B0D0A] hover:to-[#4B0807] text-[#FAF4EB] text-[11px] font-bold shadow-sm transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Check size={13} strokeWidth={2.5} />
                    <span>Review Pending Posts ({pendingCount})</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Your AI Content Agents Banner */}
              <section className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAD8C1] bg-gradient-to-r from-[#F4E3CD] via-[#F7ECDD] to-[#FAF3E8] px-4 py-3 sm:px-5 sm:py-3.5 shadow-[0_2px_12px_rgba(89,9,7,0.03)]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center min-w-0">
                  {/* Banner Left Intro + Robot Mascot */}
                  <div className="lg:col-span-5 xl:col-span-4 min-w-0 relative flex items-center justify-between gap-2 min-h-[104px] sm:min-h-[112px]">
                    <div className="min-w-0 flex-1 max-w-[235px] z-10">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8D2B5]/90 text-[#590907] text-[10px] font-bold">
                        <Star size={10} className="fill-[#590907]" />
                        <span>AI-Powered</span>
                      </span>

                      <h2 className="text-lg sm:text-xl font-black text-[#4B0807] tracking-tight mt-1.5 leading-snug">
                        Your AI Content Agents
                      </h2>
                      <p className="text-[11px] sm:text-xs text-[#6B5F56] mt-1 leading-snug">
                        Plan, create, and publish your brand content with DesiQo&apos;s
                        autonomous AI agents.
                      </p>
                    </div>

                    <div className="relative w-16 h-20 sm:w-24 sm:h-28 shrink-0 self-end -mb-3 sm:-mb-3.5">
                      <Image
                        src="/images/dashboard/agent-mascot.png"
                        alt="DesiQo AI Robot Mascot"
                        fill
                        sizes="110px"
                        className="object-contain object-bottom drop-shadow-md"
                      />
                    </div>
                  </div>

                  {/* 4 Visible Agent Cards + Carousel Navigation Controls */}
                  {(() => {
                    const maxStart = Math.max(0, agents.length - 4);
                    const safeStart = Math.min(agentStartIndex, maxStart);
                    const visibleAgents = agents.slice(safeStart, safeStart + 4);
                    const navBtnClass =
                      "shrink-0 self-center sm:self-auto w-8 h-8 rounded-full bg-white/95 border border-[#DFD2C1] text-[#4B0807] hover:bg-[#FAF1E4] hover:border-[#590907]/40 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs transition-colors flex items-center justify-center cursor-pointer";
                    return (
                      <div className="lg:col-span-7 xl:col-span-8 min-w-0 flex flex-col sm:flex-row sm:items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAgentStartIndex((prev) => Math.max(0, prev - 1))
                          }
                          disabled={safeStart === 0}
                          aria-label="Previous agent"
                          className={navBtnClass}
                        >
                          <ChevronLeft size={15} />
                        </button>

                        <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                          {visibleAgents.map((agent) => (
                            <div
                              key={agent.id}
                              onClick={() => handleToggleAgent(agent.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  handleToggleAgent(agent.id);
                                }
                              }}
                              title={`${agent.name} — ${agent.fullDesc}`}
                              className="min-w-0 min-h-[122px] bg-white/95 border border-[#ECDCC7] hover:border-[#590907]/35 rounded-xl p-3 shadow-[0_2px_8px_rgba(89,9,7,0.03)] transition-colors cursor-pointer flex flex-col justify-between"
                            >
                              <div>
                                <div className="w-7 h-7 rounded-lg bg-[#F7EBDD] text-[#590907] flex items-center justify-center">
                                  <AgentIcon id={agent.id} />
                                </div>
                                <h3 className="text-xs font-bold text-[#4B0807] mt-1.5 leading-tight">
                                  {agent.name}
                                </h3>
                                <p className="text-[11px] text-[#7A7269] mt-0.5 truncate">
                                  {agent.shortDesc}
                                </p>
                              </div>

                              <div className="mt-2 pt-1.5 border-t border-[#F4ECE0] flex items-center gap-1.5 text-[11px] font-semibold">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${agent.active ? "bg-emerald-500" : "bg-amber-500"
                                    }`}
                                />
                                <span
                                  className={
                                    agent.active ? "text-emerald-600" : "text-amber-700"
                                  }
                                >
                                  {agent.active ? "Active" : "Paused"}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setAgentStartIndex((prev) =>
                              Math.min(maxStart, prev + 1)
                            )
                          }
                          disabled={safeStart >= maxStart}
                          aria-label="Next agent"
                          className={navBtnClass}
                        >
                          <ChevronRight size={15} />
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </section>

              {/* Row 3: 4 KPI Stat Cards */}
              <div className="w-full min-w-0 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {[
                  {
                    label: "Total Posts",
                    value: periodPosts.length,
                    sub:
                      timeRange === "7d"
                        ? "Last 7 days"
                        : timeRange === "90d"
                          ? "Last 90 days"
                          : "All time",
                    icon: <Box size={17} />,
                    target: "my-posts" as DashboardSectionId,
                  },
                  {
                    label: "Pending Approvals",
                    value: pendingCount,
                    sub: "Awaiting your review",
                    icon: <Clock size={17} />,
                    target: "my-posts" as DashboardSectionId,
                  },
                  {
                    label: "Scheduled Posts",
                    value: scheduledCount,
                    sub: "In the pipeline",
                    icon: <Calendar size={17} />,
                    target: "post-scheduling" as DashboardSectionId,
                  },
                  {
                    label: "Published Posts",
                    value: publishedCount,
                    sub: "Successfully published",
                    icon: <AlertTriangle size={17} />,
                    target: "analytics" as DashboardSectionId,
                  },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => navigateSection(stat.target)}
                    className="min-w-0 bg-white border border-[#EEE2D2] hover:border-[#590907]/30 rounded-2xl px-3.5 py-2.5 sm:py-3 shadow-[0_2px_10px_rgba(89,9,7,0.03)] flex items-center gap-3 text-left transition-all cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#FAF1E4] text-[#590907] flex items-center justify-center shrink-0">
                      {stat.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#7A7269]">
                        {stat.label}
                      </p>
                      <p className="text-xl sm:text-[22px] font-black text-[#4B0807] leading-tight">
                        {stat.value}
                      </p>
                      <p className="text-[10px] text-[#8E857D]">
                        {stat.sub}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Row 4: Social Engagement Chart + Upcoming Events + Connected Accounts */}
              <div className="w-full min-w-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)_minmax(0,0.95fr)] gap-3 items-stretch">
                {/* Social Media Engagement Chart */}
                <div className="md:col-span-2 xl:col-span-1 min-w-0">
                  <EngagementChartCard
                    range={timeRange}
                    onRangeChange={setTimeRange}
                    analytics={liveAnalytics}
                    isDemo={isDemoWorkspace}
                  />
                </div>

                {/* Upcoming Events */}
                <section className="min-w-0 overflow-hidden bg-white border border-[#EEE2D2] rounded-2xl p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(89,9,7,0.03)] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F2E9DC]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Calendar size={15} className="text-[#590907] shrink-0" />
                        <h2 className="text-[13px] font-bold text-[#4B0807] leading-tight">
                          Upcoming Events
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateSection("event-calendar")}
                        className="text-[11px] font-bold text-[#590907] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Calendar →
                      </button>
                    </div>

                    <div className="divide-y divide-[#F5EDE1] mt-1">
                      {visibleEvents.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={() => navigateSection("event-calendar")}
                          className="py-2 first:pt-2 last:pb-0.5 flex items-center gap-2.5 cursor-pointer hover:bg-[#FCF8F2] rounded-lg px-1 -mx-1 transition-colors"
                        >
                          <div className="w-9 h-9 rounded-xl bg-[#F7EFE4] flex flex-col items-center justify-center shrink-0">
                            <span className="text-[9px] font-bold text-[#8E7D70] leading-none uppercase">
                              {ev.month}
                            </span>
                            <span className="text-sm font-black text-[#4B0807] leading-tight">
                              {ev.day}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#4B0807] leading-snug">
                              {ev.title}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold ${CATEGORY_BADGE_STYLE[ev.category]}`}
                              >
                                {ev.category}
                              </span>
                              <span className="text-[10px] text-[#8E857D]">
                                {ev.time}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Connected Accounts */}
                <section className="min-w-0 overflow-hidden bg-white border border-[#EEE2D2] rounded-2xl p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(89,9,7,0.03)] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F2E9DC]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Share2 size={15} className="text-[#590907] shrink-0" />
                        <h2 className="text-[13px] font-bold text-[#4B0807] leading-tight">
                          Connected Accounts
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateSection("social-accounts")}
                        className="text-[11px] font-bold text-[#590907] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Manage →
                      </button>
                    </div>

                    <div className="space-y-2 mt-2.5">
                      {channels.map((ch) => (
                        <div
                          key={ch.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SocialIconBadge id={ch.id} size="md" />
                            <div className="min-w-0">
                              <span className="block text-xs font-bold text-[#4B0807] truncate">
                                {ch.name}
                              </span>
                              {ch.connected &&
                                ch.handle &&
                                ch.handle !== "Not connected" && (
                                  <span className="block text-[10px] font-medium text-[#7A7269] truncate">
                                    {ch.handle}
                                  </span>
                                )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleChannel(ch.id)}
                            title={ch.handle}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer shrink-0 ${ch.connected
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                              : "bg-[#FBF6EE] text-[#7A7269] border-[#E5D7C4] hover:border-[#590907]/40"
                              }`}
                          >
                            {ch.connected ? "Connected" : "Connect"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>

              {/* Row 5: Latest Generated Images + Posts Ready for Action */}
              <div className="w-full min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                {/* Latest Generated Images */}
                <section className="lg:col-span-9 min-w-0 overflow-hidden bg-white border border-[#EEE2D2] rounded-2xl p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 mb-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#FAF2E7] text-[#590907] flex items-center justify-center shrink-0 mt-0.5">
                        <ImageIcon size={16} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold text-[#4B0807] leading-tight">
                          Latest Generated Images
                        </h2>
                        <p className="text-[11px] text-[#7A7269] mt-0.5">
                          AI-generated visuals and posters for your upcoming campaigns.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setGenerateModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#590907]/25 hover:bg-[#FAF1E4] text-[#4B0807] text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>Generate New Image</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateSection("media-library")}
                        className="text-[11px] font-bold text-[#590907] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Media Library →
                      </button>
                    </div>
                  </div>

                  {visibleImages.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                      {visibleImages.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => setPreviewImage(item)}
                          className="group relative aspect-[16/10] rounded-xl overflow-hidden border border-[#EAE0D0] bg-[#F7EFE4] cursor-pointer shadow-2xs"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewImage(item);
                            }}
                            aria-label={`Options for ${item.title}`}
                            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/85 backdrop-blur-xs text-[#4B0807] flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
                          >
                            <MoreHorizontal size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#DFD2C1] bg-[#FCF8F2] px-4 py-6 text-center">
                      <p className="text-xs font-bold text-[#4B0807]">
                        No generated campaign visuals yet
                      </p>
                      <p className="text-[11px] text-[#7A7269] mt-1">
                        Click &ldquo;Generate New Image&rdquo; or open AI Content Studio to create posters for your campaigns.
                      </p>
                    </div>
                  )}
                </section>

                {/* Posts Ready for Action Card */}
                <section className="lg:col-span-3 min-w-0 overflow-hidden bg-white border border-[#EEE2D2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(89,9,7,0.03)] flex flex-col justify-between">
                  <div>
                    <div className="w-8 h-8 rounded-xl bg-[#FAF1E4] text-[#590907] flex items-center justify-center mb-2.5">
                      <Lock size={15} />
                    </div>
                    <h2 className="text-sm sm:text-[15px] font-black text-[#4B0807]">
                      Posts Ready for Action
                    </h2>
                    <p className="text-xs text-[#6B655E] mt-1 leading-relaxed">
                      You have {approvedCount} posts approved and ready to schedule
                      or publish.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateSection("my-posts")}
                    className="mt-3 w-full py-2 px-4 rounded-full bg-gradient-to-r from-[#590907] to-[#3B0605] hover:from-[#6B0D0A] hover:to-[#4B0807] text-[#FAF4EB] text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Go to My Posts</span>
                    <ArrowRight size={13} />
                  </button>
                </section>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal: Generate New Image */}
      {generateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FAF5ED] border border-[#E5D7C4] rounded-3xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black text-[#4B0807]">
                Generate New Image
              </h3>
              <button
                type="button"
                onClick={() => setGenerateModalOpen(false)}
                className="p-1.5 rounded-full text-[#7A7269] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateVisual} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Campaign Title
                </label>
                <input
                  type="text"
                  value={newVisualTitle}
                  onChange={(e) => setNewVisualTitle(e.target.value)}
                  placeholder="e.g. Winter Festive Collection"
                  className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#590907]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Design Agent Prompt
                </label>
                <textarea
                  rows={3}
                  value={newVisualPrompt}
                  onChange={(e) => setNewVisualPrompt(e.target.value)}
                  placeholder="Describe the mood, colors, and subject..."
                  className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#590907]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGenerateModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white border border-[#590907]/20 text-xs font-semibold text-[#5A6054] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  <Sparkles size={13} />
                  <span>Generate</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Visual Poster Preview */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#FAF5ED] border border-[#E5D7C4] rounded-3xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3] bg-[#F2E8D8]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage.image}
                alt={previewImage.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Close image preview"
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 text-[#4B0807] flex items-center justify-center shadow cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-[#4B0807]">
                  {previewImage.title}
                </h3>
                <p className="text-[11px] text-[#6B655E] mt-0.5">
                  {previewImage.prompt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewImage(null);
                  navigateSection("ai-studio");
                }}
                className="px-4 py-2 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                Use in Post
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
