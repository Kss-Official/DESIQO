export type TimeRangeKey = "7d" | "30d" | "90d";

export const TIME_RANGE_OPTIONS: Array<{
  value: TimeRangeKey;
  label: string;
  days: number;
}> = [
    { value: "7d", label: "Last 7 Days", days: 7 },
    { value: "30d", label: "Last 30 Days", days: 30 },
    { value: "90d", label: "Last 90 Days", days: 90 },
  ];

export type DashboardSectionId =
  | "dashboard"
  | "business-profile"
  | "social-accounts"
  | "ai-studio"
  | "my-posts"
  | "event-calendar"
  | "post-scheduling"
  | "media-library"
  | "analytics"
  | "notifications"
  | "settings";

export interface OnboardingProfileData {
  websiteUrl?: string;
  companyName?: string;
  companyLogoName?: string | null;
  companyLogoPreview?: string | null;
  industry?: string;
  companyEmail?: string;
  contactNumber?: string;
  companyAddress?: string;
  city?: string;
  country?: string;
  ownerName?: string;
  businessType?: string;
  businessDescription?: string;
  productsServices?: string;
  targetAudience?: string;
  businessGoals?: string;
  preferredPlatforms?: string[];
  brandColors?: string[];
  brandFont?: string;
  preferredLanguage?: string;
  contentTone?: string;
  brandGuidelinesText?: string;
  guidelinesFileName?: string | null;
  guidelinesFileKey?: string | null;
  companyLogoKey?: string | null;
  eventCalendarFileKey?: string | null;
  eventCalendarFileName?: string | null;
  subscriptionPlan?: string;
  billingCycle?: string;
  marketingImageNames?: string[];
  createCustomerAccount?: boolean;
  startupId?: string;
  connectedAccounts?: Record<string, string>;
  completedAt?: string;
  lastSavedAt?: string;
}

export const BUSINESS_PROFILE_DEFAULTS = {
  companyName: "DESIQO Demo Studio",
  industry: "Brand Design & Digital Commerce",
  websiteUrl: "https://desiqo.example.com",
  businessDescription:
    "Curated lifestyle, seasonal gifting, and visual brand storytelling studio.",
  productsServices:
    "AI brand creatives, seasonal campaign kits, and curated merchandise.",
  targetAudience: "Professionals, partners, and digital - first customers.",
  businessGoals: "Grow brand awareness and multi-channel engagement.",
  brandColors: ["#590907", "#A5A79B", "#E8D2B5"],
  brandFont: "Plus Jakarta Sans + DM Sans",
  preferredLanguage: "English",
  contentTone:
    "Brand-consistent festival greetings, product highlights, and announcements.",
  brandGuidelinesText:
    "Maintain primary Deep Burgundy headlines over Warm Cream Beige backdrops.",
  companyEmail: "customer.demo@test.com",
  contactNumber: "+91 98765 43210",
  companyAddress: "120 Heritage Arcade, Indiranagar",
  city: "Bengaluru",
  country: "India",
  preferredPlatforms: [
    "instagram",
    "facebook",
    "linkedin",
    "twitter",
  ],
  lastSavedAt: "Nov 28, 2026 at 10:24 AM",
} as const;

export const BUSINESS_ASSET_TILES = [
  {
    id: "asset-1",
    line1: "Diwali",
    line2: "Creative",
    image: "/images/dashboard/asset-diwali-creative.jpg",
  },
  {
    id: "asset-2",
    line1: "Product",
    line2: "Shoot",
    image: "/images/dashboard/asset-product-shoot.jpg",
  },
  {
    id: "asset-3",
    line1: "Diwali",
    line2: "Creative",
    image: "/images/dashboard/asset-diwali-creative.jpg",
  },
  {
    id: "asset-4",
    line1: "Festival",
    line2: "Kit",
    image: "/images/dashboard/asset-festival-kit.jpg",
  },
  {
    id: "asset-5",
    line1: "Product",
    line2: "Shoot",
    image: "/images/dashboard/asset-product-shoot.jpg",
  },
] as const;

export interface AgentItem {
  id: string;
  name: string;
  shortDesc: string;
  fullDesc: string;
  active: boolean;
  tasksCompleted: number;
}

