import { PlatformId } from "@/components/dashboard/SocialIconBadge";

export type AdminSectionId =
  | "dashboard"
  | "all-startups"
  | "ai-agents"
  | "social-management"
  | "content-campaigns"
  | "analytics"
  | "notifications"
  | "activity-logs"
  | "settings";

export type AdminTimeRange =
  | "today"
  | "7d"
  | "30d"
  | "90d"
  | "custom";

export type StartupStatus = "Active" | "Inactive" | "Pending";

export interface AdminStartupItem {
  id: string;
  startupId: string;
  company: string;
  industry: string;
  owner: string;
  contact: string;
  email: string;
  accountName?: string;
  accountEmail?: string;
  city?: string;
  country?: string;
  plan: string;
  status: StartupStatus;
  isDemo?: boolean;
  socialAccounts: number;
  publishedPosts: number;
  engagement: string;
  registeredOn: string;
  createdAt: string;
}

export interface AdminSocialPlatformRow {
  id: PlatformId;
  name: string;
  connected: boolean;
  accountHandle?: string;
}

export interface AdminAgentItem {
  id: string;
  name: string;
  status: "Active" | "Paused";
  requests: number;
  tokens: number;
  estCost: number;
}

export interface AdminActivityLogItem {
  id: string;
  title: string;
  actor: string;
  timestamp: string;
  category: "Startup" | "Agent" | "Social" | "System";
  startupName?: string;
  dateIso?: string;
  status?: "Successful" | "Failed";
  badgeLabel?: string;
  badgeTone?: "published" | "created" | "registered" | "system";
  description?: string;
  platforms?: ("instagram" | "facebook" | "linkedin" | "x")[];
  countLabel?: string;
  industry?: string;
  dateLabel?: string;
  timeLabel?: string;
}

export type AdminNotificationVariant =
  | "danger"
  | "warning"
  | "info"
  | "sync"
  | "clock";

export type AdminNotificationDateRange = "today" | "last7" | "last30";

export interface AdminNotificationItem {
  id: string;
  title: string;
  startup: string;
  detail: string;
  time: string;
  unread: boolean;
  variant: AdminNotificationVariant;
  dateGroup: AdminNotificationDateRange;
  actionLabel?: "View Details" | "View Account" | "View Startup" | "View Queue";
  actionTarget?: "social-management" | "all-startups" | "content-campaigns" | "details";
}

export const INITIAL_ADMIN_STARTUPS: AdminStartupItem[] = [
  {
    id: "startup-001",
    startupId: "DSQ-STR-001",
    company: "DESIQO Demo Studio",
    industry: "Brand Design & Digital Commerce",
    owner: "Kuruva Mahesh",
    contact: "+91 98765 43210",
    email: "admin@desiqo.com",
    plan: "Growth",
    status: "Active",
    socialAccounts: 0,
    publishedPosts: 0,
    engagement: "N/A",
    registeredOn: "01 Dec 2025",
    createdAt: "Demo Seed",
  },
];

export const INITIAL_STARTUP_DIRECTORY: AdminStartupItem[] = [
  {
    id: "dir-001",
    startupId: "ST-001",
    company: "DESIQO Demo Studio",
    industry: "",
    owner: "Ritish Devadiga",
    contact: "+91 98765 43210",
    email: "ritish@desiqo.com",
    plan: "Growth",
    status: "Active",
    socialAccounts: 0,
    publishedPosts: 0,
    engagement: "N/A",
    registeredOn: "01 Dec 2025",
    createdAt: "2025-12-01",
  },
  {
    id: "dir-002",
    startupId: "ST-002",
    company: "HealthCare Innovations",
    industry: "Healthcare",
    owner: "Ananya Sharma",
    contact: "+91 87654 32109",
    email: "info@healthcare.com",
    plan: "Growth",
    status: "Active",
    socialAccounts: 4,
    publishedPosts: 18,
    engagement: "5.2%",
    registeredOn: "28 Nov 2025",
    createdAt: "2025-11-28",
  },
  {
    id: "dir-003",
    startupId: "ST-003",
    company: "TechEdge Solutions",
    industry: "Technology",
    owner: "Vikram Reddy",
    contact: "+91 76543 21098",
    email: "hello@techedge.com",
    plan: "Starter",
    status: "Inactive",
    socialAccounts: 2,
    publishedPosts: 6,
    engagement: "3.1%",
    registeredOn: "25 Nov 2025",
    createdAt: "2025-11-25",
  },
  {
    id: "dir-004",
    startupId: "ST-004",
    company: "RetailNext",
    industry: "E-commerce",
    owner: "Sneha Kapoor",
    contact: "+91 65432 10987",
    email: "contact@retailnext.com",
    plan: "Scale",
    status: "Active",
    socialAccounts: 6,
    publishedPosts: 42,
    engagement: "6.4%",
    registeredOn: "20 Nov 2025",
    createdAt: "2025-11-20",
  },
  {
    id: "dir-005",
    startupId: "ST-005",
    company: "MindForge AI",
    industry: "Artificial Intelligence",
    owner: "Arjun Menon",
    contact: "+91 54321 09876",
    email: "hello@mindforge.ai",
    plan: "Growth",
    status: "Pending",
    socialAccounts: 1,
    publishedPosts: 0,
    engagement: "N/A",
    registeredOn: "18 Nov 2025",
    createdAt: "2025-11-18",
  },
];

export const INITIAL_ADMIN_SOCIAL_ROWS: AdminSocialPlatformRow[] = [
  { id: "instagram", name: "Instagram", connected: false },
  { id: "facebook", name: "Facebook", connected: false },
  { id: "linkedin", name: "LinkedIn", connected: false },
  { id: "twitter", name: "X", connected: false },
];

export const INITIAL_ADMIN_AGENTS: AdminAgentItem[] = [
  {
    id: "master-orchestrator",
    name: "Master Orchestrator",
    status: "Active",
    requests: 0,
    tokens: 0,
    estCost: 0,
  },
  {
    id: "research-event",
    name: "Research & Event Agent",
    status: "Active",
    requests: 0,
    tokens: 0,
    estCost: 0,
  },
  {
    id: "content-agent",
    name: "Content Agent",
    status: "Active",
    requests: 0,
    tokens: 0,
    estCost: 0,
  },
  {
    id: "design-agent",
    name: "Design Agent",
    status: "Active",
    requests: 0,
    tokens: 0,
    estCost: 0,
  },
  {
    id: "quality-compliance",
    name: "Quality & Compliance Agent",
    status: "Active",
    requests: 0,
    tokens: 0,
    estCost: 0,
  },
  {
    id: "publishing-scheduling",
    name: "Publishing & Scheduling Agent",
    status: "Active",
    requests: 0,
    tokens: 0,
    estCost: 0,
  },
];

