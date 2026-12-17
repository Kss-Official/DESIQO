import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Globe,
  Mail,
  MapPin,
  Scale,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";

export const metadata: Metadata = {
  title: "Terms & Conditions | DesiQo",
  description:
    "Terms & Conditions governing access to and use of the DESIQO social media automation platform, AI content generation, and integrations.",
};

interface TermsBlock {
  paragraphs?: string[];
  bullets?: string[];
}

interface TermsSection {
  id: string;
  number: string;
  title: string;
  blocks: TermsBlock[];
  hasPrivacyLink?: boolean;
  isContact?: boolean;
}

const TERMS_SECTIONS: TermsSection[] = [
  {
    id: "introduction",
    number: "01",
    title: "Introduction",
    blocks: [
      {
        paragraphs: [
          "Welcome to DESIQO.",
          "DESIQO is a social media automation platform designed to help businesses and startups manage their social media activities, generate AI-powered content, schedule posts, and manage connected social media accounts from one platform.",
          "By accessing or using our website, application, or services, you agree to comply with these Terms & Conditions. If you do not agree with these terms, please do not use our services.",
        ],
      },
    ],
  },
  {
    id: "acceptance-of-terms",
    number: "02",
    title: "Acceptance of Terms",
    blocks: [
      {
        paragraphs: [
          "By registering for an account or using DESIQO, you confirm that:",
        ],
        bullets: [
          "You have read and understood these Terms & Conditions.",
          "You agree to follow all applicable rules and regulations.",
          "You will provide accurate and updated information.",
          "You are authorized to use the social media accounts you connect to DESIQO.",
        ],
      },
    ],
  },
  {
    id: "user-account-registration",
    number: "03",
    title: "User Account and Registration",
    blocks: [
      {
        paragraphs: [
          "To access certain DESIQO features, users may need to create an account.",
          "Users are responsible for:",
        ],
        bullets: [
          "Providing accurate registration information.",
          "Maintaining the confidentiality of their login credentials.",
          "Keeping their account information updated.",
          "Not sharing account access with unauthorized individuals.",
          "Informing DESIQO if they notice unauthorized account activity.",
        ],
      },
      {
        paragraphs: [
          "DESIQO reserves the right to restrict or suspend accounts involved in misuse or violations of these terms.",
        ],
      },
    ],
  },
  {
    id: "services-provided",
    number: "04",
    title: "Services Provided by DESIQO",
    blocks: [
      {
        paragraphs: ["DESIQO may provide the following services:"],
        bullets: [
          "Social Media Account Integration.",
          "AI-Powered Content Generation.",
          "AI-Generated Marketing Images.",
          "Social Media Post Management.",
          "Post Scheduling and Publishing.",
          "Event Calendar Management.",
          "Social Media Analytics and Reports.",
          "Customer Content Review and Approval.",
          "Business Profile and Brand Management.",
        ],
      },
      {
        paragraphs: [
          "Features may be updated, improved, or modified from time to time.",
        ],
      },
    ],
  },
  {
    id: "social-media-integration",
    number: "05",
    title: "Social Media Account Integration",
    blocks: [
      {
        paragraphs: [
          "DESIQO allows users to connect supported third-party social media platforms, including:",
        ],
        bullets: ["Facebook", "Instagram", "X (Twitter)", "LinkedIn"],
      },
      {
        paragraphs: [
          "By connecting a social media account, you authorize DESIQO to access the permissions required for the selected services.",
          "Users agree that:",
        ],
        bullets: [
          "They must own or have proper authorization to access connected accounts.",
          "They must comply with the respective platform's terms and policies.",
          "They are responsible for maintaining valid access permissions.",
          "They may disconnect their social media accounts at any time, subject to applicable technical limitations.",
        ],
      },
      {
        paragraphs: [
          "DESIQO is not responsible for changes, restrictions, or service interruptions caused by third-party platforms.",
        ],
      },
    ],
  },
  {
    id: "ai-generated-content",
    number: "06",
    title: "AI-Generated Content",
    blocks: [
      {
        paragraphs: [
          "DESIQO provides AI-powered tools to generate social media content and marketing images.",
          "Users acknowledge that:",
        ],
        bullets: [
          "AI-generated content may require manual review and editing.",
          "Users are responsible for checking generated content before publishing.",
          "DESIQO does not guarantee that AI-generated content will always be accurate or error-free.",
          "Users must ensure that generated content does not violate copyright, trademark, or other applicable laws.",
        ],
      },
      {
        paragraphs: [
          "Users are responsible for the content they approve and publish.",
        ],
      },
    ],
  },
  {
    id: "content-approval-publishing",
    number: "07",
    title: "Content Approval and Publishing",
    blocks: [
      {
        paragraphs: [
          "DESIQO may provide content review and approval features before publishing posts.",
          "Users are responsible for:",
        ],
        bullets: [
          "Reviewing generated posts before approval.",
          "Checking captions, images, hashtags, and other content.",
          "Approving or rejecting content as required.",
          "Ensuring that scheduled posts are appropriate for their business and audience.",
        ],
      },
      {
        paragraphs: [
          "Once a post is approved and published, the user is responsible for its published content.",
          "Publishing may be affected by third-party API availability, account permissions, or platform restrictions.",
        ],
      },
    ],
  },
  {
    id: "user-responsibilities",
    number: "08",
    title: "User Responsibilities",
    blocks: [
      {
        paragraphs: ["Users agree not to:"],
        bullets: [
          "Use DESIQO for illegal or unauthorized activities.",
          "Publish harmful, misleading, or abusive content.",
          "Violate intellectual property rights.",
          "Attempt unauthorized access to the platform.",
          "Distribute spam or malicious content.",
          "Misuse social media integrations.",
          "Interfere with the platform's functionality or security.",
        ],
      },
      {
        paragraphs: [
          "Users are responsible for all activities performed through their accounts.",
        ],
      },
    ],
  },
  {
    id: "subscription-payments",
    number: "09",
    title: "Subscription and Payments",
    blocks: [
      {
        paragraphs: [
          "Certain DESIQO services may require a paid subscription.",
          "Where applicable:",
        ],
        bullets: [
          "Subscription plans and pricing will be displayed on the platform.",
          "Users must provide valid payment information.",
          "Subscription renewals and cancellations will follow the applicable plan terms.",
          "Additional charges, if any, will be communicated before purchase.",
        ],
      },
      {
        paragraphs: [
          "Payment, refund, cancellation, and renewal conditions will be governed by the applicable subscription policy.",
        ],
      },
    ],
  },
  {
    id: "intellectual-property",
    number: "10",
    title: "Intellectual Property Rights",
    blocks: [
      {
        paragraphs: [
          "DESIQO's website, branding, logos, software, design, and platform-related materials are protected by applicable intellectual property laws.",
          "Users retain their rights to content and materials they own or upload, subject to the licenses and permissions necessary to provide DESIQO services.",
          "Users must not copy, reproduce, distribute, or commercially exploit DESIQO's intellectual property without prior authorization.",
        ],
      },
    ],
  },
  {
    id: "third-party-services",
    number: "11",
    title: "Third-Party Services",
    blocks: [
      {
        paragraphs: [
          "DESIQO integrates with external platforms and services to provide its functionality.",
          "These third-party services operate independently and may change their APIs, permissions, policies, or availability.",
          "DESIQO does not control third-party services and is not responsible for their independent operations or policies.",
          "Users should review the applicable third-party terms and privacy policies.",
        ],
      },
    ],
  },
  {
    id: "service-availability",
    number: "12",
    title: "Service Availability",
    blocks: [
      {
        paragraphs: [
          "DESIQO aims to provide reliable and continuous services.",
          "However, we do not guarantee uninterrupted availability.",
          "Services may occasionally be unavailable due to:",
        ],
        bullets: [
          "Scheduled maintenance.",
          "Technical issues.",
          "Server or network failures.",
          "Third-party API restrictions.",
          "Security updates or other operational requirements.",
        ],
      },
    ],
  },
  {
    id: "limitation-of-liability",
    number: "13",
    title: "Limitation of Liability",
    blocks: [
      {
        paragraphs: [
          "To the extent permitted by applicable law, DESIQO shall not be responsible for indirect or consequential losses arising from the use or inability to use its services.",
          "DESIQO does not guarantee specific business results, marketing performance, audience growth, or social media engagement.",
          "Nothing in these terms excludes liability that cannot legally be excluded under applicable law.",
        ],
      },
    ],
  },
  {
    id: "account-suspension-termination",
    number: "14",
    title: "Account Suspension and Termination",
    blocks: [
      {
        paragraphs: ["DESIQO reserves the right to suspend or terminate accounts if users:"],
        bullets: [
          "Violate these Terms & Conditions.",
          "Engage in fraudulent or illegal activities.",
          "Misuse platform features.",
          "Create security risks for the platform or other users.",
        ],
      },
      {
        paragraphs: [
          "Users may request account closure by contacting DESIQO.",
          "Any outstanding obligations and applicable data retention requirements will continue to apply after account termination.",
        ],
      },
    ],
  },
  {
    id: "privacy-data-protection",
    number: "15",
    title: "Privacy and Data Protection",
    hasPrivacyLink: true,
    blocks: [
      {
        paragraphs: [
          "Your use of DESIQO is also governed by our Privacy Policy.",
          "We explain how personal information is collected, used, stored, and protected in our Privacy Policy.",
          "Please review our Privacy Policy before using the platform.",
        ],
      },
    ],
  },
  {
    id: "changes-to-terms",
    number: "16",
    title: "Changes to These Terms",
    blocks: [
      {
        paragraphs: [
          "DESIQO reserves the right to update or modify these Terms & Conditions when necessary.",
          "Updated terms will be published on our website with a revised effective date.",
          "Continued use of DESIQO after changes become effective will be subject to the updated terms, to the extent permitted by applicable law.",
        ],
      },
    ],
  },
  {
    id: "governing-law",
    number: "17",
    title: "Governing Law",
    blocks: [
      {
        paragraphs: [
          "These Terms & Conditions shall be governed by the applicable laws of India, subject to applicable legal requirements.",
          "Any disputes arising from the use of DESIQO shall be handled by the competent courts having jurisdiction, subject to applicable law.",
        ],
      },
    ],
  },
  {
    id: "contact-information",
    number: "18",
    title: "Contact Information",
    isContact: true,
    blocks: [
      {
        paragraphs: [
          "If you have questions or concerns regarding these Terms & Conditions, please contact us.",
        ],
      },
    ],
  },
];

