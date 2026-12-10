"use client";

import React, { useEffect, useRef, useState } from "react";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  Bell,
  Camera,
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  Lock,
  Settings,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import {
  PlatformId,
  SocialIconBadge,
} from "@/components/dashboard/SocialIconBadge";

interface AdminSettingsSectionProps {
  onNavigateSection: (
    section:
      | "all-startups"
      | "social-management"
      | "content-campaigns"
      | "analytics"
  ) => void;
  onShowToast: (msg: string) => void;
}

interface NotificationPreferencesState {
  startupRegistrations: boolean;
  publishingAlerts: boolean;
  aiAgentUpdates: boolean;
  systemSync: boolean;
}

interface IntegrationItem {
  id: PlatformId;
  name: string;
  connected: boolean;
}

const SETTINGS_STORAGE_KEY = "desiqo_admin_settings_v1";

const TIMEZONE_OPTIONS = [
  "(UTC+05:30) India Standard Time",
  "(UTC+00:00) Coordinated Universal Time",
  "(UTC-05:00) Eastern Time (US & Canada)",
  "(UTC+04:00) Gulf Standard Time",
  "(UTC+08:00) Singapore Standard Time",
];

const LANGUAGE_OPTIONS = ["English", "English (UK)", "Hindi", "Arabic"];

const SESSION_TIMEOUT_OPTIONS = [
  "15 Minutes",
  "30 Minutes",
  "1 Hour",
  "4 Hours",
  "8 Hours",
];

const INITIAL_INTEGRATIONS: IntegrationItem[] = [
  { id: "instagram", name: "Instagram", connected: false },
  { id: "facebook", name: "Facebook", connected: false },
  { id: "linkedin", name: "LinkedIn", connected: false },
  { id: "twitter", name: "X (Twitter)", connected: false },
];

const DEFAULT_PREFERENCES: NotificationPreferencesState = {
  startupRegistrations: true,
  publishingAlerts: true,
  aiAgentUpdates: true,
  systemSync: true,
};

const NOTIFICATION_PREF_ITEMS: {
  key: keyof NotificationPreferencesState;
  label: string;
}[] = [
  { key: "startupRegistrations", label: "Startup Registrations" },
  { key: "publishingAlerts", label: "Publishing Alerts" },
  { key: "aiAgentUpdates", label: "AI Agent Updates" },
  { key: "systemSync", label: "System & Sync" },
];

interface SettingsSelectProps {
  id: string;
  value: string;
  options: string[];
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
  ariaLabel: string;
}