export const ADMIN_TIME_RANGE_OPTIONS: {
  value: AdminTimeRange;
  label: string;
}[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
];

export const INITIAL_ADMIN_ACTIVITIES: AdminActivityLogItem[] = [
  {
    id: "act-001",
    title: "Posts Published",
    actor: "DESIQO Demo Studio",
    description: "published 3 posts on",
    badgeLabel: "Published",
    badgeTone: "published",
    platforms: ["instagram", "facebook", "linkedin"],
    countLabel: "3 posts",
    dateLabel: "Dec 03, 2026",
    timeLabel: "10:24 AM",
    timestamp: "Dec 03, 2026  10:24 AM",
    category: "Social",
  },
  {
    id: "act-002",
    title: "New Posts Created",
    actor: "HealthCare Innovations",
    description: "created 2 new posts",
    badgeLabel: "Content Created",
    badgeTone: "created",
    countLabel: "2 posts",
    dateLabel: "Dec 03, 2026",
    timeLabel: "09:58 AM",
    timestamp: "Dec 03, 2026  09:58 AM",
    category: "System",
  },
  {
    id: "act-003",
    title: "New Startup Added",
    actor: "TechEdge Solutions",
    description: "has been added to the platform",
    badgeLabel: "Startup Registered",
    badgeTone: "registered",
    industry: "Technology",
    dateLabel: "Dec 02, 2026",
    timeLabel: "06:47 PM",
    timestamp: "Dec 02, 2026  06:47 PM",
    category: "Startup",
  },
  {
    id: "act-004",
    title: "Posts Published",
    actor: "RetailNext",
    description: "published 1 post on",
    badgeLabel: "Published",
    badgeTone: "published",
    platforms: ["linkedin"],
    countLabel: "1 post",
    dateLabel: "Dec 02, 2026",
    timeLabel: "04:21 PM",
    timestamp: "Dec 02, 2026  04:21 PM",
    category: "Social",
  },
  {
    id: "act-005",
    title: "New Posts Created",
    actor: "MindForge AI",
    description: "created 4 new posts",
    badgeLabel: "Content Created",
    badgeTone: "created",
    countLabel: "4 posts",
    dateLabel: "Dec 02, 2026",
    timeLabel: "02:36 PM",
    timestamp: "Dec 02, 2026  02:36 PM",
    category: "System",
  },
  {
    id: "act-006",
    title: "New Startup Added",
    actor: "MindForge AI",
    description: "has been added to the platform",
    badgeLabel: "Startup Registered",
    badgeTone: "registered",
    industry: "Artificial Intelligence",
    dateLabel: "Dec 01, 2026",
    timeLabel: "05:10 PM",
    timestamp: "Dec 01, 2026  05:10 PM",
    category: "Startup",
  },
];

export type TokenHealthStatus = "Active" | "Expiring Soon" | "Expired";

export interface AdminConnectedSocialAccount {
  id: string;
  startup: string;
  startupId: string;
  avatarBg: string;
  platformId: AdminSocialPlatformRow["id"];
  platformLabel: string;
  accountHandle: string;
  followers: number;
  published: number;
  lastSync: string;
  status: TokenHealthStatus;
  syncFailed?: boolean;
}

