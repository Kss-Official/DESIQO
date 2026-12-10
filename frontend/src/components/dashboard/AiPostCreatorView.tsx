"use client";

import React, { useEffect, useRef, useState } from "react";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FileText,
  Globe,
  Hash,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
  Users,
  X,
} from "lucide-react";
import { PlatformId, SocialIconBadge } from "./SocialIconBadge";
import {
  DashboardSectionId,
  PostItem,
  SocialChannelItem,
} from "./dashboardData";

export interface CreatorInitialValues {
  draftId?: string;
  eventId?: string;
  campaign?: string;
  contentType?: string;
  platform?: PlatformId;
  category?: string;
  title?: string;
  description?: string;
  headline?: string;
  subheadline?: string;
  badgeText?: string;
  caption?: string;
  imageUrl?: string | null;
  storageKey?: string | null;
  aiGenerationId?: string | null;
  hashtags?: string[];
}

interface AiPostCreatorViewProps {
  initialValues?: CreatorInitialValues;
  channels: SocialChannelItem[];
  onBack: () => void;
  onSaveDraft: (draft: {
    id?: string;
    title: string;
    platform: PlatformId;
    caption: string;
    image?: string;
    storageKey?: string | null;
    aiGenerationId?: string | null;
    hashtags?: string[];
  }) => void;
  onCreatePost: (post: PostItem) => void;
  onUpdatePostStatus: (postId: string, nextStatus: PostItem["status"]) => void;
  onPublishPost?: (postId: string) => Promise<void> | void;
  onNavigate: (section: DashboardSectionId) => void;
  onShowToast: (msg: string) => void;
}

const SLIDE_THEMES = [
  {
    id: "burgundy-festive",
    bg: "from-[#4A0807] via-[#5E1109] to-[#7D350C]",
    accent: "#E3A02B",
    text: "#FAF4EB",
    subtext: "#F3DEC0",
  },
  {
    id: "royal-saffron",
    bg: "from-[#3A0605] via-[#6C1D0E] to-[#9E4F16]",
    accent: "#F4C25B",
    text: "#FFF9EE",
    subtext: "#F9E5C0",
  },
  {
    id: "warm-cream-editorial",
    bg: "from-[#FAF1E4] via-[#F2DEC5] to-[#E5C59E]",
    accent: "#590907",
    text: "#4B0807",
    subtext: "#6E4B3B",
  },
  {
    id: "midnight-gold",
    bg: "from-[#220709] via-[#3E0D10] to-[#590907]",
    accent: "#E8B84B",
    text: "#FAF4EB",
    subtext: "#EAD6BA",
  },
];

const COLOUR_PRESETS = [
  ["#590907", "#D99B26", "#FAF1E4"],
  ["#3B0605", "#E3A02B", "#F9EBDE"],
  ["#2B3A2C", "#D4A373", "#FAF5ED"],
];

let studioPostCounter = 0;
function createStudioPostId(suffix = ""): string {
  studioPostCounter += 1;
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `studio-post-${Date.now()}-${rand}-${studioPostCounter}${suffix}`;
}

/**
 * Full 2-column AI Content Studio post creator with Content Brief,
 * Visual Generation, Design & Customize, and real-time Live Preview.
 */
