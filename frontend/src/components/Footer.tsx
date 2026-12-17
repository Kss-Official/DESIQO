"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";

export default function Footer() {
  const [currentYear, setCurrentYear] = useState<number>(2026);

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);

  const navColumns = [
    {
      title: "7-Agent System",
      items: [
        "01 Master Orchestrator",
        "02 Research & Event Detection",
        "03 Content & Tone Engine",
        "04 Design & Creative Vault",
        "05 Quality & Compliance Gate",
        "06 Publishing Gateway",
        "07 Analytics & Telemetry",
      ],
    },
    {
      title: "Security & Guardrails",
      items: [
        "Mandatory Admin Approval",
        "Global 'Stop-All' Circuit Breaker",
        "AES-256-GCM Token Encryption",
        "Deterministic State & Idempotency",
        "Cultural Observance Safety",
        "Zero-Spend Free-Tier Routing",
      ],
    },
    {
      title: "Platforms & Workflow",
      items: [
        "Meta Facebook Integration",
        "Instagram Professional Suite",
        "LinkedIn Organization Engine",
        "Gemini AI Native Workflows",
        "End-to-End Orchestration",
        "Live Momentum Drag Physics",
      ],
    },
  ];

  return (
    <footer
      id="footer"
      className="relative z-20 bg-gradient-to-b from-[#E8D2B5] via-[#E8D2B5] to-[#DFCAAD] text-[#590907] border-t border-[#590907]/20 pt-12 sm:pt-16 md:pt-20 pb-10 px-4 sm:px-6 md:px-12 lg:px-16 overflow-hidden select-none cursor-default"
    >
      {/* Ambient background light glows */}
      <div className="absolute top-0 right-1/4 w-[500px] h-[300px] bg-[#590907]/[0.04] rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-10 w-[400px] h-[300px] bg-[#FAF4EB]/40 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-7xl mx-auto space-y-12 relative z-10">
        {/* Main Content Grid: Brand + 3 Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 md:gap-12">
          {/* Brand & Description (4 cols) - completely non-clickable */}
          <div className="lg:col-span-4 space-y-4">
            <div className="inline-block pointer-events-none">
              <Image
                src="/images/desiqo-logo.png"
                alt="DesiQo Logo"
                width={150}
                height={40}
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </div>

            <p className="text-xs sm:text-sm text-[#590907]/80 leading-relaxed max-w-sm font-normal">
              Building governed, multi-agent creative automation for modern enterprises.
            </p>
          </div>

          {/* 3 Navigation Columns (8 cols) - completely non-clickable static text */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-8">
            {navColumns.map((col) => (
              <div key={col.title} className="space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[#590907] block">
                  {col.title}
                </span>
                <ul className="space-y-2.5">
                  {col.items.map((item) => (
                    <li key={item}>
                      <span className="text-xs text-[#590907]/75 block py-0.5 font-medium">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Legal & Copyright Bar */}
        <div className="pt-8 border-t border-[#590907]/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#590907]/75 font-mono font-medium">
          <p className="text-center sm:text-left">© {currentYear} DESIQO by Kalpanaaa Software Solutions. All rights reserved.</p>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link
              href="/privacy-policy"
              className="hover:text-[#590907] underline-offset-4 hover:underline transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#590907]/40 rounded px-1 py-0.5"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-and-conditions"
              className="hover:text-[#590907] underline-offset-4 hover:underline transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#590907]/40 rounded px-1 py-0.5"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/data-deletion"
              className="hover:text-[#590907] underline-offset-4 hover:underline transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#590907]/40 rounded px-1 py-0.5"
            >
              Data Deletion
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
