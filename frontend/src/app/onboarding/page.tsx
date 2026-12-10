"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Box,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Layers,
  Link2,
  Mail,
  MapPin,
  Palette,
  Paperclip,
  Pencil,
  Plus,
  Share2,
  Target,
  User,
  X,
} from "lucide-react";
import {
  BillingCycle,
  SubscriptionPlanId,
  SubscriptionPlansStep,
} from "@/components/onboarding/SubscriptionPlansStep";
import { OnboardingHeader } from "@/components/onboarding/OnboardingHeader";

const STEPS = [
  { id: 1, label: "Business Details" },
  { id: 2, label: "Channels" },
] as const;

const INDUSTRIES = [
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

const COUNTRY_CODES = [
  { code: "+91", label: "IN +91" },
  { code: "+1", label: "US +1" },
  { code: "+44", label: "UK +44" },
  { code: "+971", label: "AE +971" },
  { code: "+65", label: "SG +65" },
  { code: "+61", label: "AU +61" },
];

const BUSINESS_TYPES = [
  "B2C (Business to Consumer)",
  "B2B (Business to Business)",
  "D2C (Direct to Consumer)",
  "SaaS / Tech Product",
  "Service Agency",
  "Local / Brick & Mortar",
  "Enterprise / Non-Profit",
];

const TARGET_AUDIENCES = [
  "Startups & Founders",
  "Enterprise & B2B Decision Makers",
  "Gen Z & Millennials (18–34)",
  "Working Professionals (25–45)",
  "Families & Everyday Consumers",
  "Local & Regional Community",
  "Global Digital Audience",
];

const BRAND_FONTS = [
  "Plus Jakarta Sans",
  "Inter",
  "Playfair Display",
  "Poppins",
  "Montserrat",
  "DM Sans",
  "Merriweather",
];

const DEFAULT_BRAND_COLORS = ["#590907", "#C5CCC2", "#E3C598"];

const SOCIAL_PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "twitter", label: "Twitter" },
] as const;

const CHANNEL_CARDS = [
  {
    id: "instagram",
    name: "Instagram",
    desc: "Connect your Instagram business account to manage content, insights and engagement.",
    placeholder: "e.g. https://instagram.com/yourbrand or @yourbrand",
  },
  {
    id: "facebook",
    name: "Facebook",
    desc: "Connect your Facebook Page to manage posts, ads and audience engagement.",
    placeholder: "e.g. https://facebook.com/yourbrand",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    desc: "Connect your LinkedIn Company Page to showcase your business, updates and opportunities.",
    placeholder: "e.g. https://linkedin.com/company/yourbrand",
  },
] as const;

function SocialChannelBadge({ id }: { id: string }) {
  if (id === "instagram") {
    return (
      <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center shrink-0 shadow-xs">
        <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      </div>
    );
  }
  if (id === "facebook") {
    return (
      <div className="w-12 h-12 rounded-xl bg-[#1877F2] flex items-center justify-center shrink-0 shadow-xs">
        <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center">
          <span className="text-[#1877F2] text-xl font-black leading-none translate-y-[1px]">
            f
          </span>
        </div>
      </div>
    );
  }
  if (id === "linkedin") {
    return (
      <div className="w-12 h-12 rounded-xl bg-[#0A66C2] flex items-center justify-center shrink-0 shadow-xs">
        <span className="text-white text-xl font-black tracking-tight leading-none">
          in
        </span>
      </div>
    );
  }
  return (
    <div className="w-12 h-12 rounded-xl bg-[#111111] flex items-center justify-center shrink-0 shadow-xs">
      <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    </div>
  );
}

function PlatformIcon({ id }: { id: string }) {
  if (id === "instagram") {
    return (
      <span className="w-4 h-4 rounded-[4px] bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center shrink-0">
        <span className="w-2 h-2 rounded-full border-[1.5px] border-white" />
      </span>
    );
  }
  if (id === "facebook") {
    return (
      <span className="w-4 h-4 rounded-[4px] bg-[#1877F2] text-white text-[10px] font-black flex items-center justify-center leading-none shrink-0">
        f
      </span>
    );
  }
  if (id === "linkedin") {
    return (
      <span className="w-4 h-4 rounded-[3px] bg-[#0A66C2] text-white text-[9px] font-black flex items-center justify-center leading-none shrink-0">
        in
      </span>
    );
  }
  return (
    <span className="w-4 h-4 rounded-[3px] text-[#111111] text-[11px] font-black flex items-center justify-center leading-none shrink-0">
      𝕏
    </span>
  );
}

function normalizeWebsiteUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function StepBadge({ num }: { num: string }) {
  return (
    <span className="w-7 h-7 rounded-full bg-[#EFE4D6] text-[#6B5B53] text-[11px] font-bold flex items-center justify-center shrink-0">
      {num}
    </span>
  );
}

