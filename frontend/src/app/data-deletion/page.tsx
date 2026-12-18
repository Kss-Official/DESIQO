import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  MapPin,
  ShieldAlert,
  Trash2,
  Unlink,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";
import DeletedStatusBanner from "./DeletedStatusBanner";

export const metadata: Metadata = {
  title: "Data Deletion Instructions | DesiQo",
  description:
    "How to request deletion of your DESIQO account, personal data, workspace assets, and connected social media tokens.",
  openGraph: {
    title: "Data Deletion Instructions | DesiQo",
    description:
      "How to request deletion of your DESIQO account, personal data, workspace assets, and connected social media tokens.",
    url: "https://desi-qo-kss-project.vercel.app/data-deletion",
    type: "website",
  },
};

interface DeletionSection {
  id: string;
  number: string;
  title: string;
  fullWidth?: boolean;
  paragraphs?: string[];
  numberedSteps?: string[];
  bullets?: string[];
  closing?: string[];
  isEmailSection?: boolean;
  isContactSection?: boolean;
}

const DELETION_SECTIONS: DeletionSection[] = [
  {
    id: "introduction",
    number: "01",
    title: "Introduction",
    paragraphs: [
      "At DESIQO, we respect your privacy and give users control over their personal information.",
      "If you wish to delete your DESIQO account and associated personal data, you can submit a data deletion request by following the instructions below.",
    ],
  },
  {
    id: "how-to-request",
    number: "02",
    title: "How to Request Account Deletion",
    paragraphs: ["To request the deletion of your DESIQO account:"],
    numberedSteps: [
      "Log in to your DESIQO account.",
      "Go to the Settings section.",
      "Find the Account Deletion or Delete Account option.",
      "Click on Request Account Deletion.",
      "Confirm your deletion request.",
      "Alternatively, contact our support team using the email address provided below.",
    ],
  },
  {
    id: "information-deleted",
    number: "03",
    title: "Information That Will Be Deleted",
    fullWidth: true,
    paragraphs: [
      "Once your deletion request is verified and processed, we will delete or anonymize the following information, subject to applicable legal requirements:",
    ],
    bullets: [
      "Personal information, such as your name and email address.",
      "DESIQO account and profile information.",
      "Connected social media account tokens and authorization data.",
      "Saved business profile information.",
      "Generated social media posts and associated content.",
      "Uploaded media and event calendar files.",
      "Other personal information associated with your account, where applicable.",
    ],
  },
  {
    id: "social-disconnection",
    number: "04",
    title: "Social Media Account Disconnection",
    paragraphs: ["When your DESIQO account deletion request is processed:"],
    bullets: [
      "Your connected social media accounts will be disconnected from DESIQO.",
      "Stored access tokens and authorization credentials will be deleted.",
      "DESIQO will no longer access your connected social media accounts.",
    ],
    closing: [
      "Please note that deleting your DESIQO account does not automatically delete content already published on Facebook, Instagram, LinkedIn, or X (Twitter). You may need to delete that content separately through the respective platform.",
    ],
  },
  {
    id: "deletion-timeline",
    number: "05",
    title: "Data Deletion Timeline",
    paragraphs: [
      "We will review and verify your request before processing it.",
      "Eligible deletion requests will generally be processed within 30 days, unless a longer period is permitted or required by applicable law.",
      "Some information may be retained where necessary to comply with legal obligations, resolve disputes, or enforce agreements.",
    ],
  },
  {
    id: "email-request",
    number: "06",
    title: "Request Data Deletion Through Email",
    isEmailSection: true,
    paragraphs: [
      "If you cannot access your DESIQO account, you can request account deletion by contacting our support team.",
    ],
    closing: [
      "Please include your registered email address and a request to delete your account.",
      "Do not send your password or social media access tokens.",
    ],
  },
  {
    id: "contact-information",
    number: "07",
    title: "Contact Information",
    isContactSection: true,
    paragraphs: [
      "For questions regarding account deletion or personal data, contact:",
    ],
  },
];

const KEY_GUARANTEES = [
  "Connected social tokens and authorization credentials are erased.",
  "Account profile, posts, media assets, and event files are removed.",
  "You never need to send passwords or access tokens by email.",
];

/**
 * Dedicated public Data Deletion Instructions page aligned with the DESIQO theme.
 */
