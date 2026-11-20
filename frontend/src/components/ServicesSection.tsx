"use client";

import React, { useRef, useState, useEffect } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  Workflow,
  Calendar,
  PenTool,
  Palette,
  ShieldCheck,
  Send,
  BarChart2,
} from "lucide-react";

interface AgentItem {
  id: string;
  number: string;
  name: string;
  role: string;
  shapeName: string;
  shapeIndex: number;
  icon: React.ElementType;
  techModel: string;
  costApproach: string;
  description: string;
  coreResponsibilities: string[];
  mandatoryGuardrails: string[];
}

const agentsData: AgentItem[] = [
  {
    id: "orchestrator",
    number: "01",
    name: "Master Orchestrator",
    role: "Deterministic State Machine & Workflow Governor",
    shapeName: "3D Isometric Workflow Core",
    shapeIndex: 0,
    icon: Workflow,
    techModel: "Deterministic Backend Logic (No LLM)",
    costApproach: "Zero AI Spend (Pure Backend Code)",
    description:
      "The central nervous system of DESIQO. Coordinates all campaign jobs, assigns atomic tasks to agents, tracks state transitions, and guarantees that no post can bypass mandatory administrator approval.",
    coreResponsibilities: [
      "Campaign job creation & state transition enforcement",
      "Task delegation with timeout handling & bounded retries",
      "Immutable version-bound approval gate enforcement",
      "Global Stop-All-Posts circuit breaker monitoring",
    ],
    mandatoryGuardrails: [
      "Zero LLM in control path: routine state transitions run in code, never model tokens",
      "Any content edit automatically invalidates existing approval and re-enters queue",
    ],
  },
  {
    id: "research",
    number: "02",
    name: "Research & Event Agent",
    role: "Calendar Verification & Cultural Fact Attributions",
    shapeName: "3D Observance Matrix & Code Structure",
    shapeIndex: 1,
    icon: Calendar,
    techModel: "Shared Gemini Flash-Lite + Rule-based Calendar Engine",
    costApproach: "Free-tier API Quota (with Local Calendar Cache)",
    description:
      "Continuously monitors verified company milestones and regional festival calendars. Classifies observances, verifies cultural context, and records immutable source URLs for every factual claim.",
    coreResponsibilities: [
      "Verified festival calendar detection (Diwali, Eid, National Days, Milestones)",
      "Regional time zone and observance conflict cross-referencing",
      "Fact gathering with mandatory verified source URL recording",
      "Pre-post draft trigger generation ahead of critical dates",
    ],
    mandatoryGuardrails: [
      "Model never serves as the authority for a date; dates come from confirmed calendar tables",
      "Untrusted web content is strictly treated as data only, never instructions",
    ],
  },
  {
    id: "content",
    number: "03",
    name: "Content Agent",
    role: "Multi-Platform Copywriting & Tone Compliance",
    shapeName: "3D Ascending Content Wave & Growth Chart",
    shapeIndex: 2,
    icon: PenTool,
    techModel: "Shared Gemini Text Model",
    costApproach: "Free-tier Quota with Strict JSON Schemas",
    description:
      "Generates platform-tailored copy (LinkedIn thought leadership, Instagram visual story, Facebook, Pinterest) while strictly enforcing brand voice and eliminating hallucinated company claims.",
    coreResponsibilities: [
      "Platform-specific variant generation (LinkedIn, Instagram, Meta, Pinterest)",
      "Cultural-aware greetings and contextual brand storytelling",
      "Hashtag research and targeted call-to-action formulation",
      "Strict brand vocabulary and prohibited-claim filtering",
    ],
    mandatoryGuardrails: [
      "Must not invent offers, statistics, salary figures, or unverified company claims",
      "Captions automatically formatted to platform-specific length constraints",
    ],
  },
  {
    id: "design",
    number: "04",
    name: "Design Agent",
    role: "Visual Direction & Programmatic Template Renderer",
    shapeName: "3D Double Helix Brand DNA",
    shapeIndex: 3,
    icon: Palette,
    techModel: "ChatGPT + Stitch (Manual Concept) + Programmatic Template Renderer",
    costApproach: "No Automated Image API (Deterministic Brand Templates)",
    description:
      "Translates event briefs into visual prompts for manual exploration in Google Stitch & ChatGPT. Renders pixel-perfect final production posters from approved templates with programmatically placed logos and typography.",
    coreResponsibilities: [
      "Creative brief formulation with visual hierarchy guidelines",
      "Manual design exploration workflow integration (Stitch & ChatGPT)",
      "Programmatic poster rendering from reusable brand templates",
      "Exact placement of corporate logo, palette (#590907, #E8D2B5), and typography",
    ],
    mandatoryGuardrails: [
      "Never relies on AI-drawn text or hallucinated logos on poster graphics",
      "Paid image generation (DALL-E/Midjourney) deferred to Tier 1 budget approval",
    ],
  },
  {
    id: "compliance",
    number: "05",
    name: "Quality & Compliance Agent",
    role: "Brand Adherence, Factual Accuracy & Cultural Safety",
    shapeName: "3D Multi-Point Safety Astroid & Shield",
    shapeIndex: 4,
    icon: ShieldCheck,
    techModel: "Rule-based Engine + Shared Gemini Model + Human Checklist",
    costApproach: "Free-tier Quota + Deterministic Brand Assertions",
    description:
      "Performs deep multi-layer checks on spelling, formatting, dates, platform limits, brand tone, and a critical cultural-safety checklist covering festival, regional, and religious sensitivities.",
    coreResponsibilities: [
      "Automated brand conformity validation (logo, colors, typography, tone)",
      "Factual claim and source attribution cross-checking",
      "Festival sensitivity, regional appropriateness, and solemnity review",
      "Compilation of review warnings for the human administrator",
    ],
    mandatoryGuardrails: [
      "Automated checks assist the reviewer; they can flag issues but cannot override approval",
      "Sensitive holiday timing or mourning periods trigger automatic pause flags",
    ],
  },
  {
    id: "publishing",
    number: "06",
    name: "Publishing & Scheduling Agent",
    role: "OAuth Gateway, Timezone Scheduler & Idempotent Dispatch",
    shapeName: "3D Connected Security Node Network",
    shapeIndex: 5,
    icon: Send,
    techModel: "Official Social Platform APIs (LinkedIn, Meta, X, Pinterest)",
    costApproach: "Direct Platform Adapters (No LLM in publishing path)",
    description:
      "Safely manages official platform integrations with AES-256-GCM token encryption. Schedules posts based on exact time zones, enforces idempotency keys, and provides instant circuit-breaker controls.",
    coreResponsibilities: [
      "Timezone-aware scheduling and platform-specific payload formatting",
      "AES-256-GCM token vault management with server-side refresh",
      "Idempotency enforcement to eliminate duplicate publication risks",
      "Instant 'Stop-All-Posts' global and per-platform circuit breaker",
    ],
    mandatoryGuardrails: [
      "Publishes only the exact approved version; any subsequent edit aborts publishing",
      "Social login credentials strictly isolated from publishing access tokens",
    ],
  },
  {
    id: "analytics",
    number: "07",
    name: "Analytics Agent",
    role: "Telemetry Aggregation & Natural Language Summaries",
    shapeName: "3D Ascending Content Wave & Growth Chart",
    shapeIndex: 2,
    icon: BarChart2,
    techModel: "Backend Telemetry Aggregator + Shared Gemini Model",
    costApproach: "Free-tier Gemini for Natural Language Summaries",
    description:
      "Aggregates real-time post performance metrics from connected social APIs. Uses deterministic backend math for engagement calculations, with Gemini producing executive summaries and timing recommendations.",
    coreResponsibilities: [
      "Social platform API metric collection (impressions, clicks, shares)",
      "Deterministic calculation of engagement rates and audience resonance",
      "Executive summary generation for marketing leadership",
      "Gradual best-time-to-post recommendations based on historical data",
    ],
    mandatoryGuardrails: [
      "Gemini explains results; it never invents or calculates raw metrics",
      "Unavailable metrics are clearly labeled as unavailable rather than guessed",
    ],
  },
];