export const INITIAL_CONNECTED_SOCIAL_ACCOUNTS: AdminConnectedSocialAccount[] = [
  {
    id: "soc-001",
    startup: "DESIQO Demo Studio",
    startupId: "DSQ-STR-001",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@desiqo.studio",
    followers: 12460,
    published: 24,
    lastSync: "03 Dec 2026, 10:24 AM",
    status: "Active",
  },
  {
    id: "soc-002",
    startup: "Nurture Care Solutions",
    startupId: "DSQ-STR-002",
    avatarBg: "bg-[#6E7565] text-white",
    platformId: "facebook",
    platformLabel: "Facebook",
    accountHandle: "Nurture Care",
    followers: 8320,
    published: 18,
    lastSync: "03 Dec 2026, 09:12 AM",
    status: "Expiring Soon",
  },
  {
    id: "soc-003",
    startup: "Schedulix Systems",
    startupId: "DSQ-STR-003",
    avatarBg: "bg-[#7266A3] text-white",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    accountHandle: "Schedulix",
    followers: 4210,
    published: 11,
    lastSync: "02 Dec 2026, 04:15 PM",
    status: "Expired",
    syncFailed: true,
  },
  {
    id: "soc-004",
    startup: "HealthSync Labs",
    startupId: "DSQ-STR-004",
    avatarBg: "bg-[#4B89DC] text-white",
    platformId: "twitter",
    platformLabel: "Twitter",
    accountHandle: "@healthsync",
    followers: 3940,
    published: 9,
    lastSync: "02 Dec 2026, 06:47 PM",
    status: "Active",
  },
  {
    id: "soc-005",
    startup: "DESIQO Demo Studio",
    startupId: "DSQ-STR-001",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    platformId: "facebook",
    platformLabel: "Facebook",
    accountHandle: "DESIQO Studio",
    followers: 9640,
    published: 19,
    lastSync: "03 Dec 2026, 10:18 AM",
    status: "Active",
  },
  {
    id: "soc-006",
    startup: "DESIQO Demo Studio",
    startupId: "DSQ-STR-001",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    accountHandle: "DESIQO Studio HQ",
    followers: 6180,
    published: 15,
    lastSync: "03 Dec 2026, 10:05 AM",
    status: "Active",
  },
  {
    id: "soc-007",
    startup: "Nurture Care Solutions",
    startupId: "DSQ-STR-002",
    avatarBg: "bg-[#6E7565] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@nurturecare.in",
    followers: 11250,
    published: 21,
    lastSync: "03 Dec 2026, 09:45 AM",
    status: "Active",
  },
  {
    id: "soc-008",
    startup: "HealthCare Innovations",
    startupId: "DSQ-STR-005",
    avatarBg: "bg-[#2E7D6B] text-white",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    accountHandle: "HealthCare Innovations",
    followers: 8450,
    published: 19,
    lastSync: "03 Dec 2026, 09:40 AM",
    status: "Active",
  },
  {
    id: "soc-009",
    startup: "TechEdge Solutions",
    startupId: "DSQ-STR-006",
    avatarBg: "bg-[#B45309] text-white",
    platformId: "facebook",
    platformLabel: "Facebook",
    accountHandle: "@techedge.official",
    followers: 5120,
    published: 11,
    lastSync: "02 Dec 2026, 06:15 PM",
    status: "Expired",
  },
  {
    id: "soc-010",
    startup: "RetailNext",
    startupId: "DSQ-STR-007",
    avatarBg: "bg-[#8E243B] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@retailnext.in",
    followers: 22340,
    published: 42,
    lastSync: "03 Dec 2026, 08:15 AM",
    status: "Active",
  },
  {
    id: "soc-011",
    startup: "MindForge AI",
    startupId: "DSQ-STR-008",
    avatarBg: "bg-[#3B5998] text-white",
    platformId: "twitter",
    platformLabel: "Twitter",
    accountHandle: "@mindforge_ai",
    followers: 11680,
    published: 16,
    lastSync: "02 Dec 2026, 05:50 PM",
    status: "Active",
  },
  {
    id: "soc-012",
    startup: "Schedulix Systems",
    startupId: "DSQ-STR-003",
    avatarBg: "bg-[#7266A3] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@schedulix.app",
    followers: 5490,
    published: 14,
    lastSync: "03 Dec 2026, 08:30 AM",
    status: "Active",
  },
  {
    id: "soc-013",
    startup: "HealthSync Labs",
    startupId: "DSQ-STR-004",
    avatarBg: "bg-[#4B89DC] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@healthsynclabs",
    followers: 7120,
    published: 17,
    lastSync: "03 Dec 2026, 07:55 AM",
    status: "Active",
  },
  {
    id: "soc-014",
    startup: "RetailNext",
    startupId: "DSQ-STR-007",
    avatarBg: "bg-[#8E243B] text-white",
    platformId: "facebook",
    platformLabel: "Facebook",
    accountHandle: "RetailNext Commerce",
    followers: 13800,
    published: 27,
    lastSync: "03 Dec 2026, 08:10 AM",
    status: "Active",
  },
  {
    id: "soc-015",
    startup: "MindForge AI",
    startupId: "DSQ-STR-008",
    avatarBg: "bg-[#3B5998] text-white",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    accountHandle: "MindForge AI Labs",
    followers: 14210,
    published: 22,
    lastSync: "02 Dec 2026, 07:20 PM",
    status: "Expiring Soon",
    syncFailed: true,
  },
  {
    id: "soc-016",
    startup: "TechEdge Solutions",
    startupId: "DSQ-STR-006",
    avatarBg: "bg-[#B45309] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@techedge.cloud",
    followers: 6340,
    published: 13,
    lastSync: "03 Dec 2026, 09:02 AM",
    status: "Active",
  },
  {
    id: "soc-017",
    startup: "HealthCare Innovations",
    startupId: "DSQ-STR-005",
    avatarBg: "bg-[#2E7D6B] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@hc.innovations",
    followers: 9120,
    published: 20,
    lastSync: "03 Dec 2026, 08:48 AM",
    status: "Active",
  },
  {
    id: "soc-018",
    startup: "Nurture Care Solutions",
    startupId: "DSQ-STR-002",
    avatarBg: "bg-[#6E7565] text-white",
    platformId: "twitter",
    platformLabel: "Twitter",
    accountHandle: "@nurturecare",
    followers: 3180,
    published: 8,
    lastSync: "02 Dec 2026, 04:55 PM",
    status: "Active",
  },
  {
    id: "soc-019",
    startup: "DESIQO Demo Studio",
    startupId: "DSQ-STR-001",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    platformId: "twitter",
    platformLabel: "Twitter",
    accountHandle: "@desiqo_ai",
    followers: 5840,
    published: 14,
    lastSync: "03 Dec 2026, 10:12 AM",
    status: "Active",
  },
  {
    id: "soc-020",
    startup: "HealthSync Labs",
    startupId: "DSQ-STR-004",
    avatarBg: "bg-[#4B89DC] text-white",
    platformId: "facebook",
    platformLabel: "Facebook",
    accountHandle: "HealthSync Community",
    followers: 4720,
    published: 10,
    lastSync: "02 Dec 2026, 03:40 PM",
    status: "Expiring Soon",
  },
  {
    id: "soc-021",
    startup: "Schedulix Systems",
    startupId: "DSQ-STR-003",
    avatarBg: "bg-[#7266A3] text-white",
    platformId: "facebook",
    platformLabel: "Facebook",
    accountHandle: "Schedulix Suite",
    followers: 3650,
    published: 9,
    lastSync: "02 Dec 2026, 05:05 PM",
    status: "Active",
  },
  {
    id: "soc-022",
    startup: "RetailNext",
    startupId: "DSQ-STR-007",
    avatarBg: "bg-[#8E243B] text-white",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    accountHandle: "RetailNext Group",
    followers: 9870,
    published: 18,
    lastSync: "03 Dec 2026, 07:35 AM",
    status: "Active",
  },
  {
    id: "soc-023",
    startup: "TechEdge Solutions",
    startupId: "DSQ-STR-006",
    avatarBg: "bg-[#B45309] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@techedge.design",
    followers: 4890,
    published: 12,
    lastSync: "02 Dec 2026, 08:12 PM",
    status: "Expiring Soon",
  },
  {
    id: "soc-024",
    startup: "MindForge AI",
    startupId: "DSQ-STR-008",
    avatarBg: "bg-[#3B5998] text-white",
    platformId: "instagram",
    platformLabel: "Instagram",
    accountHandle: "@mindforge.studio",
    followers: 10540,
    published: 23,
    lastSync: "03 Dec 2026, 09:20 AM",
    status: "Active",
  },
];

