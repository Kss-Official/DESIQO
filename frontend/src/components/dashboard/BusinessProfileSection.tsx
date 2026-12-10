"use client";

import React, { useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  Box,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Languages,
  Layers,
  Link2,
  Mail,
  MapPin,
  MessageSquareText,
  Palette,
  Pencil,
  Phone,
  Radio,
  Share2,
  Target,
  Trash2,
  Type,
  Upload,
  Users,
} from "lucide-react";
import {
  BUSINESS_ASSET_TILES,
  BUSINESS_PROFILE_DEFAULTS,
  DashboardSectionId,
  OnboardingProfileData,
} from "./dashboardData";
import { PlatformId, SocialIconBadge } from "./SocialIconBadge";
import { fastapiFetch } from "@/lib/api/fastapi";

type ProfileSubTab = "overview" | "brand-identity" | "digital-presence" | "brand-assets";

const SUB_TABS: Array<{ id: ProfileSubTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "brand-identity", label: "Brand Identity" },
  { id: "digital-presence", label: "Digital Presence" },
  { id: "brand-assets", label: "Brand Assets" },
];

const ALL_PLATFORM_OPTIONS: Array<{
  id: PlatformId;
  viewLabel: string;
  editLabel: string;
}> = [
  { id: "instagram", viewLabel: "Instagram", editLabel: "Instagram" },
  { id: "facebook", viewLabel: "Facebook", editLabel: "Facebook" },
  { id: "linkedin", viewLabel: "LinkedIn", editLabel: "LinkedIn" },
  { id: "twitter", viewLabel: "Twitter", editLabel: "X (Twitter)" },
];

const INDUSTRY_OPTIONS = [
  "Brand Design & Digital Commerce",
  "E-Commerce & Retail",
  "SaaS & Technology",
  "Hospitality & Food",
  "Healthcare & Wellness",
  "Fashion & Lifestyle",
  "Education & EdTech",
  "Finance & FinTech",
  "Agency & Consulting",
  "Other",
];

const FONT_PAIRINGS = [
  "Plus Jakarta Sans + DM Sans",
  "Inter + Playfair Display",
  "Poppins + Merriweather",
  "Montserrat + DM Sans",
  "Plus Jakarta Sans",
];

const LANGUAGE_OPTIONS = [
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Kannada",
  "Marathi",
];

const COUNTRY_OPTIONS = [
  "India",
  "United States",
  "United Kingdom",
  "United Arab Emirates",
  "Singapore",
  "Australia",
];

interface BusinessProfileSectionProps {
  profile: OnboardingProfileData;
  onSaveProfile: (next: OnboardingProfileData) => void;
  onNavigate: (section: DashboardSectionId) => void;
  onShowToast: (msg: string) => void;
}

function SubTabIcon({ id }: { id: ProfileSubTab }) {
  if (id === "overview") return <Layers size={14} />;
  if (id === "brand-identity") return <Palette size={14} />;
  if (id === "digital-presence") return <Radio size={14} />;
  return <ImageIcon size={14} />;
}

/**
 * Multi-tab Business Profile workspace implementing Overview, Brand Identity,
 * Digital Presence, Brand Assets, and the full Edit Profile workflow.
 */
