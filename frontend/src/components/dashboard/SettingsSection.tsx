"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { SocialIconBadge } from "./SocialIconBadge";
import { authClient } from "@/lib/auth/client";
import { clearFastApiTokenCache, fastapiFetch } from "@/lib/api/fastapi";
import {
  DashboardSectionId,
  OnboardingProfileData,
  SocialChannelItem,
} from "./dashboardData";

type SettingsPanelId =
  | "account"
  | "language"
  | "notifications"
  | "automation"
  | "social"
  | "privacy"
  | "password"
  | "subscription"
  | "account-deletion";

interface SettingsSectionProps {
  profile: OnboardingProfileData;
  onSaveProfile: (next: OnboardingProfileData) => void;
  channels: SocialChannelItem[];
  onNavigate: (section: DashboardSectionId) => void;
  onShowToast: (msg: string) => void;
}

interface SettingsCategoryCard {
  id: SettingsPanelId;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const SETTINGS_CARDS: SettingsCategoryCard[] = [
  {
    id: "account",
    title: "Account Information",
    description:
      "Update your personal details, contact information and workspace business.",
    icon: <User size={18} />,
  },
  {
    id: "language",
    title: "Language & Regional Preferences",
    description: "Set your content language and scheduling timezone.",
    icon: <Globe size={18} />,
  },
  {
    id: "notifications",
    title: "Notification Preferences",
    description: "Choose what alerts and updates you receive.",
    icon: <Bell size={18} />,
  },
  {
    id: "automation",
    title: "AI Agent Automation",
    description:
      "Automate content preparation, scheduling and post regeneration.",
    icon: <Sparkles size={18} />,
  },
  {
    id: "social",
    title: "Connected Social Accounts",
    description: "View and manage your connected social media accounts.",
    icon: <Share2 size={18} />,
  },
  {
    id: "privacy",
    title: "Privacy & Security",
    description:
      "Manage authentication, active sessions and account security.",
    icon: <ShieldCheck size={18} />,
  },
  {
    id: "password",
    title: "Change Password",
    description: "Update your password to keep your account secure.",
    icon: <KeyRound size={18} />,
  },
  {
    id: "subscription",
    title: "Subscription & Plan",
    description:
      "View your plan details, billing cycle and manage your subscription.",
    icon: <CreditCard size={18} />,
  },
  {
    id: "account-deletion",
    title: "Account Deletion",
    description:
      "Permanently delete your DESIQO account, workspace data, and connected social tokens.",
    icon: <Trash2 size={18} />,
  },
];

function SettingsToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="text-xs font-bold text-[#4B0807]">{label}</p>
        <p className="text-[11px] text-[#6B655E] mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
          checked ? "bg-[#590907]" : "bg-[#D5C9BC]"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

/**
 * Custom styled dropdown selector matching the DesiQo Settings card aesthetic.
 */
function SettingsSelectDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full rounded-xl border bg-white px-4 py-2.5 text-xs font-semibold text-[#4B0807] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          open
            ? "border-[#590907] shadow-2xs"
            : "border-[#DFD2C1] hover:border-[#C7B39B]"
        }`}
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          size={14}
          className={`text-[#6B655E] shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#590907]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-[#FAF4EB] border border-[#E2D3BE] rounded-xl shadow-[0_12px_28px_rgba(89,9,7,0.14)] p-1.5 space-y-0.5"
        >
          {options.map((opt) => {
            const active = opt === value;
            return (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#590907] text-[#FAF4EB] font-bold"
                    : "text-[#4B0807] font-medium hover:bg-[#EFE4D6]"
                }`}
              >
                <span>{opt}</span>
                {active && <Check size={12} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Full-width password field with leading lock icon and visibility toggle.
 */
function SettingsPasswordField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className="block text-[11px] font-bold text-[#4B0807] mb-1.5">
        {label} *
      </label>
      <div className="relative flex items-center">
        <Lock
          size={14}
          className="absolute left-3.5 text-[#7A7269] pointer-events-none"
        />
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#DFD2C1] bg-white pl-10 pr-10 py-2.5 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-3.5 text-[#7A7269] hover:text-[#4B0807] cursor-pointer"
        >
          {visible ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
    </div>
  );
}

/**
 * 3D-styled settings checklist & gear SVG illustration matching the reference banner.
 */
function SettingsBannerIllustration() {
  return (
    <svg
      viewBox="0 0 250 156"
      aria-hidden="true"
      className="w-[210px] sm:w-[235px] h-auto shrink-0 select-none drop-shadow-[0_12px_18px_rgba(128,45,10,0.14)]"
    >
      <defs>
        <linearGradient id="settingsCardDepth" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EFB896" />
          <stop offset="100%" stopColor="#DC8E64" />
        </linearGradient>
        <linearGradient id="settingsCardFace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFDFB" />
          <stop offset="100%" stopColor="#FDECE1" />
        </linearGradient>
        <linearGradient id="settingsTopBar" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF5F22" />
          <stop offset="100%" stopColor="#DF3F0C" />
        </linearGradient>
        <linearGradient id="settingsBarGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F6A93B" />
          <stop offset="100%" stopColor="#F5C359" />
        </linearGradient>
        <linearGradient id="settingsGearBack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D63B0A" />
          <stop offset="100%" stopColor="#B82D05" />
        </linearGradient>
        <linearGradient id="settingsGearFront" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF6B2D" />
          <stop offset="100%" stopColor="#EA4612" />
        </linearGradient>
      </defs>

      {/* Extruded 3D left/bottom card depth */}
      <path
        d="M 18 22 L 188 10 Q 198 10 198 20 L 198 118 Q 198 128 188 128 L 24 140 Q 12 140 12 128 L 12 32 Q 12 22 18 22 Z"
        fill="url(#settingsCardDepth)"
      />

      {/* Main tilted cream card face */}
      <path
        d="M 24 22 L 192 8 Q 202 8 202 18 L 202 116 Q 202 126 192 126 L 26 138 Q 16 138 16 128 L 16 32 Q 16 22 24 22 Z"
        fill="url(#settingsCardFace)"
      />

      {/* Coral-Orange browser header bar */}
      <path
        d="M 16 32 Q 16 22 24 22 L 192 8 Q 202 8 202 18 L 202 33 L 16 45 Z"
        fill="url(#settingsTopBar)"
      />
      <circle cx="32" cy="31" r="3.4" fill="#FFD166" />
      <circle cx="43" cy="30.2" r="3.4" fill="#FFD166" />
      <circle cx="54" cy="29.4" r="3.4" fill="#FFD166" />

      {/* Checklist Item 1 */}
      <circle cx="48" cy="68" r="14" fill="#FFE7D6" stroke="#F6C5A7" strokeWidth="1.2" />
      <path
        d="M 41 68.5 L 46 73 L 55.5 63"
        fill="none"
        stroke="#E84612"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="74" y="54" width="96" height="7.5" rx="3.75" fill="url(#settingsBarGold)" transform="rotate(-4.2 74 54)" />
      <rect x="74" y="69" width="76" height="7" rx="3.5" fill="url(#settingsBarGold)" opacity="0.88" transform="rotate(-4.2 74 69)" />

      {/* Checklist Item 2 */}
      <circle cx="48" cy="107" r="14" fill="#FFE7D6" stroke="#F6C5A7" strokeWidth="1.2" />
      <path
        d="M 41 107.5 L 46 112 L 55.5 102"
        fill="none"
        stroke="#E84612"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="74" y="94" width="94" height="7.5" rx="3.75" fill="url(#settingsBarGold)" transform="rotate(-4.2 74 94)" />
      <rect x="74" y="109" width="66" height="7" rx="3.5" fill="url(#settingsBarGold)" opacity="0.88" transform="rotate(-4.2 74 109)" />

      {/* Foreground 3D Gear Depth Layer */}
      <g transform="translate(197, 108)">
        <g transform="translate(-4, 2)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <rect
              key={`back-${deg}`}
              x="-8"
              y="-41"
              width="16"
              height="16"
              rx="3"
              fill="url(#settingsGearBack)"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="30" fill="url(#settingsGearBack)" />
        </g>

        {/* Foreground 3D Gear Face */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <rect
            key={`front-${deg}`}
            x="-8"
            y="-41"
            width="16"
            height="16"
            rx="3"
            fill="url(#settingsGearFront)"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle cx="0" cy="0" r="30" fill="url(#settingsGearFront)" />
        <circle cx="0" cy="0" r="15.5" fill="#CF380B" />
        <circle cx="2" cy="0" r="12.5" fill="#FADCCB" />
      </g>
    </svg>
  );
}

/**
 * Renders the Customer Portal Settings hub matching the reference 2x4 grid,
 * interactive sub-panels, and bottom DESIQO workspace banner.
 */
export function SettingsSection({
  profile,
  onSaveProfile,
  channels,
  onNavigate,
  onShowToast,
}: SettingsSectionProps) {
  const router = useRouter();
  const [expandedPanel, setExpandedPanel] = useState<SettingsPanelId | null>(
    null
  );

  // Account info editable draft synced cleanly when panel opens
  const [ownerName, setOwnerName] = useState(
    profile.ownerName || "Kuruva Mahesh"
  );
  const [companyName, setCompanyName] = useState(
    profile.companyName || "DESIQO Demo Studio"
  );
  const [companyEmail, setCompanyEmail] = useState(
    profile.companyEmail || "customer.demo@test.com"
  );
  const [contactNumber, setContactNumber] = useState(
    profile.contactNumber || "+91 98765 43210"
  );
  const [city, setCity] = useState(profile.city || "Bengaluru");
  const [country, setCountry] = useState(profile.country || "India");

  // Language & Regional
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile.preferredLanguage || "English"
  );
  const [timezone, setTimezone] = useState("Asia/Kolkata (IST)");

  // Notification Preferences
  const [notifApprovals, setNotifApprovals] = useState(true);
  const [notifPublishing, setNotifPublishing] = useState(true);
  const [notifOAuth, setNotifOAuth] = useState(true);
  const [notifWeeklyDigest, setNotifWeeklyDigest] = useState(true);
  const [notifAiReady, setNotifAiReady] = useState(true);

  // AI Agent Automation
  const [autoSchedule, setAutoSchedule] = useState(true);
  const [culturalGuardrails, setCulturalGuardrails] = useState(true);
  const [autoRegenerateDrafts, setAutoRegenerateDrafts] = useState(false);
  const [smartPeakQueue, setSmartPeakQueue] = useState(true);

  // Privacy & Security
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState("7 days");

  // Change Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Account Deletion
  const [deletionConfirmOpen, setDeletionConfirmOpen] = useState(false);
  const [deletionAcknowledge, setDeletionAcknowledge] = useState(false);
  const [deletionConfirmText, setDeletionConfirmText] = useState("");
  const [deletionReason, setDeletionReason] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deletionError, setDeletionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fastapiFetch("/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            settings?: {
              timezone?: string;
              notificationPrefs?: Record<string, boolean>;
              automationPrefs?: Record<string, boolean>;
              securityPrefs?: {
                twoFactorEnabled?: boolean;
                loginAlerts?: boolean;
                sessionTimeout?: string;
              };
            };
          } | null
        ) => {
          if (!active || !data?.settings) return;
          const s = data.settings;
          if (s.timezone) setTimezone(s.timezone);
          if (s.notificationPrefs) {
            if (typeof s.notificationPrefs.approvals === "boolean")
              setNotifApprovals(s.notificationPrefs.approvals);
            if (typeof s.notificationPrefs.publishing === "boolean")
              setNotifPublishing(s.notificationPrefs.publishing);
            if (typeof s.notificationPrefs.oauth === "boolean")
              setNotifOAuth(s.notificationPrefs.oauth);
            if (typeof s.notificationPrefs.aiReady === "boolean")
              setNotifAiReady(s.notificationPrefs.aiReady);
            if (typeof s.notificationPrefs.weeklyDigest === "boolean")
              setNotifWeeklyDigest(s.notificationPrefs.weeklyDigest);
          }
          if (s.automationPrefs) {
            if (typeof s.automationPrefs.autoSchedule === "boolean")
              setAutoSchedule(s.automationPrefs.autoSchedule);
            if (typeof s.automationPrefs.culturalGuardrails === "boolean")
              setCulturalGuardrails(s.automationPrefs.culturalGuardrails);
            if (typeof s.automationPrefs.smartPeakQueue === "boolean")
              setSmartPeakQueue(s.automationPrefs.smartPeakQueue);
            if (typeof s.automationPrefs.autoRegenerateDrafts === "boolean")
              setAutoRegenerateDrafts(s.automationPrefs.autoRegenerateDrafts);
          }
          if (s.securityPrefs) {
            if (typeof s.securityPrefs.twoFactorEnabled === "boolean")
              setTwoFactorEnabled(s.securityPrefs.twoFactorEnabled);
            if (typeof s.securityPrefs.loginAlerts === "boolean")
              setLoginAlerts(s.securityPrefs.loginAlerts);
            if (s.securityPrefs.sessionTimeout)
              setSessionTimeout(s.securityPrefs.sessionTimeout);
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const persistWorkspaceSettings = (patch: Record<string, unknown>, msg: string) => {
    fastapiFetch("/settings", {
      method: "PUT",
      body: JSON.stringify(patch),
    })
      .then(() => onShowToast(msg))
      .catch(() => onShowToast(msg));
  };

  const togglePanel = (panelId: SettingsPanelId) => {
    const nextPanel = expandedPanel === panelId ? null : panelId;
    if (nextPanel === "account") {
      setOwnerName(profile.ownerName || "Kuruva Mahesh");
      setCompanyName(profile.companyName || "DESIQO Demo Studio");
      setCompanyEmail(profile.companyEmail || "customer.demo@test.com");
      setContactNumber(profile.contactNumber || "+91 98765 43210");
      setCity(profile.city || "Bengaluru");
      setCountry(profile.country || "India");
    } else if (nextPanel === "language") {
      setPreferredLanguage(profile.preferredLanguage || "English");
    }
    setExpandedPanel(nextPanel);
  };

  const renderPanelBody = (panelId: SettingsPanelId) => (
    <div className="space-y-4">
      {panelId === "account" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveProfile({
                  ...profile,
                  ownerName: ownerName.trim() || profile.ownerName,
                  companyName: companyName.trim() || profile.companyName,
                  companyEmail: companyEmail.trim() || profile.companyEmail,
                  contactNumber: contactNumber.trim() || profile.contactNumber,
                  city: city.trim() || profile.city,
                  country: country.trim() || profile.country,
                });
                onShowToast("Account information updated.");
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Workspace / Company Name
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={companyEmail}
                    onChange={(e) => setCompanyEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#F2E9DC] flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-[#7A7269] flex items-center gap-1.5">
                  <Layers size={13} />
                  Workspace ID: {profile.startupId || "DSQ-STARTUP-0001"}
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Check size={13} />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          )}

          {panelId === "language" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SettingsSelectDropdown
                label="Preferred Content Language"
                value={preferredLanguage}
                options={[
                  "English",
                  "Hindi + English (Hinglish)",
                  "Hindi",
                  "Kannada",
                  "Tamil",
                ]}
                onChange={(nextLang) => {
                  setPreferredLanguage(nextLang);
                  onSaveProfile({ ...profile, preferredLanguage: nextLang });
                  onShowToast(`Preferred content language updated to ${nextLang}.`);
                }}
              />

              <SettingsSelectDropdown
                label="Default Scheduling Timezone"
                value={timezone}
                options={[
                  "Asia/Kolkata (IST)",
                  "Asia/Dubai (GST)",
                  "Europe/London (GMT)",
                  "America/New_York (EST)",
                  "America/Los_Angeles (PST)",
                ]}
                onChange={(nextTz) => {
                  setTimezone(nextTz);
                  persistWorkspaceSettings(
                    { timezone: nextTz },
                    `Default scheduling timezone updated to ${nextTz}.`
                  );
                }}
              />
            </div>
          )}

          {panelId === "notifications" && (
            <div className="space-y-3 divide-y divide-[#F4ECE0]">
              <SettingsToggleRow
                label="Post Approval & Review Alerts"
                description="Notify immediately when a generated post awaits approval."
                checked={notifApprovals}
                onToggle={() => setNotifApprovals((p) => !p)}
              />
              <SettingsToggleRow
                label="Publishing & Schedule Updates"
                description="Alerts when scheduled posts publish or encounter errors."
                checked={notifPublishing}
                onToggle={() => setNotifPublishing((p) => !p)}
              />
              <SettingsToggleRow
                label="OAuth & Token Expiration Warnings"
                description="Advance reminders before connected platform tokens expire."
                checked={notifOAuth}
                onToggle={() => setNotifOAuth((p) => !p)}
              />
              <SettingsToggleRow
                label="AI Content Studio Completion Alerts"
                description="Receive alerts when Design and Copy Agents finish assets."
                checked={notifAiReady}
                onToggle={() => setNotifAiReady((p) => !p)}
              />
              <SettingsToggleRow
                label="Weekly Engagement Digest Email"
                description="Receive Monday analytics summaries for your workspace."
                checked={notifWeeklyDigest}
                onToggle={() => setNotifWeeklyDigest((p) => !p)}
              />
              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    persistWorkspaceSettings(
                      {
                        notificationPrefs: {
                          approvals: notifApprovals,
                          publishing: notifPublishing,
                          oauth: notifOAuth,
                          aiReady: notifAiReady,
                          weeklyDigest: notifWeeklyDigest,
                        },
                      },
                      "Notification preferences saved."
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Check size={13} />
                  <span>Save Notification Preferences</span>
                </button>
              </div>
            </div>
          )}

          {panelId === "automation" && (
            <div className="space-y-3 divide-y divide-[#F4ECE0]">
              <SettingsToggleRow
                label="Auto-Schedule Approved Posts"
                description="Automatically queue approved posts at peak audience hours."
                checked={autoSchedule}
                onToggle={() => setAutoSchedule((p) => !p)}
              />
              <SettingsToggleRow
                label="Cultural & Brand Safety Guardrails"
                description="Run mandatory brand guideline verification before queueing."
                checked={culturalGuardrails}
                onToggle={() => setCulturalGuardrails((p) => !p)}
              />
              <SettingsToggleRow
                label="Peak-Hour Smart Queue Optimization"
                description="Dynamically shift scheduled slots to maximize initial reach."
                checked={smartPeakQueue}
                onToggle={() => setSmartPeakQueue((p) => !p)}
              />
              <SettingsToggleRow
                label="Auto-Regenerate Low-Performing Variations"
                description="Automatically draft alternative creative copy when engagement dips."
                checked={autoRegenerateDrafts}
                onToggle={() => setAutoRegenerateDrafts((p) => !p)}
              />
              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    persistWorkspaceSettings(
                      {
                        automationPrefs: {
                          autoSchedule,
                          culturalGuardrails,
                          smartPeakQueue,
                          autoRegenerateDrafts,
                        },
                      },
                      "AI Agent automation preferences saved."
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Check size={13} />
                  <span>Save Automation Settings</span>
                </button>
              </div>
            </div>
          )}

          {panelId === "social" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {channels.map((ch) => (
                  <div
                    key={ch.id}
                    className="rounded-xl border border-[#EEE2D2] bg-[#FCF9F5] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <SocialIconBadge id={ch.id} />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#4B0807] truncate">
                          {ch.cardTitle}
                        </p>
                        <p className="text-[11px] text-[#7A7269] truncate">
                          {ch.connected ? ch.handle : "Not connected"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        ch.connected
                          ? "bg-[#E4F4E7] text-[#15803D]"
                          : "bg-[#FDECE7] text-[#B91C1C]"
                      }`}
                    >
                      {ch.connected ? "Connected" : "Not Connected"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate("social-accounts")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>Manage Social Media Accounts</span>
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}

          {panelId === "privacy" && (
            <div className="space-y-4">
              <div className="divide-y divide-[#F4ECE0]">
                <SettingsToggleRow
                  label="Two-Factor Authentication (2FA)"
                  description="Require a verification code on new device sign-ins."
                  checked={twoFactorEnabled}
                  onToggle={() => setTwoFactorEnabled((p) => !p)}
                />
                <SettingsToggleRow
                  label="Suspicious Sign-In Email Alerts"
                  description="Send an immediate notification on unrecognized browser activity."
                  checked={loginAlerts}
                  onToggle={() => setLoginAlerts((p) => !p)}
                />
              </div>

              <div className="max-w-xs">
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Idle Session Timeout
                </label>
                <select
                  value={sessionTimeout}
                  onChange={(e) => setSessionTimeout(e.target.value)}
                  className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs font-semibold text-[#4B0807] outline-none focus:border-[#590907]"
                >
                  <option value="24 hours">24 hours</option>
                  <option value="7 days">7 days</option>
                  <option value="30 days">30 days</option>
                </select>
              </div>

              <div className="rounded-xl border border-[#EEE2D2] bg-[#FCF9F5] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#4B0807]">
                    Active Session · Chrome on Windows
                  </p>
                  <p className="text-[11px] text-[#7A7269]">
                    Bengaluru, India · Signed in as {profile.companyEmail || "customer.demo@test.com"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onShowToast("All other inactive sessions revoked.")
                  }
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#DFC9B5] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
                >
                  Revoke Other Sessions
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    persistWorkspaceSettings(
                      {
                        securityPrefs: {
                          twoFactorEnabled,
                          loginAlerts,
                          sessionTimeout,
                        },
                      },
                      "Privacy & security settings saved."
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Check size={13} />
                  <span>Save Security Preferences</span>
                </button>
              </div>
            </div>
          )}

          {panelId === "password" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPasswordFeedback(null);
                if (!currentPassword || !newPassword || !confirmPassword) {
                  const msg = "Please fill in all password fields.";
                  setPasswordFeedback({ type: "error", text: msg });
                  onShowToast(msg);
                  return;
                }
                if (newPassword.length < 6) {
                  const msg = "Password must be at least 6 characters long.";
                  setPasswordFeedback({ type: "error", text: msg });
                  onShowToast(msg);
                  return;
                }
                if (newPassword !== confirmPassword) {
                  const msg = "New password and confirmation do not match.";
                  setPasswordFeedback({ type: "error", text: msg });
                  onShowToast(msg);
                  return;
                }
                setChangingPassword(true);
                try {
                  const res = await authClient.changePassword({
                    currentPassword,
                    newPassword,
                    revokeOtherSessions: true,
                  });
                  if (res?.error) {
                    const msg =
                      res.error.message || "Could not verify current password.";
                    setPasswordFeedback({ type: "error", text: msg });
                    onShowToast(msg);
                    return;
                  }
                  setCurrentPassword("");
                  setNewPassword("");
                  setConfirmPassword("");
                  const msg = "Password updated successfully.";
                  setPasswordFeedback({ type: "success", text: msg });
                  onShowToast(msg);
                } catch (err) {
                  const msg =
                    err instanceof Error && err.message
                      ? err.message
                      : "Could not verify current password.";
                  setPasswordFeedback({ type: "error", text: msg });
                  onShowToast(msg);
                } finally {
                  setChangingPassword(false);
                }
              }}
              className="space-y-4 w-full"
            >
              <SettingsPasswordField
                label="Current Password"
                value={currentPassword}
                onChange={setCurrentPassword}
                placeholder="Enter current password"
              />

              <SettingsPasswordField
                label="New Password"
                value={newPassword}
                onChange={setNewPassword}
                placeholder="Enter new password"
              />

              <SettingsPasswordField
                label="Confirm New Password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Confirm new password"
              />

              <div className="rounded-xl bg-[#FAF0E6] px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#6B5A50]">
                <AlertCircle size={15} className="text-[#590907] shrink-0" />
                <span>Password must be at least 6 characters long.</span>
              </div>

              {passwordFeedback && (
                <div
                  role="status"
                  className={`rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold border ${
                    passwordFeedback.type === "error"
                      ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                      : "bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]"
                  }`}
                >
                  {passwordFeedback.type === "error" ? (
                    <AlertCircle size={15} className="shrink-0" />
                  ) : (
                    <Check size={15} className="shrink-0" />
                  )}
                  <span>{passwordFeedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={changingPassword}
                className="w-full py-2.5 rounded-xl bg-[#590907] hover:bg-[#3B0605] disabled:opacity-60 text-[#FAF4EB] text-xs font-bold transition-colors cursor-pointer"
              >
                {changingPassword ? "Updating Password..." : "Update Password"}
              </button>
            </form>
          )}

          {panelId === "subscription" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E7D8C7] bg-[#FCF9F5] p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-[#4B0807]">
                      {profile.subscriptionPlan
                        ? profile.subscriptionPlan.toUpperCase().startsWith("DESIQO")
                          ? profile.subscriptionPlan
                          : `DESIQO ${profile.subscriptionPlan}`
                        : "DESIQO Starter"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E4F4E7] text-[#15803D] text-[10px] font-bold">
                      Active
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B655E] mt-1">
                    {profile.billingCycle === "yearly"
                      ? "Yearly billing cycle"
                      : "Monthly billing cycle"}{" "}
                    · Workspace {profile.startupId || "Active"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onShowToast(
                        `Invoice summary prepared for ${profile.subscriptionPlan || "Starter"} plan.`
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C1] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
                  >
                    Download Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onShowToast(
                        `Current subscription: ${profile.subscriptionPlan || "Starter"} (${profile.billingCycle === "yearly" ? "Yearly" : "Monthly"}). Contact support or onboarding to modify tiers.`
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-xs font-bold text-[#FAF4EB] cursor-pointer"
                  >
                    Manage Plan
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    label: "Subscription Tier",
                    used: profile.subscriptionPlan || "Starter",
                  },
                  {
                    label: "Billing Cycle",
                    used:
                      profile.billingCycle === "yearly" ? "Yearly" : "Monthly",
                  },
                  {
                    label: "Connected Channels",
                    used: `${channels.filter((c) => c.connected).length} / 6`,
                  },
                ].map((quota) => (
                  <div
                    key={quota.label}
                    className="rounded-xl border border-[#EEE2D2] bg-white p-3.5"
                  >
                    <p className="text-[11px] text-[#7A7269] font-medium">
                      {quota.label}
                    </p>
                    <p className="text-base font-black text-[#4B0807] mt-1">
                      {quota.used}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {panelId === "account-deletion" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2]/75 p-4 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    size={16}
                    className="text-[#B91C1C] shrink-0 mt-0.5"
                  />
                  <div className="space-y-1 text-xs text-[#7F1D1D]">
                    <p className="font-bold text-[#991B1B]">
                      Permanent Account &amp; Data Deletion
                    </p>
                    <p className="leading-relaxed">
                      Submitting an account deletion request permanently deletes
                      your DESIQO profile, saved brand assets, generated posts,
                      media and event calendar files, and disconnects all stored
                      social media OAuth tokens (Facebook, Instagram, LinkedIn,
                      and X). Content already published to external platforms
                      must be removed directly on those platforms.
                    </p>
                  </div>
                </div>
                <div className="pl-6">
                  <Link
                    href="/data-deletion"
                    className="text-[11px] font-bold text-[#590907] hover:underline underline-offset-4"
                  >
                    Read Data Deletion Instructions →
                  </Link>
                </div>
              </div>

              {!deletionConfirmOpen ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] text-[#6B655E]">
                    Need help or cannot access your account? Contact{" "}
                    <a
                      href="mailto:desiqokss26@gmail.com?subject=Request%20for%20DESIQO%20Account%20and%20Data%20Deletion"
                      className="font-semibold text-[#590907] hover:underline"
                    >
                      desiqokss26@gmail.com
                    </a>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDeletionError(null);
                      setDeletionConfirmOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Request Account Deletion</span>
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setDeletionError(null);

                    if (!deletionAcknowledge) {
                      const msg =
                        "Please confirm that you understand account deletion is permanent.";
                      setDeletionError(msg);
                      onShowToast(msg);
                      return;
                    }
                    if (deletionConfirmText.trim().toUpperCase() !== "DELETE") {
                      const msg = 'Type "DELETE" to confirm account deletion.';
                      setDeletionError(msg);
                      onShowToast(msg);
                      return;
                    }

                    setDeletingAccount(true);
                    try {
                      const res = await fastapiFetch(
                        "/settings/account-deletion",
                        {
                          method: "POST",
                          body: JSON.stringify({
                            confirmAcknowledge: deletionAcknowledge,
                            confirmText: deletionConfirmText.trim(),
                            reason: deletionReason.trim() || undefined,
                          }),
                        }
                      );
                      const data = (await res.json().catch(() => null)) as {
                        ok?: boolean;
                        deleted?: boolean;
                        detail?: string;
                        message?: string;
                      } | null;

                      if (!res.ok || !data?.deleted) {
                        const msg =
                          data?.detail ||
                          data?.message ||
                          "Unable to process account deletion right now.";
                        setDeletionError(msg);
                        onShowToast(msg);
                        return;
                      }

                      clearFastApiTokenCache();
                      await authClient.signOut().catch(() => {});
                      try {
                        window.localStorage.removeItem(
                          "desiqo_onboarding_profile"
                        );
                        window.localStorage.removeItem(
                          "desiqo_linkedin_seeded_v1"
                        );
                        window.sessionStorage.removeItem("desiqo_signup_user");
                        window.sessionStorage.removeItem(
                          "desiqo_dashboard_section"
                        );
                      } catch {
                        // Ignore client storage cleanup errors
                      }
                      onShowToast(
                        data.message ||
                          "Your DESIQO account and data have been deleted."
                      );
                      router.replace("/data-deletion?deleted=1");
                    } catch {
                      const msg =
                        "Network error while submitting account deletion request.";
                      setDeletionError(msg);
                      onShowToast(msg);
                    } finally {
                      setDeletingAccount(false);
                    }
                  }}
                  className="rounded-2xl border border-[#E7D8C7] bg-[#FCF9F5] p-4 space-y-3.5"
                >
                  <p className="text-xs font-bold text-[#4B0807]">
                    Confirm Permanent Account Deletion
                  </p>

                  <label className="flex items-start gap-2.5 text-xs text-[#4B0807] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deletionAcknowledge}
                      onChange={(e) => setDeletionAcknowledge(e.target.checked)}
                      className="mt-0.5 accent-[#B91C1C] cursor-pointer"
                    />
                    <span>
                      I understand that this action permanently deletes my
                      DESIQO account data, posts, media assets, and disconnects
                      all connected social media tokens.
                    </span>
                  </label>

                  <div>
                    <label
                      htmlFor="delete-confirm-input"
                      className="block text-[11px] font-bold text-[#4B0807] mb-1"
                    >
                      Type <span className="font-mono">DELETE</span> to confirm
                    </label>
                    <input
                      id="delete-confirm-input"
                      type="text"
                      value={deletionConfirmText}
                      onChange={(e) => setDeletionConfirmText(e.target.value)}
                      placeholder="DELETE"
                      autoComplete="off"
                      className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#B91C1C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="delete-reason-input"
                      className="block text-[11px] font-bold text-[#4B0807] mb-1"
                    >
                      Reason for leaving (optional)
                    </label>
                    <input
                      id="delete-reason-input"
                      type="text"
                      value={deletionReason}
                      onChange={(e) => setDeletionReason(e.target.value)}
                      placeholder="Optional feedback"
                      maxLength={160}
                      className="w-full rounded-xl border border-[#E2D3BE] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                    />
                  </div>

                  {deletionError && (
                    <div
                      role="alert"
                      className="rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C]"
                    >
                      <AlertCircle size={14} className="shrink-0" />
                      <span>{deletionError}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={() => {
                        setDeletionConfirmOpen(false);
                        setDeletionAcknowledge(false);
                        setDeletionConfirmText("");
                        setDeletionReason("");
                        setDeletionError(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-white border border-[#DFD2C1] hover:bg-[#FAF1E4] disabled:opacity-60 text-xs font-bold text-[#4B0807] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deletingAccount}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>
                        {deletingAccount
                          ? "Deleting Account..."
                          : "Confirm Account Deletion"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-[22px] font-black text-[#4B0807] tracking-tight">
          Settings
        </h1>
        <p className="text-xs text-[#6B655E] mt-0.5">
          Manage your account, workspace, notifications, automation and security
          preferences.
        </p>
      </div>

      {/* Vertically Stacked Expandable Settings Rows (One per Row) */}
      <div className="space-y-3">
        {SETTINGS_CARDS.map((card) => {
          const isExpanded = expandedPanel === card.id;
          return (
            <div
              key={card.id}
              className={`bg-white border rounded-2xl transition-all overflow-visible ${
                isExpanded
                  ? "border-[#D5BFA8] shadow-xs"
                  : "border-[#EEE2D2] hover:border-[#D5BFA8] hover:shadow-xs"
              }`}
            >
              <button
                type="button"
                onClick={() => togglePanel(card.id)}
                aria-expanded={isExpanded}
                aria-controls={`settings-panel-${card.id}`}
                className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer group rounded-2xl"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <div className="w-11 h-11 rounded-full bg-[#FAF0E6] text-[#590907] flex items-center justify-center shrink-0">
                    {card.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[13px] font-bold text-[#4B0807] leading-snug">
                      {card.title}
                    </h2>
                    <p className="text-[11px] text-[#6B655E] mt-0.5 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>

                <ChevronRight
                  size={15}
                  className={`text-[#590907]/80 transition-transform duration-200 shrink-0 ${
                    isExpanded ? "rotate-90" : "group-hover:translate-x-0.5"
                  }`}
                />
              </button>

              {isExpanded && (
                <div
                  id={`settings-panel-${card.id}`}
                  className="border-t border-[#F4ECE0] bg-white px-5 sm:px-6 pt-4 pb-5 rounded-b-2xl"
                >
                  {renderPanelBody(card.id)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom DESIQO Workspace Control Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-[#FBE7D7] via-[#FADCCB] to-[#F7D0B9] border border-[#EED1BA] px-6 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-6 overflow-hidden">
        <div className="max-w-lg text-center sm:text-left">
          <h2 className="text-lg sm:text-[21px] font-black text-[#4B0807] tracking-tight">
            Keep your DESIQO workspace in control
          </h2>
          <p className="text-xs text-[#6B5A50] mt-1.5 leading-relaxed">
            Manage your account, security, notifications, automations and more
            — all from one place.
          </p>
        </div>

        <SettingsBannerIllustration />
      </section>
    </div>
  );
}
