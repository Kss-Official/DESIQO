"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  MoreHorizontal,
  Palette,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CreatorInitialValues } from "./AiPostCreatorView";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  DashboardSectionId,
  GeneratedImageItem,
  OnboardingProfileData,
} from "./dashboardData";

interface MediaLibrarySectionProps {
  extraGeneratedImages?: GeneratedImageItem[];
  profile?: OnboardingProfileData;
  onNavigate: (section: DashboardSectionId) => void;
  onOpenCreator: (initial?: CreatorInitialValues) => void;
  onShowToast: (msg: string) => void;
}

type LibraryTab =
  | "all"
  | "brand"
  | "campaigns"
  | "templates"
  | "archived";

type AssetType = "Campaign Creative" | "Brand Asset" | "Template";
type AssetStatus = "Approved" | "In Use" | "Draft" | "Archived";
type SortOption = "newest" | "oldest" | "name";
type ArtworkVariant =
  | "diwali"
  | "holi"
  | "newyear"
  | "republic"
  | "logo"
  | "palette"
  | "template"
  | "product"
  | "photo";

interface MediaAssetItem {
  id: string;
  title: string;
  assetType: AssetType;
  metaLabel: string;
  eventTag: string;
  status: AssetStatus;
  variant: ArtworkVariant;
  image?: string;
  storageKey?: string;
  mimeType?: string;
  folder?: string;
  createdAtOrder: number;
}

const PAGE_SIZE = 8;

const INITIAL_MEDIA_ASSETS: MediaAssetItem[] = [
  {
    id: "m-1",
    title: "Diwali Festival Poster",
    assetType: "Campaign Creative",
    metaLabel: "Event: Diwali",
    eventTag: "Diwali",
    status: "Approved",
    variant: "diwali",
    createdAtOrder: 24,
  },
  {
    id: "m-2",
    title: "Holi Color Campaign",
    assetType: "Campaign Creative",
    metaLabel: "Event: Holi",
    eventTag: "Holi",
    status: "In Use",
    variant: "holi",
    createdAtOrder: 23,
  },
  {
    id: "m-3",
    title: "New Year Campaign",
    assetType: "Campaign Creative",
    metaLabel: "Event: New Year",
    eventTag: "New Year",
    status: "Approved",
    variant: "newyear",
    createdAtOrder: 22,
  },
  {
    id: "m-4",
    title: "Republic Day Creative",
    assetType: "Campaign Creative",
    metaLabel: "Event: Republic Day",
    eventTag: "Republic Day",
    status: "Draft",
    variant: "republic",
    createdAtOrder: 21,
  },
  {
    id: "m-5",
    title: "DESIQO Logo (Primary)",
    assetType: "Brand Asset",
    metaLabel: "Logo",
    eventTag: "Logo",
    status: "Approved",
    variant: "logo",
    createdAtOrder: 20,
  },
  {
    id: "m-6",
    title: "Brand Color Palette",
    assetType: "Brand Asset",
    metaLabel: "Brand Guidelines",
    eventTag: "Brand Guidelines",
    status: "Approved",
    variant: "palette",
    createdAtOrder: 19,
  },
  {
    id: "m-7",
    title: "Festival Poster Template",
    assetType: "Template",
    metaLabel: "Reusable Template",
    eventTag: "Reusable Template",
    status: "In Use",
    variant: "template",
    createdAtOrder: 18,
  },
  {
    id: "m-8",
    title: "Product Launch Creative",
    assetType: "Campaign Creative",
    metaLabel: "Event: Product Launch",
    eventTag: "Product Launch",
    status: "Approved",
    variant: "product",
    createdAtOrder: 17,
  },
  {
    id: "m-9",
    title: "Earbuds Studio Showcase",
    assetType: "Campaign Creative",
    metaLabel: "Event: Product Launch",
    eventTag: "Product Launch",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/post-thumb-earbuds.jpg",
    createdAtOrder: 16,
  },
  {
    id: "m-10",
    title: "Festive Gift Box Hero",
    assetType: "Campaign Creative",
    metaLabel: "Event: Diwali",
    eventTag: "Diwali",
    status: "In Use",
    variant: "photo",
    image: "/images/dashboard/post-thumb-giftbox.jpg",
    createdAtOrder: 15,
  },
  {
    id: "m-11",
    title: "Botanical Serum Flatlay",
    assetType: "Brand Asset",
    metaLabel: "Product Shoot",
    eventTag: "Product Launch",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/asset-product-shoot.jpg",
    createdAtOrder: 14,
  },
  {
    id: "m-12",
    title: "Holi Community Celebration",
    assetType: "Campaign Creative",
    metaLabel: "Event: Holi",
    eventTag: "Holi",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/opp-holi-festival.jpg",
    createdAtOrder: 13,
  },
  {
    id: "m-13",
    title: "Valentine Heart Backdrop",
    assetType: "Campaign Creative",
    metaLabel: "Event: Valentine's Day",
    eventTag: "Festival",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/opp-valentines-day.jpg",
    createdAtOrder: 12,
  },
  {
    id: "m-14",
    title: "Republic Emblem Visual",
    assetType: "Brand Asset",
    metaLabel: "Event: Republic Day",
    eventTag: "Republic Day",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/opp-republic-day.jpg",
    createdAtOrder: 11,
  },
  {
    id: "m-15",
    title: "Minimal Carousel Template",
    assetType: "Template",
    metaLabel: "Reusable Template",
    eventTag: "Reusable Template",
    status: "Approved",
    variant: "template",
    createdAtOrder: 10,
  },
  {
    id: "m-16",
    title: "Diwali Craft Brass Kit",
    assetType: "Campaign Creative",
    metaLabel: "Event: Diwali",
    eventTag: "Diwali",
    status: "In Use",
    variant: "photo",
    image: "/images/dashboard/asset-diwali-creative.jpg",
    createdAtOrder: 9,
  },
  {
    id: "m-17",
    title: "New Year Fireworks Skyline",
    assetType: "Campaign Creative",
    metaLabel: "Event: New Year",
    eventTag: "New Year",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/opp-new-year.jpg",
    createdAtOrder: 8,
  },
  {
    id: "m-18",
    title: "Organic Festival Kit",
    assetType: "Campaign Creative",
    metaLabel: "Event: Holi",
    eventTag: "Holi",
    status: "Draft",
    variant: "photo",
    image: "/images/dashboard/asset-festival-kit.jpg",
    createdAtOrder: 7,
  },
  {
    id: "m-19",
    title: "Autumn Collection Banner",
    assetType: "Campaign Creative",
    metaLabel: "Event: Product Launch",
    eventTag: "Product Launch",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/generated-new-collection.jpg",
    createdAtOrder: 6,
  },
  {
    id: "m-20",
    title: "Brand Story Editorial Visual",
    assetType: "Brand Asset",
    metaLabel: "Brand Guidelines",
    eventTag: "Brand Guidelines",
    status: "Approved",
    variant: "photo",
    image: "/images/dashboard/generated-brand-story.jpg",
    createdAtOrder: 5,
  },
  {
    id: "m-21",
    title: "Diwali Bokeh Archive",
    assetType: "Campaign Creative",
    metaLabel: "Event: Diwali",
    eventTag: "Diwali",
    status: "Archived",
    variant: "photo",
    image: "/images/dashboard/generated-diwali.jpg",
    createdAtOrder: 4,
  },
  {
    id: "m-22",
    title: "Gulal Pigment Flatlay",
    assetType: "Template",
    metaLabel: "Reusable Template",
    eventTag: "Reusable Template",
    status: "Archived",
    variant: "photo",
    image: "/images/dashboard/generated-holi.jpg",
    createdAtOrder: 3,
  },
  {
    id: "m-23",
    title: "Secondary Color Guide",
    assetType: "Brand Asset",
    metaLabel: "Brand Guidelines",
    eventTag: "Brand Guidelines",
    status: "Approved",
    variant: "palette",
    createdAtOrder: 2,
  },
  {
    id: "m-24",
    title: "Studio Crest Emblem",
    assetType: "Brand Asset",
    metaLabel: "Logo",
    eventTag: "Logo",
    status: "Approved",
    variant: "logo",
    createdAtOrder: 1,
  },
];

