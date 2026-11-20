"use client";

import React, { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { motion, useScroll, useTransform } from "framer-motion";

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
  const targetRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const [scrollRange, setScrollRange] = useState(0);

  useEffect(() => {
    const calculateScrollRange = () => {
      if (carouselRef.current && containerRef.current) {
        const fullWidth = carouselRef.current.scrollWidth;
        const visibleWidth = containerRef.current.clientWidth;
        setScrollRange(Math.max(0, fullWidth - visibleWidth + 48));
      }
    };

    calculateScrollRange();
    const timer = setTimeout(calculateScrollRange, 150);
    window.addEventListener("resize", calculateScrollRange);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", calculateScrollRange);
    };
  }, []);

  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ["start start", "end end"],
  });

  // Smooth scroll transformation from right to left
  const x = useTransform(scrollYProgress, [0.04, 0.96], [0, -scrollRange]);

  return (
    <section
      id="agents"
      ref={targetRef}
      className="relative h-[300vh] bg-[#E8D2B5] border-t border-[#590907]/15 scroll-mt-24"
    >
      <div className="sticky top-0 h-screen flex flex-col justify-center overflow-hidden px-6 md:px-12 lg:px-16 pt-24 md:pt-28 pb-8 md:pb-12">
        {/* Precision Ambient Glow */}
        <div className="absolute top-1/2 left-0 w-[600px] h-[600px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.08)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />

        <div className="max-w-7xl mx-auto w-full relative z-10">
          {/* Section Header */}
          <div className="mb-6 md:mb-8 pb-4 border-b border-[#590907]/15">
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#220709] tracking-[-0.03em]">
              The 7-Agent Architecture
            </h2>
          </div>

          {/* Horizontal Scroll Track pinned on vertical scroll */}
          <div ref={containerRef} className="w-full overflow-hidden">
            <motion.div
              ref={carouselRef}
              style={{ x }}
              className="flex items-center gap-6 w-max pb-4 pt-1"
            >
              {agentsData.map((agent, idx) => (
                <div
                  key={agent.id}
                  className="w-[250px] sm:w-[270px] md:w-[285px] aspect-[584/1024] shrink-0 rounded-[28px] overflow-hidden shadow-[0_12px_36px_rgba(89,9,7,0.12)] hover:shadow-[0_22px_50px_rgba(89,9,7,0.22)] transition-all duration-300 hover:-translate-y-2 group relative bg-[#FAF4EB] cursor-pointer"
                >
                  <Image
                    src={agent.image}
                    alt={`${agent.name} - ${agent.tagline}`}
                    fill
                    sizes="(max-width: 640px) 250px, (max-width: 768px) 270px, 285px"
                    className="object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                    priority={idx < 3}
                  />
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-[28px]" />
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