export interface PostItem {
  id: string;
  title: string;
  caption: string;
  platform: "instagram" | "facebook" | "linkedin" | "twitter";
  status: "draft" | "pending" | "approved" | "scheduled" | "published" | "failed";
  scheduledFor: string;
  image: string;
  storageKey?: string | null;
  aiGenerationId?: string | null;
  hashtags?: string[];
  tag: string;
  daysWindow?: 7 | 30 | 90;
  createdAt?: string;
  updatedAt?: string;
  version?: string;
  campaign?: string;
  posterHeadline?: string;
  posterBadge?: string;
  posterVariant?: "dark" | "light";
  viewsCount?: number;
  likesCount?: number;
  commentsCount?: number;
  publishError?: string | null;
  externalPostId?: string | null;
  externalPostUrl?: string | null;
  scheduledAt?: string | null;
  timezone?: string | null;
  publishAttempts?: number;
}

export interface EventItem {
  id: string;
  month: string;
  day: string;
  title: string;
  category:
  | "Festival"
  | "Campaign"
  | "Launch"
  | "Product Launch"
  | "Brand Event";
  time: string;
  description: string;
  dateIso?: string;
  status?: "upcoming" | "in_progress" | "completed";
  badgeTone?: "green" | "orange" | "purple" | "maroon";
}

export interface GeneratedImageItem {
  id: string;
  title: string;
  image: string;
  prompt: string;
  createdAt: string;
  aspect: string;
}

export type NotificationCategory = "approvals" | "oauth" | "events-ai";

export type NotificationIconKind =
  | "post-approved"
  | "post-scheduled"
  | "oauth-token"
  | "ai-ready"
  | "publishing-completed"
  | "publishing-failed"
  | "event-added";

export type NotificationActionIcon = "calendar" | "eye" | "refresh" | "external";

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
  targetSection: DashboardSectionId;
  category?: NotificationCategory;
  group?: "today" | "yesterday";
  iconKind?: NotificationIconKind;
  actionLabel?: string;
  actionIcon?: NotificationActionIcon;
}

export interface WorkspaceMembershipItem {
  startupId: string;
  name: string;
  industry?: string;
  status?: string;
  memberRole: "startup_owner" | "startup_member";
  isCurrent?: boolean;
}

export interface SocialPermissions {
  startupId?: string;
  role?: "platform_admin" | "startup_owner" | "startup_member";
  memberRole?: "startup_owner" | "startup_member";
  isPlatformAdmin?: boolean;
  canView: boolean;
  canPublish: boolean;
  canConnect: boolean;
  canRefresh: boolean;
  canSync: boolean;
  canDisconnect: boolean;
}

export interface SocialChannelItem {
  id: "instagram" | "facebook" | "linkedin" | "twitter";
  name: string;
  cardTitle: string;
  description: string;
  handle: string;
  subHandle: string;
  followers: string;
  connected: boolean;
  connectionStatus?: "connected" | "disconnected" | "expired" | "error";
  startupId?: string | null;
  lastSynced: string;
  tokenHealth?: "Active" | "Expiring Soon" | "Expired";
  oauthConfigured?: boolean;
  setupMessage?: string;
  pageName?: string | null;
  hasPublishTarget?: boolean;
}