const TAG_BADGE_MAP: Record<AssetType, string> = {
  "Campaign Creative": "bg-[#F2ECFE] text-[#6D28D9]",
  "Brand Asset": "bg-[#FDECE0] text-[#9A3412]",
  Template: "bg-[#E0F2FE] text-[#0369A1]",
};

function renderStatusBadge(status: AssetStatus) {
  if (status === "Approved") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-[#C9EED4] text-[#15803D] text-[10px] font-bold shadow-xs">
        <Check size={10} strokeWidth={3} />
        <span>Approved</span>
      </span>
    );
  }
  if (status === "In Use") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-[#C7D2FE] text-[#3B4CCA] text-[10px] font-bold shadow-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-[#3B4CCA]" />
        <span>In Use</span>
      </span>
    );
  }
  if (status === "Draft") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[10px] font-bold shadow-xs">
        <span>Draft</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] text-[10px] font-bold shadow-xs">
      <span>Archived</span>
    </span>
  );
}

function getDocumentExtension(item: MediaAssetItem): string | null {
  const mime = (item.mimeType || "").toLowerCase();
  const title = (item.title || "").toLowerCase();
  const key = (item.storageKey || "").toLowerCase();
  const url = (item.image || "").toLowerCase();
  if (
    mime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(title) ||
    /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(key) ||
    /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(url)
  ) {
    return null;
  }
  if (
    mime.includes("pdf") ||
    title.endsWith(".pdf") ||
    key.endsWith(".pdf") ||
    /\.pdf(\?|$)/i.test(url)
  ) {
    return "PDF";
  }
  if (
    mime.includes("wordprocessingml") ||
    title.endsWith(".docx") ||
    key.endsWith(".docx") ||
    /\.docx(\?|$)/i.test(url)
  ) {
    return "DOCX";
  }
  if (
    mime.includes("msword") ||
    title.endsWith(".doc") ||
    key.endsWith(".doc") ||
    /\.doc(\?|$)/i.test(url)
  ) {
    return "DOC";
  }
  if (
    mime.includes("csv") ||
    title.endsWith(".csv") ||
    key.endsWith(".csv") ||
    /\.csv(\?|$)/i.test(url)
  ) {
    return "CSV";
  }
  if (
    item.metaLabel === "Event Calendar" ||
    item.metaLabel === "Brand Guidelines"
  ) {
    return "DOC";
  }
  return null;
}

/**
 * Renders the visual creative canvas or uploaded photo inside each Media Library card.
 */
