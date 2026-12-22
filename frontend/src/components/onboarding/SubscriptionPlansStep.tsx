"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  BarChart3,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  FolderArchive,
  Headphones,
  Image as ImageIcon,
  LayoutGrid,
  Mail,
  MessageSquare,
  Phone,
  RotateCw,
  Sparkles,
  Star,
  Store,
  Tag,
  UserPlus,
  Users,
  X,
  Zap,
} from "lucide-react";

export type SubscriptionPlanId = "Starter" | "Growth" | "Professional";
export type BillingCycle = "monthly" | "yearly";

interface SubscriptionPlansStepProps {
  onSelectPlan: (plan: SubscriptionPlanId, billingCycle: BillingCycle) => void;
  onBackToPreview: () => void;
  submittingPlan: SubscriptionPlanId | null;
}

interface PricingFeatureItem {
  boldPrefix?: string;
  text: string;
}

interface PricingPlanConfig {
  id: SubscriptionPlanId;
  name: string;
  description: string;
  monthlyPrice: string;
  yearlyMonthlyPrice: string;
  yearlyTotalNote: string;
  popular?: boolean;
  icon: React.ReactNode;
  buttonLabel: string;
  features: PricingFeatureItem[];
}

const PRICING_PLANS: PricingPlanConfig[] = [
  {
    id: "Starter",
    name: "Starter",
    description: "For individuals and small businesses getting started.",
    monthlyPrice: "₹499",
    yearlyMonthlyPrice: "₹399",
    yearlyTotalNote: "Billed ₹4,788/year",
    icon: <Compass size={19} />,
    buttonLabel: "Choose Starter",
    features: [
      { text: "Connect up to 3 social accounts" },
      { boldPrefix: "AI Content Studio", text: "(50 generations/month)" },
      { boldPrefix: "AI Poster Generation", text: "(20 designs/month)" },
      { text: "Post Scheduling & Publishing" },
      { text: "Media Library (up to 5 GB)" },
      { text: "Basic Analytics & Reports" },
    ],
  },
  {
    id: "Growth",
    name: "Growth",
    description: "For growing businesses to manage and automate at scale.",
    monthlyPrice: "₹999",
    yearlyMonthlyPrice: "₹799",
    yearlyTotalNote: "Billed ₹9,588/year",
    popular: true,
    icon: <Briefcase size={19} />,
    buttonLabel: "Choose Growth",
    features: [
      { text: "Connect up to 10 social accounts" },
      { boldPrefix: "AI Content Studio", text: "(200 generations/month)" },
      { boldPrefix: "AI Poster Generation", text: "(100 designs/month)" },
      {
        boldPrefix: "AI Agent Automation",
        text: "(events, scheduling, retry)",
      },
      { text: "Advanced Analytics & Reports" },
      { text: "Priority Support" },
    ],
  },
  {
    id: "Professional",
    name: "Professional",
    description: "For marketing teams and multi-brand businesses.",
    monthlyPrice: "₹1,999",
    yearlyMonthlyPrice: "₹1,599",
    yearlyTotalNote: "Billed ₹19,188/year",
    icon: <Users size={19} />,
    buttonLabel: "Choose Professional",
    features: [
      { text: "Connect up to 25 social accounts" },
      { boldPrefix: "AI Content Studio", text: "(500 generations/month)" },
      { boldPrefix: "AI Poster Generation", text: "(250 designs/month)" },
      { text: "Team Collaboration (up to 5 members)" },
      { text: "Approval Workflows" },
      { text: "Advanced Automation & Analytics" },
      { text: "Dedicated Support" },
    ],
  },
];

const FEATURE_HIGHLIGHTS = [
  {
    title: "AI-Powered Content",
    description: "Create posts, captions and visuals in seconds.",
    icon: <Sparkles size={18} />,
  },
  {
    title: "Smart Scheduling",
    description: "Plan and automate your content across platforms.",
    icon: <Calendar size={18} />,
  },
  {
    title: "Multi-Platform Management",
    description:
      "Connect and manage all your social media accounts in one place.",
    icon: <LayoutGrid size={18} />,
  },
  {
    title: "Performance Insights",
    description: "Track engagement, reach and campaign results.",
    icon: <BarChart3 size={18} />,
  },
];