export default function DataDeletionPage() {
  return (
    <SmoothScroll>
      <main className="min-h-screen bg-[#E8D2B5] text-[#220709] relative selection:bg-[#590907] selection:text-[#FAF4EB] flex flex-col justify-between">
        <Navbar />

        <section className="relative pt-24 sm:pt-28 md:pt-32 pb-12 md:pb-16 px-4 sm:px-6 md:px-12 lg:px-16 overflow-hidden">
          {/* Ambient Background Glows */}
          <div className="absolute top-16 right-1/4 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,_rgba(89,9,7,0.06)_0%,_transparent_70%)] blur-[120px] pointer-events-none" />
          <div className="absolute top-1/2 left-8 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,_rgba(250,244,235,0.8)_0%,_transparent_70%)] blur-[110px] pointer-events-none" />

          <div className="max-w-7xl mx-auto relative z-10 space-y-6 sm:space-y-8">
            {/* Top Utility Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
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

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#590907]/20 bg-[#FAF6F0]/85 text-[#590907]">
                <Trash2 size={13} />
                <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em]">
                  DESIQO Legal &amp; Governance
                </span>
              </div>
            </div>

            <Suspense fallback={null}>
              <DeletedStatusBanner />
            </Suspense>

            {/* Hero & Quick Action Banner */}
            <div className="rounded-3xl border border-[#590907]/15 bg-gradient-to-br from-[#FCF8F2] via-[#FAF3E8] to-[#F3E5D2] p-5 sm:p-7 md:p-8 shadow-[0_18px_45px_rgba(89,9,7,0.08)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#590907] tracking-[-0.03em] leading-[1.06]">
                  Data Deletion Instructions
                </h1>
                <p className="text-xs sm:text-sm text-[#3A1A19]/90 leading-relaxed">
                  At DESIQO, we respect your privacy and give users control over
                  their personal information.
                </p>
                <p className="text-xs sm:text-sm text-[#3A1A19]/90 leading-relaxed">
                  If you wish to delete your DESIQO account and associated
                  personal data, follow the self-service steps in your dashboard
                  Settings or submit an email deletion request below.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    href="/dashboard?section=settings"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold tracking-wider uppercase transition-colors shadow-xs"
                  >
                    <Trash2 size={13} />
                    <span>Open Account Settings</span>
                  </Link>
                  <a
                    href="mailto:desiqokss26@gmail.com?subject=Request%20for%20DESIQO%20Account%20and%20Data%20Deletion"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#590907]/25 bg-white/80 hover:bg-white text-[#590907] text-xs font-bold tracking-wider uppercase transition-colors"
                  >
                    <Mail size={13} />
                    <span>Email Support</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-[#590907]/15 bg-white/80 p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#590907] text-[#FAF4EB] flex items-center justify-center shrink-0">
                    <Unlink size={15} />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#590907]/70">
                      Deletion Scope
                    </p>
                    <h2 className="text-sm font-bold text-[#4B0807]">
                      What Happens on Deletion
                    </h2>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-[#3A1A19]/90">
                  {KEY_GUARANTEES.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2
                        size={14}
                        className="text-[#590907] shrink-0 mt-0.5"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2 border-t border-[#EADBCC] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#590907]/80">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={12} />
                    <span>Timeline: Up to 30 days</span>
                  </span>
                  <Link
                    href="/privacy-policy"
                    className="font-semibold text-[#590907] hover:underline underline-offset-4"
                  >
                    Privacy Policy →
                  </Link>
                </div>
              </div>
            </div>

            {/* Main Content Grid: Sticky Sidebar + Balanced 2-Column Deletion Sections */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Sticky Contents Navigation */}
              <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl border border-[#590907]/15 bg-[#FCF8F2]/90 p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#590907] mb-3">
                  Deletion Guide
                </p>
                <nav aria-label="Data Deletion Sections">
                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {DELETION_SECTIONS.map((section) => (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#4B0807]/85 hover:text-[#590907] hover:bg-[#E8D2B5]/55 transition-colors"
                        >
                          <span className="font-mono text-[10px] font-bold text-[#590907]/70 w-5 shrink-0">
                            {section.number}
                          </span>
                          <span className="truncate">{section.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </aside>

              {/* Deletion Instruction Cards */}
              <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
                {DELETION_SECTIONS.map((section) => (
                  <section
                    key={section.id}
                    id={section.id}
                    className={`scroll-mt-24 rounded-2xl border border-[#EADBCC] bg-[#FCF8F2]/95 p-5 sm:p-6 flex flex-col justify-between gap-3 shadow-2xs ${
                      section.fullWidth ? "md:col-span-2" : ""
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#E8D2B5] text-[#590907] font-mono text-xs font-bold shrink-0">
                          {section.number}
                        </span>
                        <h2 className="text-base sm:text-lg font-bold text-[#4B0807]">
                          {section.title}
                        </h2>
                      </div>

                      {section.paragraphs?.map((p) => (
                        <p
                          key={p}
                          className="text-xs sm:text-sm leading-relaxed text-[#3A1A19]/90"
                        >
                          {p}
                        </p>
                      ))}

                      {section.numberedSteps && section.numberedSteps.length > 0 && (
                        <ol className="space-y-2 pl-0.5">
                          {section.numberedSteps.map((step, idx) => (
                            <li
                              key={step}
                              className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-[#3A1A19]/90"
                            >
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#590907]/10 text-[#590907] font-mono text-[11px] font-bold shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      )}

                      {section.bullets && section.bullets.length > 0 && (
                        <ul
                          className={`gap-x-6 gap-y-2 pt-0.5 ${
                            section.fullWidth
                              ? "grid grid-cols-1 md:grid-cols-2"
                              : "space-y-2"
                          }`}
                        >
                          {section.bullets.map((item) => (
                            <li
                              key={item}
                              className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-[#3A1A19]/90"
                            >
                              <span
                                aria-hidden="true"
                                className="w-1.5 h-1.5 rounded-full bg-[#590907] mt-2 shrink-0"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {section.isEmailSection && (
                        <div className="rounded-xl border border-[#EADBCC] bg-white/85 p-4 space-y-2 text-xs sm:text-sm text-[#3A1A19]">
                          <div className="flex items-start gap-2">
                            <Mail
                              size={15}
                              className="text-[#590907] shrink-0 mt-0.5"
                            />
                            <div className="min-w-0">
                              <span className="font-semibold text-[#4B0807] mr-1.5">
                                Email:
                              </span>
                              <a
                                href="mailto:desiqokss26@gmail.com?subject=Request%20for%20DESIQO%20Account%20and%20Data%20Deletion"
                                className="text-[#590907] hover:underline underline-offset-4 break-all font-medium"
                              >
                                desiqokss26@gmail.com
                              </a>
                            </div>
                          </div>
                          <div>
                            <span className="font-semibold text-[#4B0807] mr-1.5">
                              Subject:
                            </span>
                            <span>
                              Request for DESIQO Account and Data Deletion
                            </span>
                          </div>
                        </div>
                      )}

                      {section.isContactSection && (
                        <div className="rounded-xl border border-[#EADBCC] bg-white/85 p-4 space-y-2.5 text-xs sm:text-sm text-[#3A1A19]">
                          <div className="flex items-start gap-2.5">
                            <span className="font-semibold text-[#4B0807] min-w-[68px]">
                              Company:
                            </span>
                            <span className="font-bold text-[#590907]">
                              DESIQO
                            </span>
                          </div>
                          <div className="flex items-start gap-2.5">
                            <Mail
                              size={15}
                              className="text-[#590907] shrink-0 mt-0.5"
                            />
                            <div className="min-w-0">
                              <span className="font-semibold text-[#4B0807] mr-1.5">
                                Email:
                              </span>
                              <a
                                href="mailto:desiqokss26@gmail.com"
                                className="text-[#590907] hover:underline underline-offset-4 break-all"
                              >
                                desiqokss26@gmail.com
                              </a>
                            </div>
                          </div>
                          <div className="flex items-start gap-2.5">
                            <Globe
                              size={15}
                              className="text-[#590907] shrink-0 mt-0.5"
                            />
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
                          <div className="flex items-start gap-2.5">
                            <MapPin
                              size={15}
                              className="text-[#590907] shrink-0 mt-0.5"
                            />
                            <div className="min-w-0">
                              <span className="font-semibold text-[#4B0807] mr-1.5">
                                Address:
                              </span>
                              <span>
                                819, 1st B Cross Road, Bengaluru East, Ka 560043
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {section.closing && section.closing.length > 0 && (
                      <div
                        className={`pt-2.5 border-t border-[#EADBCC]/80 space-y-1.5 ${
                          section.isEmailSection
                            ? "rounded-xl bg-[#FEF2F2]/70 border border-[#FECACA]/70 p-3 mt-1"
                            : ""
                        }`}
                      >
                        {section.closing.map((c, idx) => (
                          <p
                            key={c}
                            className={`text-xs sm:text-[13px] leading-relaxed ${
                              section.isEmailSection && idx === 1
                                ? "text-[#B91C1C] font-semibold flex items-start gap-1.5"
                                : section.id === "social-disconnection"
                                  ? "text-[#590907]/90 font-medium flex items-start gap-1.5"
                                  : "text-[#590907]/90 font-medium"
                            }`}
                          >
                            {section.isEmailSection && idx === 1 && (
                              <ShieldAlert size={14} className="shrink-0 mt-0.5" />
                            )}
                            {section.id === "social-disconnection" && (
                              <AlertTriangle size={14} className="shrink-0 mt-0.5 text-[#B45309]" />
                            )}
                            <span>{c}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            </div>
          </div>
        </section>

        <Footer />
      </main>
    </SmoothScroll>
  );
}
