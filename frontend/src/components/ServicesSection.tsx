"use client";

import React from "react";
import Image from "next/image";

interface AgentItem {
  id: string;
  number: string;
  name: string;
  tagline: string;
  image: string;
}

const agentsData: AgentItem[] = [
  {
    id: "orchestrator",
    number: "01",
    name: "Master Orchestrator",
    tagline: "Coordinate. Automate. Orchestrate.",
    image: "/images/agents/agent-1-orchestrator.png",
  },
  {
    id: "research",
    number: "02",
    name: "Research & Event Agent",
    tagline: "Discover. Monitor. Organize.",
    image: "/images/agents/agent-2-research.png",
  },
  {
    id: "content",
    number: "03",
    name: "Content Agent",
    tagline: "Create. Refine. Engage.",
    image: "/images/agents/agent-3-content.png",
  },
  {
    id: "design",
    number: "04",
    name: "Design Agent",
    tagline: "Design. Visualize. Inspire.",
    image: "/images/agents/agent-4-design.png",
  },
  {
    id: "compliance",
    number: "05",
    name: "Quality & Compliance Agent",
    tagline: "Ensure. Validate. Comply.",
    image: "/images/agents/agent-5-compliance.png",
  },
  {
    id: "publishing",
    number: "06",
    name: "Publishing & Scheduling Agent",
    tagline: "Publish. Schedule. Automate.",
    image: "/images/agents/agent-6-publishing.png",
  },
  {
    id: "analytics",
    number: "07",
    name: "Analytics Agent",
    tagline: "Track. Analyze. Optimize.",
    image: "/images/agents/agent-7-analytics.png",
  },
];

export default function ServicesSection() {
  return (
    <section
      id="agents"
      className="relative py-24 md:py-32 px-6 md:px-12 lg:px-16 bg-[#E8D2B5] border-t border-[#590907]/15 overflow-hidden"
    >
      {/* Precision Ambient Glow */}
      <div className="absolute top-1/2 left-0 w-[600px] h-[600px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.08)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto w-full relative z-10">
        {/* Section Header */}
        <div className="mb-8 md:mb-12 pb-5 border-b border-[#590907]/15">
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#220709] tracking-[-0.03em]">
            The 7-Agent Architecture
          </h2>
        </div>

        {/* 7-Agent Overlapping Deck (No scroll-jacking, completely transparent card background) */}
        <div className="w-full overflow-x-auto no-scrollbar py-6 flex justify-start lg:justify-center items-center">
          <div className="flex items-center py-6 px-4">
            {agentsData.map((agent, idx) => (
              <div
                key={agent.id}
                style={{
                  zIndex: agentsData.length - idx,
                }}
                className={`relative shrink-0 w-[170px] sm:w-[195px] md:w-[215px] lg:w-[225px] aspect-[584/1024] transition-all duration-300 hover:-translate-y-8 hover:scale-105 hover:!z-50 cursor-pointer ${
                  idx > 0 ? "-ml-12 sm:-ml-16 md:-ml-20 lg:-ml-22" : ""
                }`}
              >
                <Image
                  src={agent.image}
                  alt={`${agent.name} - ${agent.tagline}`}
                  fill
                  sizes="(max-width: 640px) 170px, (max-width: 768px) 195px, 225px"
                  className="object-contain drop-shadow-[-10px_16px_28px_rgba(89,9,7,0.22)] hover:drop-shadow-[-14px_24px_40px_rgba(89,9,7,0.32)] transition-all duration-300"
                  priority={idx < 4}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