export const INITIAL_ADMIN_NOTIFICATIONS: AdminNotificationItem[] = [
  {
    id: "notif-1",
    title: "Instagram Publishing Failed",
    startup: "DESIQO Demo Studio",
    detail:
      "The scheduled Diwali campaign post failed to publish due to an expired Instagram Graph token.",
    time: "10 minutes ago",
    unread: true,
    variant: "danger",
    dateGroup: "today",
    actionLabel: "View Details",
    actionTarget: "details",
  },
  {
    id: "notif-2",
    title: "Instagram Token Expiring",
    startup: "Nurture Care Solutions",
    detail:
      "The Instagram access token will expire within 48 hours. Reconnect to prevent publishing interruptions.",
    time: "30 minutes ago",
    unread: true,
    variant: "warning",
    dateGroup: "today",
    actionLabel: "View Account",
    actionTarget: "social-management",
  },
  {
    id: "notif-3",
    title: "New Startup Registered",
    startup: "HealthSync Labs",
    detail:
      "A new startup workspace has completed onboarding and submitted brand profile details.",
    time: "2 hours ago",
    unread: true,
    variant: "info",
    dateGroup: "today",
    actionLabel: "View Startup",
    actionTarget: "all-startups",
  },
  {
    id: "notif-4",
    title: "AI Agent Sync Completed",
    startup: "DESIQO Demo Studio",
    detail:
      "All AI creative, compliance, and scheduling agents completed synchronization successfully.",
    time: "Yesterday, 06:20 PM",
    unread: true,
    variant: "sync",
    dateGroup: "last7",
  },
  {
    id: "notif-5",
    title: "Publishing Delay Detected",
    startup: "Nurture Care Solutions",
    detail:
      "A delay was detected in the scheduled Facebook and Instagram publishing queue.",
    time: "Yesterday, 11:05 AM",
    unread: true,
    variant: "clock",
    dateGroup: "last7",
    actionLabel: "View Queue",
    actionTarget: "content-campaigns",
  },
  {
    id: "notif-6",
    title: "LinkedIn Token Expiring Soon",
    startup: "Schedulix Systems",
    detail:
      "The LinkedIn company page OAuth token requires renewal before upcoming campaign dispatches.",
    time: "01 Dec 2026, 04:15 PM",
    unread: true,
    variant: "warning",
    dateGroup: "last7",
    actionLabel: "View Account",
    actionTarget: "social-management",
  },
  {
    id: "notif-7",
    title: "Campaign Queue Approval Ready",
    startup: "RetailNext",
    detail:
      "A new Year-End Clearance promotional post set is ready in the publishing queue.",
    time: "29 Nov 2026, 02:40 PM",
    unread: true,
    variant: "clock",
    dateGroup: "last7",
    actionLabel: "View Queue",
    actionTarget: "content-campaigns",
  },
  {
    id: "notif-8",
    title: "New Startup Registered",
    startup: "MindForge AI",
    detail:
      "A new AI technology startup registered and connected its primary workspace.",
    time: "24 Nov 2026, 10:12 AM",
    unread: true,
    variant: "info",
    dateGroup: "last30",
    actionLabel: "View Startup",
    actionTarget: "all-startups",
  },
  {
    id: "notif-9",
    title: "AI Agent Sync Completed",
    startup: "HealthSync Labs",
    detail:
      "All AI governance and content pipelines synchronized with updated brand guidelines.",
    time: "18 Nov 2026, 05:30 PM",
    unread: true,
    variant: "sync",
    dateGroup: "last30",
  },
];

export interface AdminAiAgentUsageRow {
  id: string;
  sno: string;
  name: string;
  description: string;
  model: "Backend Logic" | "Gemini 2.5 Pro" | "Gemini 2.5 Flash";
  requests: number;
  inputTokens: string;
  outputTokens: string;
  totalTokens: string;
  estCost: string;
  avgLatency: string;
  startup: string;
  timeRange: "today" | "7d" | "30d";
}

export const INITIAL_AI_AGENT_USAGE_ROWS: AdminAiAgentUsageRow[] = [
  {
    id: "usage-01",
    sno: "01",
    name: "Master Orchestrator",
    description: "Coordinates multi-agent workflows.",
    model: "Backend Logic",
    requests: 2840,
    inputTokens: "1.2M",
    outputTokens: "840K",
    totalTokens: "2.04M",
    estCost: "—",
    avgLatency: "180 ms",
    startup: "DESIQO Demo Studio",
    timeRange: "today",
  },
  {
    id: "usage-02",
    sno: "02",
    name: "Research & Event Agent",
    description: "Tracks events, industry trends and insights.",
    model: "Gemini 2.5 Pro",
    requests: 1620,
    inputTokens: "720K",
    outputTokens: "410K",
    totalTokens: "1.13M",
    estCost: "$2.36",
    avgLatency: "1.9 s",
    startup: "HealthCare Innovations",
    timeRange: "today",
  },
  {
    id: "usage-03",
    sno: "03",
    name: "Content Agent",
    description: "Generates platform-specific content.",
    model: "Gemini 2.5 Pro",
    requests: 2980,
    inputTokens: "1.5M",
    outputTokens: "980K",
    totalTokens: "2.48M",
    estCost: "$5.21",
    avgLatency: "2.1 s",
    startup: "DESIQO Demo Studio",
    timeRange: "today",
  },
  {
    id: "usage-04",
    sno: "04",
    name: "Design Agent",
    description: "Creates visual variations and design assets.",
    model: "Gemini 2.5 Flash",
    requests: 860,
    inputTokens: "320K",
    outputTokens: "240K",
    totalTokens: "560K",
    estCost: "$0.84",
    avgLatency: "1.2 s",
    startup: "RetailNext",
    timeRange: "7d",
  },
  {
    id: "usage-05",
    sno: "05",
    name: "Quality & Compliance Agent",
    description: "Checks brand, policy and content compliance.",
    model: "Gemini 2.5 Pro",
    requests: 740,
    inputTokens: "280K",
    outputTokens: "180K",
    totalTokens: "460K",
    estCost: "$0.68",
    avgLatency: "1.6 s",
    startup: "TechEdge Solutions",
    timeRange: "7d",
  },
  {
    id: "usage-06",
    sno: "06",
    name: "Publishing & Scheduling Agent",
    description: "Schedules and publishes approved content.",
    model: "Backend Logic",
    requests: 1240,
    inputTokens: "—",
    outputTokens: "—",
    totalTokens: "—",
    estCost: "—",
    avgLatency: "320 ms",
    startup: "RetailNext",
    timeRange: "30d",
  },
  {
    id: "usage-07",
    sno: "07",
    name: "Analytics Agent",
    description: "Analyzes performance and engagement.",
    model: "Gemini 2.5 Flash",
    requests: 1180,
    inputTokens: "420K",
    outputTokens: "280K",
    totalTokens: "700K",
    estCost: "$1.05",
    avgLatency: "1.8 s",
    startup: "MindForge AI",
    timeRange: "30d",
  },
];

export interface AdminActiveCampaignRow {
  id: string;
  sno: string;
  startup: string;
  avatarBg: string;
  campaign: string;
  duration: string;
  platforms: PlatformId[];
  totalPosts: number;
  publishedPosts: number;
}