export const INITIAL_AGENTS: AgentItem[] = [
  {
    id: "master-orchestrator",
    name: "Master Orchestrator",
    shortDesc: "Coordinate all...",
    fullDesc: "Coordinates workflows across every specialized DesiQo AI agent.",
    active: true,
    tasksCompleted: 36,
  },
  {
    id: "research-event-agent",
    name: "Research & Event Agent",
    shortDesc: "Plan events &...",
    fullDesc: "Detects regional festivals, seasonal hooks, and optimal campaign dates.",
    active: true,
    tasksCompleted: 14,
  },
  {
    id: "content-agent",
    name: "Content Agent",
    shortDesc: "Write copy &...",
    fullDesc: "Crafts on-brand captions, hashtags, and campaign messaging.",
    active: true,
    tasksCompleted: 22,
  },
  {
    id: "design-agent",
    name: "Design Agent",
    shortDesc: "Create visual...",
    fullDesc: "Generates brand-safe campaign posters in your colors and typography.",
    active: true,
    tasksCompleted: 28,
  },
  {
    id: "quality-compliance-agent",
    name: "Quality & Compliance Agent",
    shortDesc: "Verify brand...",
    fullDesc: "Reviews visuals and copy against brand guidelines and cultural fit.",
    active: true,
    tasksCompleted: 17,
  },
  {
    id: "publishing-scheduling-agent",
    name: "Publishing & Scheduling Agent",
    shortDesc: "Auto-schedule...",
    fullDesc: "Queues and publishes approved posts at peak audience windows.",
    active: true,
    tasksCompleted: 42,
  },
  {
    id: "analytics-agent",
    name: "Analytics Agent",
    shortDesc: "Track metrics...",
    fullDesc: "Analyzes reach, engagement growth, and campaign performance trends.",
    active: true,
    tasksCompleted: 19,
  },
];

