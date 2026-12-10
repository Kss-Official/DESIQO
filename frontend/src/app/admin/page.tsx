"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { clearFastApiTokenCache, fastapiFetch } from "@/lib/api/fastapi";
import {
  BarChart3,
  Bell,
  Calendar,
  ChevronDown,
  Clock,
  Coins,
  Cpu,
  FileText,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  PauseCircle,
  Rocket,
  Send,
  Settings,
  Share2,
  X,
  Zap,
} from "lucide-react";
import { SocialIconBadge } from "@/components/dashboard/SocialIconBadge";
import {
  ADMIN_TIME_RANGE_OPTIONS,
  AdminActivityLogItem,
  AdminAgentItem,
  AdminNotificationItem,
  AdminSectionId,
  AdminStartupItem,
  AdminTimeRange,
} from "@/components/admin/adminData";
import {
  AdminSubSectionView,
  EmptyActivitiesIllustration,
} from "@/components/admin/AdminSubSections";
import { StartupGrowthCard } from "@/components/admin/StartupGrowthCard";
import { OverallSocialPerformanceCard } from "@/components/admin/OverallSocialPerformanceCard";

export default function AdminDashboardPage() {
  const router = useRouter();
  const mainRef = useRef<HTMLElement>(null);
  const bellMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const customRangeRef = useRef<HTMLDivElement>(null);

  const [activeSection, setActiveSection] = useState<AdminSectionId>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filter & Chart Controls
  const [timeRange, setTimeRange] = useState<AdminTimeRange>("today");
  const [customRangeOpen, setCustomRangeOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState("2026-12-01");
  const [customTo, setCustomTo] = useState("2026-12-03");
  const [appliedFrom, setAppliedFrom] = useState("2026-12-01");
  const [appliedTo, setAppliedTo] = useState("2026-12-03");

  // Platform Data States loaded cleanly from FastAPI backend
  const [directoryStartups, setDirectoryStartups] = useState<AdminStartupItem[]>([]);
  const [startupsLoading, setStartupsLoading] = useState(false);
  const [startupsError, setStartupsError] = useState<string | null>(null);
  const [aiAgentsActiveMap, setAiAgentsActiveMap] = useState<Record<string, boolean>>({});
  const [activities, setActivities] = useState<AdminActivityLogItem[]>([]);
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);
  const [adminIdentity, setAdminIdentity] = useState<{
    name: string;
    email: string;
  }>({ name: "Platform Admin", email: "" });

  // Interactive Views & Modals
  const [selectedStartupId, setSelectedStartupId] = useState<string | null>(
    null
  );
  const [viewingStartup, setViewingStartup] = useState<AdminStartupItem | null>(
    null
  );

  useEffect(() => {
    router.prefetch("/");
  }, [router]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (bellMenuRef.current && !bellMenuRef.current.contains(target)) {
        setBellOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
      if (customRangeRef.current && !customRangeRef.current.contains(target)) {
        setCustomRangeOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBellOpen(false);
        setProfileMenuOpen(false);
        setCustomRangeOpen(false);
        setViewingStartup(null);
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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const mapAuditLogsToActivities = React.useCallback(
    (
      logs: Array<{
        id: string;
        action: string;
        actorName?: string | null;
        actorEmail?: string | null;
        startupName?: string | null;
        metadata?: Record<string, unknown> | null;
        createdAt?: string | null;
      }>
    ): AdminActivityLogItem[] => {
      const seenIds = new Set<string>();
      const mapped: AdminActivityLogItem[] = [];
      for (const l of logs) {
        if (!l?.id || seenIds.has(l.id)) continue;
        seenIds.add(l.id);

        const meta = l.metadata && typeof l.metadata === "object" ? l.metadata : {};
        const detailParts: string[] = [];
        if (typeof meta.status === "string" && meta.status) {
          detailParts.push(`Status: ${meta.status}`);
        }
        if (typeof meta.subscriptionPlan === "string" && meta.subscriptionPlan) {
          detailParts.push(`Plan: ${meta.subscriptionPlan}`);
        } else if (typeof meta.plan === "string" && meta.plan) {
          detailParts.push(`Plan: ${meta.plan}`);
        }
        if (typeof meta.companyName === "string" && meta.companyName) {
          detailParts.push(meta.companyName);
        } else if (typeof meta.name === "string" && meta.name) {
          detailParts.push(meta.name);
        }
        if (typeof meta.fileName === "string" && meta.fileName) {
          detailParts.push(meta.fileName);
        }

        mapped.push({
          id: l.id,
          title: `${l.action}${l.startupName ? ` · ${l.startupName}` : ""}`,
          actor: l.actorName || l.actorEmail || "System",
          startupName: l.startupName || "Platform",
          description: detailParts.length > 0 ? detailParts.join(" · ") : l.action,
          dateIso: l.createdAt || undefined,
          status: "Successful" as const,
          timestamp: l.createdAt
            ? new Date(l.createdAt).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "Recent",
          category: l.action.startsWith("social")
            ? "Social"
            : l.action.startsWith("ai")
              ? "Agent"
              : l.action.startsWith("admin")
                ? "System"
                : "Startup",
        });
      }
      return mapped;
    },
    []
  );

  const fetchAuditLogsSilently = React.useCallback(async () => {
    try {
      const res = await fastapiFetch("/admin/audit-logs?limit=50");
      if (!res.ok) return;
      const data = (await res.json()) as {
        logs?: Array<{
          id: string;
          action: string;
          actorName?: string | null;
          actorEmail?: string | null;
          startupName?: string | null;
          metadata?: Record<string, unknown> | null;
          createdAt?: string | null;
        }>;
      } | null;
      if (Array.isArray(data?.logs)) {
        setActivities(mapAuditLogsToActivities(data.logs));
      }
    } catch {
      // Keep existing logs on transient network failure
    }
  }, [mapAuditLogsToActivities]);

  const navItems: { id: AdminSectionId; label: string; icon: React.ReactNode }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutGrid size={16} /> },
    { id: "all-startups", label: "All Startups", icon: <Rocket size={16} /> },
    { id: "ai-agents", label: "AI Agents & Usage", icon: <Cpu size={16} /> },
    {
      id: "social-management",
      label: "Social Media Management",
      icon: <Share2 size={16} />,
    },
    {
      id: "content-campaigns",
      label: "Content & Campaigns",
      icon: <Send size={16} />,
    },
    {
      id: "analytics",
      label: "Analytics & Reports",
      icon: <BarChart3 size={16} />,
    },
    { id: "notifications", label: "Notifications", icon: <Bell size={16} /> },
    { id: "activity-logs", label: "Activity Logs", icon: <Clock size={16} /> },
    { id: "settings", label: "Settings", icon: <Settings size={16} /> },
  ];

  const navigateSection = (id: AdminSectionId) => {
    setActiveSection(id);
    setSelectedStartupId(null);
    setMobileMenuOpen(false);
    setBellOpen(false);
    setProfileMenuOpen(false);
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const handleLogout = async () => {
    clearFastApiTokenCache();
    await authClient.signOut().catch(() => {});
    try {
      window.sessionStorage.removeItem("desiqo_signup_user");
      window.sessionStorage.removeItem("desiqo_dashboard_section");
    } catch {
      // Ignore cleanup errors
    }
    router.replace("/");
  };

  const [liveOverview, setLiveOverview] = useState<{
    startups?: {
      total_startups?: number;
      active_startups?: number;
      pending_startups?: number;
      inactive_startups?: number;
      suspended_startups?: number;
    };
    posts?: {
      total_posts?: number;
      published_posts?: number;
      total_views?: number;
      total_likes?: number;
      total_comments?: number;
    };
    social?: { connected_accounts?: number };
  } | null>(null);
  const [liveAiByAgent, setLiveAiByAgent] = useState<
    Array<{ agent_id: string; requests: number; total_tokens: number; est_cost: number }>
  >([]);

  const fetchStartupsSilently = React.useCallback(async () => {
    try {
      const res = await fastapiFetch("/admin/startups");
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(errBody?.detail || `Failed to load startups (${res.status})`);
      }
      const data = (await res.json()) as { startups?: AdminStartupItem[] } | null;
      if (Array.isArray(data?.startups)) {
        setDirectoryStartups(data.startups);
        setStartupsError(null);
      }
    } catch (err) {
      setStartupsError(
        err instanceof Error ? err.message : "Could not load startups from backend."
      );
    }
  }, []);

  const loadStartups = React.useCallback(async (showFeedback = false) => {
    setStartupsLoading(true);
    setStartupsError(null);
    try {
      const res = await fastapiFetch("/admin/startups");
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(errBody?.detail || `Failed to load startups (${res.status})`);
      }
      const data = (await res.json()) as { startups?: AdminStartupItem[] } | null;
      if (Array.isArray(data?.startups)) {
        setDirectoryStartups(data.startups);
        if (showFeedback) {
          showToast(`Loaded ${data.startups.length} startups.`);
        }
      }
    } catch (err) {
      setStartupsError(
        err instanceof Error ? err.message : "Could not load startups from backend."
      );
    } finally {
      setStartupsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fastapiFetch("/admin/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            admin?: { user?: { name?: string | null; email?: string | null } };
          } | null
        ) => {
          if (!active || !data?.admin?.user) return;
          const u = data.admin.user;
          setAdminIdentity({
            name: u.name || u.email || "Platform Admin",
            email: u.email || "",
          });
        }
      )
      .catch(() => {});

    fastapiFetch("/admin/startups")
      .then(async (res) => {
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as { detail?: string } | null;
          throw new Error(errBody?.detail || `Failed to load startups (${res.status})`);
        }
        return res.json() as Promise<{ startups?: AdminStartupItem[] } | null>;
      })
      .then((data) => {
        if (!active || !Array.isArray(data?.startups)) return;
        setDirectoryStartups(data.startups);
        setStartupsError(null);
      })
      .catch((err) => {
        if (!active) return;
        setStartupsError(
          err instanceof Error ? err.message : "Could not load startups from backend."
        );
      });

    const overviewQuery =
      timeRange === "custom"
        ? `/admin/overview?range=custom&from=${encodeURIComponent(appliedFrom)}&to=${encodeURIComponent(appliedTo)}`
        : `/admin/overview?range=${encodeURIComponent(timeRange)}`;

    fastapiFetch(overviewQuery)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setLiveOverview(data);
      })
      .catch(() => {});

    fastapiFetch("/admin/notifications?limit=50")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            notifications?: Array<{
              id: string;
              title: string;
              startup: string;
              detail: string;
              unread: boolean;
              category?: string;
            }>;
          } | null
        ) => {
          if (!active || !Array.isArray(data?.notifications)) return;
          setNotifications(
            data.notifications.map((n) => ({
              id: n.id,
              title: n.title,
              startup: n.startup || "Platform",
              detail: n.detail,
              time: "Synced",
              unread: Boolean(n.unread),
              variant: n.category === "oauth" ? "warning" : "info",
              dateGroup: "today",
              actionLabel: "View Startup",
              actionTarget: "all-startups",
            }))
          );
        }
      )
      .catch(() => {});

    fastapiFetch("/admin/audit-logs?limit=50")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            logs?: Array<{
              id: string;
              action: string;
              actorName?: string | null;
              actorEmail?: string | null;
              startupName?: string | null;
              metadata?: Record<string, unknown> | null;
              createdAt?: string | null;
            }>;
          } | null
        ) => {
          if (!active || !Array.isArray(data?.logs)) return;
          setActivities(mapAuditLogsToActivities(data.logs));
        }
      )
      .catch(() => {});

    fastapiFetch("/admin/ai-usage")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            byAgent?: Array<{
              agent_id: string;
              requests: number;
              total_tokens: number;
              est_cost: number;
            }>;
            config?: {
              aiAgentsActive?: Record<string, boolean>;
            };
          } | null
        ) => {
          if (!active) return;
          if (data?.byAgent) setLiveAiByAgent(data.byAgent);
          if (data?.config?.aiAgentsActive) {
            setAiAgentsActiveMap(data.config.aiAgentsActive);
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [timeRange, appliedFrom, appliedTo, mapAuditLogsToActivities]);

  useEffect(() => {
    if (activeSection !== "activity-logs" && activeSection !== "dashboard") {
      return;
    }
    let active = true;
    fastapiFetch("/admin/audit-logs?limit=50")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            logs?: Array<{
              id: string;
              action: string;
              actorName?: string | null;
              actorEmail?: string | null;
              startupName?: string | null;
              metadata?: Record<string, unknown> | null;
              createdAt?: string | null;
            }>;
          } | null
        ) => {
          if (!active || !Array.isArray(data?.logs)) return;
          setActivities(mapAuditLogsToActivities(data.logs));
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeSection, mapAuditLogsToActivities]);

  useEffect(() => {
    if (
      activeSection !== "all-startups" &&
      activeSection !== "dashboard" &&
      activeSection !== "social-management" &&
      activeSection !== "content-campaigns" &&
      activeSection !== "notifications"
    ) {
      return;
    }
    let active = true;
    fastapiFetch("/admin/startups")
      .then(async (res) => {
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as { detail?: string } | null;
          throw new Error(errBody?.detail || `Failed to load startups (${res.status})`);
        }
        return res.json() as Promise<{ startups?: AdminStartupItem[] } | null>;
      })
      .then((data) => {
        if (!active || !Array.isArray(data?.startups)) return;
        setDirectoryStartups(data.startups);
        setStartupsError(null);
      })
      .catch((err) => {
        if (!active) return;
        setStartupsError(
          err instanceof Error ? err.message : "Could not load startups from backend."
        );
      });
    return () => {
      active = false;
    };
  }, [activeSection]);

  useEffect(() => {
    const handleFocus = () => {
      void fetchStartupsSilently();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchStartupsSilently();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchStartupsSilently]);

  const handleDeleteDirectoryStartup = async (id: string) => {
    const target = directoryStartups.find((st) => st.id === id);
    if (!target) return;
    try {
      const res = await fastapiFetch(
        `/admin/startups/${encodeURIComponent(target.startupId || id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => null)) as {
        detail?: string;
      } | null;
      if (!res.ok) {
        showToast(data?.detail || `Cannot delete ${target.company}.`);
        return;
      }
      setDirectoryStartups((prev) => prev.filter((st) => st.id !== id));
      if (selectedStartupId === id) {
        setSelectedStartupId(null);
      }
      void fetchAuditLogsSilently();
      showToast(`Deleted startup ${target.company}.`);
    } catch {
      showToast(`Failed to delete ${target.company}.`);
    }
  };

  const handleToggleDirectoryStatus = (id: string) => {
    const target = directoryStartups.find((st) => st.id === id);
    if (!target) return;
    const nextStatusMap: Record<AdminStartupItem["status"], AdminStartupItem["status"]> = {
      Active: "Inactive",
      Inactive: "Pending",
      Pending: "Active",
    };
    const nextStatus = nextStatusMap[target.status];
    setDirectoryStartups((prev) =>
      prev.map((st) => (st.id === id ? { ...st, status: nextStatus } : st))
    );
    fastapiFetch(`/admin/startups/${encodeURIComponent(target.startupId || id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    })
      .then(() => fetchAuditLogsSilently())
      .catch(() => {});
    showToast(`Updated ${target.company} status to ${nextStatus}.`);
  };

  const handleUpdateDirectoryStartup = (updated: AdminStartupItem) => {
    setDirectoryStartups((prev) =>
      prev.map((st) => (st.id === updated.id ? updated : st))
    );
    fastapiFetch(
      `/admin/startups/${encodeURIComponent(updated.startupId || updated.id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          company: updated.company,
          industry: updated.industry,
          owner: updated.owner,
          contact: updated.contact,
          email: updated.email,
          status: updated.status,
          plan: updated.plan,
        }),
      }
    )
      .then(() => fetchAuditLogsSilently())
      .catch(() => {});
  };

  const handleExportStartupsCsv = (rows: AdminStartupItem[]) => {
    const headers = [
      "Startup ID",
      "Company",
      "Industry",
      "Founder",
      "Contact",
      "Email",
      "Registered On",
      "Status",
    ];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csvLines = [
      headers.join(","),
      ...rows.map((r) =>
        [
          r.startupId,
          r.company,
          r.industry,
          r.owner,
          r.contact,
          r.email,
          r.registeredOn,
          r.status,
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
    link.setAttribute("download", "desiqo-startups.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} startups to CSV.`);
  };

  const customDays = useMemo(() => {
    const startMs = Date.parse(appliedFrom);
    const endMs = Date.parse(appliedTo);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
      return 3;
    }
    return Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
  }, [appliedFrom, appliedTo]);

  // Dynamic Range-Filtered KPI & Panel Calculations from FastAPI overview
  const kpis = useMemo(() => {
    const activeCount =
      liveOverview?.startups?.active_startups ??
      directoryStartups.filter((s) => s.status === "Active").length;
    const totalStartupsCount =
      liveOverview?.startups?.total_startups ?? directoryStartups.length;
    const inactiveCount =
      liveOverview?.startups?.inactive_startups ??
      Math.max(0, totalStartupsCount - activeCount);
    const connectedSocialCount = liveOverview?.social?.connected_accounts ?? 0;
    const totalPublished =
      liveOverview?.posts?.published_posts ??
      directoryStartups.reduce((sum, s) => sum + s.publishedPosts, 0);
    return {
      totalStartups: totalStartupsCount,
      activeStartups: activeCount,
      inactiveStartups: inactiveCount,
      socialAccounts: connectedSocialCount,
      generatedPosts: liveOverview?.posts?.total_posts ?? 0,
      publishedPosts: totalPublished,
    };
  }, [directoryStartups, liveOverview]);

  const displayedAgents = useMemo(() => {
    const catalog: AdminAgentItem[] = [
      { id: "master-orchestrator", name: "Master Orchestrator", status: "Active", requests: 0, tokens: 0, estCost: 0 },
      { id: "research-event", name: "Research & Event Agent", status: "Active", requests: 0, tokens: 0, estCost: 0 },
      { id: "content-agent", name: "Content Agent", status: "Active", requests: 0, tokens: 0, estCost: 0 },
      { id: "design-agent", name: "Design Agent", status: "Active", requests: 0, tokens: 0, estCost: 0 },
      { id: "quality-compliance", name: "Quality & Compliance Agent", status: "Active", requests: 0, tokens: 0, estCost: 0 },
      { id: "publishing-scheduling", name: "Publishing & Scheduling Agent", status: "Active", requests: 0, tokens: 0, estCost: 0 },
    ];
    return catalog.map((ag) => {
      const match = liveAiByAgent.find((row) => row.agent_id === ag.id);
      const isPaused = aiAgentsActiveMap[ag.id] === false;
      const status: AdminAgentItem["status"] = isPaused ? "Paused" : "Active";
      return match
        ? {
            ...ag,
            status,
            requests: match.requests,
            tokens: match.total_tokens,
            estCost: Number(match.est_cost.toFixed(4)),
          }
        : { ...ag, status, requests: 0, tokens: 0, estCost: 0 };
    });
  }, [liveAiByAgent, aiAgentsActiveMap]);

  const aiTotals = useMemo(() => {
    const requests = displayedAgents.reduce((sum, a) => sum + a.requests, 0);
    const tokens = displayedAgents.reduce((sum, a) => sum + a.tokens, 0);
    const estCost = displayedAgents.reduce((sum, a) => sum + a.estCost, 0);
    return { requests, tokens, estCost };
  }, [displayedAgents]);

  const filteredActivities = useMemo(() => {
    if (timeRange !== "custom") return activities;
    const monthMap: Record<string, string> = {
      Jan: "01",
      Feb: "02",
      Mar: "03",
      Apr: "04",
      May: "05",
      Jun: "06",
      Jul: "07",
      Aug: "08",
      Sep: "09",
      Oct: "10",
      Nov: "11",
      Dec: "12",
    };
    return activities.filter((act) => {
      if (!act.dateLabel) return true;
      const match = /^([A-Za-z]{3})\s+(\d{2}),\s+(\d{4})$/.exec(act.dateLabel);
      if (!match) return true;
      const iso = `${match[3]}-${monthMap[match[1]] ?? "12"}-${match[2]}`;
      return iso >= appliedFrom && iso <= appliedTo;
    });
  }, [activities, timeRange, appliedFrom, appliedTo]);

  const topPerformingStartups = useMemo(() => {
    return [...directoryStartups]
      .sort((a, b) => b.publishedPosts - a.publishedPosts || b.socialAccounts - a.socialAccounts)
      .slice(0, 5);
  }, [directoryStartups]);

  const selectedDirectoryStartup = useMemo(
    () => directoryStartups.find((s) => s.id === selectedStartupId) ?? null,
    [directoryStartups, selectedStartupId]
  );

  const unreadNotifCount = notifications.filter((n) => n.unread).length;

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col justify-between bg-[#F7EFE4] border-r border-[#EAE0D0]">
      {/* Brand Header */}
      <div className="pt-4 pb-3 px-5 flex items-center justify-between lg:justify-center shrink-0">
        <button
          type="button"
          onClick={() => navigateSection("dashboard")}
          aria-label="Go to Admin Dashboard"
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
          aria-label="Close admin sidebar"
          className="lg:hidden p-1.5 rounded-lg text-[#590907] hover:bg-[#EDE1D0] cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation List */}
      <nav
        aria-label="Admin Sidebar Navigation"
        className="flex-1 min-h-0 overflow-y-auto scroll-smooth px-3 py-1.5 space-y-0.5"
      >
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateSection(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer ${
                isActive
                  ? "bg-gradient-to-r from-[#590907] to-[#3B0605] text-[#FAF4EB] font-semibold shadow-sm"
                  : "text-[#6D6259] hover:bg-[#EFE3D2]/80 hover:text-[#4B0807] font-medium"
              }`}
            >
              <span className={isActive ? "text-[#FAF4EB]" : "text-[#8A7E73]"}>
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Logout Link */}
      <div className="p-3 border-t border-[#E6D9C7] shrink-0">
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

  return (
    <div className="fixed inset-0 w-full h-dvh flex overflow-hidden bg-[#FBF7F1] text-[#220709] selection:bg-[#590907] selection:text-[#FAF4EB] print:static print:block print:h-auto print:overflow-visible print:bg-white">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-[228px] xl:w-[244px] shrink-0 h-full print:hidden">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/45 backdrop-blur-xs flex print:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-[248px] h-full" onClick={(e) => e.stopPropagation()}>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden print:block print:h-auto print:overflow-visible">
        {/* Top Admin Header Bar */}
        <header className="shrink-0 h-12 sm:h-[52px] px-4 sm:px-6 lg:px-7 bg-[#FAF6F0]/95 border-b border-[#EFE3D3] flex items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-xl border border-[#E5D7C4] bg-white text-[#4B0807] cursor-pointer"
          >
            <Menu size={17} />
          </button>

          <div className="hidden lg:block" />

          <div className="flex items-center gap-3.5">
            {/* Notification Bell */}
            <div ref={bellMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setBellOpen((prev) => !prev);
                }}
                aria-label="Admin notifications"
                aria-expanded={bellOpen}
                aria-haspopup="dialog"
                className={`relative p-2 rounded-full text-[#4B0807] transition-colors cursor-pointer ${
                  bellOpen ? "bg-[#F1E6D6]" : "hover:bg-[#F1E6D6]"
                }`}
              >
                <Bell size={17} />
                {unreadNotifCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC2626]" />
                )}
              </button>

              {bellOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications card"
                  className="fixed sm:absolute right-3 sm:right-0 top-[56px] sm:top-full sm:mt-2.5 z-50 w-[calc(100vw-24px)] max-w-80 sm:w-96 sm:max-w-none bg-white border border-[#E2D3BE] rounded-2xl shadow-[0_16px_38px_rgba(89,9,7,0.16)] overflow-hidden text-xs"
                >
                  <div className="px-4 py-3 bg-[#FAF4EB] border-b border-[#E5D7C4] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-[#4B0807] text-[13px]">
                        Notifications
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#590907] text-[#FAF4EB] text-[10px] font-bold">
                        {unreadNotifCount > 0 ? `${unreadNotifCount} new` : "All read"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((n) => ({ ...n, unread: false }))
                          );
                          fastapiFetch("/admin/notifications", {
                            method: "PATCH",
                            body: JSON.stringify({ markAllRead: true }),
                          }).catch(() => {});
                        }}
                        className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                      <button
                        type="button"
                        onClick={() => setBellOpen(false)}
                        aria-label="Close notifications"
                        className="p-1 rounded-full text-[#6B655E] hover:text-[#4B0807] hover:bg-[#EDE1D0] transition-colors cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#F3EAE0]">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((item) =>
                              item.id === n.id ? { ...item, unread: false } : item
                            )
                          );
                          fastapiFetch("/admin/notifications", {
                            method: "PATCH",
                            body: JSON.stringify({ id: n.id, unread: false }),
                          }).catch(() => {});
                        }}
                        className={`w-full text-left px-4 py-3 flex items-start gap-2.5 transition-colors cursor-pointer ${
                          n.unread
                            ? "bg-[#FCF8F2] hover:bg-[#FAF1E4]"
                            : "bg-white hover:bg-[#FCF9F4]"
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            n.unread ? "bg-[#590907]" : "bg-[#DFD2C1]"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="font-bold text-[#4B0807] text-xs truncate">
                              {n.title}
                            </p>
                            <span className="text-[10px] text-[#8E857D] whitespace-nowrap shrink-0">
                              {n.time}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6B655E] mt-0.5 leading-snug">
                            {n.detail}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="px-4 py-2.5 bg-[#FAF4EB] border-t border-[#E5D7C4] text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        navigateSection("notifications");
                      }}
                      className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
                    >
                      View All Notifications →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setBellOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                className={`flex items-center gap-2.5 pl-1 pr-1.5 py-1 rounded-full transition-colors cursor-pointer ${
                  profileMenuOpen ? "bg-[#F3E8D8]/90" : "hover:bg-[#F3E8D8]/70"
                }`}
              >
                <span className="w-8 h-8 rounded-full bg-[#590907] text-[#FAF4EB] text-xs font-bold flex items-center justify-center shrink-0">
                  {(adminIdentity.name || "A").charAt(0).toUpperCase()}
                </span>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-bold text-[#4B0807]">
                    {adminIdentity.name}
                  </p>
                  <p className="text-[10px] text-[#7A7269]">
                    {adminIdentity.email || "Platform Admin"}
                  </p>
                </div>
                <ChevronDown
                  size={14}
                  className={`hidden sm:block text-[#7A7269] transition-transform ${
                    profileMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 z-50 w-52 bg-[#FAF4EB] border border-[#E2D3BE] rounded-2xl shadow-[0_14px_34px_rgba(89,9,7,0.16)] overflow-hidden text-xs py-1.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateSection("settings")}
                    className="w-full text-left px-4 py-2 hover:bg-[#EFE4D6]/80 text-[#4B0807] font-medium flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings size={14} className="text-[#8A7E73]" />
                    <span>Settings</span>
                  </button>
                  <div className="my-1 border-t border-[#E5D7C4]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 hover:bg-[#EFE4D6]/80 text-[#9E1B18] font-semibold flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main
          ref={mainRef}
          className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden scroll-smooth overscroll-contain px-4 sm:px-6 lg:px-7 pt-2.5 sm:pt-3 pb-4 print:overflow-visible print:h-auto print:p-0"
        >
          {toastMessage && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-[#4B0807] text-[#FAF4EB] text-xs font-semibold flex items-center justify-between shadow-sm print:hidden">
              <span>{toastMessage}</span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                aria-label="Dismiss alert"
                className="text-white/75 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {activeSection !== "dashboard" ? (
            <AdminSubSectionView
              section={activeSection}
              directoryStartups={directoryStartups}
              startupsLoading={startupsLoading}
              startupsError={startupsError}
              onRefreshStartups={() => void loadStartups(true)}
              selectedStartup={selectedDirectoryStartup}
              activities={activities}
              notifications={notifications}
              onViewStartup={(st) => {
                setSelectedStartupId(st.id);
                mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
              }}
              onClearSelectedStartup={() => {
                setSelectedStartupId(null);
                mainRef.current?.scrollTo({ top: 0, behavior: "instant" });
              }}
              onUpdateStartup={handleUpdateDirectoryStartup}
              onToggleDirectoryStatus={handleToggleDirectoryStatus}
              onDeleteStartup={handleDeleteDirectoryStartup}
              onExportCsv={handleExportStartupsCsv}
              onNavigateSection={(sec) => navigateSection(sec)}
              onMarkNotificationRead={(id) => {
                setNotifications((prev) =>
                  prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
                );
                fastapiFetch("/admin/notifications", {
                  method: "PATCH",
                  body: JSON.stringify({ id, unread: false }),
                }).catch(() => {});
              }}
              onMarkAllNotificationsRead={() => {
                setNotifications((prev) =>
                  prev.map((n) => ({ ...n, unread: false }))
                );
                fastapiFetch("/admin/notifications", {
                  method: "PATCH",
                  body: JSON.stringify({ markAllRead: true }),
                }).catch(() => {});
              }}
              onShowToast={showToast}
            />
          ) : (
            <div className="space-y-4">
              {/* Overview Heading */}
              <div>
                <h1 className="text-xl sm:text-[23px] font-black text-[#4B0807] tracking-tight leading-tight">
                  Platform Overview
                </h1>
                <p className="text-xs text-[#6B655E] mt-1">
                  Monitor startups, social media performance, content generation
                  and AI agent operations from one place.
                </p>
              </div>

              {/* Time Filter Tabs + Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div ref={customRangeRef} className="relative max-w-full">
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-white border border-[#E7D8C7] p-1 shadow-2xs max-w-full">
                    {ADMIN_TIME_RANGE_OPTIONS.map((opt) => {
                      const active = timeRange === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setTimeRange(opt.value);
                            setCustomRangeOpen(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                            active
                              ? "bg-[#590907] text-[#FAF4EB] shadow-2xs"
                              : "text-[#5E5248] hover:bg-[#FAF3EA] hover:text-[#4B0807]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setTimeRange("custom");
                        setCustomRangeOpen((prev) => !prev);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                        timeRange === "custom"
                          ? "bg-[#590907] text-[#FAF4EB] shadow-2xs"
                          : "text-[#5E5248] hover:bg-[#FAF3EA] hover:text-[#4B0807]"
                      }`}
                    >
                      <Calendar size={12} />
                      <span>
                        {timeRange === "custom"
                          ? `Custom (${appliedFrom.slice(5)} to ${appliedTo.slice(5)})`
                          : "Custom Range"}
                      </span>
                    </button>
                  </div>

                  {customRangeOpen && (
                    <div className="absolute left-0 top-full mt-2 z-30 max-w-[calc(100vw-28px)] bg-white border border-[#E5D7C4] rounded-2xl p-3.5 shadow-xl flex flex-wrap items-end gap-2.5 text-xs">
                      <div>
                        <label className="block text-[10px] font-bold text-[#4B0807] mb-1">
                          From
                        </label>
                        <input
                          type="date"
                          aria-label="Custom range start date"
                          value={customFrom}
                          max={customTo}
                          onChange={(e) => setCustomFrom(e.target.value)}
                          className="rounded-lg border border-[#DFD2C1] px-2.5 py-1 text-[11px] text-[#220709]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#4B0807] mb-1">
                          To
                        </label>
                        <input
                          type="date"
                          aria-label="Custom range end date"
                          value={customTo}
                          min={customFrom}
                          onChange={(e) => setCustomTo(e.target.value)}
                          className="rounded-lg border border-[#DFD2C1] px-2.5 py-1 text-[11px] text-[#220709]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedFrom(customFrom);
                          setAppliedTo(customTo);
                          setTimeRange("custom");
                          setCustomRangeOpen(false);
                          showToast(`Applied range ${customFrom} to ${customTo}.`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#590907] text-[#FAF4EB] text-[11px] font-bold cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* 6 KPI Stat Cards Row */}
              <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
                <div className="bg-white border border-[#EDE0D0] rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-[0_2px_8px_rgba(89,9,7,0.03)]">
                  <div className="w-10 h-10 rounded-full bg-[#F7E5DF] text-[#7A2E2A] flex items-center justify-center shrink-0">
                    <Rocket size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                      Total Startups
                    </p>
                    <p className="text-xl font-black text-[#4B0807] mt-0.5 leading-none">
                      {kpis.totalStartups}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#EDE0D0] rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-[0_2px_8px_rgba(89,9,7,0.03)]">
                  <div className="w-10 h-10 rounded-full bg-[#E1F7EC] text-[#15804B] flex items-center justify-center shrink-0">
                    <Rocket size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                      Active Startups
                    </p>
                    <p className="text-xl font-black text-[#4B0807] mt-0.5 leading-none">
                      {kpis.activeStartups}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#EDE0D0] rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-[0_2px_8px_rgba(89,9,7,0.03)]">
                  <div className="w-10 h-10 rounded-full bg-[#FDF2D0] text-[#B47812] flex items-center justify-center shrink-0">
                    <PauseCircle size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                      Inactive Startups
                    </p>
                    <p className="text-xl font-black text-[#4B0807] mt-0.5 leading-none">
                      {kpis.inactiveStartups}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#EDE0D0] rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-[0_2px_8px_rgba(89,9,7,0.03)]">
                  <div className="w-10 h-10 rounded-full bg-[#F7E5DF] text-[#7A2E2A] flex items-center justify-center shrink-0">
                    <Share2 size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                      Social Accounts
                    </p>
                    <p className="text-xl font-black text-[#4B0807] mt-0.5 leading-none">
                      {kpis.socialAccounts}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#EDE0D0] rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-[0_2px_8px_rgba(89,9,7,0.03)]">
                  <div className="w-10 h-10 rounded-full bg-[#F7E5DF] text-[#7A2E2A] flex items-center justify-center shrink-0">
                    <FileText size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                      Generated Posts
                    </p>
                    <p className="text-xl font-black text-[#4B0807] mt-0.5 leading-none">
                      {kpis.generatedPosts}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#EDE0D0] rounded-2xl px-3.5 py-3 flex items-center gap-3 shadow-[0_2px_8px_rgba(89,9,7,0.03)]">
                  <div className="w-10 h-10 rounded-full bg-[#F5E6DF] text-[#7A2E2A] flex items-center justify-center shrink-0">
                    <Layers size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                      Published Posts
                    </p>
                    <p className="text-xl font-black text-[#4B0807] mt-0.5 leading-none">
                      {kpis.publishedPosts}
                    </p>
                  </div>
                </div>
              </div>

              {/* Main Analytics & Activity Two-Column Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-[0.98fr_1.22fr] gap-4 items-stretch min-w-0">
                {/* Left Column: Startup Growth + AI Agent Operations */}
                <div className="flex flex-col gap-4 min-w-0">
                  <StartupGrowthCard
                    timeRange={timeRange}
                    customDays={customDays}
                    startups={directoryStartups}
                    totalStartupsCount={kpis.totalStartups}
                  />

                  {/* AI Agent Operations */}
                  <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3.5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#4B0807]">
                      <Cpu size={16} className="text-[#590907]" />
                      <h2>AI Agent Operations</h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateSection("ai-agents")}
                      className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
                    >
                      View AI Agents →
                    </button>
                  </div>

                  {/* 3 Inner Metric Boxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#FDF4F3] border border-[#F5E2DF] px-3.5 py-3 flex items-center gap-3">
                      <Zap size={16} className="text-[#A8322E] shrink-0" />
                      <div>
                        <p className="text-[10px] font-medium text-[#6B655E]">
                          Total AI Requests
                        </p>
                        <p className="text-base font-black text-[#4B0807] leading-tight mt-0.5">
                          {aiTotals.requests}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F5F3FE] border border-[#E7E1FC] px-3.5 py-3 flex items-center gap-3">
                      <Layers size={16} className="text-[#6D4AFF] shrink-0" />
                      <div>
                        <p className="text-[10px] font-medium text-[#6B655E]">
                          Total Tokens
                        </p>
                        <p className="text-base font-black text-[#4B0807] leading-tight mt-0.5">
                          {aiTotals.tokens.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#FCF7E8] border border-[#F2E5BC] px-3.5 py-3 flex items-center gap-3">
                      <Coins size={16} className="text-[#C77D0A] shrink-0" />
                      <div>
                        <p className="text-[10px] font-medium text-[#6B655E]">
                          Est. AI Cost
                        </p>
                        <p className="text-base font-black text-[#4B0807] leading-tight mt-0.5">
                          ${aiTotals.estCost.toFixed(4)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Agent Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[400px] text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FAF3EA] text-[11px] font-bold text-[#4B0807] border-b border-[#EFE3D4]">
                          <th className="py-2.5 px-3">Agent</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-center">Requests</th>
                          <th className="py-2.5 px-3 text-center">Tokens</th>
                          <th className="py-2.5 px-3 text-right">Est. Cost</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4ECE1] text-xs">
                        {displayedAgents.map((ag) => (
                          <tr key={ag.id} className="hover:bg-[#FCF9F4]">
                            <td className="py-2.5 px-3 font-medium text-[#220709]">
                              {ag.name}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                  ag.status === "Active"
                                    ? "bg-[#E5F7ED] text-[#15804B]"
                                    : "bg-[#F5EFE6] text-[#7A7269]"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    ag.status === "Active"
                                      ? "bg-[#15804B]"
                                      : "bg-[#8E857D]"
                                  }`}
                                />
                                <span>{ag.status}</span>
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center text-[#220709]">
                              {ag.requests.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-center text-[#220709]">
                              {ag.tokens.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#220709]">
                              ${ag.estCost.toFixed(4)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                </div>

                {/* Right Column: Overall Social Media Performance + Recent Platform Activities */}
                <div className="flex flex-col gap-4 min-w-0">
                  <OverallSocialPerformanceCard
                    timeRange={timeRange}
                    customDays={customDays}
                    livePostsStats={liveOverview?.posts ?? null}
                    onOpenFullReport={() => navigateSection("analytics")}
                  />

                  {/* Recent Platform Activities */}
                  <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 shadow-2xs flex-1 flex flex-col min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F4ECE1]">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#4B0807]">
                      <Clock size={16} className="text-[#590907]" />
                      <h2>Recent Platform Activities</h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateSection("activity-logs")}
                      className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
                    >
                      View All Activity Logs →
                    </button>
                  </div>

                  {filteredActivities.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-4">
                      <EmptyActivitiesIllustration />
                      <h3 className="text-xs font-bold text-[#4B0807] mt-3">
                        No recent activities
                      </h3>
                      <p className="text-[11px] text-[#7A7269] mt-1 max-w-[260px] leading-relaxed">
                        Platform activities like logins, startup additions,
                        content generation and other key actions will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-3.5 flex-1">
                      {filteredActivities.slice(0, 6).map((act) => {
                        const badgeStyles =
                          act.badgeTone === "published"
                            ? "bg-[#D8FBE5] text-[#15803D]"
                            : act.badgeTone === "created"
                              ? "bg-[#EDE3FF] text-[#6D28D9]"
                              : act.badgeTone === "registered"
                                ? "bg-[#FEF2C7] text-[#A16207]"
                                : "bg-[#FAF3EA] text-[#590907]";
                        const badgeText = act.badgeLabel ?? act.category;

                        return (
                          <div
                            key={act.id}
                            className="rounded-[14px] bg-[#FCF9F4] border border-[#EDE2D4] px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 shadow-[0_1px_2px_rgba(89,9,7,0.02)] hover:bg-[#FAF3EA] transition-colors"
                          >
                            {/* Left: Title + Badge + Description */}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                                <span className="text-[12.5px] font-bold text-[#4B0807] leading-tight truncate max-w-full">
                                  {act.title}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold whitespace-nowrap shrink-0 ${badgeStyles}`}
                                >
                                  {badgeText}
                                </span>
                              </div>
                              <p className="text-[10.5px] text-[#6B655E] mt-0.5 truncate">
                                <strong className="font-bold text-[#220709]">
                                  {act.actor}
                                </strong>
                                {act.description ? ` ${act.description}` : ""}
                              </p>
                            </div>

                            {/* Middle: Platforms / Count Chip / Startup Industry */}
                            <div
                              className={`flex items-center gap-1.5 ${
                                act.industry && !act.countLabel
                                  ? "sm:justify-start sm:pl-1.5"
                                  : "sm:justify-center"
                              }`}
                            >
                              {act.platforms && act.platforms.length > 0 && (
                                <div className="flex items-center gap-1">
                                  {act.platforms.map((platform) =>
                                    platform === "facebook" ? (
                                      <span
                                        key={platform}
                                        className="w-5.5 h-5.5 rounded-full bg-white border-[1.5px] border-[#4361EE] text-[#3B5BDB] text-[12px] font-black inline-flex items-center justify-center leading-none shrink-0"
                                        aria-label="Facebook"
                                      >
                                        f
                                      </span>
                                    ) : (
                                      <div key={platform} className="scale-90 origin-center">
                                        <SocialIconBadge
                                          id={platform === "x" ? "twitter" : platform}
                                          size="sm"
                                        />
                                      </div>
                                    )
                                  )}
                                </div>
                              )}

                              {act.countLabel && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                    act.platforms && act.platforms.length > 0
                                      ? "rounded-full bg-[#EFE7DC] text-[#4B0807]"
                                      : "rounded-lg bg-white border border-[#DFD2C1] text-[#4B0807] py-1"
                                  }`}
                                >
                                  {(!act.platforms || act.platforms.length === 0) && (
                                    <FileText size={10} className="text-[#590907]" />
                                  )}
                                  <span>{act.countLabel}</span>
                                </span>
                              )}

                              {act.industry && !act.countLabel && (
                                <div className="text-left leading-tight">
                                  <div className="text-[10.5px] font-bold text-[#220709] whitespace-nowrap">
                                    {act.actor}
                                  </div>
                                  <div className="text-[9.5px] text-[#7A7269] whitespace-nowrap mt-0.5">
                                    {act.industry}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Right: Date & Time */}
                            <div className="text-left sm:text-right text-[10.5px] text-[#7A7269] whitespace-nowrap leading-tight">
                              {act.dateLabel && act.timeLabel ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <span>{act.dateLabel}</span>
                                  <span>{act.timeLabel}</span>
                                </div>
                              ) : (
                                <span>{act.timestamp}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  </section>
                </div>
              </div>

              {/* Bottom Full-Width Table: Top Performing Startups */}
              <section className="bg-white border border-[#EDE0D0] rounded-2xl p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#4B0807]">
                    Top Performing Startups
                  </h2>

                  <button
                    type="button"
                    onClick={() => navigateSection("all-startups")}
                    className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
                  >
                    View All Startups →
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF3EA] text-[11px] font-bold text-[#4B0807] border-b border-[#EFE3D4]">
                        <th className="py-2.5 px-4">Startup ID</th>
                        <th className="py-2.5 px-4">Company</th>
                        <th className="py-2.5 px-4">Industry</th>
                        <th className="py-2.5 px-4 text-center">
                          Social Accounts
                        </th>
                        <th className="py-2.5 px-4 text-center">
                          Published Posts
                        </th>
                        <th className="py-2.5 px-4 text-center">Engagement</th>
                        <th className="py-2.5 px-4 text-right">Open</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4ECE1] text-xs">
                      {topPerformingStartups.map((st) => (
                        <tr key={st.id} className="hover:bg-[#FCF9F4]">
                          <td className="py-3.5 px-4 font-bold text-[#220709]">
                            {st.startupId}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#220709]">
                            {st.company}
                          </td>
                          <td className="py-3.5 px-4 text-[#6B655E]">
                            {st.industry}
                          </td>
                          <td className="py-3.5 px-4 text-center font-semibold text-[#220709]">
                            {st.socialAccounts}
                          </td>
                          <td className="py-3.5 px-4 text-center font-semibold text-[#220709]">
                            {st.publishedPosts}
                          </td>
                          <td className="py-3.5 px-4 text-center font-semibold text-[#220709]">
                            {st.engagement}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setViewingStartup(st)}
                              className="px-3.5 py-1 rounded-lg bg-white border border-[#DFC9B5] hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] cursor-pointer"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* View Startup Details Modal */}
      {viewingStartup && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingStartup(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Startup Details"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FAF3EA] text-[#590907] text-[10px] font-bold">
                  {viewingStartup.startupId}
                </span>
                <h3 className="text-base font-black text-[#4B0807] mt-1.5">
                  {viewingStartup.company}
                </h3>
                <p className="text-[11px] text-[#6B655E]">
                  {viewingStartup.industry}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingStartup(null)}
                aria-label="Close startup details"
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-white border border-[#EFE3D3] p-3.5">
              <div>
                <p className="text-[10px] text-[#7A7269]">Owner</p>
                <p className="font-bold text-[#220709]">{viewingStartup.owner}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#7A7269]">Status</p>
                <p
                  className={`font-bold ${
                    viewingStartup.status === "Active"
                      ? "text-[#15804B]"
                      : viewingStartup.status === "Pending"
                        ? "text-[#D97706]"
                        : "text-[#6B7280]"
                  }`}
                >
                  {viewingStartup.status}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#7A7269]">Contact</p>
                <p className="font-bold text-[#220709]">{viewingStartup.contact}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#7A7269]">Email</p>
                <p className="font-bold text-[#220709] truncate">
                  {viewingStartup.email}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#7A7269]">Registered On</p>
                <p className="font-bold text-[#220709]">
                  {viewingStartup.registeredOn}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#7A7269]">Plan</p>
                <p className="font-bold text-[#220709]">{viewingStartup.plan}</p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setViewingStartup(null)}
                className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
