"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Gift,
  Image as ImageIcon,
  Megaphone,
  MoreVertical,
  Pencil,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  AiPostCreatorView,
  CreatorInitialValues,
} from "./AiPostCreatorView";
import { fastapiFetch } from "@/lib/api/fastapi";
import { PlatformId, SocialIconBadge } from "./SocialIconBadge";
import { DashboardSectionId, PostItem, SocialChannelItem } from "./dashboardData";

interface AiContentStudioSectionProps {
  channels: SocialChannelItem[];
  posts?: PostItem[];
  onCreatePost: (post: PostItem) => void;
  onDeletePost?: (postId: string) => void;
  onUpdatePostStatus: (postId: string, nextStatus: PostItem["status"]) => void;
  onPublishPost?: (postId: string) => Promise<void> | void;
  onNavigate: (section: DashboardSectionId) => void;
  onShowToast: (msg: string) => void;
  initialCreatorValues?: CreatorInitialValues | null;
  onClearExternalCreator?: () => void;
}

interface QuickCreationCard {
  id: string;
  title: string;
  description: string;
  cta: string;
  iconBg: string;
  defaultPlatform: PlatformId;
  defaultTopic: string;
  icon: React.ReactNode;
}

interface RecentCreationItem {
  id: string;
  title: string;
  platform: PlatformId;
  platformLabel: string;
  status: "Published" | "Approved" | "Draft";
  statusStyle: string;
  posterType: "diwali" | "product" | "festival";
  imageUrl?: string | null;
  storageKey?: string | null;
  aiGenerationId?: string | null;
  caption?: string;
  hashtags?: string[];
}

interface DraftStudioItem {
  id: string;
  title: string;
  platform: PlatformId;
  platformLabel: string;
  lastEdited: string;
  caption: string;
  image?: string;
  storageKey?: string | null;
  aiGenerationId?: string | null;
  hashtags?: string[];
  thumbVariant: "restaurant" | "getaway";
}

const QUICK_CREATION_CARDS: QuickCreationCard[] = [
  {
    id: "social-post",
    title: "Social Media Post",
    description: "Create engaging and branded posts for your social channels.",
    cta: "Create Post",
    iconBg: "bg-[#FEE4D1] text-[#C25E28]",
    defaultPlatform: "instagram",
    defaultTopic: "Daily Brand Story Post",
    icon: <ImageIcon size={17} />,
  },
  {
    id: "festival-campaign",
    title: "Festival Campaign",
    description: "Design festival and seasonal creatives for special occasions.",
    cta: "Create Campaign",
    iconBg: "bg-[#FDE9C9] text-[#B7711A]",
    defaultPlatform: "facebook",
    defaultTopic: "Festive Celebration Offer",
    icon: <Gift size={17} />,
  },
  {
    id: "product-promotion",
    title: "Product Promotion",
    description: "Create product advertisements and promotional content.",
    cta: "Create Promotion",
    iconBg: "bg-[#E2EBDD] text-[#2F6F4E]",
    defaultPlatform: "linkedin",
    defaultTopic: "New Product Showcase",
    icon: <Megaphone size={17} />,
  },
  {
    id: "brand-announcement",
    title: "Brand Announcement",
    description: "Design company updates, launches and important announcements.",
    cta: "Create Announcement",
    iconBg: "bg-[#EAE0F6] text-[#6B3FA0]",
    defaultPlatform: "twitter",
    defaultTopic: "Studio Milestone Announcement",
    icon: <Volume2 size={17} />,
  },
];

function DraftThumbnail({
  imageUrl,
  variant,
}: {
  imageUrl?: string;
  variant: DraftStudioItem["thumbVariant"];
}) {
  if (imageUrl) {
    return (
      <div className="w-11 h-11 rounded-xl border border-[#DFD2C1] overflow-hidden bg-[#FAF1E4] shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="" className="w-full h-full object-cover" />
      </div>
    );
  }
  if (variant === "restaurant") {
    return (
      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#2B241E] to-[#120D0A] border border-[#DFD2C1] flex items-center justify-center shrink-0">
        <span className="w-6 h-6 rounded-full border-2 border-[#E3B778]/70 bg-[#5C3A21] flex items-center justify-center">
          <span className="w-2.5 h-2.5 rounded-full bg-[#F3D7A4]" />
        </span>
      </div>
    );
  }

  return (
    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#70462B] to-[#3B1E12] border border-[#DFD2C1] flex items-center justify-center shrink-0">
      <div className="w-7 h-7 rounded-md bg-gradient-to-b from-[#F5C58A] via-[#D9824A] to-[#4A251B] border border-white/60 flex items-end justify-center overflow-hidden p-0.5">
        <span className="w-full h-2.5 rounded-t-sm bg-[#2D140E]/80" />
      </div>
    </div>
  );
}