function FieldLabel({
  children,
  required = false,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block text-[11px] sm:text-xs font-bold text-[#3B1816] mb-1.5">
      {children}
      {required && <span className="text-[#9E1B18] ml-0.5">*</span>}
    </label>
  );
}

function PreviewCardHeader({
  icon,
  title,
  onEdit,
}: {
  icon: React.ReactNode;
  title: string;
  onEdit: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-4">
      <div className="flex items-center gap-2 text-[#4B0807]">
        <span className="text-[#590907] shrink-0">{icon}</span>
        <h2 className="text-xs sm:text-[13px] font-bold tracking-tight">
          {title}
        </h2>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A7269] hover:text-[#590907] transition-colors cursor-pointer"
      >
        <Pencil size={11} />
        <span>Edit</span>
      </button>
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();

  // Step state: 1 = Website Link, 2 = Business Details, 3 = Channels, 4 = Preview & Confirm, 5 = Subscription Plans
  const [step, setStep] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionPlanId | null>(null);

  // Step 1
  const [websiteUrl, setWebsiteUrl] = useState("");

  // Step 2 — 01 Basic Company Details
  const [companyName, setCompanyName] = useState("");
  const [companyLogoName, setCompanyLogoName] = useState<string | null>(null);
  const [companyLogoPreview, setCompanyLogoPreview] = useState<string | null>(null);
  const [industry, setIndustry] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [contactNumber, setContactNumber] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");

  // Step 2 — 02 Owner Details
  const [ownerName, setOwnerName] = useState("");

  // Step 2 — 03 Business Details
  const [businessType, setBusinessType] = useState("");
  const [productsServices, setProductsServices] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [businessGoals, setBusinessGoals] = useState("");
  const [preferredPlatforms, setPreferredPlatforms] = useState<string[]>([]);

  // Step 2 — 04 Brand Assets
  const [brandColors, setBrandColors] = useState<string[]>(DEFAULT_BRAND_COLORS);
  const [brandFont, setBrandFont] = useState("");
  const [companyLogoKey, setCompanyLogoKey] = useState<string | null>(null);
  const [guidelinesFileKey, setGuidelinesFileKey] = useState<string | null>(null);
  const [guidelinesFileName, setGuidelinesFileName] = useState<string | null>(null);
  const [guidelinesFileUrl, setGuidelinesFileUrl] = useState<string | null>(null);
  const [eventCalendarFileKey, setEventCalendarFileKey] = useState<string | null>(null);
  const [eventCalendarFileName, setEventCalendarFileName] = useState<string | null>(null);
  const [eventCalendarFileUrl, setEventCalendarFileUrl] = useState<string | null>(null);

  // Step 2 — 05 Account Setup
  const [createCustomerAccount, setCreateCustomerAccount] = useState(true);
  const [startupId, setStartupId] = useState("");
  const [copiedId, setCopiedId] = useState(false);

  // Step 3 — Social Channels Connection
  const [connectedAccounts, setConnectedAccounts] = useState<
    Record<string, string>
  >({});
  const [activeConnectId, setActiveConnectId] = useState<string | null>(null);
  const [accountHandleInput, setAccountHandleInput] = useState("");

  // Hidden file input & scroll container refs
  const logoInputRef = useRef<HTMLInputElement>(null);
  const colorPickerRef = useRef<HTMLInputElement>(null);
  const guidelinesInputRef = useRef<HTMLInputElement>(null);
  const eventCalendarInputRef = useRef<HTMLInputElement>(null);
  const stepContentRef = useRef<HTMLDivElement>(null);
  const launchTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const draftLoadedRef = useRef(false);

  // Hydrate server-assigned tenant startupId and user identity from FastAPI
  useEffect(() => {
    let active = true;
    fastapiFetch("/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            startupId?: string;
            user?: { name?: string | null; email?: string | null };
          } | null
        ) => {
          if (!active || !data) return;
          if (data.startupId) {
            setStartupId(data.startupId);
          }
          if (data.user?.name) {
            setOwnerName((prev) => prev || data.user?.name || "");
          }
          if (data.user?.email) {
            setCompanyEmail((prev) => prev || data.user?.email || "");
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Prefetch dashboard, redirect immediately if onboarding is already complete,
  // and otherwise restore any saved onboarding draft so refresh never loses progress.
  useEffect(() => {
    router.prefetch("/dashboard");

    const initTimer = window.setTimeout(() => {
      try {
        const completedRaw = window.localStorage.getItem(
          "desiqo_onboarding_profile"
        );
        if (completedRaw) {
          const parsedProfile = JSON.parse(completedRaw) as {
            onboardingCompleted?: boolean;
            completedAt?: string;
          };
          if (parsedProfile.onboardingCompleted || parsedProfile.completedAt) {
            router.replace("/dashboard");
            return;
          }
        }

        const draftRaw = window.localStorage.getItem("desiqo_onboarding_draft");
        if (draftRaw) {
          const draft = JSON.parse(draftRaw) as {
            step?: number;
            websiteUrl?: string;
            companyName?: string;
            companyLogoName?: string | null;
            companyLogoPreview?: string | null;
            industry?: string;
            companyEmail?: string;
            countryCode?: string;
            contactNumber?: string;
            companyAddress?: string;
            ownerName?: string;
            businessType?: string;
            productsServices?: string;
            targetAudience?: string;
            businessGoals?: string;
            preferredPlatforms?: string[];
            brandColors?: string[];
            brandFont?: string;
            guidelinesFileName?: string | null;
            eventCalendarFileName?: string | null;
            createCustomerAccount?: boolean;
            connectedAccounts?: Record<string, string>;
          };

          if (typeof draft.websiteUrl === "string") setWebsiteUrl(draft.websiteUrl);
          if (typeof draft.companyName === "string") setCompanyName(draft.companyName);
          if (draft.companyLogoName !== undefined) setCompanyLogoName(draft.companyLogoName);
          if (draft.companyLogoPreview !== undefined) setCompanyLogoPreview(draft.companyLogoPreview);
          if (typeof draft.industry === "string") setIndustry(draft.industry);
          if (typeof draft.companyEmail === "string") setCompanyEmail(draft.companyEmail);
          if (typeof draft.countryCode === "string") setCountryCode(draft.countryCode);
          if (typeof draft.contactNumber === "string") setContactNumber(draft.contactNumber);
          if (typeof draft.companyAddress === "string") setCompanyAddress(draft.companyAddress);
          if (typeof draft.ownerName === "string") setOwnerName(draft.ownerName);
          if (typeof draft.businessType === "string") setBusinessType(draft.businessType);
          if (typeof draft.productsServices === "string") setProductsServices(draft.productsServices);
          if (typeof draft.targetAudience === "string") setTargetAudience(draft.targetAudience);
          if (typeof draft.businessGoals === "string") setBusinessGoals(draft.businessGoals);
          if (Array.isArray(draft.preferredPlatforms)) setPreferredPlatforms(draft.preferredPlatforms);
          if (Array.isArray(draft.brandColors) && draft.brandColors.length > 0) setBrandColors(draft.brandColors);
          if (typeof draft.brandFont === "string") setBrandFont(draft.brandFont);
          if (draft.guidelinesFileName !== undefined) setGuidelinesFileName(draft.guidelinesFileName);
          if (draft.eventCalendarFileName !== undefined) setEventCalendarFileName(draft.eventCalendarFileName);
          if (typeof draft.createCustomerAccount === "boolean") setCreateCustomerAccount(draft.createCustomerAccount);
          if (draft.connectedAccounts && typeof draft.connectedAccounts === "object") {
            setConnectedAccounts(draft.connectedAccounts);
          }
          if (typeof draft.step === "number" && draft.step >= 1 && draft.step <= 4) {
            setStep(draft.step);
          }
        } else {
          const signupRaw = window.sessionStorage.getItem("desiqo_signup_user");
          if (signupRaw) {
            const signupUser = JSON.parse(signupRaw) as {
              name?: string;
              email?: string;
            };
            if (signupUser.name) setOwnerName(signupUser.name);
            if (signupUser.email) setCompanyEmail(signupUser.email);
          }
        }
      } catch {
        // Ignore storage read errors
      } finally {
        draftLoadedRef.current = true;
      }
    }, 0);

    return () => {
      window.clearTimeout(initTimer);
      if (launchTimerRef.current !== null) window.clearTimeout(launchTimerRef.current);
      if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
    };
  }, [router]);

  // Save in-progress onboarding steps automatically so completed steps are preserved on reload
  useEffect(() => {
    if (!draftLoadedRef.current || completed) return;
    try {
      const safeLogoPreview =
        companyLogoPreview && companyLogoPreview.length <= 250000
          ? companyLogoPreview
          : null;
      window.localStorage.setItem(
        "desiqo_onboarding_draft",
        JSON.stringify({
          step,
          websiteUrl,
          companyName,
          companyLogoName,
          companyLogoPreview: safeLogoPreview,
          industry,
          companyEmail,
          countryCode,
          contactNumber,
          companyAddress,
          ownerName,
          businessType,
          productsServices,
          targetAudience,
          businessGoals,
          preferredPlatforms,
          brandColors,
          brandFont,
          guidelinesFileName,
          eventCalendarFileName,
          createCustomerAccount,
          connectedAccounts,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    completed,
    step,
    websiteUrl,
    companyName,
    companyLogoName,
    companyLogoPreview,
    industry,
    companyEmail,
    countryCode,
    contactNumber,
    companyAddress,
    ownerName,
    businessType,
    productsServices,
    targetAudience,
    businessGoals,
    preferredPlatforms,
    brandColors,
    brandFont,
    guidelinesFileName,
    eventCalendarFileName,
    createCustomerAccount,
    connectedAccounts,
  ]);

  const scrollStepContentToTop = (smooth = false) => {
    if (!stepContentRef.current) return;
    if (smooth) {
      stepContentRef.current.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      stepContentRef.current.scrollTop = 0;
    }
  };

  const uploadOnboardingAsset = async (
    file: File,
    title: string,
    endpoint = "/storage/upload"
  ): Promise<{ key?: string; url?: string } | null> => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (endpoint === "/storage/upload") {
        formData.append("title", title);
        formData.append("assetType", "Brand Asset");
        formData.append("eventTag", "Onboarding");
      }
      const res = await fastapiFetch(endpoint, { method: "POST", body: formData });
      if (!res.ok) return null;
      return (await res.json()) as { key?: string; url?: string };
    } catch {
      return null;
    }
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Company logo must be 5 MB or smaller.");
      scrollStepContentToTop();
      return;
    }
    setError(null);
    setCompanyLogoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCompanyLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
    const uploaded = await uploadOnboardingAsset(file, `Company Logo - ${file.name}`);
    if (uploaded?.key) setCompanyLogoKey(uploaded.key);
    if (uploaded?.url) setCompanyLogoPreview(uploaded.url);
  };

  const handleGuidelinesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Brand guidelines file must be 10 MB or smaller.");
      scrollStepContentToTop();
      return;
    }
    setError(null);
    setGuidelinesFileName(file.name);
    setGuidelinesFileUrl(URL.createObjectURL(file));
    const uploaded = await uploadOnboardingAsset(file, `Brand Guidelines - ${file.name}`);
    if (uploaded?.key) setGuidelinesFileKey(uploaded.key);
    if (uploaded?.url) setGuidelinesFileUrl(uploaded.url);
  };

  const handleEventCalendarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validExt = /\.(pdf|doc|docx|csv)$/i.test(file.name);
    if (!validExt) {
      setError("Event calendar must be a PDF, DOC, DOCX, or CSV file.");
      scrollStepContentToTop();
      e.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Event calendar file must be 10 MB or smaller.");
      scrollStepContentToTop();
      e.target.value = "";
      return;
    }
    setError(null);
    setEventCalendarFileName(file.name);
    setEventCalendarFileUrl(URL.createObjectURL(file));
    const uploaded = await uploadOnboardingAsset(
      file,
      `Event Calendar - ${file.name}`,
      "/events/upload"
    );
    if (uploaded?.key) setEventCalendarFileKey(uploaded.key);
    if (uploaded?.url) setEventCalendarFileUrl(uploaded.url);
  };

  const togglePreferredPlatform = (platformId: string) => {
    setError(null);
    setPreferredPlatforms((prev) =>
      prev.includes(platformId)
        ? prev.filter((p) => p !== platformId)
        : [...prev, platformId]
    );
  };

  const handleAddColor = (e: React.ChangeEvent<HTMLInputElement>) => {
    const color = e.target.value.toUpperCase();
    if (!brandColors.includes(color)) {
      setBrandColors((prev) => [...prev, color]);
    }
  };

  const handleRemoveColor = (colorToRemove: string) => {
    if (brandColors.length <= 1) return;
    setBrandColors((prev) => prev.filter((c) => c !== colorToRemove));
  };

  const handleCopyStartupId = async () => {
    try {
      await navigator.clipboard.writeText(startupId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1500);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  const handleBusinessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (websiteUrl.trim()) {
      const normalizedUrl = normalizeWebsiteUrl(websiteUrl);
      if (normalizedUrl) {
        setWebsiteUrl(normalizedUrl);
      }
    }

    setStep(2);
    scrollStepContentToTop();
  };

  const openConnectForm = (channelId: string) => {
    setError(null);
    setActiveConnectId(channelId);
    setAccountHandleInput(connectedAccounts[channelId] ?? "");
  };

  const saveAccountConnection = (channelId: string) => {
    const trimmed = accountHandleInput.trim();
    if (!trimmed) {
      setError("Please enter your social profile URL or handle to connect.");
      scrollStepContentToTop();
      return;
    }
    setError(null);
    setConnectedAccounts((prev) => ({ ...prev, [channelId]: trimmed }));
    setActiveConnectId(null);
    setAccountHandleInput("");
  };

  const disconnectAccount = (channelId: string) => {
    setError(null);
    setConnectedAccounts((prev) => {
      const next = { ...prev };
      delete next[channelId];
      return next;
    });
    if (activeConnectId === channelId) {
      setActiveConnectId(null);
      setAccountHandleInput("");
    }
  };

  const handleOpenPreview = () => {
    setError(null);
    setStep(3);
    scrollStepContentToTop();
  };

  const handleOpenSubscriptionStep = () => {
    setError(null);
    setStep(4);
    scrollStepContentToTop();
  };

  const handleFinalLaunch = async (
    plan: SubscriptionPlanId,
    billingCycle: BillingCycle
  ) => {
    if (completed) return;
    setError(null);
    setSelectedPlan(plan);
    try {
      localStorage.setItem(
        "desiqo_onboarding_profile",
        JSON.stringify({
          onboardingCompleted: true,
          websiteUrl,
          companyName: companyName.trim(),
          companyLogoName,
          industry,
          companyEmail: companyEmail.trim(),
          contactNumber: `${countryCode} ${contactNumber.trim()}`,
          companyAddress: companyAddress.trim(),
          ownerName: ownerName.trim(),
          businessType,
          productsServices: productsServices.trim(),
          targetAudience,
          businessGoals: businessGoals.trim(),
          preferredPlatforms,
          brandColors,
          brandFont,
          guidelinesFileName,
          eventCalendarFileName,
          createCustomerAccount,
          startupId,
          connectedAccounts,
          subscriptionPlan: plan,
          billingCycle,
          completedAt: new Date().toISOString(),
        })
      );
      localStorage.removeItem("desiqo_onboarding_draft");
    } catch {
      // Ignore storage write errors
    }

    try {
      await fastapiFetch("/onboarding/complete", {
        method: "PUT",
        body: JSON.stringify({
          startupId,
          ownerName: ownerName.trim(),
          companyName: companyName.trim(),
          industry,
          companyEmail: companyEmail.trim(),
          contactNumber: `${countryCode} ${contactNumber.trim()}`,
          companyAddress: companyAddress.trim(),
          websiteUrl,
          productsServices: productsServices.trim(),
          targetAudience,
          businessGoals: businessGoals.trim(),
          preferredPlatforms,
          brandColors,
          brandFont,
          companyLogoKey,
          companyLogoName,
          guidelinesFileKey,
          guidelinesFileName,
          eventCalendarFileKey,
          eventCalendarFileName,
          templatePreferences: {
            businessType,
            preferredPlatforms,
            brandColors,
            brandFont,
          },
          connectedAccounts,
          subscriptionPlan: plan,
          billingCycle,
        }),
      });
    } catch {
      // Navigation proceeds to dashboard where profile can also be synced
    }

    setCompleted(true);
    if (launchTimerRef.current !== null) window.clearTimeout(launchTimerRef.current);
    if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);

    launchTimerRef.current = window.setTimeout(() => {
      router.replace("/dashboard");
    }, 250);

    fallbackTimerRef.current = window.setTimeout(() => {
      if (window.location.pathname !== "/dashboard") {
        router.push("/dashboard");
      }
    }, 1800);
  };

  return (
    <main className="relative h-dvh w-full flex flex-col overflow-hidden overscroll-none selection:bg-[#590907] selection:text-[#FAF4EB]">
      {/* Fixed Cosmic Space Horizon Background */}
      <div className="fixed inset-0 -z-10 pointer-events-none select-none overflow-hidden bg-[#190205]">
        <Image
          src="/images/auth-space-bg.jpg"
          alt="Cosmic Horizon Landscape"
          fill
          priority
          className="object-cover object-bottom"
        />
      </div>

      {/* Fixed Top Header Bar matching auth header (Steps 1–3) */}
      {step <= 3 && (
        <OnboardingHeader
          onBack={() => {
            setError(null);
            if (step > 1) {
              setStep((prev) => prev - 1);
              window.requestAnimationFrame(() => scrollStepContentToTop());
              return;
            }
            router.push("/login?mode=signup");
          }}
        />
      )}

      {/* Steps 1, 2 & 3: Fixed Card Top Info + Independently Scrollable Body + Fixed Card Bottom Bar */}
      {step >= 1 && step <= 3 && (
        <div className="relative z-10 flex-1 min-h-0 w-full flex justify-center px-3 sm:px-6 py-2 sm:py-3">
          <div className="w-full max-w-[1000px] h-full flex flex-col overflow-hidden bg-[#FAF5ED]/96 backdrop-blur-2xl rounded-[24px] sm:rounded-[34px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35),0_0_0_1px_rgba(255,255,255,0.75)_inset,0_0_40px_rgba(89,9,7,0.08)] border border-[#590907]/10">
            {/* Fixed Card Top Section (Logo, 2-Step Stepper, Title & Subtitle) */}
            <div className="shrink-0 px-4 sm:px-9 pt-3.5 sm:pt-6 pb-3 sm:pb-4 border-b border-[#590907]/8">
              <div className="flex justify-center mb-2.5 sm:mb-4">
                <Link
                  href="/"
                  className="inline-block transition-transform duration-300 hover:scale-105"
                >
                  <Image
                    src="/images/desiqo-logo.png"
                    alt="DesiQo"
                    width={126}
                    height={36}
                    priority
                    className="h-7 sm:h-8 w-auto object-contain"
                  />
                </Link>
              </div>

              {step <= 2 && (
                <div className="relative flex items-start justify-between mx-auto mb-5 sm:mb-6 max-w-[420px]">
                  <div
                    className="absolute top-[14px] left-[25%] right-[25%] h-[1.5px] bg-[#E2D4C4] pointer-events-none"
                    aria-hidden="true"
                  />
                  <div
                    className="absolute top-[14px] left-[25%] h-[1.5px] bg-[#590907] transition-all duration-300 pointer-events-none"
                    style={{
                      width: step === 1 ? "0%" : "50%",
                    }}
                    aria-hidden="true"
                  />

                  {STEPS.map((item) => {
                    const isActive = step === item.id;
                    const isDone = step > item.id;

                    return (
                      <div
                        key={item.id}
                        className="relative z-10 w-1/2 flex flex-col items-center text-center"
                      >
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${isActive || isDone
                            ? "bg-[#590907] text-[#FAF4EB] shadow-sm"
                            : "bg-[#E5DACE] text-[#6E655E]"
                            }`}
                        >
                          {isDone ? <Check size={13} strokeWidth={3} /> : item.id}
                        </div>
                        <span
                          className={`mt-2 text-[11px] sm:text-xs whitespace-nowrap ${isActive || isDone
                            ? "font-bold text-[#590907]"
                            : "font-medium text-[#5A6054]"
                            }`}
                        >
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="text-center">
                <h1 className="text-xl sm:text-[28px] font-black text-[#4B0807] tracking-tight">
                  {step === 1
                    ? "Tell Us About Your Business"
                    : step === 2
                      ? "Connect Your Social Presence"
                      : "Preview & Confirm"}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-[#6B655E] mt-1 max-w-[460px] mx-auto">
                  {step === 1
                    ? "Help us understand your company, brand identity and business goals."
                    : step === 2
                      ? "Connect your business social media accounts to manage and grow your brand presence."
                      : "Review your business information before continuing."}
                </p>
              </div>

              {step === 3 && (
                <div className="flex items-center gap-3 mt-4">
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#590907]/15 to-[#590907]/25" />
                  <span className="text-[#590907] text-xs select-none">✦</span>
                  <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#590907]/15 to-[#590907]/25" />
                </div>
              )}
            </div>

            {/* Independently Scrollable Form / Content Area */}
            <div
              ref={stepContentRef}
              className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-gutter:stable] px-5 sm:px-9 py-4 sm:py-5"
            >
              {error && (
                <div className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center gap-2.5 text-xs text-red-800 font-medium">
                  <AlertCircle size={15} className="text-red-700 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {completed && (
                <div className="mb-4 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-800 font-medium">
                  <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                  <span>Workspace configured! Redirecting to dashboard...</span>
                </div>
              )}

              {/* STEP 1: Business Details (01 Website Link through 06 Account Setup) */}
              {step === 1 && (
                <form id="step1-business-form" onSubmit={handleBusinessSubmit} noValidate>
                  <div className="space-y-4">
                    {/* Section 01: Website Link */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                      <div className="flex items-start gap-3 mb-4">
                        <StepBadge num="01" />
                        <div>
                          <h2 className="text-sm font-bold text-[#590907] leading-tight">
                            Website Link
                          </h2>
                          <p className="text-[11px] text-[#7A7269] mt-0.5">
                            Provide your company&apos;s core information.
                          </p>
                        </div>
                      </div>

                      <div className="bg-white border border-[#590907]/15 rounded-full px-4 py-3 flex items-center gap-2.5 shadow-[inset_0_1px_2px_rgba(89,9,7,0.04)] focus-within:border-[#590907]/50 focus-within:ring-2 focus-within:ring-[#590907]/10 transition-all">
                        <Link2 size={15} className="text-[#8E857D] shrink-0" />
                        <input
                          type="text"
                          value={websiteUrl}
                          onChange={(e) => setWebsiteUrl(e.target.value)}
                          placeholder="Enter your website link (e.g. https://yourbusiness.com)"
                          className="w-full bg-transparent outline-none text-xs sm:text-[13px] text-[#220709] placeholder:text-[#8E857D]"
                        />
                      </div>
                    </section>

                    {/* Section 02: Basic Company Details */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                      <div className="flex items-start gap-3 mb-5">
                        <StepBadge num="02" />
                        <div>
                          <h2 className="text-sm font-bold text-[#590907] leading-tight">
                            Basic Company Details
                          </h2>
                          <p className="text-[11px] text-[#7A7269] mt-0.5">
                            Provide your company&apos;s core information.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                        {/* Company Name */}
                        <div>
                          <FieldLabel required>Company Name</FieldLabel>
                          <input
                            type="text"
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="Enter company name"
                            className="w-full bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]/50 focus:ring-2 focus:ring-[#590907]/10 transition-all"
                          />
                        </div>

                        {/* Company Logo Upload */}
                        <div>
                          <FieldLabel required>Company Logo</FieldLabel>
                          <input
                            ref={logoInputRef}
                            type="file"
                            accept=".jpg,.jpeg,.png,.svg"
                            onChange={handleLogoChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => logoInputRef.current?.click()}
                            className="w-full h-[54px] border border-dashed border-[#590907]/25 bg-[#F6EFE5]/80 hover:bg-white rounded-xl px-4 flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                          >
                            {companyLogoPreview ? (
                              <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={companyLogoPreview}
                                  alt="Uploaded logo"
                                  className="w-7 h-7 rounded object-contain bg-white border border-[#590907]/10"
                                />
                                <span className="text-xs font-semibold text-[#590907] truncate max-w-[200px]">
                                  {companyLogoName}
                                </span>
                              </>
                            ) : (
                              <div className="text-center">
                                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#590907]">
                                  <CloudUpload size={15} />
                                  <span>Upload Logo</span>
                                </div>
                                <p className="text-[10px] text-[#7A7269] mt-0.5">
                                  JPG or SVG (Max 5 MB)
                                </p>
                              </div>
                            )}
                          </button>
                        </div>

                        {/* Industry */}
                        <div>
                          <FieldLabel required>Industry</FieldLabel>
                          <div className="relative">
                            <select
                              value={industry}
                              onChange={(e) => setIndustry(e.target.value)}
                              className={`w-full appearance-none bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 pr-9 text-xs outline-none focus:border-[#590907]/50 focus:ring-2 focus:ring-[#590907]/10 transition-all cursor-pointer ${industry ? "text-[#220709]" : "text-[#8E857D]"
                                }`}
                            >
                              <option value="">Select industry</option>
                              {INDUSTRIES.map((ind) => (
                                <option key={ind} value={ind} className="text-[#220709]">
                                  {ind}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              size={14}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                            />
                          </div>
                        </div>

                        {/* Company Email */}
                        <div>
                          <FieldLabel required>Company Email</FieldLabel>
                          <div className="bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 flex items-center gap-2 focus-within:border-[#590907]/50 focus-within:ring-2 focus-within:ring-[#590907]/10 transition-all">
                            <Mail size={14} className="text-[#8E857D] shrink-0" />
                            <input
                              type="email"
                              value={companyEmail}
                              onChange={(e) => setCompanyEmail(e.target.value)}
                              placeholder="Enter company email"
                              className="w-full bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
                            />
                          </div>
                        </div>

                        {/* Contact Number */}
                        <div>
                          <FieldLabel required>Contact Number</FieldLabel>
                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                            <div className="relative shrink-0 flex items-center bg-white border border-[#590907]/15 rounded-xl focus-within:border-[#590907]/50">
                              {countryCode === "+91" && (
                                <span
                                  className="ml-2.5 w-4 h-3 rounded-[2px] overflow-hidden border border-black/10 flex flex-col shrink-0 pointer-events-none"
                                  aria-hidden="true"
                                >
                                  <span className="flex-1 bg-[#FF9933]" />
                                  <span className="flex-1 bg-white flex items-center justify-center">
                                    <span className="w-1 h-1 rounded-full bg-[#000080]" />
                                  </span>
                                  <span className="flex-1 bg-[#138808]" />
                                </span>
                              )}
                              <select
                                value={countryCode}
                                onChange={(e) => setCountryCode(e.target.value)}
                                aria-label="Country code"
                                className={`appearance-none bg-transparent pr-7 py-2.5 text-xs font-medium text-[#220709] outline-none cursor-pointer ${countryCode === "+91" ? "pl-1.5" : "pl-3"
                                  }`}
                              >
                                {COUNTRY_CODES.map((c) => (
                                  <option key={c.code} value={c.code}>
                                    {c.code === "+91" ? "+91" : c.label}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown
                                size={12}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                              />
                            </div>
                            <input
                              type="tel"
                              value={contactNumber}
                              onChange={(e) => setContactNumber(e.target.value)}
                              placeholder="Enter contact number"
                              className="min-w-[140px] flex-1 bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]/50 focus:ring-2 focus:ring-[#590907]/10 transition-all"
                            />
                          </div>
                        </div>

                        {/* Company Address */}
                        <div>
                          <FieldLabel required>Company Address</FieldLabel>
                          <div className="bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 flex items-center gap-2 focus-within:border-[#590907]/50 focus-within:ring-2 focus-within:ring-[#590907]/10 transition-all">
                            <MapPin size={14} className="text-[#8E857D] shrink-0" />
                            <input
                              type="text"
                              value={companyAddress}
                              onChange={(e) => setCompanyAddress(e.target.value)}
                              placeholder="Enter company address"
                              className="w-full bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
                            />
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* Section 03: Owner Details */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 items-center">
                        <div className="flex items-start gap-3">
                          <StepBadge num="03" />
                          <div>
                            <h2 className="text-sm font-bold text-[#590907] leading-tight">
                              Owner Details
                            </h2>
                            <p className="text-[11px] text-[#7A7269] mt-0.5">
                              Provide the founder or owner information.
                            </p>
                          </div>
                        </div>

                        <div>
                          <FieldLabel required>Founder / Owner Name</FieldLabel>
                          <div className="bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 flex items-center gap-2 focus-within:border-[#590907]/50 focus-within:ring-2 focus-within:ring-[#590907]/10 transition-all">
                            <User size={14} className="text-[#8E857D] shrink-0" />
                            <input
                              type="text"
                              value={ownerName}
                              onChange={(e) => setOwnerName(e.target.value)}
                              placeholder="Enter founder / owner name"
                              className="w-full bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
                            />
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* Section 04: Business Details */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 items-start">
                        <div className="flex items-start gap-3">
                          <StepBadge num="04" />
                          <div>
                            <h2 className="text-sm font-bold text-[#590907] leading-tight">
                              Business Details
                            </h2>
                            <p className="text-[11px] text-[#7A7269] mt-0.5">
                              Share what your business does and its goals.
                            </p>
                          </div>
                        </div>

                        <div>
                          <FieldLabel required>Business Type</FieldLabel>
                          <div className="relative">
                            <select
                              value={businessType}
                              onChange={(e) => setBusinessType(e.target.value)}
                              className={`w-full appearance-none bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 pr-9 text-xs outline-none focus:border-[#590907]/50 focus:ring-2 focus:ring-[#590907]/10 transition-all cursor-pointer ${businessType ? "text-[#220709]" : "text-[#8E857D]"
                                }`}
                            >
                              <option value="">Select business type</option>
                              {BUSINESS_TYPES.map((bt) => (
                                <option key={bt} value={bt} className="text-[#220709]">
                                  {bt}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              size={14}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                            />
                          </div>
                        </div>

                        {/* Products / Services */}
                        <div>
                          <FieldLabel required>Products / Services</FieldLabel>
                          <div className="bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 flex items-center gap-2 focus-within:border-[#590907]/50 focus-within:ring-2 focus-within:ring-[#590907]/10 transition-all">
                            <Box size={14} className="text-[#8E857D] shrink-0" />
                            <input
                              type="text"
                              value={productsServices}
                              onChange={(e) => setProductsServices(e.target.value)}
                              placeholder="Describe your products or services"
                              className="w-full bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
                            />
                          </div>
                        </div>

                        {/* Target Audience */}
                        <div>
                          <FieldLabel required>Target Audience</FieldLabel>
                          <div className="relative flex items-center bg-white border border-[#590907]/15 rounded-xl focus-within:border-[#590907]/50 focus-within:ring-2 focus-within:ring-[#590907]/10 transition-all">
                            <Target
                              size={14}
                              className="ml-3.5 text-[#8E857D] shrink-0 pointer-events-none"
                            />
                            <select
                              value={targetAudience}
                              onChange={(e) => setTargetAudience(e.target.value)}
                              className={`w-full appearance-none bg-transparent pl-2 pr-9 py-2.5 text-xs outline-none cursor-pointer ${targetAudience ? "text-[#220709]" : "text-[#8E857D]"
                                }`}
                            >
                              <option value="">Select target audience</option>
                              {TARGET_AUDIENCES.map((aud) => (
                                <option key={aud} value={aud} className="text-[#220709]">
                                  {aud}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              size={14}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                            />
                          </div>
                        </div>

                        {/* Business Goals */}
                        <div>
                          <FieldLabel required>Business Goals</FieldLabel>
                          <div className="bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 flex items-center gap-2 focus-within:border-[#590907]/50 focus-within:ring-2 focus-within:ring-[#590907]/10 transition-all">
                            <Target size={14} className="text-[#8E857D] shrink-0" />
                            <input
                              type="text"
                              value={businessGoals}
                              onChange={(e) => setBusinessGoals(e.target.value)}
                              placeholder="Enter your business goals"
                              className="w-full bg-transparent outline-none text-xs text-[#220709] placeholder:text-[#8E857D]"
                            />
                          </div>
                        </div>

                        {/* Preferred Social Platforms */}
                        <div className="min-w-0">
                          <FieldLabel required>Preferred Social Platforms</FieldLabel>
                          <div className="grid grid-cols-2 sm:grid-cols-4 xl:flex xl:flex-nowrap items-center gap-1.5">
                            {SOCIAL_PLATFORMS.map((platform) => {
                              const checked = preferredPlatforms.includes(platform.id);
                              return (
                                <button
                                  key={platform.id}
                                  type="button"
                                  onClick={() => togglePreferredPlatform(platform.id)}
                                  className={`min-w-0 xl:flex-1 flex items-center justify-center gap-1 px-1.5 sm:px-2 py-2 rounded-xl border text-[10.5px] sm:text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer ${checked
                                    ? "bg-white border-[#590907] text-[#220709] shadow-sm"
                                    : "bg-white border-[#590907]/15 text-[#4A443F] hover:border-[#590907]/35"
                                    }`}
                                >
                                  <span
                                    className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors ${checked
                                      ? "bg-[#590907] border-[#590907] text-white"
                                      : "border-[#C7BDB2] bg-white"
                                      }`}
                                  >
                                    {checked && <Check size={9} strokeWidth={3} />}
                                  </span>
                                  <PlatformIcon id={platform.id} />
                                  <span>{platform.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* Section 05: Brand Assets */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                      <div className="flex items-start gap-3 mb-5">
                        <StepBadge num="05" />
                        <div>
                          <h2 className="text-sm font-bold text-[#590907] leading-tight">
                            Brand Assets
                          </h2>
                          <p className="text-[11px] text-[#7A7269] mt-0.5">
                            Provide your brand identity and marketing assets.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                        {/* Brand Colors */}
                        <div>
                          <FieldLabel required>Brand Colors</FieldLabel>
                          <div className="flex flex-wrap items-center gap-2">
                            {brandColors.map((hex) => (
                              <div key={hex} className="relative group">
                                <span
                                  title={hex}
                                  className="block w-8 h-8 rounded-lg border border-black/10 shadow-xs"
                                  style={{ backgroundColor: hex }}
                                />
                                {brandColors.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveColor(hex)}
                                    aria-label={`Remove color ${hex}`}
                                    className="flex md:hidden md:group-hover:flex absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#220709] text-white items-center justify-center cursor-pointer"
                                  >
                                    <X size={9} />
                                  </button>
                                )}
                              </div>
                            ))}

                            <input
                              ref={colorPickerRef}
                              type="color"
                              defaultValue="#590907"
                              onChange={handleAddColor}
                              className="sr-only"
                              aria-label="Pick brand color"
                            />
                            <button
                              type="button"
                              onClick={() => colorPickerRef.current?.click()}
                              title="Add brand color"
                              className="w-8 h-8 rounded-lg border border-dashed border-[#590907]/30 bg-white/80 hover:bg-white text-[#6B655E] hover:text-[#590907] flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Fonts */}
                        <div>
                          <FieldLabel required>Fonts</FieldLabel>
                          <div className="relative">
                            <select
                              value={brandFont}
                              onChange={(e) => setBrandFont(e.target.value)}
                              className={`w-full appearance-none bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 pr-9 text-xs outline-none focus:border-[#590907]/50 focus:ring-2 focus:ring-[#590907]/10 transition-all cursor-pointer ${brandFont ? "text-[#220709]" : "text-[#8E857D]"
                                }`}
                            >
                              <option value="">Select brand font</option>
                              {BRAND_FONTS.map((font) => (
                                <option
                                  key={font}
                                  value={font}
                                  className="text-[#220709]"
                                >
                                  {font}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              size={14}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
                            />
                          </div>
                        </div>

                        {/* Brand Guidelines */}
                        <div>
                          <FieldLabel>Brand Guidelines</FieldLabel>
                          <input
                            ref={guidelinesInputRef}
                            type="file"
                            accept=".pdf,.doc,.docx"
                            onChange={handleGuidelinesChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => guidelinesInputRef.current?.click()}
                            className="w-full border border-dashed border-[#590907]/25 bg-[#F6EFE5]/80 hover:bg-white rounded-xl px-4 py-3 flex items-center justify-center gap-2 text-[11px] font-medium text-[#6B655E] transition-colors cursor-pointer"
                          >
                            <Paperclip size={13} className="text-[#7A7269] shrink-0" />
                            <span className="truncate">
                              {guidelinesFileName ??
                                "Upload brand guidelines (PDF, DOC, Max 10 MB)"}
                            </span>
                          </button>
                        </div>

                        {/* Event Calendar */}
                        <div>
                          <FieldLabel>Event Calendar</FieldLabel>
                          <input
                            ref={eventCalendarInputRef}
                            type="file"
                            accept=".pdf,.doc,.docx,.csv"
                            onChange={handleEventCalendarChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => eventCalendarInputRef.current?.click()}
                            className="w-full border border-dashed border-[#590907]/25 bg-[#F6EFE5]/80 hover:bg-white rounded-xl px-4 py-3 flex items-center justify-center gap-2 text-[11px] font-medium text-[#6B655E] transition-colors cursor-pointer"
                          >
                            <Calendar size={13} className="text-[#7A7269] shrink-0" />
                            <span className="truncate">
                              {eventCalendarFileName ??
                                "Upload Event Calendar (PDF, DOC, DOCX, CSV, Max 10 MB)"}
                            </span>
                          </button>
                        </div>
                      </div>
                    </section>

                    {/* Section 06: Account Setup */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                      <div className="flex items-start gap-3 mb-4">
                        <StepBadge num="06" />
                        <div>
                          <h2 className="text-sm font-bold text-[#590907] leading-tight">
                            Account Setup
                          </h2>
                          <p className="text-[11px] text-[#7A7269] mt-0.5">
                            Set up the customer account and startup details.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 items-center">
                        {/* Create Customer Account Toggle */}
                        <div>
                          <FieldLabel required>Create Customer Account</FieldLabel>
                          <div className="flex items-center gap-3 py-1.5">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={createCustomerAccount}
                              onClick={() =>
                                setCreateCustomerAccount((prev) => !prev)
                              }
                              className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${createCustomerAccount
                                ? "bg-[#590907]"
                                : "bg-[#D5C9BC]"
                                }`}
                            >
                              <span
                                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${createCustomerAccount
                                  ? "translate-x-5"
                                  : "translate-x-0"
                                  }`}
                              />
                            </button>
                            <span className="text-xs font-medium text-[#3B1816]">
                              Create a customer account for this business
                            </span>
                          </div>
                        </div>

                        {/* Assign Startup ID */}
                        <div>
                          <FieldLabel required>Assign Startup ID</FieldLabel>
                          <div className="bg-white border border-[#590907]/15 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-medium text-[#220709]">
                              {startupId}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyStartupId}
                              title="Copy Startup ID"
                              aria-label="Copy Startup ID"
                              className="text-[#8E857D] hover:text-[#590907] transition-colors cursor-pointer"
                            >
                              {copiedId ? (
                                <Check size={14} className="text-emerald-700" />
                              ) : (
                                <Copy size={14} />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                </form>
              )}

              {/* STEP 2: Connect Your Social Presence */}
              {step === 2 && (
                <div className="space-y-4">
                  {CHANNEL_CARDS.map((channel) => {
                    const connectedHandle = connectedAccounts[channel.id];
                    const isConnecting = activeConnectId === channel.id;

                    return (
                      <div
                        key={channel.id}
                        className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl px-5 py-4 sm:px-6 sm:py-5 shadow-[0_2px_10px_rgba(89,9,7,0.03)] transition-all"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          {/* Left: Platform Logo + Name & Description */}
                          <div className="flex items-center gap-4 min-w-0">
                            <SocialChannelBadge id={channel.id} />
                            <div className="min-w-0">
                              <h2 className="text-sm sm:text-[15px] font-bold text-[#4B0807] leading-tight">
                                {channel.name}
                              </h2>
                              <p className="text-[11px] sm:text-xs text-[#6B655E] mt-1 leading-relaxed max-w-[330px]">
                                {channel.desc}
                              </p>
                            </div>
                          </div>

                          {/* Right: Status Dot + Connect Account Button */}
                          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-5 shrink-0">
                            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${connectedHandle ? "bg-emerald-600" : "bg-[#B9A898]"
                                  }`}
                              />
                              <span
                                className={
                                  connectedHandle
                                    ? "text-emerald-800 font-semibold"
                                    : "text-[#7A7269]"
                                }
                              >
                                {connectedHandle ? "Connected" : "Not Connected"}
                              </span>
                            </div>

                            {connectedHandle ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openConnectForm(channel.id)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-emerald-700/25 hover:border-emerald-700/50 text-emerald-800 text-xs font-bold transition-all cursor-pointer"
                                >
                                  <Check size={13} strokeWidth={2.5} />
                                  <span>Connected</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => disconnectAccount(channel.id)}
                                  title={`Disconnect ${channel.name}`}
                                  aria-label={`Disconnect ${channel.name}`}
                                  className="w-8 h-8 rounded-full bg-white border border-[#590907]/15 hover:border-red-600/40 text-[#7A7269] hover:text-red-700 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openConnectForm(channel.id)}
                                className="inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] text-xs font-bold whitespace-nowrap shadow-[0_6px_14px_rgba(89,9,7,0.24)] hover:-translate-y-0.5 transition-all cursor-pointer"
                              >
                                <Link2 size={13} />
                                <span>Connect Account</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Connected Handle Summary */}
                        {connectedHandle && !isConnecting && (
                          <div className="mt-3 pt-2.5 border-t border-[#590907]/8 flex items-center justify-between text-[11px] text-[#5A6054]">
                            <span className="truncate">
                              Linked account:{" "}
                              <strong className="text-[#220709]">{connectedHandle}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => openConnectForm(channel.id)}
                              className="text-[#590907] font-semibold hover:underline cursor-pointer shrink-0 ml-2"
                            >
                              Edit
                            </button>
                          </div>
                        )}

                        {/* Inline Connect Account Input Panel */}
                        {isConnecting && (
                          <div className="mt-4 pt-3.5 border-t border-[#590907]/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                            <input
                              type="text"
                              value={accountHandleInput}
                              onChange={(e) => setAccountHandleInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  saveAccountConnection(channel.id);
                                }
                              }}
                              placeholder={channel.placeholder}
                              autoFocus
                              className="flex-1 bg-white border border-[#590907]/20 rounded-xl px-3.5 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]/50 focus:ring-2 focus:ring-[#590907]/10"
                            />
                            <div className="flex items-center gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveConnectId(null);
                                  setAccountHandleInput("");
                                }}
                                className="px-4 py-2 rounded-full bg-white border border-[#590907]/20 text-[#5A6054] hover:text-[#220709] text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => saveAccountConnection(channel.id)}
                                className="px-5 py-2 rounded-full bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* STEP 3: Preview & Confirm */}
              {step === 3 && (
                <div className="space-y-4">
                  {/* 1. Website Information */}
                  <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)]">
                    <PreviewCardHeader
                      icon={<Link2 size={15} />}
                      title="Website Information"
                      onEdit={() => {
                        setError(null);
                        setStep(1);
                        scrollStepContentToTop();
                      }}
                    />

                    <div className="flex flex-wrap items-center gap-4">
                      {/* Browser Preview Thumbnail */}
                      <div className="w-16 h-12 rounded-xl bg-[#F2E8DB] border border-[#590907]/12 flex flex-col overflow-hidden shrink-0">
                        <div className="h-3 px-1.5 flex items-center gap-1 border-b border-[#590907]/10 bg-[#EAE0D1]">
                          <span className="w-1 h-1 rounded-full bg-[#B5A595]" />
                          <span className="w-1 h-1 rounded-full bg-[#B5A595]" />
                          <span className="w-1 h-1 rounded-full bg-[#B5A595]" />
                        </div>
                        <div className="flex-1 flex items-center justify-center text-[#A99B8D]">
                          <ImageIcon size={16} />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <a
                          href={websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-[#220709] hover:text-[#590907] transition-colors break-all"
                        >
                          <span>{websiteUrl}</span>
                          <ExternalLink size={12} className="text-[#7A7269] shrink-0" />
                        </a>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[11px] font-semibold">
                          <Check size={11} strokeWidth={3} />
                          <span>Verified</span>
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* 2. Basic Company Details + Owner Details / Account Setup */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    {/* Left: Basic Company Details */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)] flex flex-col min-w-0 overflow-hidden">
                      <PreviewCardHeader
                        icon={<Building2 size={15} />}
                        title="Basic Company Details"
                        onEdit={() => {
                          setError(null);
                          setStep(1);
                          scrollStepContentToTop();
                        }}
                      />

                      <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-start gap-4 flex-1 min-w-0">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border border-[#590907]/12 flex items-center justify-center p-2 shrink-0 shadow-xs">
                          {companyLogoPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={companyLogoPreview}
                              alt={companyName || "Company Logo"}
                              className="w-full h-full object-contain rounded-lg"
                            />
                          ) : (
                            <span className="text-xl font-black text-[#590907]">
                              {(companyName || "D").charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-[105px_auto_minmax(0,1fr)] gap-x-2 gap-y-1.5 sm:gap-y-2 text-xs w-full min-w-0">
                          <span className="text-[#6B655E]">Company Name</span>
                          <span className="hidden sm:inline text-[#8E857D]">:</span>
                          <span className="font-semibold text-[#220709] break-words">
                            {companyName || "—"}
                          </span>

                          <span className="text-[#6B655E]">Industry</span>
                          <span className="hidden sm:inline text-[#8E857D]">:</span>
                          <span className="font-semibold text-[#220709] break-words">
                            {industry || "—"}
                          </span>

                          <span className="text-[#6B655E]">Company Email</span>
                          <span className="hidden sm:inline text-[#8E857D]">:</span>
                          <span className="font-semibold text-[#220709] break-all">
                            {companyEmail || "—"}
                          </span>

                          <span className="text-[#6B655E]">Contact Number</span>
                          <span className="hidden sm:inline text-[#8E857D]">:</span>
                          <span className="font-semibold text-[#220709] break-words">
                            {contactNumber ? `${countryCode} ${contactNumber}` : "—"}
                          </span>

                          <span className="text-[#6B655E]">Company Address</span>
                          <span className="hidden sm:inline text-[#8E857D]">:</span>
                          <span className="font-semibold text-[#220709] break-words">
                            {companyAddress || "—"}
                          </span>
                        </div>
                      </div>
                    </section>

                    {/* Right: Owner Details + Account Setup */}
                    <div className="flex flex-col gap-4 min-w-0">
                      <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-4 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)] min-w-0 overflow-hidden">
                        <PreviewCardHeader
                          icon={<User size={15} />}
                          title="Owner Details"
                          onEdit={() => {
                            setError(null);
                            setStep(1);
                            scrollStepContentToTop();
                          }}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-[135px_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs items-center min-w-0">
                          <span className="text-[#6B655E]">Founder / Owner Name</span>
                          <span className="font-semibold text-[#220709] break-words">
                            {ownerName || "—"}
                          </span>
                        </div>
                      </section>

                      <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-4 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)] flex-1 min-w-0 overflow-hidden">
                        <PreviewCardHeader
                          icon={<Layers size={15} />}
                          title="Account Setup"
                          onEdit={() => {
                            setError(null);
                            setStep(1);
                            scrollStepContentToTop();
                          }}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-[122px_auto_minmax(0,1fr)] gap-x-2 gap-y-1.5 sm:gap-y-2.5 text-xs items-center min-w-0">
                          <span className="text-[#6B655E]">Customer Account</span>
                          <span className="hidden sm:inline text-[#8E857D]">:</span>
                          <div className="min-w-0">
                            {createCustomerAccount ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[11px] font-semibold">
                                <Check size={11} strokeWidth={3} />
                                <span>Created</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EFE4D6] text-[#6B655E] text-[11px] font-semibold">
                                Not Created
                              </span>
                            )}
                          </div>

                          <span className="text-[#6B655E]">Startup ID</span>
                          <span className="text-[#8E857D]">:</span>
                          <span className="font-mono font-semibold text-[#220709] break-all">
                            {startupId}
                          </span>
                        </div>
                      </section>
                    </div>
                  </div>

                  {/* 3. Business Details + Brand Assets */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    {/* Left: Business Details */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)] min-w-0">
                      <PreviewCardHeader
                        icon={<Briefcase size={15} />}
                        title="Business Details"
                        onEdit={() => {
                          setError(null);
                          setStep(1);
                          scrollStepContentToTop();
                        }}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-[116px_auto_minmax(0,1fr)] gap-x-2 gap-y-1.5 sm:gap-y-2.5 text-xs items-start min-w-0">
                        <span className="text-[#6B655E]">Business Type</span>
                        <span className="hidden sm:inline text-[#8E857D]">:</span>
                        <span className="font-semibold text-[#220709] break-words">
                          {businessType || "—"}
                        </span>

                        <span className="text-[#6B655E]">Products / Services</span>
                        <span className="hidden sm:inline text-[#8E857D]">:</span>
                        <span className="font-semibold text-[#220709] break-words">
                          {productsServices || "—"}
                        </span>

                        <span className="text-[#6B655E]">Target Audience</span>
                        <span className="hidden sm:inline text-[#8E857D]">:</span>
                        <span className="font-semibold text-[#220709] break-words">
                          {targetAudience || "—"}
                        </span>

                        <span className="text-[#6B655E]">Business Goals</span>
                        <span className="hidden sm:inline text-[#8E857D]">:</span>
                        <span className="font-semibold text-[#220709] break-words">
                          {businessGoals || "—"}
                        </span>

                        <span className="text-[#6B655E]">Preferred Platforms</span>
                        <span className="hidden sm:inline text-[#8E857D]">:</span>
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {preferredPlatforms.length > 0 ? (
                            preferredPlatforms.map((platId) => (
                              <span
                                key={platId}
                                title={platId}
                                className="inline-flex items-center justify-center p-1 rounded-md bg-white border border-[#590907]/12 shadow-2xs"
                              >
                                <PlatformIcon id={platId} />
                              </span>
                            ))
                          ) : (
                            <span className="text-[#7A7269]">—</span>
                          )}
                        </div>
                      </div>
                    </section>

                    {/* Right: Brand Assets */}
                    <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)] min-w-0">
                      <PreviewCardHeader
                        icon={<Palette size={15} />}
                        title="Brand Assets"
                        onEdit={() => {
                          setError(null);
                          setStep(1);
                          scrollStepContentToTop();
                        }}
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-[105px_auto_minmax(0,1fr)] gap-x-2 gap-y-2 sm:gap-y-3 text-xs items-start min-w-0">
                        <span className="text-[#6B655E] pt-1">Brand Colors</span>
                        <span className="hidden sm:inline text-[#8E857D] pt-1">:</span>
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {brandColors.map((hex) => (
                            <span
                              key={hex}
                              title={hex}
                              className="w-6 h-6 rounded-md border border-black/10 shadow-2xs"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>

                        <span className="text-[#6B655E]">Fonts</span>
                        <span className="hidden sm:inline text-[#8E857D]">:</span>
                        <span className="font-semibold text-[#220709] break-words">
                          {brandFont || "—"}
                        </span>

                        <span className="text-[#6B655E] pt-1">Brand Guidelines</span>
                        <span className="text-[#8E857D] pt-1">:</span>
                        <div className="min-w-0">
                          {guidelinesFileName ? (
                            <a
                              href={guidelinesFileUrl ?? undefined}
                              download={guidelinesFileName}
                              className="inline-flex items-center gap-2 bg-white border border-[#590907]/12 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#220709] hover:border-[#590907]/35 transition-colors max-w-full min-w-0"
                            >
                              <span className="w-3.5 h-3.5 rounded-[3px] bg-[#9E1B18] shrink-0" />
                              <span className="truncate min-w-0 flex-1">
                                {guidelinesFileName}
                              </span>
                              <Download size={12} className="text-[#7A7269] shrink-0" />
                            </a>
                          ) : (
                            <span className="text-[#7A7269]">Not uploaded</span>
                          )}
                        </div>

                        <span className="text-[#6B655E] pt-1">Event Calendar</span>
                        <span className="text-[#8E857D] pt-1">:</span>
                        <div className="min-w-0">
                          {eventCalendarFileName ? (
                            <a
                              href={eventCalendarFileUrl ?? undefined}
                              download={eventCalendarFileName}
                              className="inline-flex items-center gap-2 bg-white border border-[#590907]/12 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#220709] hover:border-[#590907]/35 transition-colors max-w-full min-w-0"
                            >
                              <span className="w-3.5 h-3.5 rounded-[3px] bg-[#9E1B18] shrink-0" />
                              <span className="truncate min-w-0 flex-1">
                                {eventCalendarFileName}
                              </span>
                              <Download size={12} className="text-[#7A7269] shrink-0" />
                            </a>
                          ) : (
                            <span className="text-[#7A7269]">Not uploaded</span>
                          )}
                        </div>
                      </div>
                    </section>
                  </div>

                  {/* 4. Connected Channels */}
                  <section className="bg-[#FAF6F0] border border-[#590907]/12 rounded-2xl p-5 sm:p-6 shadow-[0_2px_10px_rgba(89,9,7,0.03)] min-w-0 overflow-hidden">
                    <PreviewCardHeader
                      icon={<Share2 size={15} />}
                      title="Connected Channels"
                      onEdit={() => {
                        setError(null);
                        setStep(2);
                        scrollStepContentToTop();
                      }}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {CHANNEL_CARDS.map((ch) => {
                        const handle = connectedAccounts[ch.id];
                        return (
                          <div
                            key={ch.id}
                            className="bg-white border border-[#590907]/12 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-2xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <PlatformIcon id={ch.id} />
                              <span className="text-xs font-bold text-[#220709] truncate">
                                {ch.name}
                              </span>
                            </div>
                            {handle ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[10px] font-semibold shrink-0">
                                <Check size={10} strokeWidth={3} />
                                <span>Connected</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F3EAE0] text-[#7A7269] text-[10px] font-medium shrink-0">
                                Not Connected
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}
            </div>

            {/* Fixed Card Bottom Navigation Bar */}
            <div className="shrink-0 px-4 sm:px-9 py-3 sm:py-4 border-t border-[#590907]/8 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  if (step === 1) {
                    router.push("/login?mode=signup");
                    return;
                  }
                  setStep((prev) => prev - 1);
                  scrollStepContentToTop();
                }}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 sm:py-2.5 rounded-full bg-white border border-[#590907]/25 hover:border-[#590907]/50 text-[#590907] text-xs font-bold whitespace-nowrap shadow-xs transition-all cursor-pointer"
              >
                <ArrowLeft size={13} />
                <span>Previous</span>
              </button>

              {step === 1 && (
                <button
                  type="submit"
                  form="step1-business-form"
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-5 sm:px-7 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] text-xs font-bold whitespace-nowrap shadow-[0_6px_16px_rgba(89,9,7,0.28)] hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight size={13} className="stroke-[2.5]" />
                </button>
              )}

              {step === 2 && (
                <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleOpenPreview}
                    className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-6 py-2 sm:py-2.5 rounded-full bg-white border border-[#590907]/25 hover:border-[#590907]/50 text-[#590907] text-xs font-bold whitespace-nowrap shadow-xs transition-all cursor-pointer"
                  >
                    <Eye size={14} />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenPreview}
                    className="inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-7 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] text-xs font-bold whitespace-nowrap shadow-[0_6px_16px_rgba(89,9,7,0.28)] hover:-translate-y-0.5 transition-all cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight size={13} className="stroke-[2.5]" />
                  </button>
                </div>
              )}

              {step === 3 && (
                <button
                  type="button"
                  onClick={handleOpenSubscriptionStep}
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-5 sm:px-7 py-2 sm:py-2.5 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] text-xs font-bold whitespace-nowrap shadow-[0_6px_16px_rgba(89,9,7,0.28)] hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Subscription Plans (Immediately after Preview & Confirm) */}
      {step === 4 && (
        <div className="relative z-10 flex-1 min-h-0 w-full flex justify-center px-3 sm:px-6 py-2 sm:py-5 overflow-hidden">
          <div className="w-full max-w-[1120px] h-full flex flex-col overflow-hidden bg-[#FAF5ED]/96 backdrop-blur-2xl rounded-[24px] sm:rounded-[34px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35),0_0_0_1px_rgba(255,255,255,0.75)_inset,0_0_40px_rgba(89,9,7,0.08)] border border-[#590907]/10">
            <SubscriptionPlansStep
              onSelectPlan={handleFinalLaunch}
              onBackToPreview={() => {
                setError(null);
                setStep(1);
                window.requestAnimationFrame(() => scrollStepContentToTop());
              }}
              submittingPlan={selectedPlan}
            />
          </div>
        </div>
      )}

      {/* Fixed Bottom Footer */}
      {step !== 4 && <footer className="relative z-20 shrink-0 py-1.5 sm:py-2" />}
    </main>
  );
}