type ComparisonCellValue =
  | { type: "text"; value: string; bold?: boolean }
  | { type: "dash" }
  | { type: "check" };

interface ComparisonRow {
  feature: string;
  icon: React.ReactNode;
  starter: ComparisonCellValue;
  growth: ComparisonCellValue;
  professional: ComparisonCellValue;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Connected Social Accounts",
    icon: <Users size={14} />,
    starter: { type: "text", value: "Up to 3" },
    growth: { type: "text", value: "Up to 10", bold: true },
    professional: { type: "text", value: "Up to 25" },
  },
  {
    feature: "AI Content Generations",
    icon: <Sparkles size={14} />,
    starter: { type: "text", value: "50 / month" },
    growth: { type: "text", value: "200 / month", bold: true },
    professional: { type: "text", value: "500 / month" },
  },
  {
    feature: "AI Poster Generations",
    icon: <ImageIcon size={14} />,
    starter: { type: "text", value: "20 / month" },
    growth: { type: "text", value: "100 / month", bold: true },
    professional: { type: "text", value: "250 / month" },
  },
  {
    feature: "Media Library Storage",
    icon: <FolderArchive size={14} />,
    starter: { type: "text", value: "Up to 5 GB" },
    growth: { type: "text", value: "Up to 25 GB", bold: true },
    professional: { type: "text", value: "Up to 100 GB" },
  },
  {
    feature: "Team Collaboration",
    icon: <UserPlus size={14} />,
    starter: { type: "dash" },
    growth: { type: "dash" },
    professional: { type: "text", value: "Up to 5 members" },
  },
  {
    feature: "Approval Workflows",
    icon: <RotateCw size={14} />,
    starter: { type: "dash" },
    growth: { type: "check" },
    professional: { type: "check" },
  },
  {
    feature: "AI Agent Automation",
    icon: <Zap size={14} />,
    starter: { type: "text", value: "Basic" },
    growth: { type: "text", value: "Advanced", bold: true },
    professional: { type: "text", value: "Advanced" },
  },
  {
    feature: "Analytics & Reports",
    icon: <BarChart3 size={14} />,
    starter: { type: "text", value: "Basic" },
    growth: { type: "text", value: "Advanced", bold: true },
    professional: { type: "text", value: "Advanced" },
  },
  {
    feature: "Support",
    icon: <MessageSquare size={14} />,
    starter: { type: "text", value: "Standard Support" },
    growth: { type: "text", value: "Priority Support", bold: true },
    professional: { type: "text", value: "Dedicated Support" },
  },
];

function renderComparisonCell(cell: ComparisonCellValue) {
  if (cell.type === "dash") {
    return <span className="text-sm font-medium text-[#A49A8E]">—</span>;
  }
  if (cell.type === "check") {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#0E8A58] text-white">
        <Check size={12} strokeWidth={3} />
      </span>
    );
  }
  return (
    <span
      className={`text-xs ${
        cell.bold ? "font-bold text-[#1E1916]" : "font-medium text-[#3B332E]"
      }`}
    >
      {cell.value}
    </span>
  );
}

/**
 * Subscription Plans selection step rendered immediately after Preview & Confirm
 * in the startup onboarding workflow.
 */