function SettingsSelect({
  id,
  value,
  options,
  isOpen,
  onToggle,
  onSelect,
  ariaLabel,
}: SettingsSelectProps) {
  return (
    <div className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={onToggle}
        className={`w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-left transition-colors cursor-pointer bg-white ${
          isOpen
            ? "border-[#590907] ring-1 ring-[#590907]/15"
            : "border-[#E5D7C4] hover:border-[#C7B39B]"
        }`}
      >
        <span className="truncate text-[#220709] font-medium">{value}</span>
        <ChevronDown
          size={14}
          className={`text-[#6B655E] shrink-0 transition-transform ${
            isOpen ? "rotate-180 text-[#590907]" : ""
          }`}
        />
      </button>

      {isOpen && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-2xl bg-white border border-[#E5D7C4] shadow-[0_12px_28px_rgba(34,7,9,0.12)] py-1.5 max-h-56 overflow-y-auto"
        >
          {options.map((opt) => {
            const selected = opt === value;
            return (
              <li key={opt} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => onSelect(opt)}
                  className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                    selected
                      ? "bg-[#FAF3EA] text-[#590907] font-bold"
                      : "text-[#220709] hover:bg-[#FCF8F2]"
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {selected && (
                    <Check size={12} className="text-[#590907] shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Admin Portal Settings section covering Profile, Platform Basics, Security & Access,
 * Notification Preferences, and Platform Integrations.
 */
export function AdminSettingsSection({
  onNavigateSection,
  onShowToast,
}: AdminSettingsSectionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const hydratedRef = useRef(false);
  const lastSyncedPayloadRef = useRef<string | null>(null);

  // Profile fields
  const [fullName, setFullName] = useState("Platform Admin");
  const [emailAddress, setEmailAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Platform Basics
  const [platformName, setPlatformName] = useState("DESIQO");
  const [timezone, setTimezone] = useState("(UTC+05:30) India Standard Time");
  const [defaultLanguage, setDefaultLanguage] = useState("English");

  // Security & Access
  const [sessionTimeout, setSessionTimeout] = useState("30 Minutes");
  const [enforce2FA, setEnforce2FA] = useState(true);

  // Notification Preferences
  const [preferences, setPreferences] =
    useState<NotificationPreferencesState>(DEFAULT_PREFERENCES);

  // Integrations
  const [integrations, setIntegrations] =
    useState<IntegrationItem[]>(INITIAL_INTEGRATIONS);

  // Dropdown & Change Password Modal state
  const [openDropdown, setOpenDropdown] = useState<
    "timezone" | "language" | "timeout" | null
  >(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            fullName?: string;
            emailAddress?: string;
            phoneNumber?: string;
            platformName?: string;
            timezone?: string;
            defaultLanguage?: string;
            sessionTimeout?: string;
            enforce2FA?: boolean;
            preferences?: Partial<NotificationPreferencesState>;
            integrations?: IntegrationItem[];
          };
          if (typeof parsed.fullName === "string") setFullName(parsed.fullName);
          if (typeof parsed.emailAddress === "string")
            setEmailAddress(parsed.emailAddress);
          if (typeof parsed.phoneNumber === "string")
            setPhoneNumber(parsed.phoneNumber);
          if (typeof parsed.platformName === "string")
            setPlatformName(parsed.platformName);
          if (typeof parsed.timezone === "string") setTimezone(parsed.timezone);
          if (typeof parsed.defaultLanguage === "string")
            setDefaultLanguage(parsed.defaultLanguage);
          if (typeof parsed.sessionTimeout === "string")
            setSessionTimeout(parsed.sessionTimeout);
          if (typeof parsed.enforce2FA === "boolean")
            setEnforce2FA(parsed.enforce2FA);
          if (parsed.preferences) {
            const p = parsed.preferences;
            setPreferences({
              startupRegistrations:
                typeof p.startupRegistrations === "boolean"
                  ? p.startupRegistrations
                  : DEFAULT_PREFERENCES.startupRegistrations,
              publishingAlerts:
                typeof p.publishingAlerts === "boolean"
                  ? p.publishingAlerts
                  : DEFAULT_PREFERENCES.publishingAlerts,
              aiAgentUpdates:
                typeof p.aiAgentUpdates === "boolean"
                  ? p.aiAgentUpdates
                  : DEFAULT_PREFERENCES.aiAgentUpdates,
              systemSync:
                typeof p.systemSync === "boolean"
                  ? p.systemSync
                  : DEFAULT_PREFERENCES.systemSync,
            });
          }
          if (Array.isArray(parsed.integrations)) {
            setIntegrations(parsed.integrations);
          }
        }
      } catch {
        // Ignore storage read errors
      }
    }, 0);

    fastapiFetch("/admin/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            settings?: {
              platformName?: string;
              timezone?: string;
              defaultLanguage?: string;
              sessionTimeout?: string;
              enforce2fa?: boolean;
              notificationPrefs?: NotificationPreferencesState;
              adminProfile?: {
                fullName?: string;
                emailAddress?: string;
                phoneNumber?: string;
              };
            };
            integrations?: Array<{
              id?: string;
              key?: string;
              label?: string;
              name?: string;
              configured: boolean;
              statusLabel?: string;
            }>;
          } | null
        ) => {
          if (Array.isArray(data?.integrations) && data.integrations.length > 0) {
            setIntegrations((prev) =>
              prev.map((item) => {
                const itemId = (item.id || "").toLowerCase();
                const keyGuess = (item.name || "").toLowerCase();
                const remote = data.integrations?.find((ri) => {
                  const remoteId = (ri.id || ri.key || "").toLowerCase();
                  const remoteName = (ri.label || ri.name || "").toLowerCase();
                  return (
                    (Boolean(remoteId) &&
                      (remoteId === itemId || keyGuess.includes(remoteId))) ||
                    (Boolean(remoteName) &&
                      remoteName.includes(keyGuess.split(" ")[0]))
                  );
                });
                if (!remote) return item;
                return {
                  ...item,
                  connected: Boolean(remote.configured),
                };
              })
            );
          }
          if (!data?.settings) return;
          const s = data.settings;
          const nextPlatformName = s.platformName || "DESIQO";
          const nextTimezone = s.timezone || "(UTC+05:30) India Standard Time";
          const nextLanguage = s.defaultLanguage || "English";
          const nextTimeout = s.sessionTimeout || "30 Minutes";
          const nextEnforce2fa =
            typeof s.enforce2fa === "boolean" ? s.enforce2fa : true;
          const nextPrefs = s.notificationPrefs || DEFAULT_PREFERENCES;
          const nextFullName = s.adminProfile?.fullName || "Platform Admin";
          const nextEmail = s.adminProfile?.emailAddress || "";
          const nextPhone =
            typeof s.adminProfile?.phoneNumber === "string"
              ? s.adminProfile.phoneNumber
              : "";

          if (s.platformName) setPlatformName(nextPlatformName);
          if (s.timezone) setTimezone(nextTimezone);
          if (s.defaultLanguage) setDefaultLanguage(nextLanguage);
          if (s.sessionTimeout) setSessionTimeout(nextTimeout);
          if (typeof s.enforce2fa === "boolean") setEnforce2FA(nextEnforce2fa);
          if (s.notificationPrefs) setPreferences(nextPrefs);
          if (s.adminProfile?.fullName) setFullName(nextFullName);
          if (s.adminProfile?.emailAddress) setEmailAddress(nextEmail);
          if (typeof s.adminProfile?.phoneNumber === "string")
            setPhoneNumber(nextPhone);

          lastSyncedPayloadRef.current = JSON.stringify({
            platformName: nextPlatformName,
            timezone: nextTimezone,
            defaultLanguage: nextLanguage,
            sessionTimeout: nextTimeout,
            enforce2fa: nextEnforce2fa,
            notificationPrefs: nextPrefs,
            adminProfile: {
              fullName: nextFullName,
              emailAddress: nextEmail,
              phoneNumber: nextPhone,
            },
          });
        }
      )
      .catch(() => {})
      .finally(() => {
        hydratedRef.current = true;
      });

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    const payloadObj = {
      platformName,
      timezone,
      defaultLanguage,
      sessionTimeout,
      enforce2fa: enforce2FA,
      notificationPrefs: preferences,
      adminProfile: { fullName, emailAddress, phoneNumber },
    };
    const serializedPayload = JSON.stringify(payloadObj);
    if (lastSyncedPayloadRef.current === serializedPayload) {
      return;
    }
    lastSyncedPayloadRef.current = serializedPayload;

    try {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({
          fullName,
          emailAddress,
          phoneNumber,
          platformName,
          timezone,
          defaultLanguage,
          sessionTimeout,
          enforce2FA,
          preferences,
          integrations,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    fastapiFetch("/admin/settings", {
      method: "PUT",
      body: serializedPayload,
    }).catch(() => {});
  }, [
    fullName,
    emailAddress,
    phoneNumber,
    platformName,
    timezone,
    defaultLanguage,
    sessionTimeout,
    enforce2FA,
    preferences,
    integrations,
  ]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setPasswordModalOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const avatarInitial = (fullName.trim().charAt(0) || "S").toUpperCase();

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onShowToast("Profile photo must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
        onShowToast("Admin profile avatar updated.");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanEmail = emailAddress.trim();
    if (!cleanName) {
      setProfileError("Full Name is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProfileError("Please enter a valid Email Address.");
      return;
    }
    setProfileError(null);
    setFullName(cleanName);
    setEmailAddress(cleanEmail);
    setPhoneNumber(phoneNumber.trim());
    onShowToast("Admin profile settings updated.");
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword.trim()) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    setPasswordError(null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordModalOpen(false);
    onShowToast("Admin password updated successfully.");
  };

  const handleTogglePreference = (
    key: keyof NotificationPreferencesState,
    label: string
  ) => {
    const nextEnabled = !preferences[key];
    setPreferences((prev) => ({
      ...prev,
      [key]: nextEnabled,
    }));
    onShowToast(
      nextEnabled
        ? `${label} notifications turned On.`
        : `${label} notifications turned Off.`
    );
  };

  const handleToggleIntegration = (id: PlatformId) => {
    setIntegrations((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextConnected = !item.connected;
        onShowToast(
          nextConnected
            ? `${item.name} integration connected.`
            : `${item.name} integration disconnected.`
        );
        return { ...item, connected: nextConnected };
      })
    );
  };

  return (
    <div ref={containerRef} className="space-y-4">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-[26px] font-black text-[#220709] tracking-tight leading-tight">
          Settings
        </h1>
        <p className="text-xs sm:text-[13px] text-[#7D746B] mt-1">
          Manage your profile, platform preferences, security, integrations and
          operational settings.
        </p>
      </div>

      {/* 1. Profile Card */}
      <form
        onSubmit={handleUpdateProfile}
        className="bg-white border border-[#EDE0D0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FBF3EF] border border-[#F0E2D8] text-[#590907] flex items-center justify-center shrink-0">
            <User size={16} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-[#4B0807] leading-tight">
              Profile
            </h2>
            <p className="text-[11.5px] text-[#7D746B] mt-0.5">
              Manage your account details and profile information.
            </p>
          </div>
        </div>

        {/* Identity Row + Change Password */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 rounded-full bg-[#590907] text-white text-xl font-bold flex items-center justify-center overflow-hidden">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt={fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{avatarInitial}</span>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                aria-label="Upload profile picture"
                className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white border border-[#E5D7C4] shadow-xs flex items-center justify-center text-[#590907] hover:bg-[#FAF4EB] cursor-pointer"
              >
                <Camera size={12} />
              </button>
            </div>

            <div className="min-w-0">
              <div className="text-sm font-bold text-[#220709] truncate">
                {fullName || "Super Administrator"}
              </div>
              <div className="text-xs text-[#7D746B] truncate">
                {emailAddress || "admin@desiqo.internal"}
              </div>
              <span className="inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full bg-[#F5EAE6] text-[#590907] text-[10.5px] font-bold">
                Super Admin
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPasswordError(null);
              setPasswordModalOpen(true);
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#DFD2C1] bg-white hover:bg-[#FAF4EB] text-[#4B0807] text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Lock size={13} />
            <span>Change Password</span>
          </button>
        </div>

        {/* 3-Column Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label
              htmlFor="admin-settings-fullname"
              className="block font-bold text-[#220709] mb-1.5"
            >
              Full Name <span className="text-[#9E1B18]">*</span>
            </label>
            <input
              id="admin-settings-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#E5D7C4] bg-white px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-settings-email"
              className="block font-bold text-[#220709] mb-1.5"
            >
              Email Address <span className="text-[#9E1B18]">*</span>
            </label>
            <input
              id="admin-settings-email"
              type="email"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
              className="w-full rounded-xl border border-[#E5D7C4] bg-white px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-settings-phone"
              className="block font-bold text-[#220709] mb-1.5"
            >
              Phone Number
            </label>
            <input
              id="admin-settings-phone"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full rounded-xl border border-[#E5D7C4] bg-white px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
            />
          </div>
        </div>

        {profileError && (
          <p className="text-xs font-semibold text-[#B91C1C]">{profileError}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            Update Profile
          </button>
        </div>
      </form>

      {/* 2. Platform Basics Card */}
      <section className="bg-white border border-[#EDE0D0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FBF3EF] border border-[#F0E2D8] text-[#590907] flex items-center justify-center shrink-0">
            <Settings size={16} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-[#4B0807] leading-tight">
              Platform Basics
            </h2>
            <p className="text-[11.5px] text-[#7D746B] mt-0.5">
              Configure core platform information and preferences.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label
              htmlFor="admin-settings-platform-name"
              className="block font-bold text-[#220709] mb-1.5"
            >
              Platform Name <span className="text-[#9E1B18]">*</span>
            </label>
            <input
              id="admin-settings-platform-name"
              type="text"
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              onBlur={() => {
                if (platformName.trim()) {
                  onShowToast("Platform basics saved.");
                }
              }}
              className="w-full rounded-xl border border-[#E5D7C4] bg-white px-3.5 py-2.5 text-xs text-[#220709] outline-none focus:border-[#590907]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-settings-timezone"
              className="block font-bold text-[#220709] mb-1.5"
            >
              Platform Timezone
            </label>
            <SettingsSelect
              id="admin-settings-timezone"
              value={timezone}
              options={TIMEZONE_OPTIONS}
              isOpen={openDropdown === "timezone"}
              onToggle={() =>
                setOpenDropdown((prev) =>
                  prev === "timezone" ? null : "timezone"
                )
              }
              onSelect={(val) => {
                setTimezone(val);
                setOpenDropdown(null);
                onShowToast(`Timezone updated to ${val}.`);
              }}
              ariaLabel="Platform Timezone"
            />
          </div>

          <div>
            <label
              htmlFor="admin-settings-language"
              className="block font-bold text-[#220709] mb-1.5"
            >
              Default Language
            </label>
            <SettingsSelect
              id="admin-settings-language"
              value={defaultLanguage}
              options={LANGUAGE_OPTIONS}
              isOpen={openDropdown === "language"}
              onToggle={() =>
                setOpenDropdown((prev) =>
                  prev === "language" ? null : "language"
                )
              }
              onSelect={(val) => {
                setDefaultLanguage(val);
                setOpenDropdown(null);
                onShowToast(`Default language updated to ${val}.`);
              }}
              ariaLabel="Default Language"
            />
          </div>
        </div>
      </section>

      {/* 3. Security & Access Card */}
      <section className="bg-white border border-[#EDE0D0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FBF3EF] border border-[#F0E2D8] text-[#590907] flex items-center justify-center shrink-0">
            <ShieldCheck size={16} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-[#4B0807] leading-tight">
              Security &amp; Access
            </h2>
            <p className="text-[11.5px] text-[#7D746B] mt-0.5">
              Manage login, session and access security.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-8 items-center">
          <div>
            <label
              htmlFor="admin-settings-timeout"
              className="block text-xs font-bold text-[#220709] mb-1.5"
            >
              Session Timeout
            </label>
            <SettingsSelect
              id="admin-settings-timeout"
              value={sessionTimeout}
              options={SESSION_TIMEOUT_OPTIONS}
              isOpen={openDropdown === "timeout"}
              onToggle={() =>
                setOpenDropdown((prev) =>
                  prev === "timeout" ? null : "timeout"
                )
              }
              onSelect={(val) => {
                setSessionTimeout(val);
                setOpenDropdown(null);
                onShowToast(`Session timeout set to ${val}.`);
              }}
              ariaLabel="Session Timeout"
            />
          </div>

          <div className="md:border-l md:border-[#EFE3D4] md:pl-8 flex items-center gap-3.5">
            <button
              type="button"
              role="switch"
              aria-checked={enforce2FA}
              aria-label="Enforce two-factor authentication (2FA)"
              onClick={() => {
                const next = !enforce2FA;
                setEnforce2FA(next);
                onShowToast(
                  next
                    ? "Two-factor authentication enforced for admin accounts."
                    : "Two-factor authentication enforcement disabled."
                );
              }}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                enforce2FA ? "bg-[#590907]" : "bg-[#D6CBC0]"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  enforce2FA ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>

            <div className="min-w-0">
              <div className="text-xs font-bold text-[#220709] leading-snug">
                Enforce two-factor authentication (2FA)
              </div>
              <p className="text-[11px] text-[#7D746B] mt-0.5 leading-snug">
                Add an extra layer of security for admin accounts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Notification Preferences Card */}
      <section className="bg-white border border-[#EDE0D0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FBF3EF] border border-[#F0E2D8] text-[#590907] flex items-center justify-center shrink-0">
            <Bell size={16} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-[#4B0807] leading-tight">
              Notification Preferences
            </h2>
            <p className="text-[11.5px] text-[#7D746B] mt-0.5">
              Choose which platform alerts and updates you want to receive.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {NOTIFICATION_PREF_ITEMS.map(({ key, label }) => {
            const enabled = preferences[key];
            return (
              <div
                key={key}
                className="rounded-xl border border-[#EFE3D4] bg-[#FCF9F5] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#220709] leading-snug">
                    {label}
                  </div>
                  <div
                    className={`text-[10.5px] font-semibold mt-0.5 ${
                      enabled ? "text-[#15803D]" : "text-[#7D746B]"
                    }`}
                  >
                    {enabled ? "On" : "Off"}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${label} notifications`}
                  onClick={() => handleTogglePreference(key, label)}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    enabled ? "bg-[#590907]" : "bg-[#D6CBC0]"
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                      enabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Integrations Card */}
      <section className="bg-white border border-[#EDE0D0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FBF3EF] border border-[#F0E2D8] text-[#590907] flex items-center justify-center shrink-0">
              <Link2 size={16} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-black text-[#4B0807] leading-tight">
                Integrations
              </h2>
              <p className="text-[11.5px] text-[#7D746B] mt-0.5">
                Manage platform integrations and their connections.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateSection("social-management")}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#DFD2C1] bg-white hover:bg-[#FAF4EB] text-[#4B0807] text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Manage Integrations</span>
            <ExternalLink size={13} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {integrations.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleToggleIntegration(item.id)}
              title={
                item.connected
                  ? `Click to disconnect ${item.name}`
                  : `Click to connect ${item.name}`
              }
              className="rounded-xl border border-[#EFE3D4] bg-[#FCF9F5] hover:bg-[#FAF3EA] px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer min-w-0"
            >
              <SocialIconBadge id={item.id} size="md" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#220709] truncate">
                  {item.name}
                </div>
                <span
                  className={`inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                    item.connected
                      ? "bg-[#D8FBE5] text-[#15803D]"
                      : "bg-[#FDE8E8] text-[#B91C1C]"
                  }`}
                >
                  {item.connected ? "Connected" : "Not Connected"}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Change Password Modal */}
      {passwordModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Change Admin Password"
          onClick={() => setPasswordModalOpen(false)}
        >
          <form
            onSubmit={handlePasswordSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#EDE0D0] rounded-2xl p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-[#4B0807]">
                  Change Password
                </h3>
                <p className="text-xs text-[#7D746B] mt-0.5">
                  Update the Super Admin console sign-in password.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg border border-[#E5D7C4] text-[#7D746B] hover:text-[#220709] hover:bg-[#FAF4EB] flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#220709] mb-1">
                  Current Password
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D7C4] px-3.5 py-2.5 text-xs outline-none focus:border-[#590907]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#220709] mb-1">
                  New Password
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D7C4] px-3.5 py-2.5 text-xs outline-none focus:border-[#590907]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#220709] mb-1">
                  Confirm New Password
                </label>
                <input
                  type={showPasswords ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E5D7C4] px-3.5 py-2.5 text-xs outline-none focus:border-[#590907]"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#590907] hover:underline cursor-pointer"
              >
                {showPasswords ? <EyeOff size={12} /> : <Eye size={12} />}
                <span>{showPasswords ? "Hide passwords" : "Show passwords"}</span>
              </button>
            </div>

            {passwordError && (
              <p className="text-xs font-semibold text-[#B91C1C]">
                {passwordError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E5D7C4] text-xs font-bold text-[#220709] hover:bg-[#FAF4EB] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                Save Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