export const INITIAL_POSTS: PostItem[] = [
  {
    id: "post-1",
    title: "Deewali Celebrate Festival",
    caption:
      "Celebrate the festival of lights with flat 20% off across all signature creative collections and brand bundles.",
    platform: "instagram",
    status: "approved",
    scheduledFor: "Nov 29, 2026 · 12:00 PM",
    createdAt: "Nov 27, 2026",
    updatedAt: "Nov 28, 2026",
    version: "V2",
    campaign: "Diwali Campaign",
    image: "/images/dashboard/post-thumb-diwali.jpg",
    posterHeadline: "Diwali Festival Offer",
    posterBadge: "Flat 20% Off",
    posterVariant: "dark",
    tag: "Festival",
    daysWindow: 7,
  },
  {
    id: "post-2",
    title: "New Product Launch",
    caption:
      "Introducing acoustic-grade minimalist earbuds engineered for clarity, all-day comfort, and studio aesthetics.",
    platform: "linkedin",
    status: "draft",
    scheduledFor: "Dec 01, 2026 · 11:00 AM",
    createdAt: "Nov 26, 2026",
    updatedAt: "Nov 27, 2026",
    version: "V1",
    campaign: "Product Launch",
    image: "/images/dashboard/post-thumb-earbuds.jpg",
    posterHeadline: "New Product Launch",
    posterBadge: "Explore Now",
    posterVariant: "light",
    tag: "Launch",
    daysWindow: 7,
  },
  {
    id: "post-3",
    title: "Festiavl Sale Campaign",
    caption:
      "Unwrap exclusive festive savings with up to 50% off limited-edition seasonal hampers and curated gift boxes.",
    platform: "facebook",
    status: "pending",
    scheduledFor: "Dec 02, 2026 · 04:00 PM",
    createdAt: "Nov 26, 2026",
    updatedAt: "Nov 28, 2026",
    version: "V1",
    campaign: "Festival Sale",
    image: "/images/dashboard/post-thumb-giftbox.jpg",
    posterHeadline: "Festival Sale",
    posterBadge: "Up to 50% Off",
    posterVariant: "dark",
    tag: "Campaign",
    daysWindow: 7,
  },
  {
    id: "post-4",
    title: "Holi Festival Campaign",
    caption:
      "Splash your feed with joyful hues this Holi! Discover vibrant festive bundles crafted to share.",
    platform: "instagram",
    status: "approved",
    scheduledFor: "Dec 04, 2026 · 10:00 AM",
    createdAt: "Nov 25, 2026",
    updatedAt: "Nov 27, 2026",
    version: "V2",
    campaign: "Festive Collection",
    image: "/images/dashboard/generated-holi.jpg",
    tag: "Festival",
    daysWindow: 7,
  },
  {
    id: "post-5",
    title: "Founder Notes on Clean Automation",
    caption:
      "How autonomous creative agents help lean brand teams stay consistent every single week.",
    platform: "linkedin",
    status: "draft",
    scheduledFor: "Dec 05, 2026 · 09:30 AM",
    createdAt: "Nov 25, 2026",
    updatedAt: "Nov 26, 2026",
    version: "V1",
    campaign: "Brand Awareness",
    image: "/images/dashboard/generated-brand-story.jpg",
    tag: "Thought Leadership",
    daysWindow: 7,
  },
  {
    id: "post-6",
    title: "Brand Story Spotlight",
    caption:
      "Behind every signature creation is a ritual of pure botanicals, mindful craft, and uncompromising quality.",
    platform: "twitter",
    status: "pending",
    scheduledFor: "Dec 06, 2026 · 06:00 PM",
    createdAt: "Nov 24, 2026",
    updatedAt: "Nov 26, 2026",
    version: "V1",
    campaign: "Brand Awareness",
    image: "/images/dashboard/generated-brand-story.jpg",
    tag: "Campaign",
    daysWindow: 7,
  },
  {
    id: "post-7",
    title: "Weekend Flash Promo",
    caption:
      "Enjoy complimentary gift wrapping on orders placed before Sunday midnight.",
    platform: "twitter",
    status: "scheduled",
    scheduledFor: "Nov 30, 2026 · 06:00 PM",
    createdAt: "Nov 23, 2026",
    updatedAt: "Nov 25, 2026",
    version: "V2",
    campaign: "Festival Sale",
    image: "/images/dashboard/generated-new-collection.jpg",
    tag: "Campaign",
    daysWindow: 7,
  },
  {
    id: "post-8",
    title: "New Collection Launch Teaser",
    caption:
      "Minimal silhouettes, warm organic textures, and modern artisanal pieces arriving this week.",
    platform: "facebook",
    status: "approved",
    scheduledFor: "Dec 07, 2026 · 04:00 PM",
    createdAt: "Nov 22, 2026",
    updatedAt: "Nov 25, 2026",
    version: "V1",
    campaign: "Product Launch",
    image: "/images/dashboard/generated-new-collection.jpg",
    tag: "Launch",
    daysWindow: 7,
  },
  {
    id: "post-9",
    title: "Winter Festive Hampers Preview",
    caption:
      "Hand-curated gifting boxes featuring brass accents, scented candles, and signature sweets.",
    platform: "instagram",
    status: "draft",
    scheduledFor: "Dec 08, 2026 · 02:00 PM",
    createdAt: "Nov 21, 2026",
    updatedAt: "Nov 24, 2026",
    version: "V1",
    campaign: "Diwali Campaign",
    image: "/images/dashboard/asset-festival-kit.jpg",
    tag: "Festival",
    daysWindow: 30,
  },
  {
    id: "post-10",
    title: "Botanical Serum Studio Feature",
    caption:
      "Cold-pressed essentials packaged in amber apothecary glass for everyday nourishment.",
    platform: "instagram",
    status: "scheduled",
    scheduledFor: "Dec 09, 2026 · 11:30 AM",
    createdAt: "Nov 20, 2026",
    updatedAt: "Nov 24, 2026",
    version: "V2",
    campaign: "Product Launch",
    image: "/images/dashboard/asset-product-shoot.jpg",
    tag: "Launch",
    daysWindow: 30,
  },
  {
    id: "post-11",
    title: "Year-End VIP Early Access",
    caption:
      "Priority checkout opens Thursday for newsletter members and returning studio patrons.",
    platform: "linkedin",
    status: "scheduled",
    scheduledFor: "Dec 10, 2026 · 10:00 AM",
    createdAt: "Nov 19, 2026",
    updatedAt: "Nov 23, 2026",
    version: "V1",
    campaign: "Festival Sale",
    image: "/images/dashboard/post-thumb-giftbox.jpg",
    posterHeadline: "VIP Early Access",
    posterBadge: "Extra 25% Off",
    posterVariant: "dark",
    tag: "Campaign",
    daysWindow: 30,
  },
  {
    id: "post-12",
    title: "Craftsmanship Heritage Reel",
    caption:
      "Meet the artisans shaping our hand-hammered brassware for the holiday table.",
    platform: "facebook",
    status: "scheduled",
    scheduledFor: "Dec 11, 2026 · 05:00 PM",
    createdAt: "Nov 18, 2026",
    updatedAt: "Nov 22, 2026",
    version: "V1",
    campaign: "Brand Awareness",
    image: "/images/dashboard/asset-diwali-creative.jpg",
    tag: "Brand Story",
    daysWindow: 30,
  },
  {
    id: "post-13",
    title: "Smart Sound Travel Case Drop",
    caption:
      "Ultra-compact matte finish engineered for effortless commutes and long listening sessions.",
    platform: "twitter",
    status: "scheduled",
    scheduledFor: "Dec 12, 2026 · 01:15 PM",
    createdAt: "Nov 17, 2026",
    updatedAt: "Nov 21, 2026",
    version: "V2",
    campaign: "Product Launch",
    image: "/images/dashboard/post-thumb-earbuds.jpg",
    posterHeadline: "Travel Edition",
    posterBadge: "Shop Now",
    posterVariant: "light",
    tag: "Launch",
    daysWindow: 30,
  },
  {
    id: "post-14",
    title: "Festive Lookbook Reel Cover",
    caption:
      "Warm golds and deep maroon tones curated for the evening celebration.",
    platform: "instagram",
    status: "published",
    scheduledFor: "Nov 20, 2026 · 07:00 PM",
    createdAt: "Nov 16, 2026",
    updatedAt: "Nov 20, 2026",
    version: "V2",
    campaign: "Diwali Campaign",
    image: "/images/dashboard/generated-diwali.jpg",
    tag: "Festival",
    daysWindow: 30,
  },
  {
    id: "post-15",
    title: "Community Color Poll",
    caption:
      "Which palette inspires your upcoming festive workspace refresh?",
    platform: "twitter",
    status: "published",
    scheduledFor: "Nov 18, 2026 · 01:00 PM",
    createdAt: "Nov 15, 2026",
    updatedAt: "Nov 18, 2026",
    version: "V1",
    campaign: "Festive Collection",
    image: "/images/dashboard/generated-holi.jpg",
    tag: "Engagement",
    daysWindow: 30,
  },
  {
    id: "post-16",
    title: "Autumn Craft Edition",
    caption:
      "Warm minimalism for everyday spaces — now live across all boutiques.",
    platform: "instagram",
    status: "published",
    scheduledFor: "Nov 15, 2026 · 10:00 AM",
    createdAt: "Nov 12, 2026",
    updatedAt: "Nov 15, 2026",
    version: "V2",
    campaign: "Product Launch",
    image: "/images/dashboard/generated-new-collection.jpg",
    tag: "Launch",
    daysWindow: 30,
  },
  {
    id: "post-17",
    title: "Studio Lighting Behind the Scenes",
    caption:
      "A closer look at how our team composes rich botanical product shots.",
    platform: "facebook",
    status: "published",
    scheduledFor: "Nov 12, 2026 · 05:30 PM",
    createdAt: "Nov 10, 2026",
    updatedAt: "Nov 12, 2026",
    version: "V1",
    campaign: "Brand Awareness",
    image: "/images/dashboard/generated-brand-story.jpg",
    tag: "Behind the Scenes",
    daysWindow: 30,
  },
  {
    id: "post-18",
    title: "Pre-Diwali Heritage Series",
    caption:
      "Honoring centuries-old brass craft in our festive edition packaging.",
    platform: "linkedin",
    status: "published",
    scheduledFor: "Nov 09, 2026 · 11:15 AM",
    createdAt: "Nov 06, 2026",
    updatedAt: "Nov 09, 2026",
    version: "V1",
    campaign: "Diwali Campaign",
    image: "/images/dashboard/generated-diwali.jpg",
    tag: "Festival",
    daysWindow: 30,
  },
  {
    id: "post-19",
    title: "Seasonal Palette Reveal",
    caption:
      "Introducing bold gulal pigments balanced with warm sandstone neutrals.",
    platform: "twitter",
    status: "published",
    scheduledFor: "Nov 05, 2026 · 03:00 PM",
    createdAt: "Nov 02, 2026",
    updatedAt: "Nov 05, 2026",
    version: "V1",
    campaign: "Festive Collection",
    image: "/images/dashboard/generated-holi.jpg",
    tag: "Campaign",
    daysWindow: 30,
  },
  {
    id: "post-20",
    title: "Harvest Season Welcome",
    caption:
      "Warm textures and natural botanicals curated for early autumn.",
    platform: "instagram",
    status: "published",
    scheduledFor: "Oct 19, 2026 · 11:00 AM",
    createdAt: "Oct 15, 2026",
    updatedAt: "Oct 19, 2026",
    version: "V1",
    campaign: "Festive Collection",
    image: "/images/dashboard/generated-new-collection.jpg",
    tag: "Campaign",
    daysWindow: 90,
  },
  {
    id: "post-21",
    title: "Sustainable Packaging Promise",
    caption:
      "Every parcel ships in recyclable textured craft boxes.",
    platform: "linkedin",
    status: "published",
    scheduledFor: "Oct 12, 2026 · 09:00 AM",
    createdAt: "Oct 09, 2026",
    updatedAt: "Oct 12, 2026",
    version: "V2",
    campaign: "Brand Awareness",
    image: "/images/dashboard/generated-brand-story.jpg",
    tag: "Brand Story",
    daysWindow: 90,
  },
  {
    id: "post-22",
    title: "Monsoon Edition Showcase",
    caption:
      "Rich earthy tones inspired by serene coastal evenings.",
    platform: "facebook",
    status: "published",
    scheduledFor: "Oct 04, 2026 · 04:30 PM",
    createdAt: "Oct 01, 2026",
    updatedAt: "Oct 04, 2026",
    version: "V1",
    campaign: "Product Launch",
    image: "/images/dashboard/asset-diwali-creative.jpg",
    tag: "Launch",
    daysWindow: 90,
  },
  {
    id: "post-23",
    title: "Q3 Customer Favorites",
    caption:
      "Top-loved brand visuals picked by our growing community.",
    platform: "twitter",
    status: "published",
    scheduledFor: "Sep 26, 2026 · 02:15 PM",
    createdAt: "Sep 22, 2026",
    updatedAt: "Sep 26, 2026",
    version: "V1",
    campaign: "Brand Awareness",
    image: "/images/dashboard/generated-holi.jpg",
    tag: "Engagement",
    daysWindow: 90,
  },
  {
    id: "post-24",
    title: "September Capsule Release",
    caption:
      "Limited neutral studio objects now live on our storefront.",
    platform: "facebook",
    status: "published",
    scheduledFor: "Sep 08, 2026 · 06:00 PM",
    createdAt: "Sep 04, 2026",
    updatedAt: "Sep 08, 2026",
    version: "V2",
    campaign: "Product Launch",
    image: "/images/dashboard/generated-new-collection.jpg",
    tag: "Launch",
    daysWindow: 90,
  },
];