export function SubscriptionPlansStep({
  onSelectPlan,
  onBackToPreview,
  submittingPlan,
}: SubscriptionPlansStepProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [helpOpen, setHelpOpen] = useState(false);
  const helpMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!helpOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        helpMenuRef.current &&
        !helpMenuRef.current.contains(e.target as Node)
      ) {
        setHelpOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setHelpOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [helpOpen]);

  const isBusy = submittingPlan !== null;

  return (
    <div className="h-full flex flex-col bg-transparent text-[#1E1916] overflow-hidden">
      {/* Fixed Reference Section 1: Top Header Bar */}
      <header className="shrink-0 bg-white/85 backdrop-blur-sm border-b border-[#590907]/10 px-4 sm:px-9 py-2.5 sm:py-3">
        <div className="max-w-[1180px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center">
            <Image
              src="/images/desiqo-logo.png"
              alt="DesiQo Logo"
              width={132}
              height={38}
              priority
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <div ref={helpMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setHelpOpen((prev) => !prev)}
                aria-expanded={helpOpen}
                aria-haspopup="dialog"
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full bg-white border border-[#E5D7C4] hover:border-[#C7B39B] hover:bg-[#FAF4EB] text-xs font-semibold text-[#3B332E] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Headphones size={13} className="text-[#5A534C] shrink-0" />
                <span>Help &amp; Support</span>
              </button>

              {helpOpen && (
                <div
                  role="dialog"
                  aria-label="Help & Support"
                  className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-2 z-50 w-[calc(100vw-24px)] max-w-72 bg-[#FAF4EB] border border-[#E2D3BE] rounded-2xl shadow-[0_14px_34px_rgba(89,9,7,0.16)] p-4 text-left space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#4B0807]">
                      Need help choosing a plan?
                    </span>
                    <button
                      type="button"
                      onClick={() => setHelpOpen(false)}
                      aria-label="Close Help & Support"
                      className="p-1 rounded-full text-[#7A7269] hover:bg-[#EFE4D6] cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <p className="text-[11px] text-[#6B5A50] leading-relaxed">
                    Start with any plan to launch your workspace. Our
                    onboarding team is available Mon–Sat, 9 AM – 7 PM IST.
                  </p>
                  <div className="space-y-1.5 pt-1 border-t border-[#E5D7C4] text-[11px] font-medium text-[#4B0807]">
                    <div className="flex items-center gap-2">
                      <Mail size={12} className="text-[#590907]" />
                      <span>support@desiqo.com</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone size={12} className="text-[#590907]" />
                      <span>+91 80 4123 9876</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Fixed Reference Section 2: Hero Title + Monthly/Yearly Toggle */}
      <section className="shrink-0 bg-transparent border-b border-[#590907]/10 px-4 sm:px-10 pt-3.5 sm:pt-5 pb-3.5 sm:pb-4 text-center">
        <div className="max-w-[1160px] mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-[#FAF0E4] border border-[#E7D5C1] text-[#590907] text-[11px] sm:text-xs font-bold">
            <Star size={13} className="text-[#590907]" />
            <span>Subscription Plans</span>
          </div>

          <h1 className="mt-2 sm:mt-3 text-xl sm:text-[32px] lg:text-[36px] font-black text-[#0F172A] tracking-tight leading-tight">
            Choose the right plan for{" "}
            <span className="text-[#590907]">your business</span>
          </h1>

          <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-[#6B5A50] max-w-xl mx-auto">
            Create, manage, schedule and automate your social media presence
            with DESIQO.
          </p>

          {/* Monthly / Yearly Toggle + Savings Note */}
          <div className="mt-3 sm:mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center rounded-full bg-[#EFE5D8] border border-[#E0CEBA] p-1"
            >
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                aria-pressed={billingCycle === "monthly"}
                className={`px-5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  billingCycle === "monthly"
                    ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                    : "text-[#4B0807] hover:text-[#2A0403]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("yearly")}
                aria-pressed={billingCycle === "yearly"}
                className={`px-5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  billingCycle === "yearly"
                    ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                    : "text-[#4B0807] hover:text-[#2A0403]"
                }`}
              >
                Yearly
              </button>
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-4 w-[1px] bg-[#DFD2C1]"
            />

            <div className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-[#0E7A55]">
              <Tag size={14} className="shrink-0" />
              <span>Save up to 20% with yearly billing</span>
            </div>
          </div>
        </div>
      </section>

      {/* Scrollable Remaining Content Below Both Fixed Sections */}
      <div
        data-testid="subscription-scroll-area"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
      >
        <div className="max-w-[1160px] mx-auto">
          {/* Pricing Cards */}
          <section className="px-4 sm:px-8 lg:px-10 pt-5 sm:pt-7 pb-8 sm:pb-10">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {PRICING_PLANS.map((plan) => {
            const displayPrice =
              billingCycle === "yearly"
                ? plan.yearlyMonthlyPrice
                : plan.monthlyPrice;
            const isSubmitting = submittingPlan === plan.id;

            return (
              <div
                key={plan.id}
                className={`relative bg-white rounded-3xl p-5 sm:p-6 lg:p-7 flex flex-col justify-between transition-shadow min-w-0 ${
                  plan.popular
                    ? "border-2 border-[#590907] shadow-[0_14px_32px_rgba(89,9,7,0.10)] md:col-span-2 lg:col-span-1"
                    : "border border-[#E7D8C7] shadow-[0_4px_16px_rgba(89,9,7,0.04)]"
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-[#590907] text-[#FAF4EB] text-[11px] font-bold shadow-sm whitespace-nowrap">
                    <Star size={11} fill="currentColor" />
                    <span>Most Popular</span>
                  </div>
                )}

                <div>
                  {/* Card Top Icon + Name + Desc */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#FAF0E6] border border-[#EFE1D0] text-[#590907] flex items-center justify-center shrink-0">
                      {plan.icon}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-black text-[#4B0807] leading-snug">
                        {plan.name}
                      </h2>
                      <p className="text-[11px] text-[#6B655E] mt-0.5 leading-relaxed">
                        {plan.description}
                      </p>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="mt-5 pb-4 border-b border-[#EFE4D6]">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl sm:text-[34px] font-black text-[#0F172A] tracking-tight">
                        {displayPrice}
                      </span>
                      <span className="text-xs font-medium text-[#6B655E]">
                        / month
                      </span>
                    </div>
                    {billingCycle === "yearly" && (
                      <p className="text-[11px] font-semibold text-[#0E7A55] mt-1">
                        {plan.yearlyTotalNote} (Save 20%)
                      </p>
                    )}
                  </div>

                  {/* Feature Checklist */}
                  <ul className="mt-5 space-y-3">
                    {plan.features.map((feat, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs text-[#3E3530] leading-relaxed"
                      >
                        <CheckCircle2
                          size={15}
                          className="text-[#0E8A58] shrink-0 mt-0.5"
                        />
                        <span>
                          {feat.boldPrefix && (
                            <strong className="font-bold text-[#1E1916]">
                              {feat.boldPrefix}{" "}
                            </strong>
                          )}
                          {feat.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* CTA Button */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectPlan(plan.id, billingCycle)}
                  className={`mt-7 w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed ${
                    plan.popular
                      ? "bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] shadow-xs"
                      : "bg-white border border-[#590907]/45 hover:bg-[#FAF1E4] text-[#4B0807]"
                  }`}
                >
                  {isSubmitting ? `Selecting ${plan.name}...` : plan.buttonLabel}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Feature Highlights Bar (Reference Image 1) */}
      <section className="px-5 sm:px-10">
        <div className="border-y border-[#E7D8C7] py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURE_HIGHLIGHTS.map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#F5E7D7] text-[#590907] flex items-center justify-center shrink-0 mt-0.5">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-black text-[#0F172A] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-[#6B655E] mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Social Proof Banner: Trusted by growing businesses (Reference Image 2 — placed above Compare Plans matching Reference Image 4) */}
      <section className="px-5 sm:px-10 pt-8 pb-2">
        <div className="rounded-2xl bg-[#FAF2E8] border border-[#E7D8C7] px-6 py-8 text-center">
          <h2 className="text-lg sm:text-[22px] font-black text-[#0F172A] tracking-tight">
            Trusted by{" "}
            <span className="text-[#590907]">growing businesses</span>
          </h2>
          <p className="text-xs text-[#6B655E] mt-1">
            Businesses across industries use DESIQO to simplify their social
            media operations.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 sm:gap-9">
            {/* IndianOil */}
            <div className="inline-flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full border-2 border-[#D96B27] bg-white flex items-center justify-center text-[8px] font-black text-[#1B3B82]">
                IndianOil
              </span>
              <span className="text-xs font-extrabold text-[#1E293B]">
                IndianOil
              </span>
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-6 w-[1px] bg-[#DFD2C1]"
            />

            {/* LUNAR RESTAURANT */}
            <div className="inline-flex items-center gap-2.5 text-left">
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-full flex items-center justify-center"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-[#7C5A3B]">
                  <path d="M14.5 3.5a8.5 8.5 0 1 0 6 14.5 7 7 0 0 1-6-14.5Z" />
                </svg>
              </span>
              <div>
                <p className="text-xs font-black tracking-wide text-[#4B0807] leading-none">
                  LUNAR
                </p>
                <p className="text-[9px] font-semibold tracking-widest text-[#6B655E] mt-0.5">
                  RESTAURANT
                </p>
              </div>
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-6 w-[1px] bg-[#DFD2C1]"
            />

            {/* CREDO Digital Banking */}
            <div className="inline-flex items-center gap-2.5 text-left">
              <span className="w-8 h-8 rounded-full border-2 border-[#0E8A6A] bg-white flex items-center justify-center text-xs font-black text-[#0E8A6A]">
                C
              </span>
              <div>
                <p className="text-xs font-black text-[#0F172A] leading-none">
                  CREDO
                </p>
                <p className="text-[10px] font-semibold text-[#0E8A6A] mt-0.5">
                  Digital Banking
                </p>
              </div>
            </div>

            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-6 w-[1px] bg-[#DFD2C1]"
            />

            {/* Kalpanaaa Software Solutions Pvt. Ltd. */}
            <div className="inline-flex items-center gap-2 text-left">
              <span className="inline-flex items-center font-black text-sm leading-none">
                <span className="text-[#1D74D6]">K</span>
                <span className="text-[#F58220] text-xs -ml-0.5">▲</span>
              </span>
              <div>
                <p className="text-xs font-extrabold text-[#1E293B] leading-none">
                  Kalpanaaa
                </p>
                <p className="text-[9px] text-[#6B655E] mt-0.5">
                  Software Solutions Pvt. Ltd.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Plan Comparison Table (Reference Image 3) */}
      <section className="px-5 sm:px-10 py-8 sm:py-9 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF0E6] border border-[#EFE1D0] text-[#590907] flex items-center justify-center shrink-0">
            <Store size={17} />
          </div>
          <div>
            <h2 className="text-lg font-black text-[#4B0807] leading-tight">
              Compare Plans
            </h2>
            <p className="text-xs text-[#6B655E] mt-0.5">
              A detailed comparison of features, limits and benefits across all
              plans.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E7D8C7] rounded-2xl overflow-x-auto shadow-2xs">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF2E8] border-b border-[#E7D8C7]">
                <th className="py-3.5 px-5 text-xs font-bold text-[#4B0807] w-[34%]">
                  Features
                </th>
                <th className="py-3.5 px-4 text-xs font-bold text-[#4B0807] text-center">
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <Compass size={13} />
                    <span>Starter</span>
                  </span>
                </th>
                <th className="py-3.5 px-4 text-xs font-bold text-[#4B0807] text-center bg-[#F6EBDC]">
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <Briefcase size={13} />
                    <span>Growth</span>
                  </span>
                </th>
                <th className="py-3.5 px-4 text-xs font-bold text-[#4B0807] text-center">
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <Users size={13} />
                    <span>Professional</span>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1E6D8]">
              {COMPARISON_ROWS.map((row) => (
                <tr
                  key={row.feature}
                  className="hover:bg-[#FCF9F5] transition-colors"
                >
                  <td className="py-3.5 px-5 text-xs font-semibold text-[#1E1916]">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[#7A7269] shrink-0">{row.icon}</span>
                      <span>{row.feature}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {renderComparisonCell(row.starter)}
                  </td>
                  <td className="py-3.5 px-4 text-center bg-[#FCF7EE]">
                    {renderComparisonCell(row.growth)}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {renderComparisonCell(row.professional)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
        </div>
      </div>

      {/* Fixed Bottom Navigation Section */}
      <div
        data-testid="subscription-fixed-footer"
        className="shrink-0 border-t border-[#EFE1D0] bg-[#FAF5ED]/95 backdrop-blur-sm px-4 sm:px-10 py-2.5 sm:py-3.5"
      >
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBackToPreview}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-white border border-[#590907]/25 hover:border-[#590907]/50 text-[#590907] text-xs font-bold whitespace-nowrap shadow-xs transition-all cursor-pointer disabled:opacity-60"
          >
            <ArrowLeft size={13} />
            <span>Previous</span>
          </button>

          <span className="text-[10.5px] sm:text-[11px] font-medium text-[#7A7269] text-right">
            Select any plan above to continue to Connect Your Social Presence
          </span>
        </div>
      </div>
    </div>
  );
}
