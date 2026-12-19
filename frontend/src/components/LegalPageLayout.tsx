import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Globe,
  Mail,
  MapPin,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";

export type LegalRoutePath =
  | "/privacy-policy"
  | "/terms-and-conditions"
  | "/data-deletion";

export interface LegalTocItem {
  id: string;
  number: string;
  title: string;
}

interface LegalPageLayoutProps {
  activePath: LegalRoutePath;
  eyebrowIcon: React.ReactNode;
  title: string;
  welcomeLine?: string;
  introParagraphs: string[];
  heroActions?: React.ReactNode;
  summaryIcon: React.ReactNode;
  summaryEyebrow: string;
  summaryTitle: string;
  summaryItems: string[];
  summaryFooter: React.ReactNode;
  tocTitle: string;
  tocItems: LegalTocItem[];
  topBanner?: React.ReactNode;
  children: React.ReactNode;
}

const LEGAL_PAGES: {
  href: LegalRoutePath;
  label: string;
  description: string;
}[] = [
  {
    href: "/privacy-policy",
    label: "Privacy Policy",
    description:
      "How DESIQO collects, uses, stores, shares, and protects your information.",
  },
  {
    href: "/terms-and-conditions",
    label: "Terms & Conditions",
    description:
      "Rules, responsibilities, AI content review, and platform usage terms.",
  },
  {
    href: "/data-deletion",
    label: "Data Deletion",
    description:
      "Step-by-step instructions to delete your account, assets, and OAuth tokens.",
  },
];

/**
 * Shared responsive shell for DESIQO's public legal and governance pages.
 * Keeps the hero banner and left navigation rail fixed on desktop while only
 * the section cards scroll.
 */