export const INITIAL_EVENTS: EventItem[] = [
  {
    id: "ev-1",
    month: "NOV",
    day: "29",
    dateIso: "2026-11-29",
    title: "Diwali Celebration",
    category: "Festival",
    status: "upcoming",
    time: "12:00 PM",
    description:
      "Scheduled multi-channel Diwali campaign rollout with festive creatives.",
  },
  {
    id: "ev-2",
    month: "DEC",
    day: "01",
    dateIso: "2026-12-01",
    title: "Brand Story Spotlight",
    category: "Campaign",
    status: "upcoming",
    time: "11:00 AM",
    description:
      "Editorial spotlight feature highlighting signature craftsmanship & story.",
  },
  {
    id: "ev-3",
    month: "DEC",
    day: "04",
    dateIso: "2026-12-04",
    title: "Holi Color Festival Campaign",
    category: "Festival",
    status: "upcoming",
    time: "10:00 AM",
    description:
      "High-reach colorful campaign carousel across Instagram and X.",
  },
  {
    id: "ev-4",
    month: "DEC",
    day: "12",
    dateIso: "2026-12-12",
    title: "Winter Gift Box Launch",
    category: "Product Launch",
    status: "upcoming",
    time: "02:00 PM",
    description:
      "Limited holiday gift hampers reveal across Instagram, LinkedIn, and Facebook.",
  },
  {
    id: "ev-5",
    month: "NOV",
    day: "08",
    dateIso: "2026-11-08",
    title: "Brand Photoshoot",
    category: "Brand Event",
    badgeTone: "green",
    status: "completed",
    time: "09:30 AM",
    description:
      "Studio lifestyle photography capture for the upcoming winter product lineup.",
  },
  {
    id: "ev-6",
    month: "NOV",
    day: "12",
    dateIso: "2026-11-12",
    title: "Product Launch",
    category: "Product Launch",
    badgeTone: "orange",
    status: "completed",
    time: "11:00 AM",
    description:
      "Coordinate launch announcements and countdown stories across primary social channels.",
  },
  {
    id: "ev-7",
    month: "NOV",
    day: "17",
    dateIso: "2026-11-17",
    title: "Marketing Campaign",
    category: "Campaign",
    badgeTone: "purple",
    status: "in_progress",
    time: "03:00 PM",
    description:
      "Cross-channel brand awareness push showcasing seasonal artisan stories.",
  },
  {
    id: "ev-8",
    month: "NOV",
    day: "27",
    dateIso: "2026-11-27",
    title: "Weekend Offer",
    category: "Campaign",
    badgeTone: "green",
    status: "in_progress",
    time: "10:00 AM",
    description:
      "Weekend promotional flash discount banners and Instagram story sequence.",
  },
  {
    id: "ev-9",
    month: "NOV",
    day: "28",
    dateIso: "2026-11-28",
    title: "Holi Teaser",
    category: "Brand Event",
    badgeTone: "purple",
    status: "in_progress",
    time: "04:30 PM",
    description:
      "Early-look color palette teaser graphics scheduled ahead of main spring reveal.",
  },
  {
    id: "ev-10",
    month: "OCT",
    day: "18",
    dateIso: "2026-10-18",
    title: "Autumn Craft Showcase",
    category: "Brand Event",
    status: "completed",
    time: "01:00 PM",
    description:
      "Behind-the-scenes studio craft series across LinkedIn and Instagram.",
  },
  {
    id: "ev-11",
    month: "OCT",
    day: "22",
    dateIso: "2026-10-22",
    title: "Festive Teaser Drop",
    category: "Campaign",
    status: "completed",
    time: "05:00 PM",
    description:
      "Warm ambient lighting reels previewing upcoming seasonal packaging.",
  },
  {
    id: "ev-12",
    month: "OCT",
    day: "28",
    dateIso: "2026-10-28",
    title: "Dhanteras Gold Push",
    category: "Festival",
    status: "completed",
    time: "10:30 AM",
    description:
      "Special auspicious collection announcement published across Facebook and Instagram.",
  },
];

