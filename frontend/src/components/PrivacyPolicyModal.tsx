"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck, X } from "lucide-react";

const emptySubscribe = () => () => {};

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
}

interface PolicySection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  closing?: string[];
}

const POLICY_SECTIONS: PolicySection[] = [
  {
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
    title: "Third-Party Social Media Integrations",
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
    title: "Data Security",
    paragraphs: [
      "We take reasonable technical and organizational measures to protect personal information against unauthorized access, loss, misuse, alteration or disclosure.",
      "However, no internet-based service can guarantee absolute security.",
    ],
  },
  {
    title: "Data Retention & Deletion",
    paragraphs: [
      "We retain personal information only for as long as necessary to provide our services and fulfill applicable legal requirements.",
      "Users may request access, correction or deletion of their personal information by contacting us.",
      "Once a valid deletion request is processed, we will delete the relevant information unless retention is legally required.",
    ],
  },
  {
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
    title: "External Services & Links",
    paragraphs: [
      "Our platform may contain links or integrations with third-party services.",
      "Desiqo is not responsible for the privacy practices of external websites or platforms. We encourage users to review their respective privacy policies.",
    ],
  },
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
 * Displays DesiQo's Privacy Policy inside a themed, accessible modal card.
 */
export default function PrivacyPolicyModal({
  open,
  onClose,
}: PrivacyPolicyModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const root = document.documentElement;
    const body = document.body;
    const scrollbarWidth = window.innerWidth - root.clientWidth;

    const prevRootOverflow = root.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;

    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
    window.dispatchEvent(new CustomEvent("desiqo:scroll-lock", { detail: true }));
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      root.style.overflow = prevRootOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;
      window.dispatchEvent(new CustomEvent("desiqo:scroll-lock", { detail: false }));
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="privacy-policy-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] bg-[#220709]/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 select-text overscroll-none"
          onClick={onClose}
        >
          <motion.div
            key="privacy-policy-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-policy-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-3xl border border-[#590907]/20 bg-gradient-to-b from-[#FCF8F2] to-[#F5EBDC] text-[#220709] shadow-[0_30px_80px_rgba(34,7,9,0.35)] overflow-hidden"
          >
            {/* Card Header */}
            <div className="shrink-0 px-5 py-4 sm:px-7 sm:py-5 border-b border-[#590907]/15 bg-[#E8D2B5]/55 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#590907] text-[#FAF4EB] flex items-center justify-center shrink-0 shadow-xs">
                  <ShieldCheck size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#590907]/75">
                    DESIQO Legal &amp; Governance
                  </p>
                  <h2
                    id="privacy-policy-title"
                    className="text-lg sm:text-xl font-black text-[#4B0807] tracking-tight truncate"
                  >
                    Privacy Policy
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Privacy Policy"
                className="p-2 rounded-full border border-[#590907]/15 bg-white/70 text-[#590907] hover:bg-[#590907] hover:text-[#FAF4EB] transition-colors cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Policy Body */}
            <div
              data-lenis-prevent
              className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6 space-y-4 text-xs sm:text-sm leading-relaxed text-[#3A1A19]"
            >
              {/* Intro Banner */}
              <div className="rounded-2xl border border-[#590907]/15 bg-white/80 p-4 sm:p-5 space-y-2.5 shadow-2xs">
                <p className="text-sm sm:text-base font-bold text-[#4B0807]">
                  Welcome to Desiqo.
                </p>
                <p>
                  Desiqo is a technology platform designed to help users access
                  digital services and manage their interactions with supported
                  platforms.
                </p>
                <p>
                  We respect your privacy and are committed to protecting your
                  personal information. This Privacy Policy explains how we
                  collect, use, store, share and protect your information when
                  you use our website, application or services.
                </p>
              </div>

              {/* Structured Sections */}
              {POLICY_SECTIONS.map((section, idx) => (
                <section
                  key={section.title}
                  className="rounded-2xl border border-[#EADBCC] bg-white/75 p-4 sm:p-5 space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#E8D2B5] text-[#590907] font-mono text-[11px] font-bold shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-[#4B0807]">
                      {section.title}
                    </h3>
                  </div>

                  {section.paragraphs?.map((p) => (
                    <p key={p} className="text-[#3A1A19]/90">
                      {p}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="space-y-1.5 pl-1">
                      {section.bullets.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-[#3A1A19]/90"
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

                  {section.closing?.map((c) => (
                    <p key={c} className="text-[#590907]/85 font-medium pt-0.5">
                      {c}
                    </p>
                  ))}
                </section>
              ))}
            </div>

            {/* Card Footer */}
            <div className="shrink-0 px-5 py-3.5 sm:px-7 sm:py-4 border-t border-[#590907]/15 bg-[#E8D2B5]/45 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-mono text-[#590907]/75">
                Kalpanaaa Software Solutions · DESIQO Platform
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-full bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
