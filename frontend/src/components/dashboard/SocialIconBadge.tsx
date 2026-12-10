import React from "react";

export type PlatformId = "instagram" | "facebook" | "linkedin" | "twitter";

interface SocialIconBadgeProps {
  id: PlatformId;
  size?: "sm" | "md" | "lg";
  variant?: "badge" | "clean";
}

/**
 * Brand-colored social platform icon used across dashboard panels and Digital Presence cards.
 */
export function SocialIconBadge({
  id,
  size = "md",
  variant = "badge",
}: SocialIconBadgeProps) {
  if (variant === "clean") {
    if (id === "instagram") {
      return (
        <span className="w-5 h-5 flex items-center justify-center shrink-0">
          <svg
            className="w-4.5 h-4.5"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="desiqo-ig-grad"
                x1="2"
                y1="22"
                x2="22"
                y2="2"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#F58529" />
                <stop offset="50%" stopColor="#DD2A7B" />
                <stop offset="100%" stopColor="#8134AF" />
              </linearGradient>
            </defs>
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="5"
              stroke="url(#desiqo-ig-grad)"
              strokeWidth="2.1"
            />
            <circle
              cx="12"
              cy="12"
              r="4"
              stroke="url(#desiqo-ig-grad)"
              strokeWidth="2.1"
            />
            <circle cx="17.2" cy="6.8" r="1.2" fill="#DD2A7B" />
          </svg>
        </span>
      );
    }

    if (id === "facebook") {
      return (
        <span className="w-5 h-5 rounded-full bg-[#1877F2] text-white text-[13px] font-black flex items-center justify-center leading-none shrink-0">
          f
        </span>
      );
    }

    if (id === "linkedin") {
      return (
        <span className="w-5 h-5 rounded-[4px] bg-[#0A66C2] text-white text-[11px] font-black tracking-tight flex items-center justify-center shrink-0">
          in
        </span>
      );
    }

    return (
      <span className="w-5 h-5 text-[#111111] flex items-center justify-center shrink-0">
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </span>
    );
  }

  const dim =
    size === "sm"
      ? "w-6 h-6 rounded-md"
      : size === "lg"
      ? "w-12 h-12 rounded-2xl"
      : "w-8 h-8 rounded-lg";

  if (id === "instagram") {
    const ring =
      size === "sm"
        ? "w-3.5 h-3.5"
        : size === "lg"
        ? "w-6 h-6 rounded-[6px] border-[2px]"
        : "w-4 h-4";
    const inner =
      size === "sm"
        ? "w-1.5 h-1.5"
        : size === "lg"
        ? "w-3 h-3 border-[2px]"
        : "w-2 h-2";
    return (
      <span
        className={`${dim} bg-gradient-to-tr from-[#FCAF45] via-[#E1306C] to-[#5851DB] flex items-center justify-center shrink-0 shadow-xs`}
      >
        <span
          className={`${ring} rounded-[4px] border-[1.5px] border-white flex items-center justify-center relative`}
        >
          <span className={`${inner} rounded-full border-[1.5px] border-white`} />
        </span>
      </span>
    );
  }

  if (id === "facebook") {
    const circle =
      size === "sm"
        ? "w-4 h-4 text-[11px]"
        : size === "lg"
        ? "w-7 h-7 text-[18px]"
        : "w-5 h-5 text-xs";
    return (
      <span
        className={`${dim} bg-[#1877F2] flex items-center justify-center shrink-0 shadow-xs`}
      >
        <span
          className={`${circle} rounded-full bg-white text-[#1877F2] font-black flex items-center justify-center leading-none`}
        >
          f
        </span>
      </span>
    );
  }

  if (id === "linkedin") {
    const text =
      size === "sm"
        ? "text-[11px]"
        : size === "lg"
        ? "text-[20px]"
        : "text-[13px]";
    return (
      <span
        className={`${dim} bg-[#0077B5] text-white ${text} font-black tracking-tight flex items-center justify-center shrink-0 shadow-xs`}
      >
        in
      </span>
    );
  }

  const iconSize =
    size === "sm" ? "w-3 h-3" : size === "lg" ? "w-5 h-5" : "w-4 h-4";
  return (
    <span
      className={`${dim} bg-[#111111] text-white flex items-center justify-center shrink-0 shadow-xs`}
    >
      <svg className={iconSize} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    </span>
  );
}