export const INITIAL_GENERATED_IMAGES: GeneratedImageItem[] = [
  {
    id: "img-1",
    title: "Diwali Festival Campaign",
    image: "/images/dashboard/generated-diwali.jpg",
    prompt: "Festive golden bokeh with lit brass diyas on deep maroon backdrop",
    createdAt: "Today, 10:15 AM",
    aspect: "4:3",
  },
  {
    id: "img-2",
    title: "Brand Story Spotlight",
    image: "/images/dashboard/generated-brand-story.jpg",
    prompt: "Amber serum bottle on warm wood pedestal framed by sunlit palm leaves",
    createdAt: "Yesterday, 4:40 PM",
    aspect: "4:3",
  },
  {
    id: "img-3",
    title: "Holi Festival Campaign",
    image: "/images/dashboard/generated-holi.jpg",
    prompt: "Colorful gulal powder splash celebration with bold burgundy typography",
    createdAt: "Nov 26, 2026",
    aspect: "4:3",
  },
  {
    id: "img-4",
    title: "New Collection",
    image: "/images/dashboard/generated-new-collection.jpg",
    prompt: "Minimalist sandstone arches & tropical foliage in warm beige interior",
    createdAt: "Nov 25, 2026",
    aspect: "4:3",
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Post Approved",
    detail: "\"Diwali Festival Celebration\"",
    time: "10:24 AM",
    unread: true,
    targetSection: "post-scheduling",
    category: "approvals",
    group: "today",
    iconKind: "post-approved",
    actionLabel: "Schedule Now",
    actionIcon: "calendar",
  },
  {
    id: "notif-2",
    title: "Post Scheduled",
    detail: "\"Diwali Festival Celebration\"",
    time: "09:30 AM",
    unread: true,
    targetSection: "post-scheduling",
    category: "events-ai",
    group: "today",
    iconKind: "post-scheduled",
    actionLabel: "View Details",
    actionIcon: "eye",
  },
  {
    id: "notif-3",
    title: "OAuth Token Expiring Soon",
    detail: "Your Instagram account token expires soon.",
    time: "08:15 AM",
    unread: true,
    targetSection: "social-accounts",
    category: "oauth",
    group: "today",
    iconKind: "oauth-token",
    actionLabel: "Reconnect",
    actionIcon: "refresh",
  },
  {
    id: "notif-4",
    title: "AI Content Ready",
    detail: "Your AI-generated content is ready.",
    time: "07:40 AM",
    unread: true,
    targetSection: "ai-studio",
    category: "events-ai",
    group: "today",
    iconKind: "ai-ready",
    actionLabel: "Review Content",
    actionIcon: "eye",
  },
  {
    id: "notif-5",
    title: "Publishing Completed",
    detail: "\"Republic Day Creative\"",
    time: "07:10 AM",
    unread: true,
    targetSection: "my-posts",
    category: "approvals",
    group: "today",
    iconKind: "publishing-completed",
    actionLabel: "View Post",
    actionIcon: "external",
  },
  {
    id: "notif-6",
    title: "Post Approved",
    detail: "\"Republic Day Creative\"",
    time: "Nov 17, 05:46 PM",
    unread: false,
    targetSection: "my-posts",
    category: "approvals",
    group: "yesterday",
    iconKind: "post-approved",
    actionLabel: "View Details",
    actionIcon: "eye",
  },
  {
    id: "notif-7",
    title: "Publishing Failed",
    detail: "\"New Year Special Offer\"",
    time: "Nov 17, 04:20 PM",
    unread: false,
    targetSection: "post-scheduling",
    category: "approvals",
    group: "yesterday",
    iconKind: "publishing-failed",
    actionLabel: "Retry",
    actionIcon: "refresh",
  },
  {
    id: "notif-8",
    title: "Event Added",
    detail: "\"Republic Day Campaign\"",
    time: "Nov 17, 11:10 AM",
    unread: false,
    targetSection: "event-calendar",
    category: "events-ai",
    group: "yesterday",
    iconKind: "event-added",
    actionLabel: "View Event",
    actionIcon: "eye",
  },
  {
    id: "notif-9",
    title: "Token Reconnected",
    detail: "Your Facebook account token was reconnected.",
    time: "Nov 17, 09:05 AM",
    unread: false,
    targetSection: "social-accounts",
    category: "oauth",
    group: "yesterday",
    iconKind: "oauth-token",
    actionLabel: "View Accounts",
    actionIcon: "eye",
  },
];