export const INITIAL_ADMIN_CAMPAIGNS: AdminActiveCampaignRow[] = [
  {
    id: "camp-01",
    sno: "01",
    startup: "DESIQO Demo Studio",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    campaign: "Diwali Campaign",
    duration: "01 Nov – 30 Nov 2026",
    platforms: ["instagram", "facebook", "linkedin"],
    totalPosts: 12,
    publishedPosts: 8,
  },
  {
    id: "camp-02",
    sno: "02",
    startup: "Nurture Care Solutions",
    avatarBg: "bg-[#6E7565] text-white",
    campaign: "Health Awareness Campaign",
    duration: "01 Dec – 15 Dec 2026",
    platforms: ["instagram", "facebook"],
    totalPosts: 8,
    publishedPosts: 3,
  },
  {
    id: "camp-03",
    sno: "03",
    startup: "HealthSync Labs",
    avatarBg: "bg-[#4B89DC] text-white",
    campaign: "Product Launch Campaign",
    duration: "02 Dec – 10 Dec 2026",
    platforms: ["linkedin", "twitter"],
    totalPosts: 6,
    publishedPosts: 2,
  },
  {
    id: "camp-04",
    sno: "04",
    startup: "RetailNext",
    avatarBg: "bg-[#8E243B] text-white",
    campaign: "Year-End Clearance Push",
    duration: "05 Dec – 28 Dec 2026",
    platforms: ["instagram", "facebook", "twitter"],
    totalPosts: 18,
    publishedPosts: 14,
  },
  {
    id: "camp-05",
    sno: "05",
    startup: "Schedulix Systems",
    avatarBg: "bg-[#7266A3] text-white",
    campaign: "SaaS Productivity Series",
    duration: "03 Dec – 20 Dec 2026",
    platforms: ["linkedin", "twitter"],
    totalPosts: 10,
    publishedPosts: 6,
  },
  {
    id: "camp-06",
    sno: "06",
    startup: "TechEdge Solutions",
    avatarBg: "bg-[#B45309] text-white",
    campaign: "Cloud Migration Showcase",
    duration: "01 Dec – 22 Dec 2026",
    platforms: ["linkedin", "facebook"],
    totalPosts: 9,
    publishedPosts: 5,
  },
  {
    id: "camp-07",
    sno: "07",
    startup: "MindForge AI",
    avatarBg: "bg-[#3B5998] text-white",
    campaign: "AI Governance Summit",
    duration: "04 Dec – 18 Dec 2026",
    platforms: ["instagram", "linkedin", "twitter"],
    totalPosts: 14,
    publishedPosts: 11,
  },
  {
    id: "camp-08",
    sno: "08",
    startup: "HealthCare Innovations",
    avatarBg: "bg-[#2E7D6B] text-white",
    campaign: "Winter Wellness Drive",
    duration: "01 Dec – 24 Dec 2026",
    platforms: ["instagram", "facebook"],
    totalPosts: 11,
    publishedPosts: 9,
  },
];

export type QueuePublishingStatus = "Scheduled" | "Published" | "Failed";
export type QueueApprovalStatus = "Approved" | "Pending Review" | "Rejected";

export interface AdminPublishingQueueRow {
  id: string;
  sno: string;
  startup: string;
  avatarBg: string;
  campaign: string;
  postTopic: string;
  platformId: PlatformId;
  platformLabel: string;
  approval: QueueApprovalStatus;
  publishingStatus: QueuePublishingStatus;
  scheduledAt: string;
  dateBucket: "today" | "7d" | "30d";
}

export const INITIAL_ADMIN_PUBLISHING_QUEUE: AdminPublishingQueueRow[] = [
  {
    id: "q-01",
    sno: "01",
    startup: "DESIQO Demo Studio",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    campaign: "Diwali Campaign",
    postTopic: "Diwali Offer – Flat 20% Off",
    platformId: "instagram",
    platformLabel: "Instagram",
    approval: "Approved",
    publishingStatus: "Scheduled",
    scheduledAt: "05 Dec 2026, 10:00 AM",
    dateBucket: "today",
  },
  {
    id: "q-02",
    sno: "02",
    startup: "Nurture Care Solutions",
    avatarBg: "bg-[#6E7565] text-white",
    campaign: "Health Awareness Campaign",
    postTopic: "Winter Health Tips",
    platformId: "facebook",
    platformLabel: "Facebook",
    approval: "Approved",
    publishingStatus: "Published",
    scheduledAt: "04 Dec 2026, 09:15 AM",
    dateBucket: "today",
  },
  {
    id: "q-03",
    sno: "03",
    startup: "HealthSync Labs",
    avatarBg: "bg-[#4B89DC] text-white",
    campaign: "Product Launch Campaign",
    postTopic: "New Product Feature Update",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    approval: "Approved",
    publishingStatus: "Failed",
    scheduledAt: "04 Dec 2026, 11:45 AM",
    dateBucket: "today",
  },
  {
    id: "q-04",
    sno: "04",
    startup: "DESIQO Demo Studio",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    campaign: "Diwali Campaign",
    postTopic: "Festive Packaging Behind-the-Scenes",
    platformId: "facebook",
    platformLabel: "Facebook",
    approval: "Approved",
    publishingStatus: "Published",
    scheduledAt: "03 Dec 2026, 04:30 PM",
    dateBucket: "7d",
  },
  {
    id: "q-05",
    sno: "05",
    startup: "RetailNext",
    avatarBg: "bg-[#8E243B] text-white",
    campaign: "Year-End Clearance Push",
    postTopic: "Holiday Bundle Flash Sale",
    platformId: "instagram",
    platformLabel: "Instagram",
    approval: "Approved",
    publishingStatus: "Scheduled",
    scheduledAt: "06 Dec 2026, 11:00 AM",
    dateBucket: "7d",
  },
  {
    id: "q-06",
    sno: "06",
    startup: "Schedulix Systems",
    avatarBg: "bg-[#7266A3] text-white",
    campaign: "SaaS Productivity Series",
    postTopic: "Automated Calendar Benchmarks 2026",
    platformId: "twitter",
    platformLabel: "Twitter",
    approval: "Approved",
    publishingStatus: "Failed",
    scheduledAt: "03 Dec 2026, 02:20 PM",
    dateBucket: "7d",
  },
  {
    id: "q-07",
    sno: "07",
    startup: "MindForge AI",
    avatarBg: "bg-[#3B5998] text-white",
    campaign: "AI Governance Summit",
    postTopic: "7-Agent Content Verification Thread",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    approval: "Approved",
    publishingStatus: "Published",
    scheduledAt: "02 Dec 2026, 06:00 PM",
    dateBucket: "7d",
  },
  {
    id: "q-08",
    sno: "08",
    startup: "TechEdge Solutions",
    avatarBg: "bg-[#B45309] text-white",
    campaign: "Cloud Migration Showcase",
    postTopic: "Zero-Downtime Enterprise Rollout",
    platformId: "linkedin",
    platformLabel: "LinkedIn",
    approval: "Approved",
    publishingStatus: "Published",
    scheduledAt: "01 Dec 2026, 01:40 PM",
    dateBucket: "30d",
  },
  {
    id: "q-09",
    sno: "09",
    startup: "HealthCare Innovations",
    avatarBg: "bg-[#2E7D6B] text-white",
    campaign: "Winter Wellness Drive",
    postTopic: "Preventive Care Checklist Carousel",
    platformId: "instagram",
    platformLabel: "Instagram",
    approval: "Approved",
    publishingStatus: "Published",
    scheduledAt: "30 Nov 2026, 03:15 PM",
    dateBucket: "30d",
  },
];