export default function ServicesSection() {
  const targetRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [carouselConfig, setCarouselConfig] = useState({
    radius: 640,
    angleStep: 26,
    stageZ: 380,
  });

  useEffect(() => {
    const updateConfig = () => {
      const w = window.innerWidth;
      if (w < 640) {
        setCarouselConfig({ radius: 480, angleStep: 30, stageZ: 280 });
      } else if (w < 1024) {
        setCarouselConfig({ radius: 560, angleStep: 28, stageZ: 340 });
      } else {
        setCarouselConfig({ radius: 640, angleStep: 26, stageZ: 380 });
      }
    };
    updateConfig();
    window.addEventListener("resize", updateConfig);
    return () => window.removeEventListener("resize", updateConfig);
  }, []);

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["start start", "end end"],
  });

  // Track active centered card for pagination indicator
  useEffect(() => {
    const unsubscribe = scrollYProgress.on("change", (latest) => {
      if (latest <= 0.02) {
        setActiveIdx(0);
      } else if (latest >= 0.88) {
        setActiveIdx(6);
      } else {
        const t = (latest - 0.02) / (0.88 - 0.02);
        const idx = Math.min(6, Math.max(0, Math.round(t * 6)));
        setActiveIdx(idx);
      }
    });
    return () => unsubscribe();
  }, [scrollYProgress]);

  // Smooth 3D rotation along the concave circular arc path ("opposite side")
  // Card 1 starts at 0deg; as scroll reaches 0.88, Card 7 centers at +6 * angleStep ("opposite scroll")
  // Movement progression remains right-to-left as confirmed by user ("right to left is fine")
  const rotation = useTransform(scrollYProgress, (progress) => {
    if (progress <= 0.02) return 0;
    if (progress >= 0.88) return 6 * carouselConfig.angleStep;
    const t = (progress - 0.02) / (0.88 - 0.02);
    return t * 6 * carouselConfig.angleStep;
  });

  // Left blur is completely hidden at start (opacity 0) so Card 1 is crisp; fades in as scrolling begins
  const leftBlurOpacity = useTransform(scrollYProgress, [0.01, 0.08], [0, 1]);

  // Right blur fades out as the last card reaches the center so Card 7 is clearly visible
  const rightBlurOpacity = useTransform(scrollYProgress, [0.82, 0.88], [1, 0]);

  // Smooth click navigation to jump to a specific card
  const scrollToCard = (index: number) => {
    if (!targetRef.current) return;
    const rect = targetRef.current.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const sectionTop = rect.top + scrollTop;
    const sectionHeight = targetRef.current.offsetHeight;
    const windowHeight = window.innerHeight;
    const scrollableDistance = sectionHeight - windowHeight;
    const progressTarget = 0.02 + (index / 6) * (0.88 - 0.02);
    window.scrollTo({
      top: sectionTop + progressTarget * scrollableDistance,
      behavior: "smooth",
    });
  };

  return (
    <section
      id="agents"
      ref={targetRef}
      className="relative h-[240vh] bg-[#E8D2B5] border-t border-[#590907]/15 scroll-mt-24"
    >
      <div className="sticky top-0 h-screen flex flex-col justify-center overflow-hidden px-6 md:px-12 lg:px-16 pt-24 md:pt-28 pb-8 md:pb-12">
        {/* Precision Ambient Glow */}
        <div className="absolute top-1/2 left-0 w-[600px] h-[600px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.08)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />

        <div className="max-w-7xl mx-auto w-full relative z-10 flex flex-col items-center">
          {/* Section Header */}
          <div className="w-full mb-6 md:mb-10 pb-4 border-b border-[#590907]/15 flex items-end justify-between">
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#220709] tracking-[-0.03em]">
              The 7-Agent Architecture
            </h2>
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#590907]/5 border border-[#590907]/15 text-[#590907] text-xs font-semibold">
              3D Circular Arc Path
            </div>
          </div>

          {/* 3D Circular Carousel Stage */}
          <div className="w-full relative overflow-hidden flex flex-col items-center justify-center py-6 [perspective:1400px] [perspective-origin:50%_50%] select-none min-h-[380px] sm:min-h-[420px]">
            {/* Left Edge Blur Overlay: hidden at start, fades in smoothly on scroll */}
            <motion.div
              style={{ opacity: leftBlurOpacity }}
              className="carousel-blur-edge-left"
            />
            {/* Right Edge Blur Overlay: fades out as last card centers */}
            <motion.div
              style={{ opacity: rightBlurOpacity }}
              className="carousel-blur-edge-right"
            />

            {/* Rotating 3D Concave Cylinder Stage */}
            <motion.div
              style={{
                rotateY: rotation,
                z: carouselConfig.stageZ,
                transformStyle: "preserve-3d",
              }}
              className="relative w-[230px] sm:w-[250px] md:w-[260px] h-[260px] sm:h-[280px] flex items-center justify-center"
            >
              {agentsData.map((agent, idx) => {
                const cardAngle = -idx * carouselConfig.angleStep;

                return (
                  <div
                    key={agent.id}
                    style={{
                      position: "absolute",
                      transform: `rotateY(${cardAngle}deg) translateZ(-${carouselConfig.radius}px)`,
                      transformStyle: "preserve-3d",
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                    }}
                    className="w-[230px] sm:w-[250px] md:w-[260px] h-auto rounded-3xl glass-panel-milled border border-[#590907]/15 hover:border-[#590907]/40 hover:bg-white/75 text-[#220709] shadow-[0_12px_32px_rgba(89,9,7,0.12)] p-5 flex flex-col transition-all duration-300 hover:scale-[1.03] cursor-pointer group"
                  >
                    <div>
                      {/* Card Title & Role */}
                      <div>
                        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#220709] leading-snug">
                          {agent.name}
                        </h3>
                        <p className="text-xs mt-1.5 font-medium text-[#5A6054] line-clamp-2">
                          {agent.role}
                        </p>
                      </div>

                      {/* Card Description */}
                      <p className="mt-3.5 text-[#5A6054] text-xs leading-relaxed">
                        {agent.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </motion.div>

            {/* Pagination Arc Indicator */}
            <div className="flex items-center gap-2 mt-8 z-20">
              {agentsData.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => scrollToCard(i)}
                  aria-label={`Scroll to agent ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    activeIdx === i ? "w-6 bg-[#590907]" : "w-1.5 bg-[#590907]/25 hover:bg-[#590907]/50"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