export function BusinessProfileSection({
  profile,
  onSaveProfile,
  onNavigate,
  onShowToast,
}: BusinessProfileSectionProps) {
  const [activeTab, setActiveTab] = useState<ProfileSubTab>("overview");
  const [isEditing, setIsEditing] = useState(false);

  // Resolved view values falling back to exact Business Profile defaults when unset
  const companyName =
    profile.companyName?.trim() || BUSINESS_PROFILE_DEFAULTS.companyName;
  const industry =
    profile.industry?.trim() || BUSINESS_PROFILE_DEFAULTS.industry;
  const websiteUrl =
    profile.websiteUrl?.trim() || BUSINESS_PROFILE_DEFAULTS.websiteUrl;
  const businessDescription =
    profile.businessDescription?.trim() ||
    BUSINESS_PROFILE_DEFAULTS.businessDescription;
  const productsServices =
    profile.productsServices?.trim() ||
    BUSINESS_PROFILE_DEFAULTS.productsServices;
  const targetAudience =
    profile.targetAudience?.trim() || BUSINESS_PROFILE_DEFAULTS.targetAudience;
  const businessGoals =
    profile.businessGoals?.trim() || BUSINESS_PROFILE_DEFAULTS.businessGoals;
  const brandColors =
    profile.brandColors && profile.brandColors.length >= 3
      ? profile.brandColors.slice(0, 3)
      : [...BUSINESS_PROFILE_DEFAULTS.brandColors];
  const brandFont =
    profile.brandFont?.trim() || BUSINESS_PROFILE_DEFAULTS.brandFont;
  const preferredLanguage =
    profile.preferredLanguage?.trim() ||
    BUSINESS_PROFILE_DEFAULTS.preferredLanguage;
  const contentTone =
    profile.contentTone?.trim() || BUSINESS_PROFILE_DEFAULTS.contentTone;
  const brandGuidelinesText =
    profile.brandGuidelinesText?.trim() ||
    BUSINESS_PROFILE_DEFAULTS.brandGuidelinesText;
  const companyEmail =
    profile.companyEmail?.trim() || BUSINESS_PROFILE_DEFAULTS.companyEmail;
  const contactNumber =
    profile.contactNumber?.trim() || BUSINESS_PROFILE_DEFAULTS.contactNumber;
  const companyAddress =
    profile.companyAddress?.trim() || BUSINESS_PROFILE_DEFAULTS.companyAddress;
  const city = profile.city?.trim() || BUSINESS_PROFILE_DEFAULTS.city;
  const country = profile.country?.trim() || BUSINESS_PROFILE_DEFAULTS.country;
  const preferredPlatforms =
    profile.preferredPlatforms && profile.preferredPlatforms.length > 0
      ? profile.preferredPlatforms
      : [...BUSINESS_PROFILE_DEFAULTS.preferredPlatforms];
  const lastSavedAt =
    profile.lastSavedAt || BUSINESS_PROFILE_DEFAULTS.lastSavedAt;

  // Edit form draft state (seeded cleanly whenever entering Edit mode)
  const [draftName, setDraftName] = useState(companyName);
  const [draftIndustry, setDraftIndustry] = useState(industry);
  const [draftDescription, setDraftDescription] = useState(businessDescription);
  const [draftProducts, setDraftProducts] = useState(productsServices);
  const [draftWebsite, setDraftWebsite] = useState(websiteUrl);
  const [draftEmail, setDraftEmail] = useState(companyEmail);
  const [draftContact, setDraftContact] = useState(contactNumber);
  const [draftAddress, setDraftAddress] = useState(companyAddress);
  const [draftCity, setDraftCity] = useState(city);
  const [draftCountry, setDraftCountry] = useState(country);
  const [draftColors, setDraftColors] = useState<string[]>(brandColors);
  const [draftFont, setDraftFont] = useState(brandFont);
  const [draftLanguage, setDraftLanguage] = useState(preferredLanguage);
  const [draftTone, setDraftTone] = useState(contentTone);
  const [draftGuidelinesText, setDraftGuidelinesText] =
    useState(brandGuidelinesText);
  const [draftAudience, setDraftAudience] = useState(targetAudience);
  const [draftGoals, setDraftGoals] = useState(businessGoals);
  const [draftPlatforms, setDraftPlatforms] =
    useState<string[]>(preferredPlatforms);
  const [draftLogoPreview, setDraftLogoPreview] = useState<string | null>(
    profile.companyLogoPreview ?? null
  );
  const [draftLogoName, setDraftLogoName] = useState<string | null>(
    profile.companyLogoName ?? null
  );
  const [draftLogoKey, setDraftLogoKey] = useState<string | null>(
    profile.companyLogoKey ?? null
  );
  const [draftGuidelinesFile, setDraftGuidelinesFile] = useState<string | null>(
    profile.guidelinesFileName ?? null
  );
  const [draftGuidelinesKey, setDraftGuidelinesKey] = useState<string | null>(
    profile.guidelinesFileKey ?? null
  );
  const [formError, setFormError] = useState<string | null>(null);

  const logoFileRef = useRef<HTMLInputElement>(null);
  const pdfFileRef = useRef<HTMLInputElement>(null);

  const openEditMode = () => {
    setDraftName(companyName);
    setDraftIndustry(industry);
    setDraftDescription(businessDescription);
    setDraftProducts(productsServices);
    setDraftWebsite(websiteUrl);
    setDraftEmail(companyEmail);
    setDraftContact(contactNumber);
    setDraftAddress(companyAddress);
    setDraftCity(city);
    setDraftCountry(country);
    setDraftColors(brandColors);
    setDraftFont(brandFont);
    setDraftLanguage(preferredLanguage);
    setDraftTone(contentTone);
    setDraftGuidelinesText(brandGuidelinesText);
    setDraftAudience(targetAudience);
    setDraftGoals(businessGoals);
    setDraftPlatforms(preferredPlatforms);
    setDraftLogoPreview(profile.companyLogoPreview ?? null);
    setDraftLogoName(profile.companyLogoName ?? null);
    setDraftGuidelinesFile(profile.guidelinesFileName ?? null);
    setFormError(null);
    setIsEditing(true);
  };

  const completionPercent = useMemo(() => {
    const checkpoints = [
      companyName,
      industry,
      websiteUrl,
      businessDescription,
      productsServices,
      targetAudience,
      businessGoals,
      companyEmail,
      contactNumber,
      companyAddress,
      city,
      country,
      brandFont,
      preferredLanguage,
      contentTone,
      brandGuidelinesText,
    ];
    const filled = checkpoints.filter((v) => v.trim().length > 0).length;
    return Math.round((filled / checkpoints.length) * 100);
  }, [
    companyName,
    industry,
    websiteUrl,
    businessDescription,
    productsServices,
    targetAudience,
    businessGoals,
    companyEmail,
    contactNumber,
    companyAddress,
    city,
    country,
    brandFont,
    preferredLanguage,
    contentTone,
    brandGuidelinesText,
  ]);

  const toggleDraftPlatform = (id: PlatformId) => {
    setFormError(null);
    setDraftPlatforms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (
      !draftName.trim() ||
      !draftIndustry.trim() ||
      !draftDescription.trim() ||
      !draftProducts.trim() ||
      !draftEmail.trim() ||
      !draftContact.trim() ||
      !draftAddress.trim() ||
      !draftCity.trim() ||
      !draftCountry.trim() ||
      !draftAudience.trim() ||
      !draftGoals.trim()
    ) {
      setFormError("Please complete all required fields marked with *.");
      return;
    }

    if (draftPlatforms.length === 0) {
      setFormError("Please select at least one preferred social platform.");
      return;
    }

    const formattedNow = new Date().toLocaleString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    onSaveProfile({
      ...profile,
      companyName: draftName.trim(),
      industry: draftIndustry,
      businessDescription: draftDescription.trim(),
      productsServices: draftProducts.trim(),
      websiteUrl: draftWebsite.trim() || BUSINESS_PROFILE_DEFAULTS.websiteUrl,
      companyEmail: draftEmail.trim(),
      contactNumber: draftContact.trim(),
      companyAddress: draftAddress.trim(),
      city: draftCity.trim(),
      country: draftCountry,
      brandColors: draftColors,
      brandFont: draftFont,
      preferredLanguage: draftLanguage,
      contentTone: draftTone.trim(),
      brandGuidelinesText: draftGuidelinesText.trim(),
      targetAudience: draftAudience.trim(),
      businessGoals: draftGoals.trim(),
      preferredPlatforms: draftPlatforms,
      companyLogoPreview: draftLogoPreview,
      companyLogoName: draftLogoName,
      companyLogoKey: draftLogoKey,
      guidelinesFileName: draftGuidelinesFile,
      guidelinesFileKey: draftGuidelinesKey,
      lastSavedAt: formattedNow,
    });

    setIsEditing(false);
    onShowToast("Business profile changes saved.");
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Company logo must be 5 MB or smaller.");
      return;
    }
    setDraftLogoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDraftLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", `Company Logo - ${file.name}`);
      formData.append("assetType", "Brand Asset");
      formData.append("eventTag", "Brand Profile");
      const res = await fastapiFetch("/storage/upload", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const uploaded = (await res.json()) as { key?: string; url?: string };
        if (uploaded.key) setDraftLogoKey(uploaded.key);
        if (uploaded.url) setDraftLogoPreview(uploaded.url);
      }
    } catch {
      // Keep local preview if upload fails
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFormError("Brand guidelines PDF must be 10 MB or smaller.");
      return;
    }
    setDraftGuidelinesFile(file.name);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", `Brand Guidelines - ${file.name}`);
      formData.append("assetType", "Brand Asset");
      formData.append("eventTag", "Brand Guidelines");
      const res = await fastapiFetch("/storage/upload", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const uploaded = (await res.json()) as { key?: string };
        if (uploaded.key) setDraftGuidelinesKey(uploaded.key);
      }
    } catch {
      // Keep filename if upload fails
    }
  };

  const companyInitial = companyName.charAt(0).toUpperCase() || "D";
  const colorRoles = ["Primary", "Secondary", "Accent"] as const;

  const heroBanner = (
    <section className="rounded-2xl border border-[#F1D5BC] bg-gradient-to-r from-[#FDF1E4] via-[#FCE5CE] to-[#F7CEAE] px-4 py-4 sm:px-8 sm:py-5 shadow-[0_2px_12px_rgba(89,9,7,0.03)] flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-7">
      <div className="relative w-16 h-20 sm:w-24 sm:h-28 shrink-0">
        <Image
          src="/images/dashboard/agent-mascot.png"
          alt="DesiQo AI Mascot"
          fill
          sizes="96px"
          className="object-contain drop-shadow-md"
        />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold tracking-wide uppercase text-[#6E1A14]">
          BUSINESS PROFILE
        </p>
        <h1 className="text-xl sm:text-[22px] font-black text-[#4B0807] tracking-tight mt-1 leading-snug">
          Give DesiQo the right business &amp; brand context
        </h1>
        <p className="text-xs text-[#6B5A4E] mt-1.5 leading-relaxed max-w-[540px]">
          Keep your business details, brand identity and content preferences up to
          date for more relevant, on-brand AI content.
        </p>
      </div>
    </section>
  );

  // Page 5: Full Edit Profile Page
  if (isEditing) {
    return (
      <form onSubmit={handleSaveEdit} noValidate className="w-full min-w-0 space-y-4">
        {heroBanner}

        {formError && (
          <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
            {formError}
          </div>
        )}

        {/* Section 1: Business Overview */}
        <section className="bg-white border border-[#EEE2D2] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FAF1E4] text-[#590907] flex items-center justify-center shrink-0">
              <Building2 size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#4B0807]">
                Business Overview
              </h2>
              <p className="text-[11px] text-[#7A7269]">
                Core details about your business and what you offer.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Business Name <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Industry &amp; Business Category <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="relative">
                <select
                  value={draftIndustry}
                  onChange={(e) => setDraftIndustry(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 pr-9 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                >
                  {!INDUSTRY_OPTIONS.includes(draftIndustry) && (
                    <option value={draftIndustry}>{draftIndustry}</option>
                  )}
                  {INDUSTRY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Business Description <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                rows={2}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                className="w-full rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Products &amp; Services <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                rows={2}
                value={draftProducts}
                onChange={(e) => setDraftProducts(e.target.value)}
                className="w-full rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Contact Information */}
        <section className="bg-white border border-[#EEE2D2] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FAF1E4] text-[#590907] flex items-center justify-center shrink-0">
              <Phone size={15} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#4B0807]">
                Contact Information
              </h2>
              <p className="text-[11px] text-[#7A7269]">
                How customers and partners can reach you.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Website
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5">
                <Globe size={13} className="text-[#8E857D] shrink-0" />
                <input
                  type="text"
                  value={draftWebsite}
                  onChange={(e) => setDraftWebsite(e.target.value)}
                  className="w-full bg-transparent text-xs text-[#220709] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Company Email <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5">
                <Mail size={13} className="text-[#8E857D] shrink-0" />
                <input
                  type="email"
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  className="w-full bg-transparent text-xs text-[#220709] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Contact Number <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5">
                <Phone size={13} className="text-[#8E857D] shrink-0" />
                <input
                  type="text"
                  value={draftContact}
                  onChange={(e) => setDraftContact(e.target.value)}
                  className="w-full bg-transparent text-xs text-[#220709] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Address <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5">
                <MapPin size={13} className="text-[#8E857D] shrink-0" />
                <input
                  type="text"
                  value={draftAddress}
                  onChange={(e) => setDraftAddress(e.target.value)}
                  className="w-full bg-transparent text-xs text-[#220709] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                City <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5">
                <Building2 size={13} className="text-[#8E857D] shrink-0" />
                <input
                  type="text"
                  name="city"
                  aria-label="City"
                  value={draftCity}
                  onChange={(e) => setDraftCity(e.target.value)}
                  className="w-full bg-transparent text-xs text-[#220709] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Country <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="relative">
                <select
                  value={draftCountry}
                  onChange={(e) => setDraftCountry(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 pr-9 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                >
                  {!COUNTRY_OPTIONS.includes(draftCountry) && (
                    <option value={draftCountry}>{draftCountry}</option>
                  )}
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Brand Identity */}
        <section className="bg-white border border-[#EEE2D2] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FAF1E4] text-[#590907] flex items-center justify-center shrink-0">
              <Palette size={15} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#4B0807]">
                Brand Identity
              </h2>
              <p className="text-[11px] text-[#7A7269]">
                Your brand&apos;s visual and content identity.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4B0807] mb-2">
              Brand Colours <span className="text-[#B91C1C]">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {colorRoles.map((role, idx) => {
                const rawHex =
                  draftColors[idx] || BUSINESS_PROFILE_DEFAULTS.brandColors[idx];
                const hex = /^#[0-9A-Fa-f]{6}$/.test(rawHex)
                  ? rawHex.toUpperCase()
                  : BUSINESS_PROFILE_DEFAULTS.brandColors[idx];
                const inputId = `brand-color-picker-${idx}`;
                const handleColorPick = (
                  e: React.FormEvent<HTMLInputElement>
                ) => {
                  const picked = e.currentTarget.value.toUpperCase();
                  setDraftColors((prev) =>
                    prev.map((c, i) => (i === idx ? picked : c))
                  );
                };
                return (
                  <div
                    key={role}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <label
                        htmlFor={inputId}
                        title={`Pick ${role} color`}
                        className="w-7 h-7 rounded-lg border border-black/10 shrink-0 cursor-pointer"
                        style={{ backgroundColor: hex }}
                      />
                      <div className="min-w-0 leading-tight">
                        <p className="text-xs font-bold text-[#4B0807]">
                          {role}
                        </p>
                        <p className="text-[10px] font-mono text-[#7A7269] uppercase">
                          {hex}
                        </p>
                      </div>
                    </div>
                    <label
                      htmlFor={inputId}
                      title={`Edit ${role} color`}
                      className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#EFE4D6]/85 hover:bg-[#E6D3BC] text-[#590907] transition-colors cursor-pointer shrink-0 overflow-hidden"
                    >
                      <input
                        id={inputId}
                        type="color"
                        value={hex}
                        onInput={handleColorPick}
                        onChange={handleColorPick}
                        aria-label={`Edit ${role} color`}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <Pencil size={13} className="pointer-events-none" />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Brand Font Pairing <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="relative">
                <select
                  value={draftFont}
                  onChange={(e) => setDraftFont(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 pr-9 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                >
                  {!FONT_PAIRINGS.includes(draftFont) && (
                    <option value={draftFont}>{draftFont}</option>
                  )}
                  {FONT_PAIRINGS.map((fp) => (
                    <option key={fp} value={fp}>
                      {fp}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Preferred Language <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="relative">
                <select
                  value={draftLanguage}
                  onChange={(e) => setDraftLanguage(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 pr-9 text-xs text-[#220709] outline-none focus:border-[#590907] cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Content Preferences &amp; Tone <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                rows={3}
                value={draftTone}
                onChange={(e) => setDraftTone(e.target.value)}
                className="w-full rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Brand Guidelines <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                rows={3}
                value={draftGuidelinesText}
                onChange={(e) => setDraftGuidelinesText(e.target.value)}
                className="w-full rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
              />
            </div>
          </div>
        </section>

        {/* Section 4: Audience & Goals */}
        <section className="bg-white border border-[#EEE2D2] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FAF1E4] text-[#590907] flex items-center justify-center shrink-0">
              <Target size={15} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#4B0807]">
                Audience &amp; Goals
              </h2>
              <p className="text-[11px] text-[#7A7269]">
                Define your target audience, key goals and preferred social platforms.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Target Audience <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                rows={2}
                value={draftAudience}
                onChange={(e) => setDraftAudience(e.target.value)}
                className="w-full rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
                Business Goals <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                rows={2}
                value={draftGoals}
                onChange={(e) => setDraftGoals(e.target.value)}
                className="w-full rounded-xl border border-[#E5D7C4] bg-[#FCF9F4] px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4B0807] mb-2">
              Preferred Social Platforms <span className="text-[#B91C1C]">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-w-3xl">
              {ALL_PLATFORM_OPTIONS.map((plat) => {
                const selected = draftPlatforms.includes(plat.id);
                return (
                  <button
                    key={plat.id}
                    type="button"
                    onClick={() => toggleDraftPlatform(plat.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      selected
                        ? "bg-white border-[#590907]/45 text-[#4B0807] shadow-2xs"
                        : "bg-[#FCF9F4] border-[#E5D7C4] text-[#6B655E] hover:border-[#590907]/30"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <SocialIconBadge id={plat.id} size="sm" />
                      <span className="truncate">{plat.editLabel}</span>
                    </span>
                    <span
                      className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 ${
                        selected
                          ? "bg-[#590907] border-[#590907] text-white"
                          : "bg-white border-[#CFC3B4]"
                      }`}
                    >
                      {selected && <Check size={10} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 5: Brand Assets */}
        <section className="bg-white border border-[#EEE2D2] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FAF1E4] text-[#590907] flex items-center justify-center shrink-0">
              <ImageIcon size={15} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#4B0807]">Brand Assets</h2>
              <p className="text-[11px] text-[#7A7269]">
                Upload your brand assets to keep your content consistent across all
                platforms.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Company Logo Card */}
            <div className="rounded-2xl border border-[#EAE0D0] bg-[#FCF9F4] p-4 flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-[#590907] text-[#FAF4EB] text-xl font-black flex items-center justify-center shrink-0 overflow-hidden">
                {draftLogoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draftLogoPreview}
                    alt={draftName}
                    className="w-full h-full object-contain bg-white"
                  />
                ) : (
                  <span>{draftName.charAt(0).toUpperCase() || "D"}</span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#4B0807]">Company Logo</p>
                <p className="text-[11px] text-[#7A7269] truncate">
                  {draftLogoName || "PNG, JPG or SVG (Max 5MB)"}
                </p>

                <input
                  ref={logoFileRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.svg"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => logoFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#E2D3BE] text-[11px] font-semibold text-[#4B0807] hover:bg-[#FAF1E4] cursor-pointer"
                  >
                    <Upload size={11} />
                    <span>Replace</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftLogoPreview(null);
                      setDraftLogoName(null);
                    }}
                    aria-label="Remove uploaded logo"
                    className="p-1.5 rounded-lg bg-white border border-[#E2D3BE] text-[#7A7269] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>

            {/* Brand Guidelines PDF Card */}
            <div className="rounded-2xl border border-[#EAE0D0] bg-[#FCF9F4] p-4 flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-[#F4E6D6] text-[#590907] flex items-center justify-center shrink-0">
                <FileText size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#4B0807]">
                  Brand Guidelines
                </p>
                <p className="text-[11px] text-[#7A7269] truncate">
                  {draftGuidelinesFile || "PDF (Max 10 MB)"}
                </p>

                <input
                  ref={pdfFileRef}
                  type="file"
                  accept=".pdf"
                  onChange={handlePdfUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => pdfFileRef.current?.click()}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#E2D3BE] text-[11px] font-semibold text-[#4B0807] hover:bg-[#FAF1E4] cursor-pointer"
                >
                  <Upload size={11} />
                  <span>Upload PDF</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Sticky-Style Action Bar */}
        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-5 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#6B655E]">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            <span>
              Last saved: <strong className="text-[#4B0807]">{lastSavedAt}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-5 py-2 rounded-xl bg-white border border-[#E2D3BE] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs cursor-pointer"
            >
              <Check size={13} strokeWidth={2.5} />
              <span>Save Changes</span>
            </button>
          </div>
        </div>
      </form>
    );
  }

  // Pages 1–4: Overview, Brand Identity, Digital Presence, Brand Assets
  return (
    <div className="w-full min-w-0 space-y-4">
      {heroBanner}

      {/* Company Identity & Profile Completion Summary Card */}
      <section className="rounded-2xl border border-[#E8D7C5] bg-[#FAF5EE] bg-[radial-gradient(ellipse_at_92%_95%,rgba(128,53,50,0.68)_0%,rgba(196,154,145,0.38)_34%,rgba(250,245,238,0)_68%)] px-6 py-5 sm:px-7 sm:py-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-[#4E0806] text-[#FAF4EB] text-2xl font-black flex items-center justify-center shrink-0 shadow-sm overflow-hidden">
            {profile.companyLogoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.companyLogoPreview}
                alt={companyName}
                className="w-full h-full object-contain bg-white"
              />
            ) : (
              <span>{companyInitial}</span>
            )}
          </div>

          <div className="min-w-0">
            <h2 className="text-xl font-black text-[#4B0807] tracking-tight truncate">
              {companyName}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 mt-1.5 rounded-full bg-[#EFE1CE] text-[#4B0807] text-[11px] font-semibold">
              <Layers size={11} />
              <span>{industry}</span>
            </span>
            <div className="mt-1.5">
              <a
                href={websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[#5E524B] hover:text-[#4B0807] underline decoration-[#8E7D70]/50"
              >
                <Link2 size={12} />
                <span className="truncate">{websiteUrl}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-5 lg:gap-7">
          <div className="w-full sm:w-64">
            <p className="text-[11px] text-[#6B5F56]">Profile Completion</p>
            <p className="text-xl sm:text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
              {completionPercent}%
            </p>
            <div className="w-full h-2 rounded-full bg-black/8 mt-1.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#4E0806] transition-all duration-300"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
            <p className="inline-flex items-center gap-1 text-[11px] text-[#5A4D45] mt-1.5">
              <CheckCircle2 size={12} className="text-[#4E0806]" />
              <span>
                {completionPercent === 100
                  ? "All business details are complete."
                  : "Complete remaining details in Edit Profile."}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={openEditMode}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#4E0806] hover:bg-[#3A0504] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <Pencil size={13} />
            <span>Edit Profile</span>
          </button>
        </div>
      </section>

      {/* 4 Sub-Page Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Business Profile Sections"
        className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-2.5 border-b border-[#EAE0D0]"
      >
        {SUB_TABS.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <React.Fragment key={tab.id}>
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className="hidden sm:inline-block h-4 w-[1px] bg-[#DFD2C1]"
                />
              )}
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                    : "text-[#5A5149] hover:text-[#4B0807] hover:bg-[#F3E8D8]/70"
                }`}
              >
                <SubTabIcon id={tab.id} />
                <span>{tab.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === "overview" && (
        <section className="bg-[#FBF6F0] border border-[#EADBCC] rounded-2xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-start gap-3 pb-2">
            <div className="w-9 h-9 rounded-xl bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
              <Briefcase size={16} />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#590907]">
                Business Snapshot
              </h3>
              <p className="text-xs text-[#705B4F]">
                A quick view of what your business does and who it serves.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#EFE2D4] text-xs">
            {[
              {
                icon: <FileText size={13} />,
                label: "Business Description",
                value: businessDescription,
              },
              {
                icon: <Box size={13} />,
                label: "Products & Services",
                value: productsServices,
              },
              {
                icon: <Users size={13} />,
                label: "Target Audience",
                value: targetAudience,
              },
              {
                icon: <Target size={13} />,
                label: "Business Goals",
                value: businessGoals,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="py-3.5 grid grid-cols-1 sm:grid-cols-[190px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-start"
              >
                <span className="inline-flex items-center gap-2 font-bold text-[#590907]">
                  <span className="text-[#6B211E]">{row.icon}</span>
                  <span>{row.label}</span>
                </span>
                <p className="text-[#2D231E] leading-relaxed">{row.value}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab 2: Brand Identity */}
      {activeTab === "brand-identity" && (
        <section className="bg-[#FBF6F0] border border-[#EADBCC] rounded-2xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-start gap-3 pb-3">
            <div className="w-9 h-9 rounded-xl bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
              <Palette size={16} />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#590907]">
                Brand Identity
              </h3>
              <p className="text-xs text-[#705B4F]">
                Your brand&apos;s visual and content identity at a glance.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* Left: Brand Colours Bar */}
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-bold text-[#590907]">Brand Colours</p>

              <div className="relative rounded-2xl overflow-hidden flex h-14 border border-[#DFCBB2] shadow-2xs">
                <div
                  className="h-full w-[19%] shrink-0"
                  style={{ backgroundColor: brandColors[0] }}
                />
                <div
                  className="h-full w-[20%] -ml-3 rounded-l-2xl shrink-0"
                  style={{ backgroundColor: brandColors[1] }}
                />
                <div
                  className="h-full flex-1 -ml-3 rounded-2xl"
                  style={{ backgroundColor: brandColors[2] }}
                />
              </div>

              <div className="flex items-start justify-center gap-4 sm:gap-5 pt-1 text-center">
                {colorRoles.map((role, idx) => (
                  <div key={role} className="min-w-[54px]">
                    <p className="text-[11px] font-bold text-[#2D231E] uppercase">
                      {brandColors[idx]}
                    </p>
                    <p className="text-[10px] text-[#705B4F]">{role}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Font Pairing, Language, Tone, Guidelines */}
            <div className="lg:col-span-7 lg:border-l lg:border-[#EFE2D4] lg:pl-7 space-y-4 text-xs">
              <div>
                <p className="inline-flex items-center gap-1.5 font-bold text-[#590907]">
                  <Type size={13} className="text-[#6B211E]" />
                  <span>Brand Font Pairing</span>
                </p>
                <p className="text-[#2D231E] mt-1">{brandFont}</p>
              </div>

              <div>
                <p className="inline-flex items-center gap-1.5 font-bold text-[#590907]">
                  <Languages size={13} className="text-[#6B211E]" />
                  <span>Preferred Language</span>
                </p>
                <p className="text-[#2D231E] mt-1">{preferredLanguage}</p>
              </div>

              <div>
                <p className="inline-flex items-center gap-1.5 font-bold text-[#590907]">
                  <MessageSquareText size={13} className="text-[#6B211E]" />
                  <span>Content Preferences &amp; Tone</span>
                </p>
                <p className="text-[#2D231E] mt-1 leading-relaxed">
                  {contentTone}
                </p>
              </div>

              <div>
                <p className="inline-flex items-center gap-1.5 font-bold text-[#590907]">
                  <BookOpen size={13} className="text-[#6B211E]" />
                  <span>Brand Guidelines</span>
                </p>
                <p className="text-[#2D231E] mt-1 leading-relaxed">
                  {brandGuidelinesText}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Tab 3: Digital Presence */}
      {activeTab === "digital-presence" && (
        <section className="bg-[#FBF6F0] border border-[#EADBCC] rounded-2xl p-5 sm:p-6 shadow-xs">
          <div className="flex items-start gap-3 pb-3">
            <div className="w-9 h-9 rounded-xl bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
              <Radio size={16} />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#590907]">
                Digital Presence
              </h3>
              <p className="text-xs text-[#705B4F]">
                Your contact details and preferred social platforms.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-3">
            {/* Left: Contact Information Table */}
            <div className="lg:col-span-6 space-y-3.5 text-xs min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-[145px_minmax(0,1fr)] gap-1 sm:gap-3 items-start sm:items-center">
                <span className="inline-flex items-center gap-2 font-bold text-[#590907]">
                  <Globe size={13} className="text-[#6B211E]" />
                  <span>Website</span>
                </span>
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#2D231E] hover:text-[#590907] underline decoration-[#705B4F]/60 underline-offset-2 truncate min-w-0"
                >
                  <span className="truncate">{websiteUrl}</span>
                  <ExternalLink size={12} className="shrink-0 text-[#590907]" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[145px_minmax(0,1fr)] gap-1 sm:gap-3 items-start sm:items-center">
                <span className="inline-flex items-center gap-2 font-bold text-[#590907]">
                  <Mail size={13} className="text-[#6B211E]" />
                  <span>Company Email</span>
                </span>
                <span className="text-[#2D231E] break-all">{companyEmail}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[145px_minmax(0,1fr)] gap-1 sm:gap-3 items-start sm:items-center">
                <span className="inline-flex items-center gap-2 font-bold text-[#590907]">
                  <Phone size={13} className="text-[#6B211E]" />
                  <span>Contact Number</span>
                </span>
                <span className="text-[#2D231E]">{contactNumber}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[145px_minmax(0,1fr)] gap-1 sm:gap-3 items-start">
                <span className="inline-flex items-center gap-2 font-bold text-[#590907]">
                  <MapPin size={13} className="text-[#6B211E]" />
                  <span>Address</span>
                </span>
                <span className="text-[#2D231E] break-words">{companyAddress}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[145px_minmax(0,1fr)] gap-1 sm:gap-3 items-start sm:items-center">
                <span className="inline-flex items-center gap-2 font-bold text-[#590907]">
                  <Building2 size={13} className="text-[#6B211E]" />
                  <span>City / Country</span>
                </span>
                <span className="text-[#2D231E]">
                  {city}, {country}
                </span>
              </div>
            </div>

            {/* Right: Preferred Social Platforms */}
            <div className="lg:col-span-6 lg:border-l lg:border-[#EFE2D4] lg:pl-7 space-y-3">
              <p className="inline-flex items-center gap-2 text-xs font-bold text-[#590907]">
                <Share2 size={13} className="text-[#6B211E]" />
                <span>Preferred Social Platforms</span>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ALL_PLATFORM_OPTIONS.filter((p) =>
                  preferredPlatforms.includes(p.id)
                ).map((plat) => (
                  <div
                    key={plat.id}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[#EEE1D4] bg-white shadow-[0_1px_2px_rgba(89,9,7,0.03)]"
                  >
                    <SocialIconBadge id={plat.id} size="sm" variant="clean" />
                    <span className="text-xs font-medium text-[#2D231E]">
                      {plat.viewLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Tab 4: Brand Assets */}
      {activeTab === "brand-assets" && (
        <section className="bg-[#FBF6F0] border border-[#EADBCC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F3E3D3] text-[#590907] flex items-center justify-center shrink-0">
                <ImageIcon size={16} />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#590907]">
                  Brand Asset Library
                </h3>
                <p className="text-xs text-[#705B4F]">
                  Your brand assets for consistent, on-brand content.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("media-library")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-transparent border border-[#6E1A14] hover:bg-[#F3E3D3]/60 text-xs font-bold text-[#590907] transition-colors cursor-pointer"
            >
              <span>View All Assets</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {BUSINESS_ASSET_TILES.map((asset) => (
              <div
                key={asset.id}
                onClick={() => onNavigate("media-library")}
                className="group relative aspect-square rounded-2xl overflow-hidden border border-[#EADBCC] bg-[#F7EFE4] cursor-pointer shadow-2xs"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={asset.image}
                  alt={`${asset.line1} ${asset.line2}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/35 to-transparent flex flex-col items-center justify-end pb-3 gap-0.5 text-center">
                  <span className="text-xs font-medium text-white leading-tight drop-shadow-xs">
                    {asset.line1}
                  </span>
                  <span className="text-xs font-medium text-white leading-tight drop-shadow-xs">
                    {asset.line2}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
