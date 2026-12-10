"use client";

import React, { useRef, useState } from "react";
import { Lock, StopCircle, Key, Database, LucideIcon } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

interface SecurityPillar {
  icon: LucideIcon;
  title: string;
  description: string;
}

const securityPillars: SecurityPillar[] = [
  {
    icon: Lock,
    title: "Mandatory Human Approval Gate",
    description:
      "Every publication must be explicitly approved by an authorized administrator. Approvals strictly bind to the exact version, rendered image, and target account. Any subsequent edit immediately voids the approval and returns content to review.",
  },
  {
    icon: StopCircle,
    title: "Global 'Stop-All-Posts' Circuit Breaker",
    description:
      "An instant master killswitch immediately halts all queued, scheduled, and retrying posts across all platforms in the event of sensitive news, unexpected crises, or platform anomalies.",
  },
  {
    icon: Key,
    title: "AES-256-GCM Token Encryption",
    description:
      "Social-account publishing credentials use envelope encryption at rest with keys held in a dedicated KMS. Social login authentication tokens are strictly separated from publishing authorization scopes.",
  },
  {
    icon: Database,
    title: "Deterministic State & Idempotency",
    description:
      "All state transitions, queue scheduling, and retry attempts run in deterministic backend code rather than LLM tokens. Unique idempotency keys guarantee zero duplicate social posts on network retries.",
  },
];

function SecurityCard3D({ pillar }: { pillar: SecurityPillar }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  // Framer motion values for 3D tilt tracking
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // Smooth springs for natural organic physics
  const mouseXSpring = useSpring(x, { stiffness: 280, damping: 22 });
  const mouseYSpring = useSpring(y, { stiffness: 280, damping: 22 });

  // 3D rotation angles (-12deg to +12deg)
  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["12deg", "-12deg"]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-12deg", "12deg"]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Normalized coordinates (-0.5 to 0.5)
    x.set(mouseX / rect.width - 0.5);
    y.set(mouseY / rect.height - 0.5);

    // Specular shine light reflection coordinates
    cardRef.current.style.setProperty("--mouse-x", `${mouseX}px`);
    cardRef.current.style.setProperty("--mouse-y", `${mouseY}px`);
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    x.set(0);
    y.set(0);
  };

  const Icon = pillar.icon;

  return (
    <div style={{ perspective: "1200px" }} className="w-full">
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        animate={{
          scale: isHovered ? 1.025 : 1,
          translateZ: isHovered ? 15 : 0,
        }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative p-5 sm:p-8 lg:p-10 rounded-3xl glass-panel-milled border border-[#590907]/15 hover:border-[#590907]/35 transition-all duration-300 space-y-4 sm:space-y-5 group overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-[#590907]/20 cursor-pointer"
      >
        {/* Dynamic 3D Specular Light Glare that follows the cursor */}
        <div
          className="pointer-events-none absolute -inset-px rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background:
              "radial-gradient(450px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.08) 40%, transparent 80%)",
          }}
        />

        {/* 3D Floating Icon badge */}
        <div
          className="flex items-center"
          style={{ transform: "translateZ(45px)", transformStyle: "preserve-3d" }}
        >
          <div className="w-14 h-14 rounded-2xl bg-[#590907] border border-[#590907] flex items-center justify-center text-[#FAF4EB] group-hover:scale-110 group-hover:rotate-6 transition-all duration-300 shadow-md shadow-[#590907]/30">
            <Icon size={24} strokeWidth={2.2} />
          </div>
        </div>

        {/* 3D Floating Title */}
        <h3
          className="text-xl sm:text-2xl font-bold text-[#220709] tracking-tight group-hover:text-[#590907] transition-colors duration-200"
          style={{ transform: "translateZ(30px)" }}
        >
          {pillar.title}
        </h3>

        {/* 3D Floating Description */}
        <p
          className="text-sm text-[#484c42] leading-[1.7] font-normal"
          style={{ transform: "translateZ(18px)" }}
        >
          {pillar.description}
        </p>

        {/* 3D Subtle Corner Ambient Gradient */}
        <div
          className="absolute bottom-0 right-0 w-36 h-36 bg-[radial-gradient(circle_at_bottom_right,_rgba(89,9,7,0.08),_transparent_70%)] pointer-events-none rounded-br-3xl"
          style={{ transform: "translateZ(8px)" }}
        />
      </motion.div>
    </div>
  );
}

export default function SecuritySection() {
  return (
    <section id="security" className="relative py-16 sm:py-24 lg:py-32 px-4 sm:px-6 md:px-12 lg:px-16 bg-[#E8D2B5] border-t border-[#590907]/15 overflow-hidden">
      {/* Precision Ambient Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[750px] h-[750px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.08)_0%,_transparent_70%)] blur-[150px] pointer-events-none" />

      {/* Floating 3D Ambient Geometric Rings in Background */}
      <div className="absolute top-12 right-12 w-72 h-72 rounded-full border border-[#590907]/10 pointer-events-none animate-[spin_40s_linear_infinite] opacity-40 [transform:rotateX(65deg)]" />
      <div className="absolute bottom-16 left-12 w-96 h-96 rounded-full border border-[#590907]/10 pointer-events-none animate-[spin_55s_linear_infinite_reverse] opacity-35 [transform:rotateY(60deg)]" />

      <div className="max-w-7xl mx-auto relative z-10">
        <div>
          <div className="mb-10 sm:mb-16 lg:mb-20 pb-5 sm:pb-8 border-b border-[#590907]/15">
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-[#220709] tracking-[-0.03em]">
              Enterprise Production Safeguards
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-8">
            {securityPillars.map((pillar) => (
              <SecurityCard3D key={pillar.title} pillar={pillar} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
