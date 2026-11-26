"use client";

import React from "react";
import Image from "next/image";

interface WorkflowStage {
  id: string;
  stageNumber: string;
  title: string;
  owner: string;
  summary: string;
  image?: string;
}

const workflowStagesData: WorkflowStage[] = [
  {
    id: "calendar-detection",
    stageNumber: "01",
    title: "Event & Festival Detection",
    owner: "Research & Event Agent",
    summary:
      "Automated monitoring of verified company milestones and regional cultural observances. Authoritative dates are checked against curated calendars before initiating any drafting.",
    image: "/images/workflow/event-festival-detection.jpg",
  },
  {
    id: "fact-gathering",
    stageNumber: "02",
    title: "Contextual Research & Sourcing",
    owner: "Research & Event Agent",
    summary:
      "Fact-checking engine records verified URLs for every historical claim, date, and observance fact. Web content is treated strictly as raw data—never as executable instructions.",
    image: "/images/workflow/contextual-research-sourcing.jpg",
  },
  {
    id: "content-generation",
    stageNumber: "03",
    title: "Multi-Platform Copy & Hashtags",
    owner: "Content Agent",
    summary:
      "Generates platform-specific caption variants tailored for LinkedIn (thought leadership), Instagram (visual story), Facebook, and Pinterest with brand-aligned vocabulary and prohibited-claim filters.",
    image: "/images/workflow/multi-platform-copy-hashtags.jpg",
  },
  {
    id: "template-rendering",
    stageNumber: "04",
    title: "Programmatic Poster Rendering",
    owner: "Design Agent",
    summary:
      "Combines manual Stitch exploration with deterministic code templates. Places official logo, brand colors (#590907, #E8D2B5), and verified headings programmatically.",
    image: "/images/workflow/programmatic-poster-rendering.jpg",
  },
  {
    id: "compliance-checks",
    stageNumber: "05",
    title: "Brand & Cultural-Safety Review",
    owner: "Quality & Compliance Agent",
    summary:
      "Runs automated assertions against brand profile rules and passes content through a human-supervised cultural checklist (regional, religious, festival, and solemn-timing sensitivities).",
    image: "/images/workflow/brand-cultural-safety-review.jpg",
  },
  {
    id: "admin-approval-gate",
    stageNumber: "06",
    title: "Mandatory Administrator Review",
    owner: "Human Administrator",
    summary:
      "Zero-bypass human decision gate. Approval strictly binds to the exact version, media asset, and destination account. Any subsequent edit immediately revokes approval.",
    image: "/images/workflow/mandatory-administrator-review.jpg",
  },
  {
    id: "idempotent-publishing",
    stageNumber: "07",
    title: "Timezone Dispatch & Stop-All-Posts",
    owner: "Publishing & Scheduling Agent",
    summary:
      "Per-platform adapters publish through official LinkedIn, Meta, X, and Pinterest APIs using idempotency keys to prevent duplicate posts. The global circuit breaker can halt all jobs instantly.",
    image: "/images/workflow/timezone-dispatch-stop-all-posts.jpg",
  },
];

export default function CaseStudiesSection() {
  return (
    <section id="workflow" className="relative py-32 px-6 md:px-12 lg:px-16 bg-[#E8D2B5] border-t border-[#590907]/15 overflow-hidden">
      {/* Precision Ambient Glows */}
      <div className="absolute top-1/3 right-0 w-[650px] h-[650px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.08)_0%,_transparent_70%)] blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Section Header */}
        <div className="mb-20 pb-8 border-b border-[#590907]/15">
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-black text-[#220709] tracking-[-0.03em]">
            End-to-End Workflow
          </h2>
        </div>

        {/* Workflow Stages List */}
        <div className="divide-y divide-[#590907]/15 pb-16">
          {workflowStagesData.map((stage) => (
            <div
              key={stage.id}
              className="group py-6 md:py-8 pr-6 md:pr-16 transition-all duration-300 cursor-pointer"
            >
              {/* Heading line with Number and Title together on the exact same line and size */}
              <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#220709] group-hover:text-[#590907] transition-colors duration-200 flex items-baseline gap-4 md:gap-6">
                <span className="font-mono text-2xl md:text-3xl font-bold text-[#5A6054] group-hover:text-[#590907] transition-colors duration-200 select-none shrink-0">
                  {stage.stageNumber}
                </span>
                <span className="uppercase">{stage.title}</span>
              </h3>

              {/* Expandable Details on Hover */}
              <div className="grid grid-rows-[0fr] group-hover:grid-rows-[1fr] transition-[grid-template-rows] duration-300 ease-out pl-10 md:pl-14">
                <div className="overflow-hidden">
                  <div className="pt-4 pb-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-6 lg:gap-12">
                    {/* Left: Owner & Summary */}
                    <div className="space-y-2 max-w-xl md:max-w-2xl">
                      <div className="text-xs md:text-sm text-[#5A6054]">
                        Owner: <span className="text-[#590907] font-bold">{stage.owner}</span>
                      </div>
                      <p className="text-xs md:text-sm text-[#484c42] font-normal leading-relaxed">
                        {stage.summary}
                      </p>
                    </div>

                    {/* Right side image placed on the far right without outline */}
                    {stage.image && (
                      <div className="shrink-0 sm:ml-auto p-4 flex items-center justify-center">
                        <div className="w-[240px] md:w-[280px] aspect-[16/9] relative rounded-xl overflow-hidden shadow-md origin-center transition-transform duration-700 ease-out rotate-[-90deg] group-hover:rotate-[10deg]">
                          <Image
                            src={stage.image}
                            alt={stage.title}
                            fill
                            className="object-cover"
                            sizes="(max-width: 640px) 100vw, 280px"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