export interface AdminPlatformSummaryRow {
  id: PlatformId;
  platform: string;
  published: number;
  views: number;
  reach: number;
  impressions: number;
  engagementRate: string;
}

export const ADMIN_PLATFORM_PERFORMANCE_SUMMARY: AdminPlatformSummaryRow[] = [
  {
    id: "instagram",
    platform: "Instagram",
    published: 42,
    views: 5430,
    reach: 5420,
    impressions: 8960,
    engagementRate: "20.4%",
  },
  {
    id: "facebook",
    platform: "Facebook",
    published: 28,
    views: 3120,
    reach: 3210,
    impressions: 5440,
    engagementRate: "17.8%",
  },
  {
    id: "linkedin",
    platform: "LinkedIn",
    published: 16,
    views: 2040,
    reach: 2180,
    impressions: 3120,
    engagementRate: "15.6%",
  },
  {
    id: "twitter",
    platform: "Twitter",
    published: 10,
    views: 1270,
    reach: 1590,
    impressions: 2240,
    engagementRate: "12.3%",
  },
];

export interface AdminCampaignReportRow {
  id: string;
  campaign: string;
  startup: string;
  avatarBg: string;
  status: "Active" | "Scheduled" | "Completed";
  posts: number;
  published: number;
  reach: number;
  engagement: string;
  duration: string;
}

export const ADMIN_CAMPAIGN_PERFORMANCE_REPORT: AdminCampaignReportRow[] = [
  {
    id: "rep-01",
    campaign: "Diwali Campaign",
    startup: "DESIQO Demo Studio",
    avatarBg: "bg-[#590907] text-[#FAF4EB]",
    status: "Active",
    posts: 12,
    published: 12,
    reach: 8400,
    engagement: "18.5%",
    duration: "01 Nov – 30 Nov 2026",
  },
  {
    id: "rep-02",
    campaign: "Health Awareness",
    startup: "Nurture Care Solutions",
    avatarBg: "bg-[#6E7565] text-white",
    status: "Active",
    posts: 8,
    published: 5,
    reach: 4200,
    engagement: "14.2%",
    duration: "01 Dec – 15 Dec 2026",
  },
  {
    id: "rep-03",
    campaign: "Product Launch",
    startup: "HealthSync Labs",
    avatarBg: "bg-[#4B89DC] text-white",
    status: "Scheduled",
    posts: 6,
    published: 3,
    reach: 3800,
    engagement: "12.6%",
    duration: "02 Dec – 10 Dec 2026",
  },
  {
    id: "rep-04",
    campaign: "Year-End Clearance",
    startup: "RetailNext",
    avatarBg: "bg-[#8E243B] text-white",
    status: "Active",
    posts: 18,
    published: 14,
    reach: 9640,
    engagement: "19.8%",
    duration: "05 Dec – 28 Dec 2026",
  },
  {
    id: "rep-05",
    campaign: "AI Governance Summit",
    startup: "MindForge AI",
    avatarBg: "bg-[#3B5998] text-white",
    status: "Active",
    posts: 14,
    published: 11,
    reach: 6820,
    engagement: "16.9%",
    duration: "04 Dec – 18 Dec 2026",
  },
  {
    id: "rep-06",
    campaign: "SaaS Productivity Series",
    startup: "Schedulix Systems",
    avatarBg: "bg-[#7266A3] text-white",
    status: "Completed",
    posts: 10,
    published: 10,
    reach: 5190,
    engagement: "15.1%",
    duration: "03 Nov – 25 Nov 2026",
  },
];

export type AdminAuditActivityType =
  | "Auth"
  | "Startup"
  | "Social"
  | "Content"
  | "System";

export type AdminAuditStatus = "Successful" | "Failed";

export type AdminAuditIconKind =
  | "signin"
  | "startup-added"
  | "social-linked"
  | "alert"
  | "content"
  | "system";

export interface AdminAuditLogEntry {
  id: string;
  dateTime: string;
  dateBucket: "today" | "last7" | "last30" | "older";
  user: string;
  activity: string;
  activityType: AdminAuditActivityType;
  iconKind: AdminAuditIconKind;
  startup: string;
  description: string;
  status: AdminAuditStatus;
}