export const DEFAULT_SOCIAL_ACCOUNTS: SocialChannelItem[] = [
  {
    id: "instagram",
    name: "Instagram",
    cardTitle: "Instagram (Meta)",
    description: "Business / Creator account linked to a Facebook Page.",
    handle: "@desiqo_studio",
    subHandle: "DesiQo Studio",
    followers: "14.2K",
    connected: true,
    lastSynced: "Nov 28, 2026 at 10:24 AM",
  },
  {
    id: "facebook",
    name: "Facebook",
    cardTitle: "Facebook Page (Meta)",
    description: "Facebook Page managed with Meta Business Suite.",
    handle: "DesiQo Studio",
    subHandle: "Facebook Page",
    followers: "8.9K",
    connected: true,
    lastSynced: "Nov 28, 2026 at 10:24 AM",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    cardTitle: "LinkedIn Company Page",
    description: "Company Page with Super Admin access.",
    handle: "DesiQo Studio",
    subHandle: "Company Page",
    followers: "6.4K",
    connected: false,
    lastSynced: "Nov 28, 2026 at 10:24 AM",
  },
  {
    id: "twitter",
    name: "Twitter",
    cardTitle: "Twitter",
    description: "Business X account under active API access.",
    handle: "@desiqo_studio",
    subHandle: "Business X",
    followers: "5.1K",
    connected: false,
    lastSynced: "Nov 28, 2026 at 10:24 AM",
  },
];
