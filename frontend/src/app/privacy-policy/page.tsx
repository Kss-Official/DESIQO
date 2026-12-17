import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";

export const metadata: Metadata = {
  title: "Privacy Policy | DesiQo",
  description:
    "Privacy Policy for DesiQo — how we collect, use, store, share, and protect your personal information.",
};

interface PolicySection {
  id: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  closing?: string[];
  fullWidth?: boolean;
}

const POLICY_SECTIONS: PolicySection[] = [
  {
    id: "information-we-collect",
    title: "Information We Collect",
    paragraphs: [
      "Depending on the features you use, we may collect the following information:",
    ],
    bullets: [
      "Personal Information: Name, email address and contact details.",
      "Account Information: Login credentials and account preferences.",
      "Profile Information: Information you choose to provide through your profile.",
      "Social Media Information: Information authorized by you through integrations such as LinkedIn and X (Twitter).",
      "Technical Information: IP address, browser type, device information and usage data.",
    ],
    closing: [
      "We collect only the information required to provide and improve our services.",
    ],
  },
  {
    id: "how-we-use-information",
    title: "How We Use Your Information",
    paragraphs: ["We may use your information to:"],
    bullets: [
      "Create and manage user accounts.",
      "Provide platform features and services.",
      "Enable authorized social media integrations.",
      "Improve website functionality and user experience.",
      "Communicate important updates and notifications.",
      "Maintain platform security and prevent unauthorized access.",
      "Respond to user queries and support requests.",
    ],
  },
  {
    id: "social-media-integrations",
    title: "Third-Party Social Media Integrations",
    fullWidth: true,
    paragraphs: [
      "Desiqo may provide integrations with third-party platforms such as LinkedIn and X (Twitter).",
      "When you connect your social media account:",
    ],
    bullets: [
      "We request permission to access only the information required for the selected functionality.",
      "We access information according to the permissions you authorize.",
      "We use authorized information only for the purposes explained to you.",
      "We do not request your social media password.",
      "You can revoke access through the respective third-party platform.",
      "You can contact us to request deletion of associated data.",
    ],
    closing: [
      "Your use of these integrations is also subject to the privacy policies and terms of the respective platforms.",
    ],
  },
  {
    id: "information-sharing",
    title: "Information Sharing & Disclosure",
    paragraphs: [
      "We do not sell personal information to third parties.",
      "We may share limited information with:",
    ],
    bullets: [
      "Service providers that help us operate our platform.",
      "Third-party platforms when you authorize an integration.",
      "Legal or regulatory authorities when required by applicable law.",
    ],
    closing: [
      "We do not share personal information for unrelated purposes without an appropriate legal basis.",
    ],
  },
  {
    id: "data-security",
    title: "Data Security",
    paragraphs: [
      "We take reasonable technical and organizational measures to protect personal information against unauthorized access, loss, misuse, alteration or disclosure.",
      "However, no internet-based service can guarantee absolute security.",
    ],
  },
  {
    id: "data-retention-deletion",
    title: "Data Retention & Deletion",
    paragraphs: [
      "We retain personal information only for as long as necessary to provide our services and fulfill applicable legal requirements.",
      "Users may request access, correction or deletion of their personal information by contacting us.",
      "Once a valid deletion request is processed, we will delete the relevant information unless retention is legally required.",
    ],
  },
  {
    id: "cookies-technologies",
    title: "Cookies & Similar Technologies",
    paragraphs: ["Desiqo may use cookies and similar technologies to:"],
    bullets: [
      "Improve website performance.",
      "Understand website usage.",
      "Remember user preferences.",
      "Maintain website security.",
    ],
    closing: ["Users can manage cookies through their browser settings."],
  },
  {
    id: "your-privacy-rights",
    title: "Your Privacy Rights",
    paragraphs: [
      "Depending on applicable laws, you may have the right to:",
    ],
    bullets: [
      "Request information about your personal data.",
      "Request correction of inaccurate information.",
      "Request deletion of personal information.",
      "Withdraw consent where applicable.",
      "Raise privacy-related complaints.",
    ],
    closing: ["To exercise these rights, contact us using the details below."],
  },
  {
    id: "external-services",
    title: "External Services & Links",
    paragraphs: [
      "Our platform may contain links or integrations with third-party services.",
      "Desiqo is not responsible for the privacy practices of external websites or platforms. We encourage users to review their respective privacy policies.",
    ],
  },
];