export const INITIAL_ADMIN_AUDIT_LOGS: AdminAuditLogEntry[] = [
  {
    id: "audit-001",
    dateTime: "Dec 05, 2026 10:40 AM",
    dateBucket: "today",
    user: "Super Admin",
    activity: "Admin signed in",
    activityType: "Auth",
    iconKind: "signin",
    startup: "Platform",
    description: "Super Admin signed in to the console.",
    status: "Successful",
  },
  {
    id: "audit-002",
    dateTime: "Dec 04, 2026 09:30 AM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Startup registered",
    activityType: "Startup",
    iconKind: "startup-added",
    startup: "DESIQO Demo Studio",
    description: "A new startup completed registration.",
    status: "Successful",
  },
  {
    id: "audit-003",
    dateTime: "Dec 04, 2026 09:15 AM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Social account connected",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "DESIQO Demo Studio",
    description: "Instagram account connected successfully.",
    status: "Successful",
  },
  {
    id: "audit-004",
    dateTime: "Dec 03, 2026 04:20 PM",
    dateBucket: "last7",
    user: "Content Agent",
    activity: "Post generation failed",
    activityType: "Content",
    iconKind: "alert",
    startup: "Nurture Care",
    description: "AI agent could not generate the scheduled post.",
    status: "Failed",
  },
  {
    id: "audit-005",
    dateTime: "Dec 03, 2026 02:10 PM",
    dateBucket: "last7",
    user: "Publish Agent",
    activity: "Campaign posts published",
    activityType: "Content",
    iconKind: "content",
    startup: "DESIQO Demo Studio",
    description: "Published 3 festive creatives across Instagram and LinkedIn.",
    status: "Successful",
  },
  {
    id: "audit-006",
    dateTime: "Dec 03, 2026 11:45 AM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "OAuth token refreshed",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "RetailNext",
    description: "LinkedIn page access token renewed automatically.",
    status: "Successful",
  },
  {
    id: "audit-007",
    dateTime: "Dec 02, 2026 06:30 PM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Startup registered",
    activityType: "Startup",
    iconKind: "startup-added",
    startup: "HealthSync Labs",
    description: "Startup onboarding checklist verified and activated.",
    status: "Successful",
  },
  {
    id: "audit-008",
    dateTime: "Dec 02, 2026 03:50 PM",
    dateBucket: "last7",
    user: "Social Sync",
    activity: "Token refresh failed",
    activityType: "Social",
    iconKind: "alert",
    startup: "Nurture Care",
    description: "Instagram OAuth refresh returned an expired credential error.",
    status: "Failed",
  },
  {
    id: "audit-009",
    dateTime: "Dec 02, 2026 01:15 PM",
    dateBucket: "last7",
    user: "Content Agent",
    activity: "AI caption kit generated",
    activityType: "Content",
    iconKind: "content",
    startup: "MindForge AI",
    description: "Generated 4 summit announcement variants for approval.",
    status: "Successful",
  },
  {
    id: "audit-010",
    dateTime: "Dec 02, 2026 10:05 AM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Platform audit exported",
    activityType: "System",
    iconKind: "system",
    startup: "Platform",
    description: "Exported startup analytics summary to CSV report.",
    status: "Successful",
  },
  {
    id: "audit-011",
    dateTime: "Dec 01, 2026 05:25 PM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Social account connected",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "Schedulix Systems",
    description: "X (Twitter) brand profile authorized cleanly.",
    status: "Successful",
  },
  {
    id: "audit-012",
    dateTime: "Dec 01, 2026 02:40 PM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Startup profile updated",
    activityType: "Startup",
    iconKind: "startup-added",
    startup: "RetailNext",
    description: "Updated brand color palette and primary industry tags.",
    status: "Successful",
  },
  {
    id: "audit-013",
    dateTime: "Dec 01, 2026 09:20 AM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Admin signed in",
    activityType: "Auth",
    iconKind: "signin",
    startup: "Platform",
    description: "Super Admin signed in from verified console session.",
    status: "Successful",
  },
  {
    id: "audit-014",
    dateTime: "Nov 30, 2026 06:12 PM",
    dateBucket: "last7",
    user: "Compliance Agent",
    activity: "Brand check completed",
    activityType: "Content",
    iconKind: "content",
    startup: "DESIQO Demo Studio",
    description: "Approved 6 Diwali campaign creatives for scheduled queue.",
    status: "Successful",
  },
  {
    id: "audit-015",
    dateTime: "Nov 30, 2026 04:05 PM",
    dateBucket: "last7",
    user: "Publish Agent",
    activity: "Post publishing failed",
    activityType: "Social",
    iconKind: "alert",
    startup: "HealthSync Labs",
    description: "Facebook Graph API rate limit paused scheduled carousel.",
    status: "Failed",
  },
  {
    id: "audit-016",
    dateTime: "Nov 30, 2026 11:30 AM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Agent policy synced",
    activityType: "System",
    iconKind: "system",
    startup: "Platform",
    description: "Updated global scheduler sweep interval to 15 minutes.",
    status: "Successful",
  },
  {
    id: "audit-017",
    dateTime: "Nov 29, 2026 05:45 PM",
    dateBucket: "last7",
    user: "Content Agent",
    activity: "Campaign kit created",
    activityType: "Content",
    iconKind: "content",
    startup: "RetailNext",
    description: "Prepared Year-End Clearance social asset bundle.",
    status: "Successful",
  },
  {
    id: "audit-018",
    dateTime: "Nov 29, 2026 02:18 PM",
    dateBucket: "last7",
    user: "Super Admin",
    activity: "Startup registered",
    activityType: "Startup",
    iconKind: "startup-added",
    startup: "MindForge AI",
    description: "Enterprise workspace provisioned for MindForge AI.",
    status: "Successful",
  },
  {
    id: "audit-019",
    dateTime: "Nov 28, 2026 04:50 PM",
    dateBucket: "last30",
    user: "Social Sync",
    activity: "Metrics sync completed",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "DESIQO Demo Studio",
    description: "Refreshed reach and engagement counters for 4 channels.",
    status: "Successful",
  },
  {
    id: "audit-020",
    dateTime: "Nov 28, 2026 10:15 AM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Admin signed in",
    activityType: "Auth",
    iconKind: "signin",
    startup: "Platform",
    description: "Super Admin authenticated via Neon Auth session.",
    status: "Successful",
  },
  {
    id: "audit-021",
    dateTime: "Nov 27, 2026 07:05 PM",
    dateBucket: "last30",
    user: "Publish Agent",
    activity: "Scheduled queue cleared",
    activityType: "Content",
    iconKind: "content",
    startup: "Schedulix Systems",
    description: "Dispatched 5 SaaS Productivity Series posts on schedule.",
    status: "Successful",
  },
  {
    id: "audit-022",
    dateTime: "Nov 27, 2026 01:30 PM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Social account connected",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "MindForge AI",
    description: "Connected corporate LinkedIn showcase channel.",
    status: "Successful",
  },
  {
    id: "audit-023",
    dateTime: "Nov 26, 2026 03:45 PM",
    dateBucket: "last30",
    user: "Content Agent",
    activity: "Image render failed",
    activityType: "Content",
    iconKind: "alert",
    startup: "RetailNext",
    description: "Banner generation timed out before asset upload finished.",
    status: "Failed",
  },
  {
    id: "audit-024",
    dateTime: "Nov 26, 2026 09:50 AM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Startup quota updated",
    activityType: "System",
    iconKind: "system",
    startup: "HealthSync Labs",
    description: "Increased monthly AI creative quota for launch week.",
    status: "Successful",
  },
  {
    id: "audit-025",
    dateTime: "Nov 25, 2026 05:10 PM",
    dateBucket: "last30",
    user: "Compliance Agent",
    activity: "Campaign approved",
    activityType: "Content",
    iconKind: "content",
    startup: "Nurture Care",
    description: "Health Awareness copy passed clinical tone review.",
    status: "Successful",
  },
  {
    id: "audit-026",
    dateTime: "Nov 25, 2026 11:12 AM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Social account connected",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "HealthSync Labs",
    description: "Facebook business page verified and linked cleanly.",
    status: "Successful",
  },
  {
    id: "audit-027",
    dateTime: "Nov 24, 2026 06:22 PM",
    dateBucket: "last30",
    user: "Publish Agent",
    activity: "Post published",
    activityType: "Content",
    iconKind: "content",
    startup: "DESIQO Demo Studio",
    description: "Published brand showcase carousel on Instagram.",
    status: "Successful",
  },
  {
    id: "audit-028",
    dateTime: "Nov 24, 2026 10:00 AM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Admin signed in",
    activityType: "Auth",
    iconKind: "signin",
    startup: "Platform",
    description: "Super Admin signed in to the console.",
    status: "Successful",
  },
  {
    id: "audit-029",
    dateTime: "Nov 23, 2026 04:15 PM",
    dateBucket: "last30",
    user: "Social Sync",
    activity: "Channel health checked",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "RetailNext",
    description: "Verified all 4 connected social channels remain healthy.",
    status: "Successful",
  },
  {
    id: "audit-030",
    dateTime: "Nov 23, 2026 11:40 AM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Startup registered",
    activityType: "Startup",
    iconKind: "startup-added",
    startup: "Schedulix Systems",
    description: "Completed startup onboarding and workspace setup.",
    status: "Successful",
  },
  {
    id: "audit-031",
    dateTime: "Nov 22, 2026 03:20 PM",
    dateBucket: "last30",
    user: "Content Agent",
    activity: "Carousel script generated",
    activityType: "Content",
    iconKind: "content",
    startup: "MindForge AI",
    description: "Drafted 5-slide product walkthrough copy for LinkedIn.",
    status: "Successful",
  },
  {
    id: "audit-032",
    dateTime: "Nov 21, 2026 05:05 PM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Backup verified",
    activityType: "System",
    iconKind: "system",
    startup: "Platform",
    description: "Completed weekly Neon snapshot integrity check.",
    status: "Successful",
  },
  {
    id: "audit-033",
    dateTime: "Nov 20, 2026 02:30 PM",
    dateBucket: "last30",
    user: "Publish Agent",
    activity: "Post published",
    activityType: "Content",
    iconKind: "content",
    startup: "Nurture Care",
    description: "Published wellness tip campaign on Facebook and Instagram.",
    status: "Successful",
  },
  {
    id: "audit-034",
    dateTime: "Nov 19, 2026 09:45 AM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Social account connected",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "RetailNext",
    description: "Authorized Instagram business account for auto-publishing.",
    status: "Successful",
  },
  {
    id: "audit-035",
    dateTime: "Nov 18, 2026 04:10 PM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Admin signed in",
    activityType: "Auth",
    iconKind: "signin",
    startup: "Platform",
    description: "Super Admin signed in to review weekly analytics.",
    status: "Successful",
  },
  {
    id: "audit-036",
    dateTime: "Nov 17, 2026 01:55 PM",
    dateBucket: "last30",
    user: "Content Agent",
    activity: "Festival template created",
    activityType: "Content",
    iconKind: "content",
    startup: "DESIQO Demo Studio",
    description: "Added reusable brand poster template to media library.",
    status: "Successful",
  },
  {
    id: "audit-037",
    dateTime: "Nov 16, 2026 06:00 PM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Notification rules saved",
    activityType: "System",
    iconKind: "system",
    startup: "Platform",
    description: "Enabled token expiry warnings 7 days ahead of expiration.",
    status: "Successful",
  },
  {
    id: "audit-038",
    dateTime: "Nov 15, 2026 11:20 AM",
    dateBucket: "last30",
    user: "Social Sync",
    activity: "Metrics sync completed",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "MindForge AI",
    description: "Synced follower and impression snapshots across 3 platforms.",
    status: "Successful",
  },
  {
    id: "audit-039",
    dateTime: "Nov 14, 2026 03:35 PM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Startup registered",
    activityType: "Startup",
    iconKind: "startup-added",
    startup: "Nurture Care",
    description: "Nurture Care Solutions onboarded to the DESIQO console.",
    status: "Successful",
  },
  {
    id: "audit-040",
    dateTime: "Nov 13, 2026 10:25 AM",
    dateBucket: "last30",
    user: "Publish Agent",
    activity: "Post published",
    activityType: "Content",
    iconKind: "content",
    startup: "Schedulix Systems",
    description: "Published automation release notes on LinkedIn.",
    status: "Successful",
  },
  {
    id: "audit-041",
    dateTime: "Nov 12, 2026 05:18 PM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Report PDF generated",
    activityType: "System",
    iconKind: "system",
    startup: "Platform",
    description: "Generated monthly Analytics & Reports printable summary.",
    status: "Successful",
  },
  {
    id: "audit-042",
    dateTime: "Nov 11, 2026 01:05 PM",
    dateBucket: "last30",
    user: "Content Agent",
    activity: "Copy variants generated",
    activityType: "Content",
    iconKind: "content",
    startup: "HealthSync Labs",
    description: "Created 3 product teaser captions for Product Launch.",
    status: "Successful",
  },
  {
    id: "audit-043",
    dateTime: "Nov 10, 2026 09:15 AM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Admin signed in",
    activityType: "Auth",
    iconKind: "signin",
    startup: "Platform",
    description: "Super Admin signed in to the console.",
    status: "Successful",
  },
  {
    id: "audit-044",
    dateTime: "Nov 09, 2026 04:40 PM",
    dateBucket: "last30",
    user: "Super Admin",
    activity: "Social account connected",
    activityType: "Social",
    iconKind: "social-linked",
    startup: "DESIQO Demo Studio",
    description: "Connected Facebook page to DESIQO publishing scheduler.",
    status: "Successful",
  },
  {
    id: "audit-045",
    dateTime: "Nov 08, 2026 02:50 PM",
    dateBucket: "last30",
    user: "Compliance Agent",
    activity: "Brand check completed",
    activityType: "Content",
    iconKind: "content",
    startup: "RetailNext",
    description: "Verified typography and tone compliance for 4 campaign cards.",
    status: "Successful",
  },
  {
    id: "audit-046",
    dateTime: "Nov 03, 2026 11:00 AM",
    dateBucket: "older",
    user: "Super Admin",
    activity: "Webhook health verified",
    activityType: "System",
    iconKind: "system",
    startup: "Platform",
    description: "Confirmed Neon Realtime notifications listener active.",
    status: "Successful",
  },
  {
    id: "audit-047",
    dateTime: "Nov 01, 2026 06:15 PM",
    dateBucket: "older",
    user: "Publish Agent",
    activity: "Post published",
    activityType: "Content",
    iconKind: "content",
    startup: "MindForge AI",
    description: "Published AI Governance Summit countdown post.",
    status: "Successful",
  },
  {
    id: "audit-048",
    dateTime: "Oct 29, 2026 10:30 AM",
    dateBucket: "older",
    user: "Super Admin",
    activity: "Startup registered",
    activityType: "Startup",
    iconKind: "startup-added",
    startup: "RetailNext",
    description: "RetailNext workspace created and initial assets seeded.",
    status: "Successful",
  },
];
