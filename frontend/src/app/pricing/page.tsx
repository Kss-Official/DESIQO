"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, ArrowRight, ArrowLeft, ChevronDown } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";

export default function PricingPage() {
  const [isYearly, setIsYearly] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const plans = [
    {
      name: "Starter",
      monthlyPrice: "₹2,999",
      yearlyPrice: "₹2,399",
      period: "/ month",
      description: "For startups that want to automate everyday marketing.",
      highlight: false,
      buttonText: "Get Started Free",
      buttonLink: "/login",
      features: [
        "Up to 2 Connected Social Accounts",
        "4 Autonomous Agents (Master, Research, Content, Design)",
        "150 Governed Creative Posts / month",
        "Mandatory Human-in-the-Loop Admin Approval",
        "Curated Festival & Cultural Observance Calendar",
        "Deterministic State & Safe Queue Scheduling",
        "Standard Community & Knowledgebase Support",
      ],
    },
    {
      name: "Growth",
      monthlyPrice: "₹4,999",
      yearlyPrice: "₹3,999",
      period: "/ month",
      description: "For growing businesses that need advanced AI marketing execution.",
      highlight: true,
      buttonText: "Deploy Growth Fleet",
      buttonLink: "mailto:contact@kalpanaaa.com?subject=DESIQO%20Growth%20Plan%20Inquiry",
      features: [
        "Up to 8 Connected Brand Accounts",
        "All 7 Autonomous Agents Active & Orchestrated",
        "600 Multi-Platform AI Creatives & Posters / month",
        "Omnichannel Dispatch (Facebook, Instagram, LinkedIn)",
        "Global 'Stop-All-Posts' Circuit Breaker",
        "AES-256-GCM Token Encryption & KMS Vault",
        "Live Momentum Drag Scheduling & Analytics",
        "Priority Support with Dedicated Account Lead",
      ],
    },
    {
      name: "Enterprise / Custom",
      monthlyPrice: "Custom pricing",
      yearlyPrice: "Custom pricing",
      period: "",
      description: "For agencies and businesses with custom workflows, teams and integrations.",
      highlight: false,
      buttonText: "Contact Enterprise Sales",
      buttonLink: "mailto:contact@kalpanaaa.com?subject=DESIQO%20Enterprise%20Inquiry",
      features: [
        "Unlimited Brand Accounts & Cross-Network Channels",
        "Dedicated Private Swarm Deployment",
        "Multi-Model Zero-Spend Free-Tier Routing (Gemini, Claude, GPT)",
        "Custom Regional, Cultural & Corporate Event Calendars",
        "Dedicated KMS Tenant Instance & SOC2 Compliance",
        "Zero-Token Leakage Strict Enforcement",
        "Custom CRM, ERP & Webhook Integrations",
        "24/7 Dedicated Account Executive with WhatsApp/Slack SLA",
      ],
    },
  ];

  const faqs = [
    {
      question: "How does DESIQO ensure brand safety and prevent unintended posts?",
      answer:
        "DESIQO enforces an immutable human-in-the-loop approval gate. The autonomous agents generate research, drafts, and visuals, but zero posts can ever be published to your live social accounts without explicit one-click administrator authorization.",
    },
    {
      question: "Can I upgrade, downgrade, or cancel my subscription at any time?",
      answer:
        "Yes, all subscriptions are completely flexible. You can switch between Monthly and Yearly billing or cancel whenever you choose. When you upgrade, your new limits and agent capabilities activate immediately with prorated billing.",
    },
    {
      question: "Which social media networks can DESIQO publish to?",
      answer:
        "DESIQO natively integrates with Meta (Facebook Pages), Instagram Professional Accounts, LinkedIn Company Pages, and enterprise custom webhooks. All platforms utilize official Graph and REST APIs with zero web scraping.",
    },
    {
      question: "How does the 'Stop-All-Posts' circuit breaker work?",
      answer:
        "In the event of unexpected crises, sensitive breaking news, or brand emergencies, administrators can trigger the global Stop-All killswitch with a single click. This instantly halts all queued, scheduled, and retrying posts across all connected networks.",
    },
    {
      question: "How are our social credentials and access tokens protected?",
      answer:
        "All tokens and credentials use AES-256-GCM envelope encryption at rest. Keys are isolated in a dedicated Key Management Service (KMS). Publishing authorization tokens are strictly segregated from internal LLM prompts, guaranteeing zero token exposure.",
    },
    {
      question: "How does Zero-Spend Model Routing work?",
      answer:
        "DESIQO's Master Orchestrator intelligently routes sub-agent tasks across zero-cost free-tier models (such as Gemini 1.5 Flash/Pro quota) before escalating to specialized models, delivering high-throughput creative generation without exorbitant API fees.",
    },
  ];

  return (
    <SmoothScroll>
      <main className="min-h-screen bg-[#E8D2B5] text-[#220709] relative selection:bg-[#590907] selection:text-[#FAF4EB] flex flex-col justify-between">
        {/* Global Navigation Bar */}
        <Navbar />

        {/* Pricing & Subscriptions Section */}
        <section className="relative pt-32 sm:pt-36 md:pt-40 pb-16 md:pb-24 px-6 md:px-12 lg:px-16 overflow-hidden">
          {/* Ambient Background Glows */}
          <div className="absolute top-20 right-1/4 w-[600px] h-[600px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.06)_0%,_transparent_70%)] blur-[130px] pointer-events-none" />
          <div className="absolute top-1/2 left-10 w-[500px] h-[500px] rounded-full bg-[radial-gradient(circle,_rgba(250,244,235,0.8)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />

          <div className="max-w-7xl mx-auto relative z-10">
            {/* Back link */}
            <div className="mb-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-[#590907] hover:text-[#220709] transition-colors group"
              >
                <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-1" />
                <span>Return to Home</span>
              </Link>
            </div>

            {/* Header Section */}
            <div className="text-center max-w-3xl mx-auto mb-14 md:mb-18 space-y-4">
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#590907] tracking-[-0.03em] leading-[1.08]">
                Simple, predictable pricing for{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#590907] via-[#7a0e12] to-[#3d0607]">
                  governed AI automation.
                </span>
              </h1>

              <p className="text-sm sm:text-base md:text-lg text-[#590907]/80 leading-relaxed font-normal max-w-2xl mx-auto">
                Deterministic safeguards, zero-spend model routing, and immutable human sign-off on every tier.
              </p>

              {/* Monthly / Yearly Billing Toggle */}
              <div className="pt-4 flex items-center justify-center">
                <div className="inline-flex items-center p-1 sm:p-1.5 rounded-full bg-[#FAF4EB]/80 border border-[#590907]/20 shadow-inner backdrop-blur-md max-w-full">
                  <button
                    type="button"
                    onClick={() => setIsYearly(false)}
                    className={`px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-300 ${
                      !isYearly
                        ? "bg-[#590907] text-[#FAF4EB] shadow-md"
                        : "text-[#590907]/70 hover:text-[#590907]"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsYearly(true)}
                    className={`px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all duration-300 flex items-center gap-1.5 ${
                      isYearly
                        ? "bg-[#590907] text-[#FAF4EB] shadow-md"
                        : "text-[#590907]/70 hover:text-[#590907]"
                    }`}
                  >
                    <span>Yearly</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold uppercase tracking-wider whitespace-nowrap ${
                        isYearly ? "bg-[#FAF4EB] text-[#590907]" : "bg-[#590907]/10 text-[#590907]"
                      }`}
                    >
                      Save 20%
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* 3 Pricing Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 lg:gap-7 items-stretch">
              {plans.map((plan) => {
                const price = isYearly ? plan.yearlyPrice : plan.monthlyPrice;

                return (
                  <div
                    key={plan.name}
                    className={`relative rounded-3xl p-6 sm:p-7 xl:p-9 flex flex-col justify-between transition-all duration-300 min-w-0 ${
                      plan.highlight
                        ? "bg-gradient-to-br from-[#590907] via-[#3d0607] to-[#220405] text-[#FAF4EB] shadow-[0_20px_50px_-15px_rgba(89,9,7,0.4)] border border-[#590907]/40 transform lg:-translate-y-2 md:col-span-2 lg:col-span-1"
                        : "bg-[#FAF4EB]/80 text-[#220709] border border-[#590907]/15 shadow-[0_10px_30px_-10px_rgba(89,9,7,0.08)] hover:shadow-[0_15px_35px_-10px_rgba(89,9,7,0.15)]"
                    }`}
                  >
                    {/* Top Content */}
                    <div>
                      <h2
                        className={`text-xl sm:text-2xl xl:text-3xl font-black tracking-tight ${
                          plan.highlight ? "text-[#FAF4EB]" : "text-[#590907]"
                        }`}
                      >
                        {plan.name}
                      </h2>

                      <p
                        className={`mt-2.5 text-xs sm:text-sm leading-relaxed ${
                          plan.highlight ? "text-[#FAF4EB]/80" : "text-[#590907]/75"
                        }`}
                      >
                        {plan.description}
                      </p>

                      {/* Price Display */}
                      <div className="mt-5 mb-6 sm:mt-6 sm:mb-8 pb-5 sm:pb-6 border-b border-current/15">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className={`text-3xl sm:text-4xl xl:text-5xl font-black tracking-tight ${
                              plan.highlight ? "text-white" : "text-[#590907]"
                            }`}
                          >
                            {price}
                          </span>
                          {plan.period && (
                            <span
                              className={`text-xs sm:text-sm font-medium ${
                                plan.highlight ? "text-[#FAF4EB]/70" : "text-[#590907]/60"
                              }`}
                            >
                              {plan.period}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Feature List */}
                      <div className="space-y-3.5">
                        <p
                          className={`text-[11px] font-mono font-bold uppercase tracking-wider ${
                            plan.highlight ? "text-[#E8D2B5]" : "text-[#590907]/70"
                          }`}
                        >
                          Included Capabilities & Limits
                        </p>
                        <ul className="space-y-3">
                          {plan.features.map((feature) => (
                            <li key={feature} className="flex items-start gap-2.5 text-xs sm:text-sm">
                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                  plan.highlight
                                    ? "bg-[#FAF4EB] text-[#590907]"
                                    : "bg-[#590907] text-[#FAF4EB]"
                                }`}
                              >
                                <Check size={11} strokeWidth={3} />
                              </div>
                              <span
                                className={`leading-snug ${
                                  plan.highlight ? "text-[#FAF4EB]/90" : "text-[#220709]/85"
                                }`}
                              >
                                {feature}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Bottom CTA Button */}
                    <div className="pt-6 sm:pt-8 mt-6 sm:mt-8 border-t border-current/15">
                      <a
                        href={plan.buttonLink}
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-3.5 rounded-full text-[11px] sm:text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all duration-300 shadow-md transform hover:-translate-y-0.5 ${
                          plan.highlight
                            ? "bg-[#FAF4EB] text-[#590907] hover:bg-white hover:shadow-lg"
                            : "bg-[#590907] text-[#FAF4EB] hover:bg-[#3d0607]"
                        }`}
                      >
                        <span>{plan.buttonText}</span>
                        <ArrowRight size={13} strokeWidth={2.5} />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="relative py-16 md:py-24 px-6 md:px-12 lg:px-16 border-t border-[#590907]/15 bg-[#E8D2B5]">
          <div className="max-w-4xl mx-auto relative z-10 space-y-12">
            {/* FAQ Header */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAF4EB] border border-[#590907]/15 text-[#590907] text-xs font-mono font-bold tracking-wider uppercase shadow-sm">
                <span>Frequently Asked Questions</span>
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#590907] tracking-tight">
                Everything you need to know about DESIQO.
              </h2>
              <p className="text-xs sm:text-sm md:text-base text-[#590907]/75 max-w-xl mx-auto font-normal">
                Clear answers regarding autonomous agent workflows, security controls, and billing flexibility.
              </p>
            </div>

            {/* Accordion List */}
            <div className="space-y-4">
              {faqs.map((faq, index) => {
                const isOpen = openFaq === index;

                return (
                  <div
                    key={faq.question}
                    className="rounded-2xl border border-[#590907]/15 bg-[#FAF4EB]/70 backdrop-blur-sm overflow-hidden transition-all duration-300 shadow-sm hover:border-[#590907]/30"
                  >
                    <button
                      type="button"
                      onClick={() => toggleFaq(index)}
                      className="w-full flex items-center justify-between gap-4 p-5 sm:p-6 text-left cursor-pointer focus:outline-none"
                    >
                      <span className="text-sm sm:text-base font-bold text-[#590907] tracking-tight">
                        {faq.question}
                      </span>
                      <div
                        className={`w-7 h-7 rounded-full bg-[#590907]/10 flex items-center justify-center shrink-0 transition-transform duration-300 text-[#590907] ${
                          isOpen ? "rotate-180 bg-[#590907] text-[#FAF4EB]" : ""
                        }`}
                      >
                        <ChevronDown size={16} strokeWidth={2.5} />
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-5 sm:px-6 pb-6 pt-1 text-xs sm:text-sm text-[#590907]/80 leading-relaxed font-normal border-t border-[#590907]/10">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Current Unified Footer */}
        <Footer />
      </main>
    </SmoothScroll>
  );
}