export function AiPostCreatorView({
  initialValues,
  channels,
  onBack,
  onSaveDraft,
  onCreatePost,
  onUpdatePostStatus,
  onPublishPost,
  onNavigate,
  onShowToast,
}: AiPostCreatorViewProps) {
  // Approval workflow state ("editing" -> "submitted" unlocks Publish)
  const [workflowState, setWorkflowState] = useState<"editing" | "submitted">(
    "editing"
  );
  const [submittedPostId, setSubmittedPostId] = useState<string | null>(null);

  // Collapsible card panels
  const [briefOpen, setBriefOpen] = useState(true);
  const [visualOpen, setVisualOpen] = useState(true);
  const [designOpen, setDesignOpen] = useState(true);

  // Content Brief state
  const [campaign, setCampaign] = useState(
    initialValues?.campaign || "Diwali Campaign"
  );
  const [contentType, setContentType] = useState(
    initialValues?.contentType || "Poster Creative"
  );
  const [platform, setPlatform] = useState<PlatformId | "">(
    initialValues?.platform || ""
  );
  const resolvedPlatform: PlatformId = platform || "instagram";
  const [category, setCategory] = useState(
    initialValues?.category || "Festival / Offer"
  );
  const [postTitle, setPostTitle] = useState(
    initialValues?.title || "Diwali Festival Offer"
  );
  const userEditedTitleRef = useRef(Boolean(initialValues?.title));
  const [audience, setAudience] = useState("Professionals & digital users");
  const [instructions, setInstructions] = useState("");

  // Visual Generation state
  const [visualPrompt, setVisualPrompt] = useState(
    initialValues?.description ||
      "Festive Diwali theme with diyas, warm lighting and artisan gold accents."
  );
  const [visualStyle, setVisualStyle] = useState("Editorial (Brand Identity)");
  const [uploadedBg, setUploadedBg] = useState<string | null>(
    initialValues?.imageUrl || null
  );
  const [storageKey, setStorageKey] = useState<string | null>(
    initialValues?.storageKey || null
  );
  const [aiGenerationId, setAiGenerationId] = useState<string | null>(
    initialValues?.aiGenerationId || null
  );
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(
    initialValues?.draftId || null
  );
  const [showOverlayOnAiImage, setShowOverlayOnAiImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Backend AI Provider & Generation State
  const [selectedProvider, setSelectedProvider] = useState<string>("auto");
  const [selectedEventId, setSelectedEventId] = useState<string>(
    initialValues?.eventId || ""
  );
  const [upcomingEvents, setUpcomingEvents] = useState<
    Array<{ id: string; title: string; description?: string; category?: string }>
  >([]);
  const [aiProviders, setAiProviders] = useState<
    Array<{ id: string; label: string; configured: boolean; setupMessage?: string }>
  >([]);
  const [brandContext, setBrandContext] = useState<{
    companyName?: string;
    industry?: string;
    contentTone?: string;
  } | null>(null);
  const [generatingMode, setGeneratingMode] = useState<
    null | "full" | "image" | "caption"
  >(null);
  const [generationAlert, setGenerationAlert] = useState<{
    kind: "setup" | "error";
    message: string;
    missingEnvVars?: string[];
  } | null>(null);
  const [lastUsageMeta, setLastUsageMeta] = useState<{
    provider: string;
    modelName?: string;
    totalTokens: number;
    estimatedCostUsd: number;
    latencyMs: number;
  } | null>(null);

  // Design & Customize state
  const [layoutStyle, setLayoutStyle] = useState("Promotional");
  const [decorativeMotif, setDecorativeMotif] = useState("Diya / Festive");
  const [showBrandLogo, setShowBrandLogo] = useState(true);
  const [logoPosition, setLogoPosition] = useState("Top Left");
  const [headline, setHeadline] = useState(
    initialValues?.headline || initialValues?.title || "Diwali Festival Offer"
  );
  const [subheadline, setSubheadline] = useState(
    initialValues?.subheadline || "Brighten your brand this festive season!"
  );
  const [badgeText, setBadgeText] = useState(
    initialValues?.badgeText || "Flat 20% Off"
  );
  const [ctaText, setCtaText] = useState("Explore Now");
  const [themeColors, setThemeColors] = useState<string[]>(COLOUR_PRESETS[0]);

  // Live Preview state
  const [activeSlide, setActiveSlide] = useState(0);
  const [caption, setCaption] = useState(
    initialValues?.caption ||
      "This Diwali, give your brand the creative edge it deserves! ✨\nGet flat 20% off on all our creative packages and make your brand\nshine brighter this festive season."
  );
  const [hashtags, setHashtags] = useState<string[]>(
    initialValues?.hashtags && initialValues.hashtags.length > 0
      ? initialValues.hashtags
      : ["#DiwaliOffer", "#BrandCreatives", "#DesiQo", "#FestivalMarketing"]
  );
  const [addingTag, setAddingTag] = useState(false);
  const [newTagText, setNewTagText] = useState("");
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const slideTheme = SLIDE_THEMES[activeSlide] || SLIDE_THEMES[0];
  const primaryThemeColor = themeColors[0] || slideTheme.accent;
  const accentThemeColor = themeColors[1] || slideTheme.accent;

  const logoPositionClass: Record<string, string> = {
    "Top Left": "top-3.5 left-3.5",
    "Top Right": "top-3.5 right-3.5",
    "Bottom Left": "bottom-3.5 left-3.5",
    "Bottom Right": "bottom-3.5 right-3.5",
  };

  const runBackendAiGeneration = async (
    mode: "full" | "image" | "caption"
  ): Promise<boolean> => {
    if (generatingMode) return false;
    setGeneratingMode(mode);
    setGenerationAlert(null);
    try {
      const res = await fastapiFetch("/ai/generate", {
        method: "POST",
        body: JSON.stringify({
          mode,
          provider: selectedProvider === "auto" ? undefined : selectedProvider,
          eventId: selectedEventId || undefined,
          topic: postTitle.trim() || campaign,
          prompt: instructions.trim() || `${campaign} — ${postTitle}`,
          visualPrompt: visualPrompt.trim(),
          visualStyle,
          platform: resolvedPlatform,
          tone: `${category} · ${audience}`,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        setupRequired?: boolean;
        missingEnvVars?: string[];
        message?: string;
        detail?: string;
        generation?: {
          id?: string;
          provider?: string;
          modelName?: string;
          caption?: string;
          hashtags?: string[];
          headline?: string;
          subheadline?: string;
          imageUrl?: string | null;
          storageKey?: string | null;
          totalTokens?: number;
          estimatedCostUsd?: number;
          latencyMs?: number;
        };
      } | null;

      if (data?.setupRequired) {
        const msg =
          data.message ||
          "Setup required: Configure GEMINI_API_KEY or OPENAI_API_KEY in backend environment variables to run live AI generation.";
        setGenerationAlert({
          kind: "setup",
          message: msg,
          missingEnvVars: data.missingEnvVars,
        });
        onShowToast(msg);
        return false;
      }

      if (!res.ok || !data?.generation) {
        const msg =
          data?.detail || data?.message || `AI generation failed (HTTP ${res.status}).`;
        setGenerationAlert({ kind: "error", message: msg });
        onShowToast(msg);
        return false;
      }

      const gen = data.generation;
      if (gen.id) setAiGenerationId(gen.id);
      if (mode !== "image") {
        if (gen.caption) setCaption(gen.caption);
        if (gen.hashtags?.length) setHashtags(gen.hashtags);
        if (gen.headline) setHeadline(gen.headline);
        if (gen.subheadline) setSubheadline(gen.subheadline);
      }
      if (gen.imageUrl) {
        setUploadedBg(gen.imageUrl);
        setShowOverlayOnAiImage(false);
      }
      if (gen.storageKey) setStorageKey(gen.storageKey);
      setLastUsageMeta({
        provider: gen.provider || selectedProvider,
        modelName: gen.modelName,
        totalTokens: gen.totalTokens || 0,
        estimatedCostUsd: gen.estimatedCostUsd || 0,
        latencyMs: gen.latencyMs || 0,
      });
      return true;
    } catch {
      const msg = "Unable to reach backend AI generation service.";
      setGenerationAlert({ kind: "error", message: msg });
      onShowToast(msg);
      return false;
    } finally {
      setGeneratingMode(null);
    }
  };

  useEffect(() => {
    let active = true;
    fastapiFetch("/ai/generations")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            providers?: Array<{
              id: string;
              label: string;
              configured: boolean;
              setupMessage?: string;
            }>;
            brandContext?: {
              companyName?: string;
              industry?: string;
              contentTone?: string;
            };
            upcomingEvents?: Array<{
              id: string;
              title: string;
              description?: string;
              category?: string;
            }>;
          } | null
        ) => {
          if (!active || !data) return;
          if (Array.isArray(data.providers)) setAiProviders(data.providers);
          if (data.brandContext) setBrandContext(data.brandContext);
          if (Array.isArray(data.upcomingEvents)) {
            setUpcomingEvents(data.upcomingEvents);
            if (!initialValues?.title && !userEditedTitleRef.current && data.upcomingEvents.length > 0) {
              const firstEv = data.upcomingEvents[0];
              setSelectedEventId((cur) => cur || firstEv.id);
              setPostTitle(firstEv.title);
              setHeadline(firstEv.title);
              if (firstEv.description) {
                setInstructions((prev) => prev || firstEv.description || "");
                setVisualPrompt(firstEv.description);
              }
            }
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialValues?.title]);

  const handleGeneratePosters = async () => {
    const generated = await runBackendAiGeneration("full");
    if (generated) {
      onShowToast("Generated fresh AI brand visual, caption, and hashtags.");
    }
  };

  const handleGenerateVisualOnly = async () => {
    const generated = await runBackendAiGeneration("image");
    if (generated) {
      onShowToast("Generated AI visual asset and saved to Media Library.");
    }
  };

  const handleGenerateCaptionAndTags = async () => {
    const generated = await runBackendAiGeneration("caption");
    if (generated) {
      onShowToast("Generated platform-tailored AI caption & hashtags.");
    }
  };

  const handleUploadVisual = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setUploadedBg(reader.result);
        onShowToast(`Loaded visual "${file.name}" into Live Preview.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddHashtag = () => {
    const cleaned = newTagText.trim().replace(/^#+/, "");
    if (!cleaned) {
      setAddingTag(false);
      return;
    }
    const formatted = `#${cleaned.replace(/\s+/g, "")}`;
    if (!hashtags.includes(formatted)) {
      setHashtags((prev) => [...prev, formatted]);
    }
    setNewTagText("");
    setAddingTag(false);
  };

  const connectedAccounts = channels.filter((ch) => ch.connected);
  const fullCaption =
    hashtags.length > 0
      ? `${caption.trim()}\n\n${hashtags.join(" ")}`
      : caption.trim();

  const handleSubmitApproval = () => {
    const title = postTitle.trim() || "AI Studio Creative";
    const nextId = currentDraftId || createStudioPostId();
    onCreatePost({
      id: nextId,
      title,
      caption: fullCaption,
      platform: resolvedPlatform,
      status: "pending",
      scheduledFor: "Dec 08, 2026 · 11:00 AM",
      image: uploadedBg || "",
      storageKey,
      aiGenerationId,
      hashtags,
      tag: category.split("/")[0]?.trim() || "Campaign",
    });
    setCurrentDraftId(nextId);
    setSubmittedPostId(nextId);
    setWorkflowState("submitted");
    onShowToast(
      `Submitted "${title}" for approval. Click Publish to post to connected accounts.`
    );
  };

  const handlePublishConnected = () => {
    const title = postTitle.trim() || "AI Studio Creative";
    if (connectedAccounts.length === 0) {
      if (!submittedPostId) {
        const nextId = currentDraftId || createStudioPostId("-draft");
        onCreatePost({
          id: nextId,
          title,
          caption: fullCaption,
          platform: resolvedPlatform,
          status: "draft",
          scheduledFor: "Unscheduled",
          image: uploadedBg || "",
          storageKey,
          aiGenerationId,
          hashtags,
          tag: category.split("/")[0]?.trim() || "Campaign",
        });
        setCurrentDraftId(nextId);
        setSubmittedPostId(nextId);
      }
      onShowToast(
        "Setup required: Connect a social media account with OAuth credentials in Social Accounts before publishing. Saved to Drafts."
      );
      return;
    }

    const targets = connectedAccounts;
    if (onPublishPost) {
      const targetIds: string[] = [];
      targets.forEach((ch) => {
        if (submittedPostId && ch.id === resolvedPlatform) {
          targetIds.push(submittedPostId);
        } else {
          const nextId = createStudioPostId(`-${ch.id}`);
          onCreatePost({
            id: nextId,
            title,
            caption: fullCaption,
            platform: ch.id,
            status: "scheduled",
            scheduledFor: "Immediate dispatch",
            image: uploadedBg || "",
            storageKey,
            aiGenerationId,
            hashtags,
            tag: category.split("/")[0]?.trim() || "Campaign",
          });
          targetIds.push(nextId);
        }
      });
      targetIds.forEach((id) => {
        void onPublishPost(id);
      });
      onNavigate("my-posts");
      return;
    }

    onShowToast(
      `Publishing setup required before dispatching "${title}" live.`
    );
  };

  const handleRegenerateCreative = async () => {
    const generated = await runBackendAiGeneration("full");
    if (generated) {
      setWorkflowState("editing");
      setSubmittedPostId(null);
      onShowToast("Regenerated fresh AI visual, caption, and hashtags.");
    }
  };

  const renderPosterCanvas = (expanded = false) => {
    const isLight = slideTheme.id === "warm-cream-editorial";
    const activeBadgeBg = isLight ? primaryThemeColor : accentThemeColor;
    const activeBadgeText = isLight ? "#FAF4EB" : "#220709";

    if (uploadedBg && !showOverlayOnAiImage) {
      return (
        <div
          className={`relative w-full ${
            expanded ? "h-[440px] max-w-[440px]" : "h-[416px]"
          } rounded-2xl overflow-hidden shadow-md border border-[#E6D5C1] bg-[#220709] select-none mx-auto`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={uploadedBg}
            alt={headline || postTitle || "Generated AI creative preview"}
            className="w-full h-full object-cover"
          />
          {showBrandLogo && (
            <div
              className={`absolute ${
                logoPositionClass[logoPosition] || "top-3.5 left-3.5"
              } z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-xs border border-white/20`}
            >
              <span className="w-4 h-4 rounded bg-[#590907] text-white text-[9px] font-black flex items-center justify-center">
                D
              </span>
              <span className="text-[10px] font-bold tracking-wider text-white uppercase">
                {brandContext?.companyName || "DESIQO"}
              </span>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className={`relative w-full ${
          expanded ? "h-[440px] max-w-[440px]" : "h-[416px]"
        } rounded-2xl overflow-hidden shadow-md border border-[#E6D5C1] bg-gradient-to-br ${
          slideTheme.bg
        } select-none mx-auto`}
      >
        {uploadedBg && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={uploadedBg}
            alt="Generated visual backdrop"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}

        {/* Decorative Motif Rings & Hanging Lantern */}
        {decorativeMotif !== "Clean Minimal" && (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_84%_76%,rgba(220,126,34,0.42)_0%,rgba(220,126,34,0)_54%)] pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-10 -right-10 w-48 h-48 rounded-full border border-[#E3A02B]/25"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-6 -right-6 w-36 h-36 rounded-full border border-dashed border-[#E3A02B]/30"
            />
            {/* Hanging Lantern (top-right) */}
            <div
              aria-hidden="true"
              className="absolute top-0 right-7 flex flex-col items-center"
            >
              <span className="w-[1.5px] h-7 bg-[#E3A02B]/75" />
              <div className="w-7 h-10 rounded-lg border border-[#F5CA68]/85 bg-gradient-to-b from-[#F5C55B] to-[#C66B1F] shadow-[0_0_20px_rgba(245,197,91,0.55)] flex items-center justify-center">
                <span className="w-3 h-4.5 rounded-full bg-[#FFF4C2]/90" />
              </div>
              <span className="w-1.5 h-1.5 bg-[#E3A02B] rounded-b-sm" />
            </div>
            {/* Glowing Diya (bottom-right) */}
            <div
              aria-hidden="true"
              className="absolute bottom-5 right-8 flex flex-col items-center"
            >
              <span className="w-3.5 h-6 rounded-full bg-gradient-to-t from-[#E57E25] via-[#F7CE5B] to-[#FFFDF0] shadow-[0_0_22px_rgba(247,206,91,0.9)]" />
              <span className="w-14 h-4.5 rounded-b-full bg-gradient-to-b from-[#9E491B] to-[#4A1C07] border-t border-[#E3A02B]/65 -mt-0.5" />
            </div>
          </>
        )}

        {/* Brand Logo Placement */}
        {showBrandLogo && (
          <div
            className={`absolute ${
              logoPositionClass[logoPosition] || "top-4 left-4"
            } z-10 flex items-center gap-2`}
          >
            <span className="w-6 h-6 rounded-md bg-white/10 border border-white/25 text-white text-[11px] font-black flex items-center justify-center shadow-2xs backdrop-blur-xs">
              D
            </span>
            <span
              className="text-[11px] font-bold tracking-wider uppercase"
              style={{ color: slideTheme.text }}
            >
              DESIQO
            </span>
          </div>
        )}

        {/* Center / Left Poster Typography */}
        <div
          className={`relative z-10 h-full flex flex-col justify-center ${
            layoutStyle === "Minimal Split" ? "items-center text-center" : "items-start text-left"
          } px-6 pt-5`}
        >
          <h3
            className="font-serif text-[26px] sm:text-[28px] font-normal leading-[1.15] max-w-[145px]"
            style={{ color: slideTheme.text }}
          >
            {headline || "Diwali Festival Offer"}
          </h3>
          <p
            className="text-xs mt-2.5 max-w-[165px] leading-snug"
            style={{ color: slideTheme.subtext }}
          >
            {subheadline || "Brighten your brand this festive season!"}
          </p>

          {badgeText.trim() && (
            <span
              className="mt-3.5 inline-block px-4 py-1.5 rounded-full text-xs font-bold shadow-sm"
              style={{
                background: isLight
                  ? activeBadgeBg
                  : `linear-gradient(90deg, ${activeBadgeBg} 0%, #F6D893 100%)`,
                color: activeBadgeText,
              }}
            >
              {badgeText}
            </span>
          )}

          <p
            className="text-[10px] mt-2 font-medium opacity-85"
            style={{ color: slideTheme.subtext }}
          >
            on all creative packages
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#DFC9B5] bg-[#FAF4EB] hover:bg-[#F1E4D3] text-[11px] font-bold text-[#4B0807] transition-colors cursor-pointer"
        >
          <ArrowLeft size={13} />
          <span>Back to Studio</span>
        </button>

        {brandContext?.companyName && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#E5D7C4] bg-white text-[11px] text-[#5A534C]">
            <Sparkles size={12} className="text-[#590907]" />
            <span>
              Brand Context:{" "}
              <strong className="text-[#4B0807]">{brandContext.companyName}</strong>
              {brandContext.industry ? ` · ${brandContext.industry}` : ""}
            </span>
          </div>
        )}
      </div>

      {generationAlert && (
        <div
          role="alert"
          data-testid="ai-generation-alert"
          className={`rounded-2xl border px-4 py-3 flex items-start justify-between gap-3 text-xs ${
            generationAlert.kind === "setup"
              ? "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]"
              : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">{generationAlert.message}</p>
              {generationAlert.missingEnvVars && generationAlert.missingEnvVars.length > 0 && (
                <p className="text-[11px] opacity-90">
                  Required backend env vars: {generationAlert.missingEnvVars.join(", ")}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGenerationAlert(null)}
            aria-label="Dismiss AI alert"
            className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* 2-Column Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Column: Brief, Visual Gen, Design & Customize */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4 min-w-0 h-full">
          {/* Card 1: Content Brief */}
          <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 shadow-2xs">
            <button
              type="button"
              onClick={() => setBriefOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
                  <FileText size={15} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#4B0807]">
                    Content Brief
                  </h2>
                  <p className="text-[11px] text-[#7A7269]">
                    Tell us what you want to create.
                  </p>
                </div>
              </div>
              {briefOpen ? (
                <ChevronUp size={15} className="text-[#7A7269]" />
              ) : (
                <ChevronDown size={15} className="text-[#7A7269]" />
              )}
            </button>

            {briefOpen && (
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Social Media Platform
                    </label>
                    <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 focus-within:border-[#590907]">
                      {platform ? (
                        <SocialIconBadge id={platform} size="sm" variant="clean" />
                      ) : (
                        <span className="w-5 h-5 flex items-center justify-center shrink-0 text-[#6B655E]">
                          <Globe size={14} />
                        </span>
                      )}
                      <select
                        value={platform}
                        onChange={(e) =>
                          setPlatform(e.target.value as PlatformId | "")
                        }
                        aria-label="Social Media Platform"
                        className="w-full appearance-none bg-transparent pl-2 pr-6 text-xs text-[#220709] outline-none cursor-pointer"
                      >
                        <option value="">Social Media Platform</option>
                        <option value="instagram">Instagram</option>
                        <option value="facebook">Facebook</option>
                        <option value="linkedin">LinkedIn</option>
                        <option value="twitter">Twitter</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      AI Provider
                    </label>
                    <div className="relative">
                      <select
                        value={selectedProvider}
                        onChange={(e) => setSelectedProvider(e.target.value)}
                        aria-label="AI Provider"
                        className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 pr-8 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                      >
                        <option value="auto">
                          Auto (Configured Provider)
                        </option>
                        {aiProviders.length > 0 ? (
                          aiProviders.map((prov) => (
                            <option key={prov.id} value={prov.id}>
                              {prov.label} {prov.configured ? "(Ready)" : "(Setup Required)"}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="gemini">Google Gemini AI</option>
                            <option value="openai">OpenAI Generation</option>
                          </>
                        )}
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>
                </div>

                {upcomingEvents.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Link Event Calendar Context{" "}
                      <span className="text-[#8E857D] font-normal">(Optional)</span>
                    </label>
                    <div className="relative">
                      <select
                        value={selectedEventId}
                        onChange={(e) => {
                          const evId = e.target.value;
                          setSelectedEventId(evId);
                          const matched = upcomingEvents.find((ev) => ev.id === evId);
                          if (matched) {
                            setPostTitle(matched.title);
                            setHeadline(matched.title);
                            if (matched.description) setVisualPrompt(matched.description);
                          }
                        }}
                        aria-label="Event Calendar Context"
                        className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 pr-8 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                      >
                        <option value="">None (Use topic above)</option>
                        {upcomingEvents.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.title} ({ev.category || "Event"})
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Content Type
                    </label>
                    <div className="relative">
                      <select
                        value={contentType}
                        onChange={(e) => setContentType(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 pr-8 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                      >
                        <option>Poster Creative</option>
                        <option>Carousel Slide</option>
                        <option>Story Visual</option>
                        <option>Product Showcase</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Post Category
                    </label>
                    <div className="relative">
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 pr-8 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                      >
                        <option>Festival / Offer</option>
                        <option>Product Launch</option>
                        <option>Brand Story</option>
                        <option>Announcement</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                    Post Title / Topic <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    type="text"
                    value={postTitle}
                    onChange={(e) => {
                      userEditedTitleRef.current = true;
                      setPostTitle(e.target.value);
                      setHeadline(e.target.value);
                    }}
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Target Audience
                    </label>
                    <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2">
                      <Users size={13} className="text-[#6B655E] shrink-0" />
                      <select
                        value={audience}
                        onChange={(e) => setAudience(e.target.value)}
                        className="w-full appearance-none bg-transparent pl-2 pr-6 text-xs text-[#220709] outline-none cursor-pointer"
                      >
                        <option>Professionals &amp; digital users</option>
                        <option>Gen Z &amp; Millennials</option>
                        <option>Corporate Clients</option>
                        <option>All Customers</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Additional Instructions{" "}
                      <span className="text-[#8E857D] font-normal">
                        (Optional)
                      </span>
                    </label>
                    <input
                      type="text"
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="e.g., Use a festive tone, brand colours..."
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={generatingMode !== null}
                    onClick={handleGeneratePosters}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#590907] hover:bg-[#3B0605] disabled:opacity-65 text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {generatingMode === "full" ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    <span>
                      {generatingMode === "full"
                        ? "Generating Creative..."
                        : "Generate Visual & Copy"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={generatingMode !== null}
                    onClick={handleGenerateCaptionAndTags}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] disabled:opacity-65 text-xs font-bold text-[#4B0807] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {generatingMode === "caption" ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Hash size={13} />
                    )}
                    <span>
                      {generatingMode === "caption"
                        ? "Generating..."
                        : "Generate Caption & Hashtags"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Card 2: Visual Generation */}
          <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 shadow-2xs">
            <button
              type="button"
              onClick={() => setVisualOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
                  <ImageIcon size={15} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#4B0807]">
                    Visual Generation
                  </h2>
                  <p className="text-[11px] text-[#7A7269]">
                    Describe the visual you want to generate with AI.
                  </p>
                </div>
              </div>
              {visualOpen ? (
                <ChevronUp size={15} className="text-[#7A7269]" />
              ) : (
                <ChevronDown size={15} className="text-[#7A7269]" />
              )}
            </button>

            {visualOpen && (
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-7">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-[#4B0807]">
                        Visual Prompt <span className="text-[#B91C1C]">*</span>
                      </label>
                      <span className="text-[10px] text-[#8E857D]">
                        {visualPrompt.length} / 500
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={500}
                      value={visualPrompt}
                      onChange={(e) => setVisualPrompt(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Visual Style
                    </label>
                    <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2">
                      <Star
                        size={12}
                        className="fill-[#D99B26] text-[#D99B26] shrink-0"
                      />
                      <select
                        value={visualStyle}
                        onChange={(e) => setVisualStyle(e.target.value)}
                        className="w-full appearance-none bg-transparent pl-2 pr-6 text-xs text-[#220709] outline-none cursor-pointer truncate"
                      >
                        <option>Editorial (Brand Identity)</option>
                        <option>Minimal Studio</option>
                        <option>Festive Warmth</option>
                        <option>Bold Modern</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={generatingMode !== null}
                    onClick={handleGenerateVisualOnly}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] disabled:opacity-65 text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {generatingMode === "image" ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Star size={12} className="fill-[#FAF4EB]" />
                    )}
                    <span>
                      {generatingMode === "image"
                        ? "Generating Visual..."
                        : "Generate Visual"}
                    </span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadVisual}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] transition-colors cursor-pointer"
                  >
                    <Upload size={13} />
                    <span>Upload Visual</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Card 3: Design & Customize */}
          <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 shadow-2xs">
            <button
              type="button"
              onClick={() => setDesignOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
                  <Layers size={15} />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#4B0807]">
                    Design &amp; Customize
                  </h2>
                  <p className="text-[11px] text-[#7A7269]">
                    Personalize the layout, text, colours and brand elements.
                  </p>
                </div>
              </div>
              {designOpen ? (
                <ChevronUp size={15} className="text-[#7A7269]" />
              ) : (
                <ChevronDown size={15} className="text-[#7A7269]" />
              )}
            </button>

            {designOpen && (
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Layout Style
                    </label>
                    <div className="relative">
                      <select
                        value={layoutStyle}
                        onChange={(e) => setLayoutStyle(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 pr-8 text-xs text-[#220709] outline-none cursor-pointer"
                      >
                        <option>Promotional</option>
                        <option>Editorial</option>
                        <option>Minimal Split</option>
                        <option>Festive Hero</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Decorative Motif
                    </label>
                    <div className="relative">
                      <select
                        value={decorativeMotif}
                        onChange={(e) => setDecorativeMotif(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 pr-8 text-xs text-[#220709] outline-none cursor-pointer"
                      >
                        <option>Diya / Festive</option>
                        <option>Warm Lanterns</option>
                        <option>Geometric Gold</option>
                        <option>Clean Minimal</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-[#4B0807]">
                        Brand Logo
                      </label>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={showBrandLogo}
                        aria-label="Toggle brand logo"
                        onClick={() => setShowBrandLogo((prev) => !prev)}
                        className={`w-8 h-4 rounded-full p-0.5 transition-colors cursor-pointer ${
                          showBrandLogo ? "bg-[#590907]" : "bg-[#D5C6B4]"
                        }`}
                      >
                        <span
                          className={`block w-3 h-3 rounded-full bg-white transition-transform ${
                            showBrandLogo ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                    <div className="relative">
                      <select
                        value={logoPosition}
                        onChange={(e) => setLogoPosition(e.target.value)}
                        disabled={!showBrandLogo}
                        className="w-full appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 pr-8 text-xs text-[#220709] outline-none cursor-pointer disabled:opacity-50"
                      >
                        <option>Bottom Left</option>
                        <option>Top Left</option>
                        <option>Top Right</option>
                        <option>Bottom Right</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Headline <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      type="text"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Subheadline
                    </label>
                    <input
                      type="text"
                      value={subheadline}
                      onChange={(e) => setSubheadline(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      Badge Text
                    </label>
                    <input
                      type="text"
                      value={badgeText}
                      onChange={(e) => setBadgeText(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1">
                      CTA Button Text
                    </label>
                    <input
                      type="text"
                      value={ctaText}
                      onChange={(e) => setCtaText(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B0807] mb-1.5">
                      Colour Theme
                    </label>
                    <div className="flex items-center gap-2 py-1">
                      {themeColors.map((clr, idx) => (
                        <button
                          key={`${clr}-${idx}`}
                          type="button"
                          onClick={() =>
                            setThemeColors(
                              COLOUR_PRESETS[idx % COLOUR_PRESETS.length]
                            )
                          }
                          aria-label={`Apply colour preset ${idx + 1}`}
                          className="w-6 h-6 rounded-full border border-[#DFD2C1] shadow-2xs cursor-pointer"
                          style={{ backgroundColor: clr }}
                        />
                      ))}
                      <label
                        title="Customize accent colour"
                        className="relative w-6 h-6 rounded-lg border border-[#DFD2C1] bg-white hover:bg-[#FAF1E4] flex items-center justify-center text-[#6B5A4E] cursor-pointer overflow-hidden"
                      >
                        <input
                          type="color"
                          value={accentThemeColor}
                          onChange={(e) =>
                            setThemeColors([
                              themeColors[0],
                              e.target.value.toUpperCase(),
                              themeColors[2],
                            ])
                          }
                          aria-label="Custom theme accent colour"
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                        <Pencil size={11} className="pointer-events-none" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Live Preview, Caption, Hashtags & Publish Controls */}
        <section className="lg:col-span-5 bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-4 min-w-0 h-full">
          <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
                <Eye size={15} />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#4B0807]">
                  Live Preview
                </h2>
                <p className="text-[11px] text-[#7A7269]">
                  See how your post looks in real time.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {uploadedBg && (
                <button
                  type="button"
                  onClick={() => setShowOverlayOnAiImage((p) => !p)}
                  className="px-2.5 py-1 rounded-lg border border-[#DFD2C1] bg-white hover:bg-[#FAF1E4] text-[10px] font-bold text-[#4B0807] cursor-pointer"
                >
                  {showOverlayOnAiImage ? "Pure AI Visual" : "Add Brand Overlay"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setFullscreenOpen(true)}
                aria-label="Expand preview"
                className="w-7 h-7 rounded-lg border border-[#DFD2C1] bg-white hover:bg-[#FAF1E4] text-[#6B5A4E] flex items-center justify-center cursor-pointer"
              >
                <Maximize2 size={13} />
              </button>
            </div>
          </div>

          {/* Interactive 4-Slide Poster Carousel */}
          <div className="relative">
            {renderPosterCanvas(false)}

            <button
              type="button"
              onClick={() =>
                setActiveSlide(
                  (prev) => (prev - 1 + SLIDE_THEMES.length) % SLIDE_THEMES.length
                )
              }
              aria-label="Previous preview variation"
              className="absolute left-1 sm:-left-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white border border-[#DFD2C1] text-[#4B0807] shadow-sm hover:bg-[#FAF1E4] flex items-center justify-center cursor-pointer z-20"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveSlide((prev) => (prev + 1) % SLIDE_THEMES.length)
              }
              aria-label="Next preview variation"
              className="absolute right-1 sm:-right-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white border border-[#DFD2C1] text-[#4B0807] shadow-sm hover:bg-[#FAF1E4] flex items-center justify-center cursor-pointer z-20"
            >
              <ChevronRight size={14} />
            </button>

            <div className="flex items-center justify-center gap-1.5 mt-3">
              {SLIDE_THEMES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Preview slide ${idx + 1}`}
                  className={`w-1.5 h-1.5 rounded-full transition-colors cursor-pointer ${
                    activeSlide === idx ? "bg-[#590907]" : "bg-[#D8C9B8]"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Caption Editor */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#4B0807]">Caption</label>
              <button
                type="button"
                disabled={generatingMode !== null}
                onClick={handleGenerateCaptionAndTags}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#B78B82] bg-white hover:bg-[#FAF1E4] disabled:opacity-65 text-[11px] font-semibold text-[#4B0807] cursor-pointer disabled:cursor-not-allowed"
              >
                {generatingMode === "caption" ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <Sparkles size={11} />
                )}
                <span>
                  {generatingMode === "caption" ? "Generating..." : "Regenerate"}
                </span>
              </button>
            </div>
            <div className="relative rounded-xl border border-[#DFD2C1] bg-white p-3.5">
              <textarea
                rows={4}
                maxLength={2200}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full resize-none bg-transparent text-xs text-[#3E3530] leading-relaxed outline-none"
              />
              {hashtags.length > 0 && (
                <p className="text-xs font-bold text-[#590907] leading-snug mt-1">
                  {hashtags.join(" ")}
                </p>
              )}
              <p className="text-right text-[10px] text-[#8E857D] mt-1">
                {caption.length} / 2,200
              </p>
            </div>
          </div>

          {/* Hashtags */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#4B0807]">Hashtags</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {hashtags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFE4D6] text-[#4B0807] text-[11px] font-medium"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setHashtags((prev) => prev.filter((t) => t !== tag))
                    }
                    aria-label={`Remove ${tag}`}
                    className="text-[#7A7269] hover:text-[#4B0807] cursor-pointer"
                  >
                    <X size={10} />
                  </button>
                </span>
              ))}

              {addingTag ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddHashtag();
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={newTagText}
                    onChange={(e) => setNewTagText(e.target.value)}
                    placeholder="#Tag"
                    autoFocus
                    onBlur={handleAddHashtag}
                    className="w-24 px-2 py-0.5 rounded-lg border border-[#590907]/40 bg-white text-[11px] outline-none"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingTag(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DFD2C1] bg-white hover:bg-[#FAF1E4] text-[11px] font-semibold text-[#4B0807] cursor-pointer"
                >
                  <Plus size={11} />
                  <span>Add</span>
                </button>
              )}
            </div>
          </div>
          </div>

          {/* Approval Banner & Footer Action Buttons */}
          <div className="pt-3.5 border-t border-[#EFE4D6] space-y-2.5">
            {workflowState === "submitted" && (
              <div className="px-3 py-1.5 rounded-xl bg-[#E4F4E7] border border-[#CFEAD4] text-[11px] font-semibold text-[#15803D] flex items-center justify-between gap-2">
                <span>
                  Approved &amp; ready to publish (
                  {connectedAccounts.length > 0
                    ? connectedAccounts.map((c) => c.name).join(", ")
                    : resolvedPlatform}
                  )
                </span>
              </div>
            )}

            {lastUsageMeta && (
              <div className="rounded-xl border border-[#EEE2D2] bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6B655E]">
                <span>
                  Provider:{" "}
                  <strong className="text-[#4B0807] uppercase">
                    {lastUsageMeta.provider}
                  </strong>
                  {lastUsageMeta.modelName ? ` (${lastUsageMeta.modelName})` : ""}
                </span>
                <span>
                  {lastUsageMeta.totalTokens} tokens · $
                  {lastUsageMeta.estimatedCostUsd.toFixed(4)} ·{" "}
                  {lastUsageMeta.latencyMs}ms
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextDraftId = currentDraftId || `draft-${Date.now()}`;
                  setCurrentDraftId(nextDraftId);
                  onSaveDraft({
                    id: nextDraftId,
                    title: postTitle.trim() || "Untitled Studio Draft",
                    platform: resolvedPlatform,
                    caption: fullCaption,
                    image: uploadedBg || "",
                    storageKey,
                    aiGenerationId,
                    hashtags,
                  });
                  onShowToast("Saved post to My Drafts.");
                }}
                className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E2D3BE] bg-[#F5ECE2] hover:bg-[#EDE0D1] text-xs font-bold text-[#4B0807] whitespace-nowrap transition-colors cursor-pointer"
              >
                <FileText size={13} />
                <span>Save Draft</span>
              </button>

              <button
                type="button"
                disabled={generatingMode !== null}
                onClick={handleRegenerateCreative}
                className="flex-1 min-w-[104px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] disabled:opacity-65 text-xs font-bold text-[#4B0807] whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {generatingMode === "full" ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <RefreshCw size={13} />
                )}
                <span>
                  {generatingMode === "full" ? "Regenerating..." : "Regenerate"}
                </span>
              </button>

              {workflowState === "submitted" ? (
                <button
                  key="publish-action-btn"
                  type="button"
                  onClick={handlePublishConnected}
                  className="flex-[1.4] min-w-[148px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-transparent bg-[#590907] hover:bg-[#3B0605] text-xs font-bold text-[#FAF4EB] whitespace-nowrap cursor-pointer shadow-xs transition-colors"
                >
                  <Send size={13} />
                  <span>Publish</span>
                </button>
              ) : (
                <button
                  key="submit-approval-btn"
                  type="button"
                  onClick={handleSubmitApproval}
                  className="flex-[1.4] min-w-[148px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-transparent bg-[#590907] hover:bg-[#3B0605] text-xs font-bold text-[#FAF4EB] whitespace-nowrap shadow-xs transition-colors cursor-pointer"
                >
                  <ShieldCheck size={13} />
                  <span>Submit for Approval</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Expand Live Preview Lightbox */}
      {fullscreenOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFullscreenOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#4B0807]">
                Full Creative Preview
              </h3>
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="Close fullscreen preview"
                className="p-1 rounded-lg text-[#6B655E] hover:bg-[#EFE4D6] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            {renderPosterCanvas(true)}
          </div>
        </div>
      )}
    </div>
  );
}
