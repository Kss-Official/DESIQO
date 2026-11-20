"use client";

import React, { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Zap, ShieldCheck, Check, ArrowRight } from "lucide-react";

export default function PricingSection() {
  const [isYearly, setIsYearly] = useState(false);

  return (
    <section id="pricing" className="relative py-20 md:py-28 px-6 md:px-12 lg:px-16 bg-[#E8D2B5] overflow-hidden border-t border-[#590907]/15">
      {/* Precision Ambient Glows */}
      <div className="absolute top-1/3 -left-32 w-[550px] h-[550px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.06)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 -right-32 w-[500px] h-[500px] rounded-full bg-[radial-gradient(circle,_rgba(255,255,255,0.4)_0%,_transparent_70%)] blur-[100px] pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Section Header with Floating Astronauts */}
        <div className="relative text-center max-w-3xl mx-auto mb-14 md:mb-18">
          {/* Floating Astronaut Left: with Stopwatch */}
          <motion.div
            animate={{
              y: [0, -10, 0],
              rotate: [-2, 2, -2],
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="hidden md:block absolute -top-8 -left-20 lg:-left-28 w-24 lg:w-28 h-auto pointer-events-none select-none drop-shadow-[0_15px_25px_rgba(89,9,7,0.12)]"
          >
            <Image
              src="/images/pricing/astro-clock.png"
              alt="Fast Automation AI"
              width={110}
              height={160}
              className="w-full h-auto object-contain"
            />
          </motion.div>

          {/* Floating Astronaut Right: with Glowing Heart */}
          <motion.div
            animate={{
              y: [0, -12, 0],
              rotate: [2, -2, 2],
            }}
            transition={{
              duration: 4.5,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 0.5,
            }}
            className="hidden md:block absolute -top-8 -right-20 lg:-right-28 w-24 lg:w-28 h-auto pointer-events-none select-none drop-shadow-[0_15px_25px_rgba(89,9,7,0.12)]"
          >
            <Image
              src="/images/pricing/astro-heart.png"
              alt="Governed AI Automation"
              width={109}
              height={160}
              className="w-full h-auto object-contain"
            />
          </motion.div>

          {/* Header Tag */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#590907]/5 border border-[#590907]/15 text-[#590907] text-xs font-bold tracking-wider uppercase mb-4">
            Transparent Subscription Models
          </div>

          {/* Headline */}
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#220709] tracking-[-0.03em] leading-[1.1]">
            Simple, honest pricing.
          </h2>

          {/* Subtitle */}
          <p className="mt-4 text-[#5A6054] text-sm sm:text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
            Compare brand limits, channels and shared credits for your marketing team.
            <br className="hidden sm:inline" /> Try any plan free for 7 days.
          </p>

          {/* Billing Toggle: Monthly vs Yearly */}
          <div className="mt-8 inline-flex items-center p-1.5 rounded-full bg-white/70 border border-[#590907]/15 shadow-inner backdrop-blur-md">
            <button
              type="button"
              onClick={() => setIsYearly(false)}
              className={`relative px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer ${
                !isYearly
                  ? "bg-[#220709] text-[#FAF4EB] shadow-md"
                  : "text-[#5A6054] hover:text-[#220709]"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setIsYearly(true)}
              className={`relative px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer flex items-center gap-1.5 ${
                isYearly
                  ? "bg-[#220709] text-[#FAF4EB] shadow-md"
                  : "text-[#5A6054] hover:text-[#220709]"
              }`}
            >
              <span>Yearly</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                isYearly ? "bg-[#FAF4EB] text-[#220709]" : "bg-[#590907]/10 text-[#590907]"
              }`}>
                2 months free
              </span>
            </button>
          </div>
        </div>

        {/* 3 Pricing Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch pt-2">
          {/* ========================================================= */}
          {/* Plan 1: Starter                                            */}
          {/* ========================================================= */}
          <div className="rounded-3xl bg-white/85 backdrop-blur-xl border border-[#590907]/15 p-7 sm:p-8 flex flex-col justify-between shadow-[0_15px_35px_rgba(89,9,7,0.06)] hover:shadow-2xl hover:border-[#590907]/35 transition-all duration-300 relative overflow-hidden group">
            {/* Soft Emerald Gradient at Bottom */}
            <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-emerald-500/10 via-emerald-500/5 to-transparent pointer-events-none" />

            <div>
              {/* Card Header: Icon Badge & Name */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-800 flex items-center justify-center border border-emerald-500/20 shadow-sm">
                  <Sparkles size={18} strokeWidth={2.4} />
                </div>
                <h3 className="text-2xl font-bold text-[#220709] tracking-tight">
                  Starter
                </h3>
              </div>

              {/* Subtitle */}
              <p className="mt-3 text-xs sm:text-sm text-[#5A6054] leading-relaxed min-h-[40px]">
                For startups that want to automate everyday marketing.
              </p>

              {/* Pricing Block */}
              <div className="mt-6 pt-5 border-t border-[#590907]/10">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-[#5A6054]/70 line-through">
                    ₹3,999
                  </span>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={isYearly ? "starter-yearly" : "starter-monthly"}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.2 }}
                      className="text-4xl sm:text-5xl font-black text-[#220709] tracking-tight"
                    >
                      {isYearly ? "₹2,399" : "₹2,999"}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-xs font-semibold text-[#5A6054]">
                    / month
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-[#5A6054]/80">
                  {isYearly
                    ? "20% off · billed annually (₹28,788/yr)"
                    : "25% off · billed monthly + applicable taxes"}
                </p>
              </div>

              {/* CTA Button */}
              <button
                type="button"
                className="mt-6 w-full py-3.5 px-6 rounded-full border border-[#590907]/25 bg-white/70 hover:bg-[#590907] hover:text-[#FAF4EB] text-[#220709] font-bold text-xs sm:text-sm tracking-wide transition-all duration-300 shadow-sm hover:shadow-md cursor-pointer"
              >
                Start free trial
              </button>

              {/* Microcopy */}
              <p className="mt-3 text-[11px] text-[#5A6054]/75 text-center leading-relaxed">
                7 days free, card required. Then monthly at the price above, renewing automatically until you cancel in Settings → Billing.
              </p>

              {/* What's Included */}
              <div className="mt-8 pt-6 border-t border-[#590907]/10 space-y-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6054]/75">
                  WHAT&apos;S INCLUDED
                </p>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-emerald-700 stroke-[2.5]" />
                    Channels
                  </span>
                  <span className="font-bold text-[#220709]">5</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-emerald-700 stroke-[2.5]" />
                    Credits
                  </span>
                  <span className="font-bold text-[#220709]">300</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-emerald-700 stroke-[2.5]" />
                    Integrations
                  </span>
                  <div className="flex items-center gap-1.5">
                    {/* Social Brand Badges */}
                    <span className="w-5 h-5 rounded-full bg-[#0A66C2] text-white flex items-center justify-center text-[10px] font-black">in</span>
                    <span className="w-5 h-5 rounded-full bg-gradient-to-tr from-[#FD1D1D] via-[#E1306C] to-[#405DE6] text-white flex items-center justify-center text-[9px] font-bold">ig</span>
                    <span className="w-5 h-5 rounded-full bg-[#000000] text-white flex items-center justify-center text-[9px] font-bold">𝕏</span>
                    <span className="w-5 h-5 rounded-full bg-[#1877F2] text-white flex items-center justify-center text-[10px] font-black">f</span>
                    <span className="w-5 h-5 rounded-full bg-[#E8D2B5] text-[#590907] flex items-center justify-center text-[10px] font-bold">···</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-emerald-700 stroke-[2.5]" />
                    Core Pipeline
                  </span>
                  <span className="font-medium text-[#5A6054] text-xs">Orchestrator + Content</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-emerald-700 stroke-[2.5]" />
                    Human Review Gate
                  </span>
                  <span className="font-medium text-[#5A6054] text-xs">Immutable Sign-off</span>
                </div>
              </div>
            </div>

            {/* Bottom Character Illustration: Mascot holding sprout */}
            <div className="relative pt-8 pb-1 flex justify-center z-10">
              <Image
                src="/images/pricing/astro-plant.png"
                alt="Starter Mascot"
                width={90}
                height={95}
                className="w-16 h-auto object-contain transition-transform duration-300 group-hover:scale-110 drop-shadow-md"
              />
            </div>
          </div>

          {/* ========================================================= */}
          {/* Plan 2: Growth (Highlighted / Most Popular)                */}
          {/* ========================================================= */}
          <div className="rounded-3xl bg-white/95 backdrop-blur-2xl border-2 border-[#220709] p-7 sm:p-8 flex flex-col justify-between shadow-[0_25px_60px_rgba(34,7,9,0.18)] lg:-translate-y-2 relative overflow-hidden transition-all duration-300 group z-10">
            {/* Floating Top Badge */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-0.5">
              <span className="inline-block px-4 py-1 rounded-b-xl bg-[#220709] text-[#FAF4EB] text-[10px] sm:text-xs font-black tracking-widest uppercase shadow-md">
                Most popular
              </span>
            </div>

            {/* Soft Sky / Burgundy Gradient at Bottom */}
            <div className="absolute bottom-0 left-0 right-0 h-44 bg-gradient-to-t from-sky-500/10 via-[#590907]/5 to-transparent pointer-events-none" />

            <div className="pt-2">
              {/* Card Header: Icon Badge & Name */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#590907]/10 text-[#590907] flex items-center justify-center border border-[#590907]/20 shadow-sm">
                  <Zap size={18} strokeWidth={2.4} />
                </div>
                <h3 className="text-2xl font-bold text-[#220709] tracking-tight">
                  Growth
                </h3>
              </div>

              {/* Subtitle */}
              <p className="mt-3 text-xs sm:text-sm text-[#5A6054] leading-relaxed min-h-[40px]">
                For growing businesses that need advanced AI marketing execution.
              </p>

              {/* Pricing Block */}
              <div className="mt-6 pt-5 border-t border-[#590907]/10">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-[#5A6054]/70 line-through">
                    ₹6,999
                  </span>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={isYearly ? "growth-yearly" : "growth-monthly"}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.2 }}
                      className="text-4xl sm:text-5xl font-black text-[#220709] tracking-tight"
                    >
                      {isYearly ? "₹3,999" : "₹4,999"}
                    </motion.span>
                  </AnimatePresence>
                  <span className="text-xs font-semibold text-[#5A6054]">
                    / month
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-[#5A6054]/80">
                  {isYearly
                    ? "28% off · billed annually (₹47,988/yr)"
                    : "30% off · billed monthly + applicable taxes"}
                </p>
              </div>

              {/* Primary Filled CTA Button */}
              <button
                type="button"
                className="mt-6 w-full py-3.5 px-6 rounded-full bg-[#220709] hover:bg-[#590907] text-[#FAF4EB] font-bold text-xs sm:text-sm tracking-wide transition-all duration-300 shadow-md hover:shadow-xl hover:-translate-y-0.5 cursor-pointer"
              >
                Start free trial
              </button>

              {/* Microcopy */}
              <p className="mt-3 text-[11px] text-[#5A6054]/75 text-center leading-relaxed">
                7 days free, card required. Then monthly at the price above, renewing automatically until you cancel in Settings → Billing.
              </p>

              {/* What's Included */}
              <div className="mt-8 pt-6 border-t border-[#590907]/10 space-y-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6054]/75">
                  WHAT&apos;S INCLUDED
                </p>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-[#590907] stroke-[2.5]" />
                    Channels
                  </span>
                  <span className="font-bold text-[#220709]">20</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-[#590907] stroke-[2.5]" />
                    Credits
                  </span>
                  <span className="font-bold text-[#220709]">1,500</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-[#590907] stroke-[2.5]" />
                    Integrations
                  </span>
                  <div className="flex items-center gap-1.5">
                    {/* Social Brand Badges */}
                    <span className="w-5 h-5 rounded-full bg-[#0A66C2] text-white flex items-center justify-center text-[10px] font-black">in</span>
                    <span className="w-5 h-5 rounded-full bg-gradient-to-tr from-[#FD1D1D] via-[#E1306C] to-[#405DE6] text-white flex items-center justify-center text-[9px] font-bold">ig</span>
                    <span className="w-5 h-5 rounded-full bg-[#000000] text-white flex items-center justify-center text-[9px] font-bold">𝕏</span>
                    <span className="w-5 h-5 rounded-full bg-[#1877F2] text-white flex items-center justify-center text-[10px] font-black">f</span>
                    <span className="w-5 h-5 rounded-full bg-[#E60023] text-white flex items-center justify-center text-[9px] font-bold">P</span>
                    <span className="w-5 h-5 rounded-full bg-[#E8D2B5] text-[#590907] flex items-center justify-center text-[10px] font-bold">···</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-[#590907] stroke-[2.5]" />
                    Full 7-Agent Architecture
                  </span>
                  <span className="font-medium text-[#590907] text-xs font-semibold">All 7 Agents</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-[#590907] stroke-[2.5]" />
                    Compliance & Safety Gate
                  </span>
                  <span className="font-medium text-[#5A6054] text-xs">Cultural & Factual Check</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-[#590907] stroke-[2.5]" />
                    Emergency Circuit Breaker
                  </span>
                  <span className="font-medium text-[#5A6054] text-xs">Instant Stop-All</span>
                </div>
              </div>
            </div>

            {/* Bottom Character Illustration: Mascot holding space rocket */}
            <div className="relative pt-8 pb-1 flex justify-center z-10">
              <Image
                src="/images/pricing/astro-rocket.png"
                alt="Growth Mascot"
                width={95}
                height={110}
                className="w-18 h-auto object-contain transition-transform duration-300 group-hover:scale-115 drop-shadow-md"
              />
            </div>
          </div>

          {/* ========================================================= */}
          {/* Plan 3: Enterprise / Custom                                */}
          {/* ========================================================= */}
          <div className="rounded-3xl bg-white/85 backdrop-blur-xl border border-[#590907]/15 p-7 sm:p-8 flex flex-col justify-between shadow-[0_15px_35px_rgba(89,9,7,0.06)] hover:shadow-2xl hover:border-[#590907]/35 transition-all duration-300 relative overflow-hidden group">
            {/* Soft Purple Gradient at Bottom */}
            <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-purple-500/10 via-purple-500/5 to-transparent pointer-events-none" />

            <div>
              {/* Card Header: Icon Badge & Name */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-900 flex items-center justify-center border border-purple-500/20 shadow-sm">
                  <ShieldCheck size={18} strokeWidth={2.4} />
                </div>
                <h3 className="text-2xl font-bold text-[#220709] tracking-tight">
                  Enterprise / Custom
                </h3>
              </div>

              {/* Subtitle */}
              <p className="mt-3 text-xs sm:text-sm text-[#5A6054] leading-relaxed min-h-[40px]">
                For agencies and businesses with custom workflows, teams and integrations.
              </p>

              {/* Pricing Block */}
              <div className="mt-6 pt-5 border-t border-[#590907]/10">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-black text-[#220709] tracking-tight">
                    Custom pricing
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-[#5A6054]/80">
                  Annual contract · Tailored infrastructure & dedicated SLA
                </p>
              </div>

              {/* CTA Button */}
              <a
                href="mailto:contact@kalpanaaa.com?subject=DESIQO%20Enterprise%20Plan%20Inquiry"
                className="mt-6 w-full py-3.5 px-6 rounded-full border border-[#590907]/25 bg-white/70 hover:bg-[#590907] hover:text-[#FAF4EB] text-[#220709] font-bold text-xs sm:text-sm tracking-wide text-center transition-all duration-300 shadow-sm hover:shadow-md cursor-pointer block"
              >
                Contact Sales
              </a>

              {/* Microcopy */}
              <p className="mt-3 text-[11px] text-[#5A6054]/75 text-center leading-relaxed">
                Custom pilot onboarding, bespoke guardrails, and enterprise SLA guaranteed with dedicated account executive.
              </p>

              {/* What's Included */}
              <div className="mt-8 pt-6 border-t border-[#590907]/10 space-y-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#5A6054]/75">
                  WHAT&apos;S INCLUDED
                </p>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-purple-800 stroke-[2.5]" />
                    Channels
                  </span>
                  <span className="font-bold text-[#220709]">100+ / Unlimited</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-purple-800 stroke-[2.5]" />
                    Credits
                  </span>
                  <span className="font-bold text-[#220709]">5,000+ / Pooled</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-purple-800 stroke-[2.5]" />
                    Integrations
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#0A66C2] text-white flex items-center justify-center text-[10px] font-black">in</span>
                    <span className="w-5 h-5 rounded-full bg-gradient-to-tr from-[#FD1D1D] via-[#E1306C] to-[#405DE6] text-white flex items-center justify-center text-[9px] font-bold">ig</span>
                    <span className="w-5 h-5 rounded-full bg-[#000000] text-white flex items-center justify-center text-[9px] font-bold">𝕏</span>
                    <span className="w-5 h-5 rounded-full bg-[#1877F2] text-white flex items-center justify-center text-[10px] font-black">f</span>
                    <span className="w-5 h-5 rounded-full bg-[#E60023] text-white flex items-center justify-center text-[9px] font-bold">P</span>
                    <span className="w-5 h-5 rounded-full bg-[#590907] text-[#FAF4EB] flex items-center justify-center text-[9px] font-bold">API</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-purple-800 stroke-[2.5]" />
                    Custom Swarm Deployment
                  </span>
                  <span className="font-medium text-[#5A6054] text-xs">Private Tenant Instances</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-purple-800 stroke-[2.5]" />
                    Security & Token Vault
                  </span>
                  <span className="font-medium text-[#5A6054] text-xs">AES-256-GCM + SOC2</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="flex items-center gap-2 text-[#220709]">
                    <Check size={14} className="text-purple-800 stroke-[2.5]" />
                    Dedicated Support
                  </span>
                  <span className="font-medium text-purple-900 font-semibold text-xs">WhatsApp & Slack SLA</span>
                </div>
              </div>
            </div>

            {/* Bottom Character Illustration: Mascot holding briefcase */}
            <div className="relative pt-8 pb-1 flex justify-center z-10">
              <Image
                src="/images/pricing/astro-briefcase.png"
                alt="Enterprise Mascot"
                width={95}
                height={102}
                className="w-16 h-auto object-contain transition-transform duration-300 group-hover:scale-110 drop-shadow-md"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