const KEY_COMMITMENTS = [
  "We do not sell personal information to third parties.",
  "We do not request your social media password.",
  "We collect only the information required to provide and improve our services.",
];

function renderBulletText(text: string) {
  const colonIdx = text.indexOf(":");
  if (colonIdx === -1) return text;
  const label = text.slice(0, colonIdx + 1);
  const rest = text.slice(colonIdx + 1);
  return (
    <>
      <span className="font-semibold text-[#4B0807]">{label}</span>
      {rest}
    </>
  );
}

/**
 * Dedicated public Privacy Policy page aligned with the DESIQO layout grid.
 */
export default function PrivacyPolicyPage() {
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
                <ShieldCheck size={13} />
                <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em]">
                  DESIQO Legal &amp; Governance
                </span>
              </div>
            </div>

            {/* Hero & Welcome Summary Banner */}
            <div className="rounded-3xl border border-[#590907]/15 bg-gradient-to-br from-[#FCF8F2] via-[#FAF3E8] to-[#F3E5D2] p-5 sm:p-7 md:p-8 shadow-[0_18px_45px_rgba(89,9,7,0.08)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#590907] tracking-[-0.03em] leading-[1.06]">
                  Privacy Policy
                </h1>
                <p className="text-sm sm:text-base font-bold text-[#4B0807]">
                  Welcome to Desiqo.
                </p>
                <p className="text-xs sm:text-sm text-[#3A1A19]/90 leading-relaxed">
                  Desiqo is a technology platform designed to help users access
                  digital services and manage their interactions with supported
                  platforms.
                </p>
                <p className="text-xs sm:text-sm text-[#3A1A19]/90 leading-relaxed">
                  We respect your privacy and are committed to protecting your
                  personal information. This Privacy Policy explains how we
                  collect, use, store, share and protect your information when
                  you use our website, application or services.
                </p>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-[#590907]/15 bg-white/80 p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#590907] text-[#FAF4EB] flex items-center justify-center shrink-0">
                    <Lock size={15} />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#590907]/70">
                      Core Principles
                    </p>
                    <h2 className="text-sm font-bold text-[#4B0807]">
                      Privacy &amp; Data Protection
                    </h2>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-[#3A1A19]/90">
                  {KEY_COMMITMENTS.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2
                        size={14}
                        className="text-[#590907] shrink-0 mt-0.5"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <p className="text-[11px] font-mono text-[#590907]/75 pt-2 border-t border-[#EADBCC]">
                  Kalpanaaa Software Solutions · Supported integrations include
                  LinkedIn &amp; X (Twitter)
                </p>
              </div>
            </div>

            {/* Main Content Grid: Sticky Contents Rail + Multi-Column Policy Sections */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Sticky Contents Navigation */}
              <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl border border-[#590907]/15 bg-[#FCF8F2]/90 p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#590907] mb-3">
                  Policy Sections
                </p>
                <nav aria-label="Privacy Policy Sections">
                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {POLICY_SECTIONS.map((section, idx) => (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#4B0807]/85 hover:text-[#590907] hover:bg-[#E8D2B5]/55 transition-colors"
                        >
                          <span className="font-mono text-[10px] font-bold text-[#590907]/70 w-5 shrink-0">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span className="truncate">{section.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </aside>

              {/* Policy Section Cards */}
              <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
                {POLICY_SECTIONS.map((section, idx) => (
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
                          {String(idx + 1).padStart(2, "0")}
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
                              <span>{renderBulletText(item)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {section.closing && section.closing.length > 0 && (
                      <div className="pt-2.5 border-t border-[#EADBCC]/80 space-y-1">
                        {section.closing.map((c) => (
                          <p
                            key={c}
                            className="text-xs sm:text-[13px] text-[#590907]/90 font-medium leading-relaxed"
                          >
                            {c}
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
