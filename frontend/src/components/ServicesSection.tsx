"use client";

import React, { useState } from "react";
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
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  return (
    <section
      id="agents"
      className="relative py-20 md:py-28 px-6 md:px-12 lg:px-16 bg-[#E8D2B5] border-t border-[#590907]/15 overflow-hidden"
    >
      {/* Precision Ambient Glow */}
      <div className="absolute top-1/2 left-0 w-[600px] h-[600px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.08)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto w-full relative z-10">
        {/* Section Header */}
        <div className="mb-8 md:mb-12 pb-5 border-b border-[#590907]/15 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#590907]/5 border border-[#590907]/15 text-[#590907] text-xs font-bold tracking-wider uppercase mb-3">
              Autonomous Intelligence
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#220709] tracking-[-0.03em]">
              The 7-Agent Architecture
            </h2>
          </div>
          <p className="text-sm md:text-base text-[#590907]/75 font-medium max-w-md">
            Seven specialized AI agents operating in continuous synchronization to research, create, validate, and scale your brand.
          </p>
        </div>

        {/* 3D Isometric Fanned Card Deck (receding diagonally from bottom-left to top-right) */}
        <div className="w-full overflow-x-auto no-scrollbar py-8 md:py-12 flex justify-start lg:justify-center items-center">
          <div className="flex items-end [perspective:1400px] [transform-style:preserve-3d] pt-20 pb-10 px-8 min-w-max">
            {agentsData.map((agent, idx) => {
              const isHovered = hoveredIdx === idx;
              const zIndex = isHovered ? 60 : agentsData.length - idx;
              // Ascending diagonal staircase: each card steps up by 16px, with an extra lift when hovered
              const yOffset = -idx * 16 - (isHovered ? 32 : 0);
              const scale = isHovered ? 1.06 : 1.0;

              return (
                <div
                  key={agent.id}
                  style={{
                    zIndex,
                    transform: `translateY(${yOffset}px) rotateY(-24deg) rotateX(10deg) rotateZ(3deg) scale(${scale})`,
                    transition:
                      "transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), z-index 0.1s ease",
                  }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`relative shrink-0 w-[170px] sm:w-[195px] md:w-[215px] lg:w-[225px] aspect-[584/1024] cursor-pointer select-none ${
                    idx > 0 ? "-ml-12 sm:-ml-16 md:-ml-20 lg:-ml-22" : ""
                  }`}
                >
                  <Image
                    src={agent.image}
                    alt={`${agent.name} - ${agent.tagline}`}
                    fill
                    sizes="(max-width: 640px) 170px, (max-width: 768px) 195px, 225px"
                    className={`object-contain transition-all duration-300 pointer-events-none ${
                      isHovered
                        ? "drop-shadow-[-16px_28px_42px_rgba(89,9,7,0.36)]"
                        : "drop-shadow-[-10px_16px_26px_rgba(89,9,7,0.22)]"
                    }`}
                    priority={idx < 4}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