function MediaAssetArtwork({
  item,
  expanded = false,
}: {
  item: MediaAssetItem;
  expanded?: boolean;
}) {
  const heightClass = expanded ? "h-64" : "h-36";

  if (item.variant === "diwali") {
    return (
      <div
        className={`relative w-full ${heightClass} overflow-hidden bg-gradient-to-br from-[#520807] via-[#3A0504] to-[#210202] p-3 flex flex-col justify-between text-center select-none`}
      >
        <div className="flex items-center justify-center gap-1">
          <span className="w-4 h-4 rounded bg-white text-[#4B0807] text-[9px] font-black flex items-center justify-center">
            D
          </span>
          <span className="text-[9px] font-bold tracking-wider text-white/95 uppercase">
            DESIQO
          </span>
        </div>
        <div className="my-auto">
          <p
            className={`${expanded ? "text-2xl" : "text-sm"
              } font-bold text-[#FAF4EB] leading-tight`}
          >
            Diwali
            <br />
            Festival
            <br />
            Offer
          </p>
          <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded bg-[#E69A2B] text-[#220709] text-[9px] font-extrabold">
            Flat 20% Off
          </span>
        </div>
        {/* Subtle lantern top-right & diya bottom */}
        <span
          aria-hidden="true"
          className="absolute right-3 top-2 w-4 h-5 rounded-md bg-gradient-to-b from-[#FBBF24] to-[#D97706] opacity-90 shadow-[0_0_10px_#F59E0B]"
        />
        <span
          aria-hidden="true"
          className="mx-auto w-5 h-2.5 rounded-b-full bg-[#B45309] shadow-[0_-3px_8px_#FBBF24]"
        />
      </div>
    );
  }

  if (item.variant === "holi") {
    return (
      <div
        className={`relative w-full ${heightClass} overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#DB2777] to-[#EA580C] p-3 flex flex-col justify-center items-center text-center select-none`}
      >
        <div className="flex items-center gap-1 mb-1">
          <span className="w-3.5 h-3.5 rounded bg-white text-[#6D28D9] text-[8px] font-black flex items-center justify-center">
            D
          </span>
          <span className="text-[8px] font-bold tracking-wider text-white uppercase">
            DESIQO
          </span>
        </div>
        <p
          className={`${expanded ? "text-2xl" : "text-[13px]"
            } font-black text-white leading-tight drop-shadow-xs`}
        >
          Holi
          <br />
          Color
          <br />
          Festival
        </p>
        <div className="flex items-center gap-1.5 mt-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EC4899] ring-1 ring-white/50" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#FACC15] ring-1 ring-white/50" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE] ring-1 ring-white/50" />
        </div>
      </div>
    );
  }

  if (item.variant === "newyear") {
    return (
      <div
        className={`relative w-full ${heightClass} overflow-hidden bg-gradient-to-b from-[#0A0E1C] via-[#10172A] to-[#080B14] p-3 flex flex-col justify-center items-center text-center select-none`}
      >
        <div className="flex items-center gap-1 mb-1.5">
          <span className="w-3.5 h-3.5 rounded bg-[#B91C1C] text-white text-[8px] font-black flex items-center justify-center">
            D
          </span>
          <span className="text-[8px] font-bold tracking-wider text-white/90 uppercase">
            DESIQO
          </span>
        </div>
        <p
          className={`${expanded ? "text-xl" : "text-xs"
            } font-bold text-[#FDE047]`}
        >
          New Year
        </p>
        <p className="text-[11px] italic text-white/85 mt-0.5">
          Special Offer
        </p>
        <span
          aria-hidden="true"
          className="absolute left-3 bottom-2.5 w-3.5 h-3.5 rounded-sm bg-[#F59E0B] text-[#080B14] text-[8px] font-black flex items-center justify-center"
        >
          27
        </span>
      </div>
    );
  }

  if (item.variant === "republic") {
    return (
      <div
        className={`relative w-full ${heightClass} overflow-hidden bg-gradient-to-br from-[#FDE6CE] via-[#F7F7F5] to-[#BCE3CE] p-3 flex flex-col justify-center items-center text-center select-none`}
      >
        <div className="flex items-center gap-1 mb-1">
          <span className="w-3.5 h-3.5 rounded bg-[#590907] text-white text-[8px] font-black flex items-center justify-center">
            D
          </span>
          <span className="text-[8px] font-bold tracking-wider text-[#220709] uppercase">
            DESIQO
          </span>
        </div>
        <p
          className={`${expanded ? "text-xl" : "text-[13px]"
            } font-black text-[#1E293B] leading-tight`}
        >
          Republic Day
        </p>
        <p className="text-[10px] font-medium text-[#475569] mt-0.5">
          Celebration
        </p>
        <span
          aria-hidden="true"
          className="mt-2 w-6 h-6 rounded-full border-2 border-[#1D4ED8] flex items-center justify-center"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
        </span>
      </div>
    );
  }

  if (item.variant === "logo") {
    return (
      <div
        className={`w-full ${heightClass} bg-[#FAF8F5] flex items-center justify-center gap-2.5 select-none`}
      >
        <span className="w-9 h-9 rounded-xl bg-[#590907] text-[#FAF4EB] text-lg font-black flex items-center justify-center shadow-xs">
          D
        </span>
        <span className="text-lg font-black tracking-wide text-[#590907]">
          DESIQO
        </span>
      </div>
    );
  }

  if (item.variant === "palette") {
    const swatches = [
      { hex: "#590907", className: "bg-[#590907]" },
      { hex: "#E8D2B5", className: "bg-[#E8D2B5]" },
      { hex: "#A5A798", className: "bg-[#A5A798]" },
    ];
    return (
      <div
        className={`w-full ${heightClass} bg-[#FAF8F5] flex items-center justify-center gap-3 px-4 select-none`}
      >
        {swatches.map((s) => (
          <div key={s.hex} className="flex flex-col items-center gap-1.5">
            <span
              className={`w-8 h-10 rounded-lg border border-black/10 shadow-2xs ${s.className}`}
            />
            <span className="text-[8px] font-mono font-semibold text-[#6B655E]">
              {s.hex}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (item.variant === "template") {
    return (
      <div
        className={`w-full ${heightClass} bg-[#F8EFE4] flex items-center justify-center select-none`}
      >
        <div className="w-24 h-24 rounded-full border-2 border-dashed border-[#DCC3A4] flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border border-[#DFC9B5] bg-white/40" />
        </div>
      </div>
    );
  }

  if (item.variant === "product") {
    return (
      <div
        className={`relative w-full ${heightClass} bg-gradient-to-b from-[#EDF2EE] to-[#E2E9E4] flex flex-col items-center justify-end p-3 select-none overflow-hidden`}
      >
        <div className="flex items-end gap-1.5">
          <span className="w-3 h-7 rounded-t-md bg-[#CBD5E1]" />
          <div className="w-10 h-16 rounded-t-xl bg-white border border-[#D8E2DC] shadow-2xs flex items-start justify-center pt-2">
            <span className="text-[7px] font-bold tracking-wider text-[#64748B]">
              DESI
            </span>
          </div>
          <span className="w-3 h-9 rounded-t-md bg-[#CBD5E1]" />
        </div>
        <span className="text-[9px] mt-1.5 text-[#15803D] font-bold">
          🌿 🧴
        </span>
      </div>
    );
  }

  if (getDocumentExtension(item)) {
    const ext = getDocumentExtension(item) || "PDF";
    if (expanded && ext === "PDF" && item.image) {
      return (
        <div className="w-full h-80 sm:h-96 bg-[#FAF6EF] flex flex-col overflow-hidden">
          <object
            data={item.image}
            type="application/pdf"
            aria-label={item.title}
            className="w-full flex-1 bg-white"
          >
            <div className="w-full h-full bg-gradient-to-br from-[#FBF5EB] via-[#F6EBDC] to-[#EFE1CD] flex flex-col items-center justify-center p-6 text-center select-none">
              <div className="w-14 h-16 rounded-2xl bg-white border border-[#DEC9AE] shadow-xs flex flex-col items-center justify-center mb-3">
                <FileText size={24} className="text-[#590907]" />
                <span className="mt-1 px-1.5 py-0.5 rounded bg-[#590907] text-[#FAF4EB] text-[8px] font-black tracking-wider">
                  PDF
                </span>
              </div>
              <p className="text-sm font-black text-[#4B0807] max-w-sm truncate">
                {item.title}
              </p>
              <p className="text-[11px] text-[#7A7269] mt-1">
                {item.metaLabel} · Click Open PDF below to view full document
              </p>
            </div>
          </object>
          <div className="px-3.5 py-2 bg-[#F7EFE4] border-t border-[#E5D7C4] flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#5A4F48] truncate">
              {item.title}
            </span>
            <a
              href={item.image}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#590907] hover:underline shrink-0"
            >
              <ExternalLink size={12} />
              <span>Open PDF</span>
            </a>
          </div>
        </div>
      );
    }

    if (expanded) {
      return (
        <div className="w-full h-64 bg-gradient-to-br from-[#FBF5EB] via-[#F6EBDC] to-[#EFE1CD] flex flex-col items-center justify-center p-6 text-center select-none">
          <div className="w-14 h-16 rounded-2xl bg-white border border-[#DEC9AE] shadow-xs flex flex-col items-center justify-center mb-3">
            <FileText size={24} className="text-[#590907]" />
            <span className="mt-1 px-1.5 py-0.5 rounded bg-[#590907] text-[#FAF4EB] text-[8px] font-black tracking-wider">
              {ext}
            </span>
          </div>
          <p className="text-sm font-black text-[#4B0807] max-w-sm truncate">
            {item.title}
          </p>
          <p className="text-[11px] text-[#7A7269] mt-1">
            {item.metaLabel} · Document file ready to open
          </p>
          {item.image && (
            <a
              href={item.image}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#590907]/25 hover:border-[#590907]/60 text-[#4B0807] text-xs font-bold shadow-2xs transition-colors"
            >
              <ExternalLink size={13} />
              <span>Open / Download {ext}</span>
            </a>
          )}
        </div>
      );
    }

    return (
      <div
        className={`w-full ${heightClass} bg-gradient-to-br from-[#FBF5EB] via-[#F6EBDC] to-[#EFE1CD] flex flex-col items-center justify-center p-3 text-center select-none`}
      >
        <div className="w-10 h-12 rounded-xl bg-white border border-[#DEC9AE] shadow-2xs flex flex-col items-center justify-center">
          <FileText size={18} className="text-[#590907]" />
          <span className="mt-0.5 px-1 py-0.2 rounded bg-[#590907] text-[#FAF4EB] text-[7px] font-black tracking-wider">
            {ext}
          </span>
        </div>
        <p className="mt-1.5 text-[10px] font-bold text-[#4B0807] truncate max-w-[90%]">
          {item.metaLabel || `${ext} Document`}
        </p>
      </div>
    );
  }

  return (
    <div className={`w-full ${heightClass} bg-[#F7EFE4] overflow-hidden`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.image || "/images/dashboard/generated-diwali.jpg"}
        alt={item.title}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

/**
 * Renders the Media Library workspace with asset KPI cards, brand identity strip,
 * category tabs, multi-filter controls, 4-column asset grid, and upload/folder tools.
 */
export function MediaLibrarySection({
  extraGeneratedImages = [],
  profile,
  onNavigate,
  onOpenCreator,
  onShowToast,
}: MediaLibrarySectionProps) {
  const isDemoWorkspace =
    !profile?.startupId || profile.startupId === "DSQ-STARTUP-0001";
  const [customAssets, setCustomAssets] = useState<MediaAssetItem[]>(
    isDemoWorkspace ? INITIAL_MEDIA_ASSETS : []
  );

  useEffect(() => {
    if (!isDemoWorkspace) {
      setCustomAssets((prev) => prev.filter((a) => !a.id.startsWith("ma-")));
    }
  }, [isDemoWorkspace]);
  const [activeTab, setActiveTab] = useState<LibraryTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [assetTypeFilter, setAssetTypeFilter] = useState<"all" | AssetType>(
    "all"
  );
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | AssetStatus>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [currentPage, setCurrentPage] = useState(1);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<MediaAssetItem | null>(null);
  const libraryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (libraryRef.current && !libraryRef.current.contains(e.target as Node)) {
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

  // Folders & Create Folder modal
  const [folders, setFolders] = useState<string[]>([
    "Festival Campaigns",
    "Brand Identity",
  ]);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  // Upload Media modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadType, setUploadType] = useState<AssetType>("Campaign Creative");
  const [uploadEventTag, setUploadEventTag] = useState("Diwali");
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState<string>(
    "/images/dashboard/generated-diwali.jpg"
  );
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fastapiFetch("/storage/upload")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {
        assets?: Array<{
          id: string;
          title: string;
          assetType: AssetType;
          metaLabel: string;
          eventTag: string;
          status: AssetStatus;
          url: string | null;
          storageKey?: string | null;
          mimeType?: string | null;
          folder?: string | null;
        }>
      } | null) => {
        if (!active || !data?.assets) return;
        const seenSingleton = new Set<string>();
        const remoteItems: MediaAssetItem[] = data.assets
          .filter((a) => Boolean(a.url))
          .filter((a) => {
            const isSingleton =
              a.folder === "Event Calendars" ||
              a.metaLabel === "Event Calendar" ||
              a.metaLabel === "Brand Guidelines" ||
              a.metaLabel === "Brand Logo" ||
              a.assetType === "Brand Asset";
            if (!isSingleton) return true;
            const k = `${(a.assetType || "").toLowerCase()}|${(a.folder || "").toLowerCase()}|${(a.title || "").trim().toLowerCase()}`;
            if (seenSingleton.has(k)) return false;
            seenSingleton.add(k);
            return true;
          })
          .map((a, idx) => ({
            id: a.id,
            title: a.title,
            assetType: a.assetType || "Campaign Creative",
            metaLabel: a.metaLabel || `Event: ${a.eventTag}`,
            eventTag: a.eventTag || "Diwali",
            status: a.status || "Approved",
            variant: "photo",
            image: a.url || undefined,
            storageKey: a.storageKey || undefined,
            mimeType: a.mimeType || undefined,
            folder: a.folder || undefined,
            createdAtOrder: Date.now() - idx,
          }));
        if (remoteItems.length > 0) {
          setCustomAssets((prev) => {
            const existing = new Set(prev.map((p) => p.id));
            const fresh = remoteItems.filter((item) => !existing.has(item.id));
            return fresh.length > 0 ? [...fresh, ...prev] : prev;
          });
        }
      })
          .catch(() => { });
        return () => {
          active = false;
        };
      }, []);

    // Merge any newly generated visuals triggered via Dashboard modal
    const allAssets = useMemo(() => {
      const existingIds = new Set(customAssets.map((a) => a.id));
      const additions: MediaAssetItem[] = extraGeneratedImages
        .filter((img) => img.id.startsWith("img-") && !["img-1", "img-2", "img-3", "img-4"].includes(img.id))
        .filter((img) => !existingIds.has(img.id))
        .map((img, i) => ({
          id: img.id,
          title: img.title,
          assetType: "Campaign Creative",
          metaLabel: "AI Generated",
          eventTag: "Diwali",
          status: "Approved",
          variant: "photo",
          image: img.image,
          createdAtOrder: 100 + i,
        }));
      return [...additions, ...customAssets];
    }, [customAssets, extraGeneratedImages]);

    // Display KPI counts matching reference scale + live deltas cleanly
    const deltaFromBase = allAssets.length - INITIAL_MEDIA_ASSETS.length;
    const brandDelta =
      allAssets.filter((a) => a.assetType === "Brand Asset").length -
      INITIAL_MEDIA_ASSETS.filter((a) => a.assetType === "Brand Asset").length;
    const campaignDelta =
      allAssets.filter((a) => a.assetType === "Campaign Creative").length -
      INITIAL_MEDIA_ASSETS.filter((a) => a.assetType === "Campaign Creative")
        .length;
    const inUseDelta =
      allAssets.filter((a) => a.status === "In Use").length -
      INITIAL_MEDIA_ASSETS.filter((a) => a.status === "In Use").length;
    const templateDelta =
      allAssets.filter((a) => a.assetType === "Template").length -
      INITIAL_MEDIA_ASSETS.filter((a) => a.assetType === "Template").length;
    const archivedDelta =
      allAssets.filter((a) => a.status === "Archived").length -
      INITIAL_MEDIA_ASSETS.filter((a) => a.status === "Archived").length;

    const kpiTotal = isDemoWorkspace ? 248 + deltaFromBase : allAssets.length;
    const kpiBrand = isDemoWorkspace
      ? 28 + brandDelta
      : allAssets.filter((a) => a.assetType === "Brand Asset").length;
    const kpiCampaigns = isDemoWorkspace
      ? 162 + campaignDelta
      : allAssets.filter((a) => a.assetType === "Campaign Creative").length;
    const kpiInUse = isDemoWorkspace
      ? 46 + inUseDelta
      : allAssets.filter((a) => a.status === "In Use").length;
    const kpiTemplates = isDemoWorkspace
      ? 36 + templateDelta
      : allAssets.filter((a) => a.assetType === "Template").length;
    const kpiArchived = isDemoWorkspace
      ? 14 + archivedDelta
      : allAssets.filter((a) => a.status === "Archived").length;

    const eventOptions = useMemo(() => {
      const set = new Set<string>();
      allAssets.forEach((a) => {
        if (a.eventTag) set.add(a.eventTag);
      });
      return Array.from(set);
    }, [allAssets]);

    const filteredAssets = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      const list = allAssets.filter((item) => {
        if (activeTab === "brand" && item.assetType !== "Brand Asset") {
          return false;
        }
        if (activeTab === "campaigns" && item.assetType !== "Campaign Creative") {
          return false;
        }
        if (activeTab === "templates" && item.assetType !== "Template") {
          return false;
        }
        if (activeTab === "archived" && item.status !== "Archived") {
          return false;
        }
        if (assetTypeFilter !== "all" && item.assetType !== assetTypeFilter) {
          return false;
        }
        if (eventFilter !== "all" && item.eventTag !== eventFilter) {
          return false;
        }
        if (statusFilter !== "all" && item.status !== statusFilter) {
          return false;
        }
        if (q) {
          const hay =
            `${item.title} ${item.assetType} ${item.metaLabel} ${item.eventTag}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (sortBy === "oldest") {
        return [...list].sort((a, b) => a.createdAtOrder - b.createdAtOrder);
      }
      if (sortBy === "name") {
        return [...list].sort((a, b) => a.title.localeCompare(b.title));
      }
      return [...list].sort((a, b) => b.createdAtOrder - a.createdAtOrder);
    }, [
      allAssets,
      activeTab,
      assetTypeFilter,
      eventFilter,
      statusFilter,
      searchQuery,
      sortBy,
    ]);

    const totalPages = Math.max(1, Math.ceil(filteredAssets.length / PAGE_SIZE));
    const safePage = Math.min(currentPage, totalPages);
    const startIdx = filteredAssets.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE;
    const pageAssets = filteredAssets.slice(startIdx, startIdx + PAGE_SIZE);
    const showingFrom = filteredAssets.length === 0 ? 0 : startIdx + 1;
    const showingTo = startIdx + pageAssets.length;

    const selectTab = (tab: LibraryTab) => {
      setActiveTab(tab);
      setCurrentPage(1);
    };

    const handleCreateFolderSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = newFolderName.trim();
      if (!cleaned) return;
      if (!folders.includes(cleaned)) {
        setFolders((prev) => [...prev, cleaned]);
      }
      setNewFolderName("");
      setFolderModalOpen(false);
      onShowToast(`Created folder "${cleaned}".`);
    };

    const handleUploadSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const title = uploadTitle.trim() || "New Brand Creative";
      let assetId = `upload-${Date.now()}`;
      let finalImage = uploadPreviewUrl;
      let assetStorageKey: string | undefined;

      if (uploadFile) {
        try {
          setUploadingAsset(true);
          const formData = new FormData();
          formData.append("file", uploadFile);
          formData.append("title", title);
          formData.append("assetType", uploadType);
          formData.append("eventTag", uploadEventTag);
          const res = await fastapiFetch("/storage/upload", {
            method: "POST",
            body: formData,
          });
          if (res.ok) {
            const uploaded = (await res.json()) as {
              url?: string;
              asset?: { id: string; storageKey?: string };
            };
            if (uploaded.asset?.id) assetId = uploaded.asset.id;
            if (uploaded.asset?.storageKey) {
              assetStorageKey = uploaded.asset.storageKey;
            }
            if (uploaded.url) finalImage = uploaded.url;
          }
        } catch {
          // Keep local preview asset if upload request fails
        } finally {
          setUploadingAsset(false);
        }
      }

      const nextAsset: MediaAssetItem = {
        id: assetId,
        title,
        assetType: uploadType,
        metaLabel:
          uploadType === "Brand Asset"
            ? "Brand Guidelines"
            : uploadType === "Template"
              ? "Reusable Template"
              : `Event: ${uploadEventTag}`,
        eventTag: uploadEventTag,
        status: "Approved",
        variant: "photo",
        image: finalImage,
        storageKey: assetStorageKey,
        createdAtOrder: Date.now(),
      };
      setCustomAssets((prev) => [nextAsset, ...prev]);
      setUploadTitle("");
      setUploadFile(null);
      setUploadModalOpen(false);
      setCurrentPage(1);
      onShowToast(`Uploaded "${title}" to Media Library.`);
    };

    return (
      <div ref={libraryRef} className="space-y-4">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-[22px] font-black text-[#4B0807] tracking-tight">
              Media Library
            </h1>
            <p className="text-xs text-[#6B655E] mt-0.5 max-w-md leading-relaxed">
              Manage, organize and access your brand assets, campaign creatives
              and approved media in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFolderModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] shadow-2xs transition-colors cursor-pointer"
            >
              <FolderPlus size={14} />
              <span>Create Folder</span>
            </button>

            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Upload size={14} />
              <span>Upload Media</span>
            </button>
          </div>
        </div>

        {/* 4 KPI Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => selectTab("all")}
            className="text-left bg-[#FAF6EF] hover:bg-[#F5ECE0] border border-[#EEDBC5] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl bg-[#F4DFCA] text-[#590907] flex items-center justify-center shrink-0">
              <Layers size={19} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6B655E]">Total Assets</p>
              <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
                {kpiTotal}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectTab("brand")}
            className="text-left bg-[#FFF9F2] hover:bg-[#FFF2E2] border border-[#F6DFC9] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl bg-[#FDE2CC] text-[#D97706] flex items-center justify-center shrink-0">
              <Tag size={19} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6B655E]">Brand Assets</p>
              <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
                {kpiBrand}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectTab("campaigns")}
            className="text-left bg-[#FAF7FF] hover:bg-[#F2ECFF] border border-[#E7DAFB] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl bg-[#E8DDFC] text-[#7C3AED] flex items-center justify-center shrink-0">
              <ImageIcon size={19} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6B655E]">
                Campaign Creatives
              </p>
              <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
                {kpiCampaigns}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              selectTab("all");
              setStatusFilter((prev) => (prev === "In Use" ? "all" : "In Use"));
            }}
            className="text-left bg-[#F3FCF6] hover:bg-[#E7F8ED] border border-[#C9EED4] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-xl bg-[#CFEED8] text-[#15803D] flex items-center justify-center shrink-0">
              <Compass size={19} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#6B655E]">Assets in Use</p>
              <p className="text-2xl font-black text-[#220709] leading-tight mt-0.5">
                {kpiInUse}
              </p>
            </div>
          </button>
        </div>

        {/* Brand Identity Applied Strip */}
        <section className="bg-[#FCF8F5] border border-[#EADBCC] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
            <div className="flex items-center gap-2">
              <Palette size={15} className="text-[#8A4E22] shrink-0" />
              <span className="font-bold text-[#4B0807]">
                Brand Identity Applied
              </span>
              <CheckCircle2
                size={14}
                className="text-[#16A34A] shrink-0"
              />
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-4 w-[1px] bg-[#DFC9B5]"
            />

            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-md bg-[#590907] text-[#FAF4EB] text-[10px] font-black flex items-center justify-center">
                {(profile?.companyName || "DESIQO").charAt(0).toUpperCase()}
              </span>
              <span className="font-black text-[#4B0807] tracking-wide uppercase">
                {profile?.companyName || "DESIQO"}
              </span>
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-4 w-[1px] bg-[#DFC9B5]"
            />

            <div className="flex items-center gap-2">
              <span className="text-[#6B655E] font-medium">
                {(profile?.brandColors?.length || 3)} Brand Colours
              </span>
              <div className="flex items-center gap-1">
                {(profile?.brandColors && profile.brandColors.length > 0
                  ? profile.brandColors
                  : ["#590907", "#E8D2B5", "#A5A798"]
                )
                  .slice(0, 4)
                  .map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      style={{ backgroundColor: hex }}
                      className="w-3.5 h-3.5 rounded border border-black/10"
                      title={hex}
                    />
                  ))}
              </div>
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-4 w-[1px] bg-[#DFC9B5]"
            />

            <div className="flex items-center gap-2">
              <span className="font-serif font-bold text-sm text-[#4B0807]">
                Aa
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-bold text-[#220709]">Brand Font</p>
                <p className="text-[10px] text-[#7A7269]">
                  {profile?.brandFont || "Plus Jakarta Sans + DM Sans"}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("business-profile")}
            className="px-3.5 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] transition-colors whitespace-nowrap cursor-pointer"
          >
            Manage Brand Assets →
          </button>
        </section>

        {/* Category Filter Tabs Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectTab("all")}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${activeTab === "all"
              ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
              : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
              }`}
          >
            All Assets ({kpiTotal})
          </button>

          <button
            type="button"
            onClick={() => selectTab("brand")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${activeTab === "brand"
              ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
              : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
              }`}
          >
            <Tag size={12} />
            <span>Brand Assets ({kpiBrand})</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("campaigns")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${activeTab === "campaigns"
              ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
              : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
              }`}
          >
            <ImageIcon size={12} />
            <span>Campaign Creatives ({kpiCampaigns})</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("templates")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${activeTab === "templates"
              ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
              : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
              }`}
          >
            <LayoutGrid size={12} />
            <span>Templates ({kpiTemplates})</span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("archived")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${activeTab === "archived"
              ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
              : "border border-[#DFD2C1] bg-white text-[#4B0807] hover:bg-[#FAF1E4]"
              }`}
          >
            <Archive size={12} />
            <span>Archived ({kpiArchived})</span>
          </button>
        </div>

        {/* Search, Dropdown Filters & View Switcher Row */}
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
              placeholder="Search assets by name, event or tag..."
              aria-label="Search assets"
              className="w-full rounded-xl border border-[#DFD2C1] bg-white pl-9 pr-3.5 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={assetTypeFilter}
              onChange={(e) => {
                setAssetTypeFilter(e.target.value as "all" | AssetType);
                setCurrentPage(1);
              }}
              aria-label="Filter by asset type"
              className="appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 pr-8 text-xs font-semibold text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
            >
              <option value="all">Asset Type: All</option>
              <option value="Campaign Creative">Campaign Creative</option>
              <option value="Brand Asset">Brand Asset</option>
              <option value="Template">Template</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by event or festival"
              className="appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 pr-8 text-xs font-semibold text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
            >
              <option value="all">Event/Festival: All</option>
              {eventOptions.map((ev) => (
                <option key={ev} value={ev}>
                  {ev}
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "all" | AssetStatus);
                setCurrentPage(1);
              }}
              aria-label="Filter by asset status"
              className="appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 pr-8 text-xs font-semibold text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
            >
              <option value="all">Status: All</option>
              <option value="Approved">Approved</option>
              <option value="In Use">In Use</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>

          <div className="relative shrink-0">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setCurrentPage(1);
              }}
              aria-label="Sort assets"
              className="appearance-none rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 pr-8 text-xs font-semibold text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
            >
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
              <option value="name">Sort: Name A–Z</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>

          <div className="bg-white border border-[#EEE2D2] rounded-xl p-1 inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === "grid"
                ? "bg-[#590907] text-[#FAF4EB]"
                : "text-[#4B0807] hover:bg-[#FAF1E4]"
                }`}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${viewMode === "list"
                ? "bg-[#590907] text-[#FAF4EB]"
                : "text-[#4B0807] hover:bg-[#FAF1E4]"
                }`}
            >
              <List size={14} />
            </button>
          </div>
        </div>

        {/* Assets Grid or List View */}
        {pageAssets.length === 0 ? (
          <div className="bg-white border border-[#EEE2D2] rounded-2xl p-10 text-center space-y-2">
            <p className="text-sm font-bold text-[#4B0807]">
              No assets match your current filters
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveTab("all");
                setSearchQuery("");
                setAssetTypeFilter("all");
                setEventFilter("all");
                setStatusFilter("all");
                setCurrentPage(1);
              }}
              className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {pageAssets.map((item) => (
              <div
                key={item.id}
                onClick={() => setPreviewAsset(item)}
                className="relative bg-white border border-[#EEDFCC] hover:border-[#C9A890] rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between transition-all cursor-pointer group"
              >
                <div className="relative">
                  <MediaAssetArtwork item={item} />

                  <div className="absolute top-2.5 left-2.5">
                    {renderStatusBadge(item.status)}
                  </div>

                  <div
                    className="absolute top-2.5 right-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      aria-label={`Actions for ${item.title}`}
                      className="w-8 h-8 rounded-full bg-white/95 text-[#4B0807] border border-[#E5D7C4] flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
                    >
                      <MoreHorizontal size={13} />
                    </button>

                    {openMenuId === item.id && (
                      <div className="absolute right-0 top-7 z-20 w-36 bg-white border border-[#E2D3BE] rounded-xl shadow-lg py-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setPreviewAsset(item);
                          }}
                          className="w-full px-3 py-1.5 text-left text-[#4B0807] hover:bg-[#FAF1E4] flex items-center gap-2 cursor-pointer"
                        >
                          <Eye size={12} />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onOpenCreator({
                              title: item.title,
                              headline: item.title,
                              campaign: item.eventTag,
                            });
                          }}
                          className="w-full px-3 py-1.5 text-left text-[#4B0807] hover:bg-[#FAF1E4] flex items-center gap-2 cursor-pointer"
                        >
                          <Sparkles size={12} />
                          <span>Use in Studio</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setOpenMenuId(null);
                            const nextStatus: AssetStatus =
                              item.status === "Archived" ? "Approved" : "Archived";
                            if (!item.id.startsWith("ma-")) {
                              try {
                                const res = await fastapiFetch("/storage/file", {
                                  method: "PATCH",
                                  body: JSON.stringify({
                                    id: item.id,
                                    status: nextStatus,
                                  }),
                                });
                                if (!res.ok) {
                                  onShowToast(`Failed to update "${item.title}".`);
                                  return;
                                }
                              } catch {
                                onShowToast(`Failed to update "${item.title}".`);
                                return;
                              }
                            }
                            setCustomAssets((prev) =>
                              prev.map((a) =>
                                a.id === item.id ? { ...a, status: nextStatus } : a
                              )
                            );
                            onShowToast(
                              nextStatus === "Approved"
                                ? `Restored "${item.title}".`
                                : `Archived "${item.title}".`
                            );
                          }}
                          className="w-full px-3 py-1.5 text-left text-[#4B0807] hover:bg-[#FAF1E4] flex items-center gap-2 cursor-pointer"
                        >
                          <Archive size={12} />
                          <span>
                            {item.status === "Archived" ? "Restore" : "Archive"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setOpenMenuId(null);
                            if (!item.id.startsWith("ma-")) {
                              try {
                                const params = new URLSearchParams();
                                if (item.storageKey) {
                                  params.set("key", item.storageKey);
                                } else {
                                  params.set("id", item.id);
                                }
                                const res = await fastapiFetch(
                                  `/storage/file?${params.toString()}`,
                                  { method: "DELETE" }
                                );
                                if (!res.ok) {
                                  onShowToast(`Failed to delete "${item.title}".`);
                                  return;
                                }
                              } catch {
                                onShowToast(`Failed to delete "${item.title}".`);
                                return;
                              }
                            }
                            setCustomAssets((prev) =>
                              prev.filter((a) => a.id !== item.id)
                            );
                            onShowToast(`Deleted "${item.title}".`);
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

                <div className="p-3.5 space-y-1.5">
                  <h3 className="text-xs sm:text-[13px] font-bold text-[#1E0808] truncate">
                    {item.title}
                  </h3>
                  <div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${TAG_BADGE_MAP[item.assetType]
                        }`}
                    >
                      {item.assetType}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B655E] pt-0.5">
                    {item.metaLabel}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            {pageAssets.map((item) => (
              <div
                key={item.id}
                onClick={() => setPreviewAsset(item)}
                className="bg-white border border-[#EEDFCC] rounded-2xl p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 cursor-pointer hover:bg-[#FCF8F3]"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-16 h-12 sm:w-24 sm:h-16 rounded-xl overflow-hidden shrink-0 border border-[#EFE4D6]">
                    <MediaAssetArtwork item={item} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-xs font-bold text-[#1E0808] truncate">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${TAG_BADGE_MAP[item.assetType]
                          }`}
                      >
                        {item.assetType}
                      </span>
                      <span className="text-[11px] text-[#6B655E]">
                        {item.metaLabel}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="shrink-0">{renderStatusBadge(item.status)}</div>
              </div>
            ))}
          </div>
        )}

        {/* Footer Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#6B655E]">
            Showing{" "}
            <span className="font-bold text-[#1E0808]">
              {showingFrom} – {showingTo}
            </span>{" "}
            of{" "}
            <span className="font-bold text-[#1E0808]">
              {filteredAssets.length}
            </span>{" "}
            posts
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              aria-label="Previous media page"
              className="w-8 h-8 rounded-full border border-[#DFD2C1] bg-white text-[#4B0807] flex items-center justify-center disabled:opacity-45 hover:bg-[#FAF1E4] cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setCurrentPage(num)}
                className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${safePage === num
                  ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                  : "text-[#4B0807] hover:bg-[#FAF1E4]"
                  }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              aria-label="Next media page"
              className="w-8 h-8 rounded-full border border-[#DFD2C1] bg-white text-[#4B0807] flex items-center justify-center disabled:opacity-45 hover:bg-[#FAF1E4] cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* Create Folder Modal */}
        {folderModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setFolderModalOpen(false)}
          >
            <div
              className="w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black text-[#4B0807]">
                  <Folder size={16} />
                  <span>Create Media Folder</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFolderModalOpen(false)}
                  aria-label="Close create folder dialog"
                  className="p-1 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <form onSubmit={handleCreateFolderSubmit} className="space-y-3">
                <input
                  type="text"
                  required
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Winter Festive 2026"
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {folders.map((f) => (
                    <span
                      key={f}
                      className="px-2.5 py-0.5 rounded-full bg-[#EFE4D6] text-[#4B0807] text-[10px] font-semibold"
                    >
                      {f}
                    </span>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setFolderModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white text-xs font-bold text-[#4B0807] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                  >
                    Create
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Upload Media Modal */}
        {uploadModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setUploadModalOpen(false)}
          >
            <div
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#4B0807]">
                  Upload Media Asset
                </h3>
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  aria-label="Close upload dialog"
                  className="p-1 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <form onSubmit={handleUploadSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Asset Name <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g. Festive Promo Banner"
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                      Asset Type
                    </label>
                    <select
                      value={uploadType}
                      onChange={(e) => setUploadType(e.target.value as AssetType)}
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none"
                    >
                      <option value="Campaign Creative">Campaign Creative</option>
                      <option value="Brand Asset">Brand Asset</option>
                      <option value="Template">Template</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                      Event / Tag
                    </label>
                    <input
                      type="text"
                      value={uploadEventTag}
                      onChange={(e) => setUploadEventTag(e.target.value)}
                      className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setUploadFile(file);
                        setUploadPreviewUrl(URL.createObjectURL(file));
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="w-full py-2.5 rounded-xl border border-dashed border-[#B78B82] bg-white hover:bg-[#FAF1E4] text-xs font-semibold text-[#4B0807] cursor-pointer"
                  >
                    Choose Image File from Device
                  </button>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setUploadModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white text-xs font-bold text-[#4B0807] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingAsset}
                    className="px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer disabled:opacity-70"
                  >
                    {uploadingAsset ? "Uploading..." : "Upload Asset"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Asset Preview Modal */}
        {previewAsset && (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPreviewAsset(null)}
          >
            <div
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-[#4B0807]">
                    {previewAsset.title}
                  </h3>
                  <p className="text-[11px] text-[#6B655E] mt-0.5">
                    {previewAsset.assetType} · {previewAsset.metaLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewAsset(null)}
                  aria-label="Close asset preview"
                  className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[#EFE4D6]">
                <MediaAssetArtwork item={previewAsset} expanded />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {renderStatusBadge(previewAsset.status)}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(null)}
                    className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white text-xs font-bold text-[#4B0807] cursor-pointer"
                  >
                    Close
                  </button>
                  {getDocumentExtension(previewAsset) && previewAsset.image ? (
                    <a
                      href={previewAsset.image}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                    >
                      <ExternalLink size={12} />
                      <span>Open Document</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const target = previewAsset;
                        setPreviewAsset(null);
                        onOpenCreator({
                          title: target.title,
                          headline: target.title,
                          campaign: target.eventTag,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                    >
                      <Sparkles size={12} />
                      <span>Use in AI Studio</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