export default function LegalPageLayout({
  activePath,
  eyebrowIcon,
  title,
  welcomeLine,
  introParagraphs,
  heroActions,
  summaryIcon,
  summaryEyebrow,
  summaryTitle,
  summaryItems,
  summaryFooter,
  tocTitle,
  tocItems,
  topBanner,
  children,
}: LegalPageLayoutProps) {
  const relatedPages = LEGAL_PAGES.filter((p) => p.href !== activePath);

  return (
    <SmoothScroll>
      <main className="min-h-screen bg-[#E8D2B5] text-[#220709] relative selection:bg-[#590907] selection:text-[#FAF4EB] flex flex-col justify-between">
        <Navbar />

        <section className="relative lg:h-dvh flex flex-col pt-20 sm:pt-24 pb-10 lg:pb-6 px-4 sm:px-6 md:px-10 lg:px-12 overflow-hidden">
          {/* Ambient Background Glows */}
          <div className="absolute top-12 right-1/4 w-[540px] h-[540px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.06)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />
          <div className="absolute top-1/2 left-6 w-[440px] h-[440px] rounded-full bg-[radial-gradient(circle,_rgba(250,244,235,0.8)_0%,_transparent_70%)] blur-[110px] pointer-events-none" />

          <div className="max-w-7xl w-full mx-auto relative z-10 flex-1 lg:min-h-0 flex flex-col gap-4 lg:gap-5">
            {/* Fixed Top Utility & Document Switcher Row */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-[#590907] hover:text-[#220709] transition-colors group"
              >
                <ArrowLeft
                  size={14}
                  className="transition-transform group-hover:-translate-x-1"
                />
                <span>Return to Home</span>
              </Link>

              <nav
                aria-label="Legal Documents"
                className="flex flex-wrap items-center gap-1.5"
              >
                {LEGAL_PAGES.map((page) => {
                  const isActive = page.href === activePath;
                  return (
                    <Link
                      key={page.href}
                      href={page.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`px-3 py-1 rounded-full text-[11px] font-mono font-semibold transition-all ${
                        isActive
                          ? "bg-[#590907] text-[#FAF4EB] shadow-xs"
                          : "bg-[#FAF6F0]/85 border border-[#590907]/15 text-[#590907] hover:bg-white hover:border-[#590907]/30"
                      }`}
                    >
                      {page.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {topBanner && <div className="shrink-0">{topBanner}</div>}

            {/* Fixed Hero & Core Highlights Banner (Image 1) */}
            <div className="shrink-0 rounded-3xl border border-[#590907]/15 bg-gradient-to-br from-[#FCF8F2] via-[#FAF3E8] to-[#F3E5D2] p-4 sm:p-5 lg:p-6 shadow-[0_16px_40px_rgba(89,9,7,0.08)] grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-2">
                <div className="inline-flex self-start items-center gap-2 px-2.5 py-0.5 rounded-full border border-[#590907]/20 bg-white/80 text-[#590907]">
                  {eyebrowIcon}
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.16em]">
                    DESIQO Legal &amp; Governance
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#590907] tracking-[-0.03em] leading-[1.08]">
                  {title}
                </h1>

                {welcomeLine && (
                  <p className="text-xs sm:text-sm font-bold text-[#4B0807]">
                    {welcomeLine}
                  </p>
                )}

                <div className="space-y-1.5 max-w-2xl">
                  {introParagraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="text-xs sm:text-[13px] text-[#3A1A19]/90 leading-relaxed"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>

                {heroActions && (
                  <div className="pt-1 flex flex-wrap items-center gap-2.5">
                    {heroActions}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-[#590907]/15 bg-white/85 p-4 flex flex-col justify-between gap-2.5 shadow-2xs">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#590907] text-[#FAF4EB] flex items-center justify-center shrink-0 shadow-2xs">
                      {summaryIcon}
                    </div>
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#590907]/70">
                        {summaryEyebrow}
                      </p>
                      <h2 className="text-xs sm:text-sm font-bold text-[#4B0807]">
                        {summaryTitle}
                      </h2>
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs text-[#3A1A19]/90">
                    {summaryItems.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2
                          size={14}
                          className="text-[#590907] shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-2 border-t border-[#EADBCC] text-[10px] sm:text-[11px] font-mono text-[#590907]/80">
                  {summaryFooter}
                </div>
              </div>
            </div>

            {/* Split Region: Fixed Left Rail (Image 2) + Scrollable Sections Pane */}
            <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
              {/* Fixed Left Sidebar (Image 2) */}
              <aside className="lg:col-span-4 xl:col-span-3 lg:min-h-0 flex flex-col gap-3.5">
                <div className="lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl border border-[#590907]/15 bg-[#FCF8F2]/95 p-4 shadow-2xs">
                  <div className="shrink-0 flex items-center justify-between gap-2 mb-2.5">
                    <p className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#590907]">
                      {tocTitle}
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-[#E8D2B5]/70 text-[#590907] font-mono text-[10px] font-bold">
                      {tocItems.length} sections
                    </span>
                  </div>

                  <nav
                    aria-label={tocTitle}
                    data-lenis-prevent
                    className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto overscroll-contain pr-1"
                  >
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-0.5">
                      {tocItems.map((item) => (
                        <li key={item.id}>
                          <a
                            href={`#${item.id}`}
                            className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#4B0807]/85 hover:text-[#590907] hover:bg-[#E8D2B5]/55 transition-colors"
                          >
                            <span className="font-mono text-[10px] font-bold text-[#590907]/75 w-5 shrink-0">
                              {item.number}
                            </span>
                            <span className="truncate">{item.title}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </div>

                {/* Desktop Governance Contact Mini-Card */}
                <div className="hidden lg:block shrink-0 rounded-2xl border border-[#590907]/20 bg-gradient-to-br from-[#590907] to-[#3B0605] text-[#FAF4EB] p-4 shadow-md space-y-2.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#E8D2B5]/85">
                    Legal &amp; Support Desk
                  </p>
                  <p className="text-xs sm:text-sm font-bold leading-snug">
                    Have questions about your data or platform terms?
                  </p>
                  <div className="space-y-1.5 text-xs text-[#FAF4EB]/90 pt-0.5">
                    <a
                      href="mailto:desiqokss26@gmail.com"
                      className="flex items-center gap-2 hover:text-white hover:underline underline-offset-4 break-all"
                    >
                      <Mail size={13} className="text-[#E8D2B5] shrink-0" />
                      <span>desiqokss26@gmail.com</span>
                    </a>
                    <div className="flex items-start gap-2 text-[11px] text-[#FAF4EB]/80">
                      <MapPin
                        size={13}
                        className="text-[#E8D2B5] shrink-0 mt-0.5"
                      />
                      <span>
                        819, 1st B Cross Road, Bengaluru East, Ka 560043
                      </span>
                    </div>
                  </div>
                </div>
              </aside>

              {/* Independently Scrollable Right Content Column */}
              <div
                data-lenis-prevent
                className="lg:col-span-8 xl:col-span-9 lg:min-h-0 lg:overflow-y-auto overscroll-contain lg:pr-2 space-y-4 sm:space-y-5 pb-2"
              >
                {children}

                {/* Related Legal Documents Footer Strip */}
                <div className="pt-2">
                  <p className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#590907]/80 mb-3">
                    Related Governance Documents
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {relatedPages.map((page) => (
                      <Link
                        key={page.href}
                        href={page.href}
                        className="group rounded-2xl border border-[#590907]/15 bg-[#FCF8F2]/90 hover:bg-white hover:border-[#590907]/35 p-4 sm:p-5 flex items-center justify-between gap-4 transition-all shadow-2xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-sm font-bold text-[#4B0807] group-hover:text-[#590907]">
                            {page.label}
                          </h3>
                          <p className="text-xs text-[#6B5A50] leading-relaxed">
                            {page.description}
                          </p>
                        </div>
                        <span className="w-8 h-8 rounded-full bg-[#E8D2B5]/70 group-hover:bg-[#590907] text-[#590907] group-hover:text-[#FAF4EB] flex items-center justify-center shrink-0 transition-colors">
                          <ArrowRight size={14} />
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Footer />
      </main>
    </SmoothScroll>
  );
}

/**
 * Shared contact details block used across DESIQO legal documents.
 */
export function LegalContactCard() {
  return (
    <div className="rounded-xl border border-[#EADBCC] bg-white/85 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-[#3A1A19]">
      <div className="flex items-start gap-2.5">
        <span className="font-semibold text-[#4B0807]">Company:</span>
        <span className="font-bold text-[#590907]">DESIQO</span>
      </div>
      <div className="flex items-start gap-2">
        <Mail size={15} className="text-[#590907] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <span className="font-semibold text-[#4B0807] mr-1.5">Email:</span>
          <a
            href="mailto:desiqokss26@gmail.com"
            className="text-[#590907] hover:underline underline-offset-4 break-all"
          >
            desiqokss26@gmail.com
          </a>
        </div>
      </div>
      <div className="flex items-start gap-2">
        <Globe size={15} className="text-[#590907] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <span className="font-semibold text-[#4B0807] mr-1.5">
            Website:
          </span>
          <a
            href="https://desi-qo-kss-project.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#590907] hover:underline underline-offset-4 break-all"
          >
            https://desi-qo-kss-project.vercel.app/
          </a>
        </div>
      </div>
      <div className="flex items-start gap-2">
        <MapPin size={15} className="text-[#590907] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <span className="font-semibold text-[#4B0807] mr-1.5">
            Address:
          </span>
          <span>819, 1st B Cross Road, Bengaluru East, Ka 560043</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Renders bullet items in a responsive 2-column tile grid for longer lists.
 */
export function LegalBulletList({
  items,
  boldPrefix = false,
}: {
  items: string[];
  boldPrefix?: boolean;
}) {
  const isGrid = items.length >= 4;
  return (
    <ul
      className={`gap-2.5 pt-0.5 ${
        isGrid ? "grid grid-cols-1 sm:grid-cols-2" : "space-y-2"
      }`}
    >
      {items.map((item) => {
        const colonIdx = boldPrefix ? item.indexOf(":") : -1;
        return (
          <li
            key={item}
            className={
              isGrid
                ? "flex items-start gap-2.5 rounded-xl border border-[#EADBCC]/80 bg-white/80 px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed text-[#3A1A19]/90"
                : "flex items-start gap-2.5 text-xs sm:text-sm md:text-[15px] leading-relaxed text-[#3A1A19]/90"
            }
          >
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full bg-[#590907] mt-2 shrink-0"
            />
            <span>
              {colonIdx !== -1 ? (
                <>
                  <span className="font-semibold text-[#4B0807]">
                    {item.slice(0, colonIdx + 1)}
                  </span>
                  {item.slice(colonIdx + 1)}
                </>
              ) : (
                item
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