/**
 * Renders the AI Content Studio workspace with hero banner, quick creation cards,
 * recent creations, drafts, and an interactive composer modal.
 */
export function AiContentStudioSection({
  channels,
  posts = [],
  onCreatePost,
  onDeletePost,
  onUpdatePostStatus,
  onPublishPost,
  onNavigate,
  onShowToast,
  initialCreatorValues,
  onClearExternalCreator,
}: AiContentStudioSectionProps) {
  const [recentGenerations, setRecentGenerations] = useState<
    Array<{
      id: string;
      title: string;
      platform: PlatformId;
      status: string;
      imageUrl?: string | null;
      storageKey?: string | null;
      caption?: string;
      hashtags?: string[];
    }>
  >([]);
  const [creatorValues, setCreatorValues] =
    useState<CreatorInitialValues | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const studioRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fastapiFetch("/ai/generations")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            generations?: Array<{
              id: string;
              title: string;
              platform: PlatformId;
              status: string;
              imageUrl?: string | null;
              storageKey?: string | null;
              caption?: string;
              hashtags?: string[];
            }>;
          } | null
        ) => {
          if (!active || !Array.isArray(data?.generations)) return;
          setRecentGenerations(
            data.generations.filter((g) => g.status !== "failed")
          );
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (studioRef.current && !studioRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const openCreatorWithValues = (values: CreatorInitialValues) => {
    setCreatorValues(values);
  };

  const handleSaveStudioDraft = (draft: {
    id?: string;
    title: string;
    platform: PlatformId;
    caption: string;
    image?: string;
    storageKey?: string | null;
    aiGenerationId?: string | null;
    hashtags?: string[];
  }) => {
    const id = draft.id || `draft-${Date.now()}`;
    onCreatePost({
      id,
      title: draft.title,
      caption: draft.caption,
      platform: draft.platform,
      status: "draft",
      scheduledFor: "Unscheduled",
      image: draft.image || "",
      storageKey: draft.storageKey || null,
      aiGenerationId: draft.aiGenerationId || null,
      hashtags: draft.hashtags || [],
      tag: "Studio Draft",
    });
  };

  const labelMap: Record<PlatformId, string> = {
    instagram: "Instagram",
    facebook: "Facebook",
    linkedin: "LinkedIn",
    twitter: "Twitter",
  };

  const liveDrafts = useMemo<DraftStudioItem[]>(() => {
    return posts
      .filter((p) => p.status === "draft")
      .map((p) => ({
        id: p.id,
        title: p.title,
        platform: p.platform,
        platformLabel: labelMap[p.platform] || "Instagram",
        lastEdited: p.updatedAt || p.createdAt || "Recently",
        caption: p.caption || "Saved draft in AI Content Studio.",
        image: p.image || undefined,
        storageKey: p.storageKey || null,
        aiGenerationId: p.aiGenerationId || null,
        hashtags: p.hashtags || [],
        thumbVariant: p.platform === "facebook" ? "getaway" : "restaurant",
      }));
  }, [posts]);

  const liveRecentCreations = useMemo<RecentCreationItem[]>(() => {
    const postItems: RecentCreationItem[] = posts
      .filter((p) => p.status !== "draft")
      .slice(0, 3)
      .map((p) => {
        const statusLabel: RecentCreationItem["status"] =
          p.status === "published"
            ? "Published"
            : p.status === "approved" || p.status === "scheduled"
              ? "Approved"
              : "Draft";
        return {
          id: p.id,
          title: p.title,
          platform: p.platform,
          platformLabel: labelMap[p.platform] || "Instagram",
          status: statusLabel,
          statusStyle:
            statusLabel === "Published"
              ? "bg-[#E4F4E7] text-[#15803D]"
              : statusLabel === "Approved"
                ? "bg-[#FEF3C7] text-[#B45309]"
                : "bg-[#F3ECE3] text-[#6B655E]",
          posterType:
            p.platform === "linkedin"
              ? "product"
              : p.platform === "facebook"
                ? "festival"
                : "diwali",
          imageUrl: p.image || null,
          storageKey: p.storageKey || null,
          aiGenerationId: p.aiGenerationId || null,
          caption: p.caption,
          hashtags: p.hashtags,
        };
      });
    if (postItems.length > 0) return postItems;
    return recentGenerations.slice(0, 3).map((g) => ({
      id: g.id,
      title: g.title || "AI Studio Visual",
      platform: (g.platform || "instagram") as PlatformId,
      platformLabel: labelMap[(g.platform || "instagram") as PlatformId] || "Instagram",
      status: "Draft",
      statusStyle: "bg-[#F3ECE3] text-[#6B655E]",
      posterType: "diwali",
      imageUrl: g.imageUrl || null,
      storageKey: g.storageKey || null,
      aiGenerationId: g.id,
      caption: g.caption,
      hashtags: g.hashtags,
    }));
  }, [posts, recentGenerations]);

  const activeCreatorValues = creatorValues ?? initialCreatorValues ?? null;

  if (activeCreatorValues) {
    return (
      <AiPostCreatorView
        initialValues={activeCreatorValues}
        channels={channels}
        onBack={() => {
          setCreatorValues(null);
          onClearExternalCreator?.();
        }}
        onSaveDraft={handleSaveStudioDraft}
        onCreatePost={onCreatePost}
        onUpdatePostStatus={onUpdatePostStatus}
        onPublishPost={onPublishPost}
        onNavigate={onNavigate}
        onShowToast={onShowToast}
      />
    );
  }

  return (
    <div ref={studioRef} className="space-y-5">
      {/* Top Hero Banner */}
      <section className="rounded-2xl border border-[#EFE0CE] bg-gradient-to-r from-[#F9EBDE] via-[#F7E2CD] to-[#F3D6B3] px-4 py-4 sm:px-8 sm:py-6 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-[0_2px_12px_rgba(89,9,7,0.03)] overflow-hidden">
        <div className="max-w-[440px] min-w-0">
          <h1 className="text-2xl sm:text-[26px] font-black text-[#4B0807] tracking-tight leading-tight">
            Bring Your Brand to Life with AI
          </h1>
          <p className="text-xs sm:text-[13px] text-[#6B5A4E] mt-2 leading-relaxed">
            Generate engaging social media creatives, promotional posters and
            captions that match your brand identity.
          </p>
          <button
            type="button"
            onClick={() => openCreatorWithValues({})}
            className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Sparkles size={14} />
            <span>Create New Post</span>
          </button>
        </div>

        <div className="relative w-52 sm:w-[290px] h-[136px] sm:h-[178px] shrink-0 self-center md:self-auto max-w-full">
          <Image
            src="/images/dashboard/ai-studio-hero-v2.png"
            alt="DesiQo AI Content Studio Assistant"
            fill
            sizes="(max-width: 640px) 256px, 300px"
            priority
            unoptimized
            className="object-contain drop-shadow-sm"
          />
        </div>
      </section>

      {/* Quick Creation Cards */}
      <section>
        <div>
          <h2 className="text-sm sm:text-base font-black text-[#4B0807]">
            Quick Creation
          </h2>
          <p className="text-xs text-[#6B655E] mt-0.5">
            Choose a content type to get started instantly.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-3.5">
          {QUICK_CREATION_CARDS.map((card) => (
            <div
              key={card.id}
              className="bg-[#FFF9F3] border border-[#EADBCC] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-2xs"
            >
              <div>
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.iconBg}`}
                >
                  {card.icon}
                </div>
                <h3 className="text-sm font-bold text-[#4B0807] mt-3.5">
                  {card.title}
                </h3>
                <p className="text-xs text-[#6B655E] mt-1 leading-relaxed">
                  {card.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  openCreatorWithValues({
                    contentType: card.title,
                    platform: card.defaultPlatform,
                    title: card.defaultTopic,
                    headline: card.defaultTopic,
                    description: card.description,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#590907] transition-colors self-start cursor-pointer"
              >
                <span>{card.cta}</span>
                <ArrowRight size={12} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Creations + My Drafts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Recent Creations */}
        <section className="lg:col-span-7 bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 shadow-2xs flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#4B0807]">
                Recent Creations
              </h2>
              <p className="text-xs text-[#6B655E] mt-0.5">
                Your recently generated and published content.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("my-posts")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#590907] hover:underline whitespace-nowrap cursor-pointer shrink-0"
            >
              <span>View All</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-3 mt-4 flex-1">
            {liveRecentCreations.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-[#DFC9B5] bg-white/70 p-6 text-center flex flex-col items-center justify-center">
                <p className="text-xs font-bold text-[#4B0807]">
                  No recent creations yet
                </p>
                <p className="text-[11px] text-[#7A7269] mt-1">
                  Pick a quick workflow card above to generate your first post.
                </p>
              </div>
            ) : (
              liveRecentCreations.map((item) => (
              <div
                key={item.id}
                className="relative bg-white border border-[#EEE2D2] rounded-2xl p-2.5 flex flex-col justify-between shadow-2xs"
              >
                <div
                  onClick={() =>
                    openCreatorWithValues({
                      platform: item.platform,
                      title: item.title,
                      headline: item.title,
                      caption: item.caption,
                      imageUrl: item.imageUrl,
                      storageKey: item.storageKey,
                      aiGenerationId: item.aiGenerationId,
                      hashtags: item.hashtags,
                    })
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openCreatorWithValues({
                        platform: item.platform,
                        title: item.title,
                        headline: item.title,
                        caption: item.caption,
                        imageUrl: item.imageUrl,
                        storageKey: item.storageKey,
                        aiGenerationId: item.aiGenerationId,
                        hashtags: item.hashtags,
                      });
                    }
                  }}
                  className="cursor-pointer"
                >
                  {item.imageUrl ? (
                    <div className="relative h-28 w-full rounded-xl overflow-hidden border border-[#EEE2D2] bg-[#FAF1E4]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-28 w-full rounded-xl bg-gradient-to-br from-[#F9EBDE] to-[#EBD6BC] border border-[#E2D3BE] flex flex-col items-center justify-center text-[#590907] gap-1.5">
                      <Sparkles size={18} />
                      <span className="text-[10px] font-bold px-2 text-center truncate max-w-full">
                        {item.title}
                      </span>
                    </div>
                  )}
                  <h3 className="text-xs font-bold text-[#4B0807] mt-2.5 truncate">
                    {item.title}
                  </h3>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <SocialIconBadge id={item.platform} size="sm" variant="clean" />
                    <span className="text-[10px] text-[#6B655E] truncate">
                      {item.platformLabel}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 ${item.statusStyle}`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      aria-label={`Actions for ${item.title}`}
                      className="p-1.5 rounded text-[#8E857D] hover:text-[#4B0807] cursor-pointer"
                    >
                      <MoreVertical size={13} />
                    </button>

                    {openMenuId === item.id && (
                      <div className="absolute right-0 bottom-full mb-1 z-20 w-36 rounded-xl border border-[#E2D3BE] bg-[#FAF4EB] shadow-md py-1 text-[11px] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            openCreatorWithValues({
                              platform: item.platform,
                              title: item.title,
                              headline: item.title,
                              caption: item.caption,
                              imageUrl: item.imageUrl,
                              storageKey: item.storageKey,
                              aiGenerationId: item.aiGenerationId,
                              hashtags: item.hashtags,
                            });
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#EFE4D6] text-[#4B0807] font-semibold cursor-pointer"
                        >
                          Remix in Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onNavigate("my-posts");
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-[#EFE4D6] text-[#4B0807] cursor-pointer"
                        >
                          View in My Posts
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
            )}
          </div>
        </section>

        {/* My Drafts */}
        <section className="lg:col-span-5 bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl p-5 shadow-2xs flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#4B0807]">
                My Drafts ({liveDrafts.length})
              </h2>
              <p className="text-xs text-[#6B655E] mt-0.5">
                Continue working on your unfinished posts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("my-posts")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#590907] hover:underline whitespace-nowrap cursor-pointer shrink-0"
            >
              <span>View All</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="space-y-3 mt-4 flex-1 flex flex-col justify-center">
            {liveDrafts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DFC9B5] bg-white/70 p-5 text-center text-xs text-[#7A7269]">
                No saved drafts yet. Click &ldquo;Save Draft&rdquo; in AI Studio to store one here.
              </div>
            ) : (
              liveDrafts.map((draft) => (
              <div
                key={draft.id}
                className="bg-white border border-[#EEE2D2] rounded-2xl p-3 flex flex-wrap sm:flex-nowrap lg:flex-wrap xl:flex-nowrap items-center justify-between gap-3 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <DraftThumbnail
                    imageUrl={draft.image}
                    variant={draft.thumbVariant}
                  />
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-[#4B0807] truncate">
                      {draft.title}
                    </h3>
                    <div className="flex items-start gap-1.5 text-[11px] text-[#7A7269] mt-0.5 leading-snug">
                      <span className="pt-0.5 shrink-0">
                        <SocialIconBadge
                          id={draft.platform}
                          size="sm"
                          variant="clean"
                        />
                      </span>
                      <span>
                        {draft.platformLabel} • Last edited: {draft.lastEdited}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openCreatorWithValues({
                        draftId: draft.id,
                        platform: draft.platform,
                        title: draft.title,
                        headline: draft.title,
                        caption: draft.caption,
                        imageUrl: draft.image,
                        storageKey: draft.storageKey,
                        aiGenerationId: draft.aiGenerationId,
                        hashtags: draft.hashtags,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFC9B5] bg-[#FCF8F5] hover:bg-[#FAF1E4] text-[11px] font-bold text-[#590907] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Pencil size={12} />
                    <span>Continue Editing</span>
                  </button>
                  {onDeletePost && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePost(draft.id);
                        onShowToast(`Deleted draft "${draft.title}".`);
                      }}
                      aria-label={`Delete draft ${draft.title}`}
                      className="p-1.5 rounded-xl border border-[#F3D5D5] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
