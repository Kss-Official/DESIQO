"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface OnboardingHeaderProps {
  onBack: () => void;
}

/**
 * Top header bar for onboarding steps matching the auth page header:
 * taupe translucent background, DesiQo logo on the left, and uppercase BACK button on the right.
 */
export function OnboardingHeader({ onBack }: OnboardingHeaderProps) {
  return (
    <header className="relative z-30 shrink-0 w-full bg-[#D8D0C7]/90 backdrop-blur-md border-b border-black/5">
      <div className="flex items-center justify-between px-6 md:px-12 py-3 sm:py-3.5 w-full max-w-7xl mx-auto">
        <Link href="/" className="flex items-center group">
          <Image
            src="/images/desiqo-logo.png"
            alt="DesiQo Logo"
            width={140}
            height={40}
            priority
            className="h-7 sm:h-8 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
          />
        </Link>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#9D958D]/85 hover:bg-[#867E76] text-[#FAF4EB] text-xs font-semibold uppercase tracking-wider transition-all duration-300 shadow-xs hover:-translate-x-0.5 cursor-pointer"
        >
          <ArrowLeft size={13} />
          <span>Back</span>
        </button>
      </div>
    </header>
  );
}