const KEY_HIGHLIGHTS = [
  "Users review and approve generated posts prior to publishing.",
  "You retain rights to content and materials you own or upload.",
  "Supported integrations include Facebook, Instagram, X (Twitter), and LinkedIn.",
];

/**
 * Dedicated public Terms & Conditions page aligned with the DESIQO website theme.
 */
export default function TermsAndConditionsPage() {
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
                <Scale size={13} />
                <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em]">
                  DESIQO Legal &amp; Governance
                </span>
              </div>
            </div>

            {/* Hero & Summary Banner */}
            <div className="rounded-3xl border border-[#590907]/15 bg-gradient-to-br from-[#FCF8F2] via-[#FAF3E8] to-[#F3E5D2] p-5 sm:p-7 md:p-8 shadow-[0_18px_45px_rgba(89,9,7,0.08)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#590907] tracking-[-0.03em] leading-[1.06]">
                  Terms &amp; Conditions
                </h1>
                <p className="text-sm sm:text-base font-bold text-[#4B0807]">
                  Welcome to DESIQO.
                </p>
                <p className="text-xs sm:text-sm text-[#3A1A19]/90 leading-relaxed">
                  DESIQO is a social media automation platform designed to help
                  businesses and startups manage their social media activities,
                  generate AI-powered content, schedule posts, and manage
                  connected social media accounts from one platform.
                </p>
                <p className="text-xs sm:text-sm text-[#3A1A19]/90 leading-relaxed">
                  By accessing or using our website, application, or services,
                  you agree to comply with these Terms &amp; Conditions.
                </p>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-[#590907]/15 bg-white/80 p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#590907] text-[#FAF4EB] flex items-center justify-center shrink-0">
                    <FileText size={15} />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#590907]/70">
                      Platform Terms Overview
                    </p>
                    <h2 className="text-sm font-bold text-[#4B0807]">
                      Usage, Content &amp; Governance
                    </h2>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-[#3A1A19]/90">
                  {KEY_HIGHLIGHTS.map((item) => (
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
                  <span>Governing Law: India</span>
                  <Link
                    href="/privacy-policy"
                    className="font-semibold text-[#590907] hover:underline underline-offset-4"
                  >
                    Read Privacy Policy →
                  </Link>
                </div>
              </div>
            </div>

            {/* Main Content Grid: Sticky Sidebar + Balanced 2-Column Terms Sections */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Sticky Contents Navigation */}
              <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl border border-[#590907]/15 bg-[#FCF8F2]/90 p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#590907] mb-3">
                  Terms Sections
                </p>
                <nav
                  aria-label="Terms and Conditions Sections"
                  data-lenis-prevent
                  className="lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto overscroll-contain pr-1"
                >
                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1">
                    {TERMS_SECTIONS.map((section) => (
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

              {/* Terms Section Cards */}
              <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
                {TERMS_SECTIONS.map((section) => (
                  <section
                    key={section.id}
                    id={section.id}
                    className="scroll-mt-24 rounded-2xl border border-[#EADBCC] bg-[#FCF8F2]/95 p-5 sm:p-6 flex flex-col justify-between gap-3 shadow-2xs"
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

                      {section.blocks.map((block, bIdx) => (
                        <div key={bIdx} className="space-y-2.5">
                          {block.paragraphs?.map((p) => (
                            <p
                              key={p}
                              className="text-xs sm:text-sm leading-relaxed text-[#3A1A19]/90"
                            >
                              {p}
                            </p>
                          ))}

                          {block.bullets && block.bullets.length > 0 && (
                            <ul className="space-y-1.5 pl-1">
                              {block.bullets.map((item) => (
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
                        </div>
                      ))}

                      {section.isContact && (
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

                    {section.hasPrivacyLink && (
                      <div className="pt-2.5 border-t border-[#EADBCC]/80">
                        <Link
                          href="/privacy-policy"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#590907] hover:underline underline-offset-4"
                        >
                          <span>View DESIQO Privacy Policy</span>
                          <span aria-hidden="true">→</span>
                        </Link>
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
