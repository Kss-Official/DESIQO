"use client";

import React, { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { clearFastApiTokenCache, fastapiFetch } from "@/lib/api/fastapi";
import {
  clampEmailAfterDotCom,
  getPasswordValidationDetails,
  validateEmail,
  validatePassword,
} from "@/lib/validation/auth";
import {
  ArrowLeft,
  ArrowRight,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ShieldCheck,
} from "lucide-react";

type GazeField = "name" | "email" | "password" | "confirmPassword";

const getRobotGaze = (field: GazeField | null, signUp: boolean) => {
  if (!field) {
    return { x: 0, y: 0, tiltDeg: 0 };
  }
  switch (field) {
    case "name":
      return { x: 24, y: -22, tiltDeg: -2.8 };
    case "email":
      return signUp
        ? { x: 28, y: -8, tiltDeg: -1.4 }
        : { x: 27, y: -12, tiltDeg: -1.8 };
    case "password":
      return signUp
        ? { x: 27, y: 10, tiltDeg: 0.9 }
        : { x: 26, y: 11, tiltDeg: 1.4 };
    case "confirmPassword":
      return { x: 23, y: 26, tiltDeg: 2.6 };
  }
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Mode: Sign In vs Sign Up vs Forgot Password
  const [isSignUp, setIsSignUp] = useState(
    () => searchParams.get("mode") === "signup"
  );
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "verify" | "reset">("email");

  // Form Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Forgot Password Reset State (6-digit Email OTP via Neon Auth)
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Status & Feedback
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [robotDelivered, setRobotDelivered] = useState(false);
  const [focusedField, setFocusedField] = useState<GazeField | null>(null);
  const [robotCelebrating, setRobotCelebrating] = useState(false);

  useEffect(() => {
    // Do not prefetch protected routes (/onboarding, /dashboard) while unauthenticated,
    // because middleware 307 redirects to /login get cached in Next.js Router Cache.
    // Preload and decode all robot pose assets up front so entrance & pose swaps never stutter
    const robotAssets = [
      "/images/auth-robot-presenter.png",
      "/images/auth-robot-cover-eyes.png",
      "/images/auth-robot-celebrate.png",
    ];
    robotAssets.forEach((src) => {
      const preloadImg = new window.Image();
      preloadImg.src = src;
      if (typeof preloadImg.decode === "function") {
        preloadImg.decode().catch(() => {});
      }
    });

    const deliverTimer = window.setTimeout(() => {
      setRobotDelivered(true);
    }, 900);
    return () => window.clearTimeout(deliverTimer);
  }, [router]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const rawRedirect = searchParams.get("redirect");
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
      ? rawRedirect
      : null;

  const handleSocialAuth = async (provider: "Google" | "GitHub") => {
    setError(null);
    try {
      if (isSignUp) {
        localStorage.removeItem("desiqo_onboarding_draft");
        localStorage.removeItem("desiqo_onboarding_profile");
      }
    } catch {
      // Ignore storage errors
    }

    const destination = safeRedirect || (isSignUp ? "/onboarding" : "/dashboard");
    if (provider === "Google") {
      setFocusedField(null);
      setSuccess("Connecting with Google...");
      const { error: oauthErr } = await authClient.signIn.social({
        provider: "google",
        callbackURL: destination,
      });
      if (oauthErr) {
        setSuccess(null);
        setError(oauthErr.message || "Google sign-in failed.");
      }
      return;
    }

    setFocusedField(null);
    setSuccess("Connecting with GitHub...");
    const { error: githubErr } = await authClient.signIn.social({
      provider: "github",
      callbackURL: destination,
    });
    if (githubErr) {
      setSuccess(null);
      setError(
        githubErr.message ||
          "Setup required: Configure GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Neon Auth to enable GitHub login."
      );
    }
  };

  const switchMode = (signUp: boolean) => {
    setIsSignUp(signUp);
    setForgotMode(false);
    setForgotStep("email");
    setError(null);
    setSuccess(null);
    setEmailTouched(false);
    setPasswordTouched(false);
    setPassword("");
    setConfirmPassword("");
    setFocusedField(null);
    setRobotCelebrating(false);
  };

  const openForgotPassword = () => {
    setForgotMode(true);
    setForgotStep("email");
    setIsSignUp(false);
    setResetEmail(email.trim());
    setResetOtp("");
    setResetNewPassword("");
    setResetConfirmPassword("");
    setShowResetPassword(false);
    setError(null);
    setSuccess(null);
    setEmailTouched(false);
    setPasswordTouched(false);
    setFocusedField(null);
    setRobotCelebrating(false);
  };

  const closeForgotPassword = () => {
    setForgotMode(false);
    setForgotStep("email");
    setResetOtp("");
    setResetNewPassword("");
    setResetConfirmPassword("");
    setShowResetPassword(false);
    setError(null);
    setSuccess(null);
    setEmailTouched(false);
    setPasswordTouched(false);
    setFocusedField(null);
    setRobotCelebrating(false);
  };

  const mapOtpError = (err: unknown, fallback: string) => {
    const raw =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message?: unknown }).message || "")
        : "";
    const lower = raw.toLowerCase();
    if (lower.includes("invalid_otp") || lower.includes("invalid otp")) {
      return "Invalid 6-digit verification code. Please check your email and try again.";
    }
    if (lower.includes("otp_expired") || lower.includes("expired")) {
      return "Verification code has expired. Please request a new code.";
    }
    if (lower.includes("too_many_attempts") || lower.includes("too many")) {
      return "Too many invalid attempts. Please request a new verification code.";
    }
    if (lower.includes("invalid_email") || lower.includes("invalid email")) {
      return "Please enter a valid email address.";
    }
    return raw || fallback;
  };

  const handleRequestResetCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanEmail = resetEmail.trim();
    const resetEmailError = validateEmail(
      cleanEmail,
      "Please enter your registered email address.",
      "Please enter a valid registered email address."
    );
    if (resetEmailError) {
      setError(resetEmailError);
      return;
    }

    setLoading(true);
    try {
      const { error: reqError } = await authClient.emailOtp.requestPasswordReset({
        email: cleanEmail,
      });
      if (reqError) {
        setLoading(false);
        setError(mapOtpError(reqError, "Could not send verification code."));
        return;
      }
      setLoading(false);
      setForgotStep("verify");
      setResendCooldown(60);
      setSuccess(
        `We sent a 6-digit verification code to ${cleanEmail}. Check your inbox or spam folder.`
      );
    } catch (err) {
      setLoading(false);
      setError(mapOtpError(err, "Could not send verification code."));
    }
  };

  const handleVerifyResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanEmail = resetEmail.trim();
    const cleanOtp = resetOtp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setError("Please enter the 6-digit verification code sent to your email.");
      return;
    }

    setLoading(true);
    try {
      const { error: checkError } = await authClient.emailOtp.checkVerificationOtp({
        email: cleanEmail,
        otp: cleanOtp,
        type: "forget-password",
      });
      if (checkError) {
        setLoading(false);
        setError(
          mapOtpError(
            checkError,
            "Invalid verification code. Please check and try again."
          )
        );
        return;
      }
      setLoading(false);
      setForgotStep("reset");
      setSuccess("Code verified! Create your new password below.");
    } catch (err) {
      setLoading(false);
      setError(
        mapOtpError(err, "Invalid verification code. Please check and try again.")
      );
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const cleanEmail = resetEmail.trim();
    const cleanOtp = resetOtp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setError("Missing 6-digit verification code. Please verify again.");
      setForgotStep("verify");
      return;
    }
    const resetPasswordError = validatePassword(
      resetNewPassword,
      "Please enter a new password."
    );
    if (resetPasswordError) {
      setError(resetPasswordError);
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    setLoading(true);
    try {
      const { error: resetError } = await authClient.emailOtp.resetPassword({
        email: cleanEmail,
        otp: cleanOtp,
        password: resetNewPassword,
      });
      if (resetError) {
        setLoading(false);
        setError(mapOtpError(resetError, "Could not reset password."));
        return;
      }
      setLoading(false);
      setFocusedField(null);
      setRobotCelebrating(true);
      setSuccess("Password reset successfully! Returning to Sign In...");
      window.setTimeout(() => {
        setForgotMode(false);
        setForgotStep("email");
        setEmail(cleanEmail);
        setPassword("");
        setResetOtp("");
        setResetNewPassword("");
        setResetConfirmPassword("");
        setShowResetPassword(false);
        setRobotCelebrating(false);
        setError(null);
        setSuccess("Your password has been updated. Sign in with your new password.");
      }, 1100);
    } catch (err) {
      setLoading(false);
      setError(mapOtpError(err, "Could not reset password."));
    }
  };

  const runSignUp = async () => {
    setError(null);
    setSuccess(null);
    setEmailTouched(true);
    setPasswordTouched(true);

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    const emailError = validateEmail(
      email,
      "Please enter your work email address.",
      "Please enter a valid email address (e.g., name@company.com)."
    );
    if (emailError) {
      setError(emailError);
      return;
    }
    const passwordError = validatePassword(
      password,
      "Please create a password."
    );
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    setLoading(true);
    clearFastApiTokenCache();
    let signUpData: { user?: { name?: string | null; email?: string | null } } | null = null;
    try {
      const { data, error: signUpError } = await authClient.signUp.email({
        email: email.trim(),
        password,
        name: name.trim(),
      });
      if (signUpError) {
        setLoading(false);
        setError(signUpError.message || "Could not create account.");
        return;
      }
      signUpData = data;
    } catch (err) {
      setLoading(false);
      setError(err instanceof Error && err.message ? err.message : "Could not create account.");
      return;
    }

    // Immediately provision the startup workspace in FastAPI Postgres on sign-up
    try {
      await fastapiFetch("/auth/me");
    } catch {
      // Onboarding layout also provisions on first load
    }
    setLoading(false);

    try {
      sessionStorage.setItem(
        "desiqo_signup_user",
        JSON.stringify({
          name: signUpData?.user?.name || name.trim(),
          email: signUpData?.user?.email || email.trim(),
        })
      );
      localStorage.removeItem("desiqo_onboarding_draft");
      localStorage.removeItem("desiqo_onboarding_profile");
    } catch {
      // Ignore storage write errors
    }
    window.location.assign(
      safeRedirect && safeRedirect !== "/admin" ? safeRedirect : "/onboarding"
    );
  };

  const handleSignUpQuickNext = () => {
    void runSignUp();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (isSignUp) {
      await runSignUp();
    } else {
      setEmailTouched(true);
      setPasswordTouched(true);

      const emailError = validateEmail(
        email,
        "Please enter your email address.",
        "Please enter a valid email address (e.g., name@company.com)."
      );
      if (emailError) {
        setError(emailError);
        return;
      }

      const passwordError = validatePassword(
        password,
        "Please enter your password."
      );
      if (passwordError) {
        setError(passwordError);
        return;
      }

      setLoading(true);
      clearFastApiTokenCache();
      let signInData: { user?: { name?: string | null; email?: string | null } } | null = null;
      try {
        const { data, error: signInError } = await authClient.signIn.email({
          email: email.trim(),
          password,
        });

        if (signInError) {
          setLoading(false);
          setError(signInError.message || "Invalid email or password.");
          return;
        }
        signInData = data;
      } catch (err) {
        setLoading(false);
        setError(err instanceof Error && err.message ? err.message : "Invalid email or password.");
        return;
      }

      let isPlatformAdmin = false;
      try {
        const meRes = await fastapiFetch("/auth/me");
        if (meRes.ok) {
          const meData = (await meRes.json()) as { isPlatformAdmin?: boolean };
          isPlatformAdmin = Boolean(meData.isPlatformAdmin);
        }
      } catch {
        // Fallback to non-admin destination
      }

      try {
        sessionStorage.setItem(
          "desiqo_signup_user",
          JSON.stringify({
            name:
              signInData?.user?.name ||
              email.split("@")[0] ||
              "Workspace User",
            email: signInData?.user?.email || email.trim(),
          })
        );
        localStorage.removeItem("desiqo_onboarding_draft");
        localStorage.removeItem("desiqo_onboarding_profile");
      } catch {
        // Ignore storage write errors
      }

      const targetDestination =
        safeRedirect && (safeRedirect !== "/admin" || isPlatformAdmin)
          ? safeRedirect
          : isPlatformAdmin
            ? "/admin"
            : "/dashboard";

      setLoading(false);
      setFocusedField(null);
      setRobotCelebrating(true);
      setSuccess("Signed in successfully! Redirecting...");
      setTimeout(() => {
        window.location.replace(targetDestination);
      }, 900);
    }
  };

  const emailValidationError = email.trim()
    ? validateEmail(email)
    : "Please enter your email address.";
  const showInlineEmailError =
    emailTouched && email.trim().length > 0 && Boolean(emailValidationError);
  const passwordDetails = getPasswordValidationDetails(password);
  const showPasswordRules = isSignUp || password.length > 0 || passwordTouched;

  const isCoveringEyes = forgotMode
    ? forgotStep === "reset" &&
      !robotCelebrating &&
      !showResetPassword &&
      ((focusedField === "password" && resetNewPassword.length > 0) ||
        (focusedField === "confirmPassword" && resetConfirmPassword.length > 0))
    : !robotCelebrating &&
      !showPassword &&
      ((focusedField === "password" && password.length > 0) ||
        (focusedField === "confirmPassword" && confirmPassword.length > 0));

  const robotPose: "celebrate" | "cover-eyes" | "pointing" = robotCelebrating
    ? "celebrate"
    : isCoveringEyes
    ? "cover-eyes"
    : "pointing";

  const gaze = getRobotGaze(
    robotPose === "pointing" ? focusedField : null,
    isSignUp
  );

  return (
    <main className="relative min-h-dvh lg:h-dvh w-full flex flex-col overflow-x-hidden overflow-y-auto lg:overflow-hidden selection:bg-[#590907] selection:text-[#FAF4EB]">
      {/* Fixed Cosmic Space Horizon Background */}
      <div className="fixed inset-0 -z-10 pointer-events-none select-none overflow-hidden bg-[#190205]">
        <Image
          src="/images/auth-space-bg.jpg"
          alt="Cosmic Horizon Landscape"
          fill
          priority
          className="object-cover object-bottom"
        />
      </div>

      {/* Fixed Top Header Bar */}
      <header className="relative z-30 shrink-0 w-full bg-[#D8D0C7]/90 backdrop-blur-md border-b border-black/5">
        <div className="flex items-center justify-between px-4 sm:px-6 md:px-12 py-2.5 sm:py-3.5 w-full max-w-7xl mx-auto">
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

          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#9D958D]/85 hover:bg-[#867E76] text-[#FAF4EB] text-xs font-semibold uppercase tracking-wider transition-all duration-300 shadow-xs hover:-translate-x-0.5 cursor-pointer"
          >
            <ArrowLeft size={13} />
            <span>Back</span>
          </Link>
        </div>
      </header>

      {/* Centered Animated Stage (Robot & form glide smoothly up together within ~2s) */}
      <div className="relative z-10 flex-1 min-h-0 w-full flex items-center justify-center px-3 sm:px-6 py-4 lg:py-2 overflow-x-hidden lg:overflow-hidden">
        <div
          data-testid="auth-robot-stage"
          data-delivered={robotDelivered ? "true" : "false"}
          aria-hidden={!robotDelivered}
          style={{
            transform: robotDelivered
              ? "translate3d(0, 0, 0)"
              : "translate3d(0, 110vh, 0)",
            transition:
              "transform 850ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease-out",
            willChange: "transform, opacity",
          }}
          className={`relative w-full max-w-[920px] lg:-ml-6 xl:-ml-10 flex flex-col lg:flex-row items-center lg:items-end justify-center ${
            robotDelivered
              ? "opacity-100 pointer-events-auto"
              : "opacity-0 pointer-events-none"
          }`}
        >
          {/* Robot Mascot: interactive pointing, covering eyes on password, and cheering celebration */}
          <div
            aria-hidden="true"
            data-testid="auth-robot-presenter"
            data-pose={robotPose}
            data-gaze-field={focusedField ?? "idle"}
            data-gaze-x={gaze.x}
            data-gaze-y={gaze.y}
            className="pointer-events-none select-none relative shrink-0 w-[160px] sm:w-[205px] lg:w-[360px] xl:w-[414px] mb-2 lg:mb-0 lg:mr-3 lg:translate-y-2 z-10"
          >
            {/* Warm cosmic ground aura pulsing gently beneath the robot's boots */}
            <div
              className={`hidden md:block absolute -bottom-2 left-[22%] right-[24%] h-7 rounded-full blur-xl transition-opacity duration-500 ${
                robotDelivered
                  ? "opacity-90 animate-[robotAura_3.8s_ease-in-out_infinite]"
                  : "opacity-0"
              }`}
              style={{
                background:
                  robotPose === "celebrate"
                    ? "radial-gradient(ellipse at center, rgba(255,190,82,0.8) 0%, rgba(255,112,52,0.42) 55%, transparent 100%)"
                    : "radial-gradient(ellipse at center, rgba(255,140,66,0.55) 0%, rgba(168,32,32,0.28) 55%, transparent 100%)",
              }}
            />

            {/* Floating celebratory sparkles during successful login */}
            {robotPose === "celebrate" && (
              <div className="absolute inset-0 pointer-events-none">
                <span className="absolute left-[6%] top-[12%] text-[#FFD27D] text-lg drop-shadow-[0_0_8px_rgba(255,195,90,0.9)] animate-[celebrateSpark_1.1s_ease-out_infinite]">
                  ✦
                </span>
                <span className="absolute right-[6%] top-[14%] text-[#FF9B54] text-base drop-shadow-[0_0_8px_rgba(255,140,66,0.9)] animate-[celebrateSpark_1.1s_ease-out_0.18s_infinite]">
                  ✦
                </span>
                <span className="absolute left-[22%] top-[2%] text-[#FFF1D0] text-sm drop-shadow-[0_0_8px_rgba(255,230,170,0.9)] animate-[celebrateSpark_1.2s_ease-out_0.35s_infinite]">
                  ★
                </span>
                <span className="absolute right-[20%] top-[4%] text-[#FFD27D] text-sm drop-shadow-[0_0_8px_rgba(255,210,120,0.9)] animate-[celebrateSpark_1.2s_ease-out_0.5s_infinite]">
                  ✦
                </span>
              </div>
            )}

            <div
              className={
                robotDelivered
                  ? "animate-[robotWelcome_850ms_cubic-bezier(0.22,1,0.36,1)_both]"
                  : ""
              }
            >
              <div
                style={{
                  transform: `rotate(${
                    robotPose === "pointing" && focusedField ? gaze.tiltDeg : 0
                  }deg)`,
                  transformOrigin: "84% 40%",
                  transition: "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                <div
                  className={`relative ${
                    robotPose === "celebrate"
                      ? "animate-[robotCelebrate_0.75s_ease-in-out_infinite]"
                      : robotPose === "cover-eyes"
                      ? "animate-[robotCoverShy_1.6s_ease-in-out_infinite]"
                      : robotDelivered
                      ? "animate-[robotFloat_4.2s_ease-in-out_infinite]"
                      : ""
                  }`}
                >
                  {/* Base Pose 1: Pointing index finger toward the form */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/auth-robot-presenter.png"
                    alt=""
                    loading="eager"
                    decoding="sync"
                    fetchPriority="high"
                    className={`relative w-full h-auto block drop-shadow-[0_18px_32px_rgba(0,0,0,0.62)] transition-opacity duration-200 ${
                      robotPose === "pointing" ? "opacity-100" : "opacity-0"
                    }`}
                  />

                  {/* Pose 2: Both hands covering eyes while typing hidden password */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/auth-robot-cover-eyes.png"
                    alt=""
                    loading="eager"
                    decoding="async"
                    className={`absolute inset-0 w-full h-auto block drop-shadow-[0_18px_32px_rgba(0,0,0,0.62)] transition-all duration-250 ease-out ${
                      robotPose === "cover-eyes"
                        ? "opacity-100 scale-100"
                        : "opacity-0 scale-[0.98]"
                    }`}
                  />

                  {/* Pose 3: Both hands raised high cheering on successful login */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/auth-robot-celebrate.png"
                    alt=""
                    loading="eager"
                    decoding="async"
                    className={`absolute inset-0 w-full h-auto block drop-shadow-[0_18px_34px_rgba(255,130,60,0.35)] transition-all duration-300 ease-out ${
                      robotPose === "celebrate"
                        ? "opacity-100 scale-100"
                        : "opacity-0 scale-[0.96]"
                    }`}
                  />

                  {/* Expressive interactive visor eyes tracking focused input fields (pointing pose) */}
                  <svg
                    viewBox="-117 0 998 995"
                    className={`pointer-events-none absolute inset-0 w-full h-full transition-opacity duration-150 ${
                      robotPose === "pointing" ? "opacity-100" : "opacity-0"
                    }`}
                    aria-hidden="true"
                  >
                    <defs>
                      <clipPath id="visorClip">
                        <ellipse
                          cx="458"
                          cy="196"
                          rx="118"
                          ry="90"
                          transform="rotate(-11 458 196)"
                        />
                      </clipPath>
                      <filter id="visorEyeGlow" x="-45%" y="-45%" width="190%" height="190%">
                        <feGaussianBlur stdDeviation="6.5" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    <g clipPath="url(#visorClip)">
                      <g
                        style={{
                          transform: `translate(${gaze.x}px, ${gaze.y}px)`,
                          transition: "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                      >
                        {/* Idle state: happy smiling curved arch eyes */}
                        <g
                          className={`transition-opacity duration-200 ${
                            focusedField ? "opacity-0" : "opacity-100"
                          }`}
                        >
                          <g
                            style={{ transformOrigin: "450px 195px" }}
                            className="animate-[robotBlink_5.4s_ease-in-out_infinite]"
                          >
                            <path
                              d="M 343 222 Q 386 168 430 202"
                              fill="none"
                              stroke="#ff7b29"
                              strokeWidth="25"
                              strokeLinecap="round"
                              opacity="0.58"
                              filter="url(#visorEyeGlow)"
                            />
                            <path
                              d="M 343 222 Q 386 168 430 202"
                              fill="none"
                              stroke="#ffffff"
                              strokeWidth="17"
                              strokeLinecap="round"
                            />
                            <path
                              d="M 498 196 Q 521 150 552 178"
                              fill="none"
                              stroke="#ff7b29"
                              strokeWidth="23"
                              strokeLinecap="round"
                              opacity="0.58"
                              filter="url(#visorEyeGlow)"
                            />
                            <path
                              d="M 498 196 Q 521 150 552 178"
                              fill="none"
                              stroke="#ffffff"
                              strokeWidth="15"
                              strokeLinecap="round"
                            />
                          </g>
                        </g>

                        {/* Active input state: attentive glowing eyes looking right toward the focused field */}
                        <g
                          className={`transition-opacity duration-200 ${
                            focusedField ? "opacity-100" : "opacity-0"
                          }`}
                        >
                          <rect
                            x="364"
                            y="175"
                            width="40"
                            height="48"
                            rx="20"
                            transform="rotate(-8 384 199)"
                            fill="#ff7b29"
                            opacity="0.62"
                            filter="url(#visorEyeGlow)"
                          />
                          <rect
                            x="367"
                            y="178"
                            width="34"
                            height="42"
                            rx="17"
                            transform="rotate(-8 384 199)"
                            fill="#ffffff"
                          />
                          <circle cx="390" cy="191" r="5" fill="#FFE6D1" opacity="0.9" />

                          <rect
                            x="497"
                            y="155"
                            width="34"
                            height="44"
                            rx="17"
                            transform="rotate(-8 514 177)"
                            fill="#ff7b29"
                            opacity="0.62"
                            filter="url(#visorEyeGlow)"
                          />
                          <rect
                            x="500"
                            y="158"
                            width="28"
                            height="38"
                            rx="14"
                            transform="rotate(-8 514 177)"
                            fill="#ffffff"
                          />
                          <circle cx="519" cy="170" r="4" fill="#FFE6D1" opacity="0.9" />
                        </g>
                      </g>
                    </g>
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <style jsx>{`
            @keyframes robotWelcome {
              0% {
                transform: translateY(18px) scale(0.94) rotate(-2.5deg);
              }
              60% {
                transform: translateY(-6px) scale(1.015) rotate(0.8deg);
              }
              100% {
                transform: translateY(0px) scale(1) rotate(0deg);
              }
            }
            @keyframes robotFloat {
              0%, 100% {
                transform: translateY(0px) scale(1);
              }
              50% {
                transform: translateY(-7px) scale(1.008);
              }
            }
            @keyframes robotCoverShy {
              0%, 100% {
                transform: translateY(0px) rotate(0deg) scale(1);
              }
              30% {
                transform: translateY(-4px) rotate(-1.5deg) scale(1.01);
              }
              70% {
                transform: translateY(-2px) rotate(1.2deg) scale(1.01);
              }
            }
            @keyframes robotCelebrate {
              0%, 100% {
                transform: translateY(0px) rotate(0deg) scale(1);
              }
              25% {
                transform: translateY(-14px) rotate(-3deg) scale(1.03);
              }
              50% {
                transform: translateY(-2px) rotate(0deg) scale(0.995);
              }
              75% {
                transform: translateY(-13px) rotate(3deg) scale(1.03);
              }
            }
            @keyframes celebrateSpark {
              0% {
                transform: translateY(8px) scale(0.5) rotate(0deg);
                opacity: 0;
              }
              35% {
                opacity: 1;
              }
              100% {
                transform: translateY(-22px) scale(1.15) rotate(25deg);
                opacity: 0;
              }
            }
            @keyframes robotBlink {
              0%, 46%, 54%, 100% {
                transform: scaleY(1);
              }
              50% {
                transform: scaleY(0.14);
              }
            }
            @keyframes robotAura {
              0%, 100% {
                transform: scaleX(1) scaleY(1);
                opacity: 0.78;
              }
              50% {
                transform: scaleX(0.88) scaleY(0.85);
                opacity: 0.48;
              }
            }
          `}</style>

          <div className="relative z-20 w-full max-w-[400px] sm:max-w-[415px] lg:max-h-[calc(100dvh-104px)] flex flex-col bg-[#FAF5ED]/96 backdrop-blur-2xl rounded-[24px] sm:rounded-[32px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.75)_inset] border border-[#590907]/12 overflow-hidden transition-all">
          {/* Fixed First Section: Brand Logo, Heading & Star Divider */}
          <div className="shrink-0 px-5 pt-4 sm:px-8 sm:pt-6">
            {/* Brand Logo */}
            <div className="flex justify-center mb-2">
              <Link href="/" className="inline-block transition-transform duration-300 hover:scale-105">
                <Image
                  src="/images/desiqo-logo.png"
                  alt="DesiQo"
                  width={130}
                  height={38}
                  priority
                  className="h-7 sm:h-8 w-auto object-contain drop-shadow-sm"
                />
              </Link>
            </div>

            {/* Heading & Subtitle */}
            <div className="text-center">
              <h1 className="text-2xl sm:text-[26px] font-black text-[#220709] tracking-tight leading-snug">
                {forgotMode
                  ? forgotStep === "email"
                    ? "Reset Password"
                    : forgotStep === "verify"
                    ? "Enter Verification Code"
                    : "Create New Password"
                  : isSignUp
                  ? "Create Your Account"
                  : "Welcome Back!"}
              </h1>
              <p className="text-xs sm:text-[13px] font-medium text-[#5A6054] mt-0.5">
                {forgotMode
                  ? forgotStep === "email"
                    ? "Enter your registered email address. We will send a 6-digit verification code."
                    : forgotStep === "verify"
                    ? `Enter the 6-digit code sent to ${resetEmail}.`
                    : "Code verified. Choose a strong password (min. 8 characters)."
                  : isSignUp
                  ? "Sign up to start automating your creative pipeline"
                  : "Sign in to continue"}
              </p>
            </div>

            {/* Star Divider */}
            <div className="flex items-center gap-3 mt-2.5 mb-2">
              <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#590907]/20 to-[#590907]/30" />
              <span className="text-[#590907] text-xs select-none">✦</span>
              <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#590907]/20 to-[#590907]/30" />
            </div>
          </div>

          {/* Independently Scrollable Second Section: Form Inputs, CTA & Social Options */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain scroll-smooth px-5 pt-1 pb-5 sm:px-8 sm:pb-6">
            {/* Error / Success Feedback */}
            {error && (
              <div className="mb-3 p-2.5 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center gap-2.5 text-xs text-red-800 font-medium animate-fadeIn">
                <AlertCircle size={15} className="text-red-700 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="mb-3 p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-800 font-medium animate-fadeIn">
                <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            {forgotMode ? (
              <div data-testid="forgot-password-panel" className="space-y-3">
                {/* 3-step visual progress bar */}
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  {[
                    { id: "email", label: "1. Email" },
                    { id: "verify", label: "2. Verify Code" },
                    { id: "reset", label: "3. New Password" },
                  ].map((s, idx) => {
                    const currentIdx =
                      forgotStep === "email" ? 0 : forgotStep === "verify" ? 1 : 2;
                    const isActive = idx === currentIdx;
                    const isCompleted = idx < currentIdx;
                    return (
                      <div
                        key={s.id}
                        className={`rounded-xl py-1.5 px-2 text-center text-[10px] font-bold transition-all border ${
                          isActive
                            ? "bg-[#590907] text-[#FAF4EB] border-[#590907] shadow-xs"
                            : isCompleted
                            ? "bg-emerald-500/15 text-emerald-800 border-emerald-500/30"
                            : "bg-white/70 text-[#5A6054] border-[#590907]/12"
                        }`}
                      >
                        {s.label}
                      </div>
                    );
                  })}
                </div>

                {forgotStep === "email" && (
                  <form
                    onSubmit={handleRequestResetCode}
                    noValidate
                    autoComplete="off"
                    className="space-y-3"
                  >
                    <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                      <Mail size={16} className="text-[#5A6054] shrink-0" />
                      <input
                        type="email"
                        inputMode="email"
                        name="reset_email"
                        autoComplete="email"
                        spellCheck={false}
                        autoCapitalize="none"
                        autoCorrect="off"
                        value={resetEmail}
                        onChange={(e) => {
                          const nextValue = clampEmailAfterDotCom(
                            resetEmail,
                            e.target.value
                          );
                          if (nextValue !== e.target.value) {
                            e.target.value = nextValue;
                          }
                          setResetEmail(nextValue);
                          if (error) setError(null);
                        }}
                        onFocus={() => setFocusedField("email")}
                        onBlur={() =>
                          setFocusedField((prev) => (prev === "email" ? null : prev))
                        }
                        placeholder="Registered email address"
                        required
                        className="min-w-0 flex-1 w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 px-6 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] font-bold text-xs sm:text-sm tracking-wide shadow-[0_8px_20px_rgba(89,9,7,0.3)] hover:shadow-[0_10px_26px_rgba(89,9,7,0.4)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                    >
                      <span>{loading ? "Sending Code..." : "Send Verification Code"}</span>
                      <ArrowRight size={14} className="stroke-[2.5]" />
                    </button>
                  </form>
                )}

                {forgotStep === "verify" && (
                  <form
                    onSubmit={handleVerifyResetCode}
                    autoComplete="off"
                    className="space-y-3"
                  >
                    <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                      <ShieldCheck size={16} className="text-[#590907] shrink-0" />
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={resetOtp}
                        onChange={(e) =>
                          setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        onFocus={() => setFocusedField("password")}
                        onBlur={() =>
                          setFocusedField((prev) => (prev === "password" ? null : prev))
                        }
                        placeholder="000000"
                        aria-label="6-digit verification code"
                        required
                        className="w-full bg-transparent outline-none text-sm sm:text-base font-bold tracking-[0.45em] text-center text-[#220709] placeholder:text-[#5A6054]/45"
                      />
                      <span className="text-[11px] font-semibold text-[#5A6054] shrink-0">
                        {resetOtp.length}/6
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || resetOtp.length !== 6}
                      className="w-full py-3 px-6 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] font-bold text-xs sm:text-sm tracking-wide shadow-[0_8px_20px_rgba(89,9,7,0.3)] hover:shadow-[0_10px_26px_rgba(89,9,7,0.4)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
                    >
                      <span>{loading ? "Verifying Code..." : "Verify Code"}</span>
                      <ArrowRight size={14} className="stroke-[2.5]" />
                    </button>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <button
                        type="button"
                        disabled={loading || resendCooldown > 0}
                        onClick={() => handleRequestResetCode()}
                        className="font-semibold text-[#590907] hover:underline disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {resendCooldown > 0
                          ? `Resend Code (${resendCooldown}s)`
                          : "Resend Code"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotStep("email");
                          setResetOtp("");
                          setError(null);
                          setSuccess(null);
                        }}
                        className="text-[#5A6054] hover:text-[#220709] font-medium cursor-pointer"
                      >
                        Change email
                      </button>
                    </div>
                  </form>
                )}

                {forgotStep === "reset" && (
                  <form
                    onSubmit={handleConfirmResetPassword}
                    noValidate
                    autoComplete="off"
                    className="space-y-2.5"
                  >
                    <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                      <KeyRound size={16} className="text-[#5A6054] shrink-0" />
                      <input
                        type={showResetPassword ? "text" : "password"}
                        autoComplete="new-password"
                        spellCheck={false}
                        autoCapitalize="none"
                        value={resetNewPassword}
                        onChange={(e) => {
                          setResetNewPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        onFocus={() => setFocusedField("password")}
                        onBlur={() =>
                          setFocusedField((prev) => (prev === "password" ? null : prev))
                        }
                        placeholder="New Password (min. 8 chars, letters & numbers)"
                        required
                        className="min-w-0 flex-1 w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setShowResetPassword(!showResetPassword)}
                        className="text-[#5A6054] hover:text-[#220709] transition-colors shrink-0 cursor-pointer"
                        aria-label={
                          showResetPassword ? "Hide new password" : "Show new password"
                        }
                      >
                        {showResetPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>

                    <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                      <Lock size={16} className="text-[#5A6054] shrink-0" />
                      <input
                        type={showResetPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        onFocus={() => setFocusedField("confirmPassword")}
                        onBlur={() =>
                          setFocusedField((prev) =>
                            prev === "confirmPassword" ? null : prev
                          )
                        }
                        placeholder="Confirm New Password"
                        required
                        className="w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full mt-2 py-3 px-6 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] font-bold text-xs sm:text-sm tracking-wide shadow-[0_8px_20px_rgba(89,9,7,0.3)] hover:shadow-[0_10px_26px_rgba(89,9,7,0.4)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                    >
                      <span>{loading ? "Updating Password..." : "Reset Password"}</span>
                      <ArrowRight size={14} className="stroke-[2.5]" />
                    </button>
                  </form>
                )}

                <div className="pt-2 border-t border-[#590907]/10 text-center">
                  <button
                    type="button"
                    onClick={closeForgotPassword}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#590907] hover:underline cursor-pointer"
                  >
                    <ArrowLeft size={13} />
                    <span>Back to Sign In</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Form with strict autocomplete disabled */}
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  autoComplete="off"
                  className="space-y-2.5"
                >
              {/* Full Name Input (Sign Up Only) */}
              {isSignUp && (
                <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                  <User size={16} className="text-[#5A6054] shrink-0" />
                  <input
                    type="text"
                    name="fullname_prevent_autofill"
                    autoComplete="off"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField("name")}
                    onBlur={() => setFocusedField((prev) => (prev === "name" ? null : prev))}
                    placeholder="Full Name"
                    required
                    className="min-w-0 flex-1 w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                  />
                </div>
              )}

              {/* Email Address Input */}
              <div>
                <div
                  className={`bg-white/90 border rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:bg-white transition-all ${
                    showInlineEmailError
                      ? "border-red-500/55 focus-within:border-red-600 focus-within:shadow-[0_0_0_3px_rgba(220,38,38,0.1)]"
                      : "border-[#590907]/15 focus-within:border-[#590907]/50 focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)]"
                  }`}
                >
                  <Mail size={16} className="text-[#5A6054] shrink-0" />
                  <input
                    type="email"
                    inputMode="email"
                    name="email_prevent_autofill"
                    autoComplete="off"
                    spellCheck={false}
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={email}
                    onChange={(e) => {
                      const nextValue = clampEmailAfterDotCom(
                        email,
                        e.target.value
                      );
                      if (nextValue !== e.target.value) {
                        e.target.value = nextValue;
                      }
                      setEmail(nextValue);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => {
                      setEmailTouched(true);
                      setFocusedField((prev) => (prev === "email" ? null : prev));
                    }}
                    placeholder="Work email address"
                    aria-invalid={showInlineEmailError}
                    required
                    className="min-w-0 flex-1 w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                  />
                </div>
                {showInlineEmailError && (
                  <p className="mt-1 px-2 text-[11px] font-medium text-red-700">
                    {emailValidationError}
                  </p>
                )}
              </div>

              {/* Password Input */}
              <div>
                <div
                  className={`bg-white/90 border rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:bg-white transition-all ${
                    passwordTouched && password.length > 0 && passwordDetails.error
                      ? "border-red-500/55 focus-within:border-red-600 focus-within:shadow-[0_0_0_3px_rgba(220,38,38,0.1)]"
                      : "border-[#590907]/15 focus-within:border-[#590907]/50 focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)]"
                  }`}
                >
                  <Lock size={16} className="text-[#5A6054] shrink-0" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password_prevent_autofill"
                    autoComplete="new-password"
                    spellCheck={false}
                    autoCapitalize="none"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => {
                      setPasswordTouched(true);
                      setFocusedField((prev) => (prev === "password" ? null : prev));
                    }}
                    placeholder={
                      isSignUp
                        ? "Create Password (min. 8 chars, letters & numbers)"
                        : "Password"
                    }
                    aria-invalid={
                      passwordTouched &&
                      password.length > 0 &&
                      Boolean(passwordDetails.error)
                    }
                    required
                    className="min-w-0 flex-1 w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-[#5A6054] hover:text-[#220709] transition-colors shrink-0 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {showPasswordRules && (
                  <div className="mt-1.5 px-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                    <span
                      className={`px-2 py-0.5 rounded-full border ${
                        passwordDetails.hasMinLength
                          ? "bg-emerald-500/10 text-emerald-800 border-emerald-500/30"
                          : passwordTouched
                          ? "bg-red-500/10 text-red-700 border-red-500/25"
                          : "bg-white/70 text-[#5A6054] border-[#590907]/12"
                      }`}
                    >
                      8+ chars
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border ${
                        passwordDetails.hasLetter
                          ? "bg-emerald-500/10 text-emerald-800 border-emerald-500/30"
                          : passwordTouched
                          ? "bg-red-500/10 text-red-700 border-red-500/25"
                          : "bg-white/70 text-[#5A6054] border-[#590907]/12"
                      }`}
                    >
                      Letters required
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border ${
                        passwordDetails.hasNumber
                          ? "bg-emerald-500/10 text-emerald-800 border-emerald-500/30"
                          : passwordTouched
                          ? "bg-red-500/10 text-red-700 border-red-500/25"
                          : "bg-white/70 text-[#5A6054] border-[#590907]/12"
                      }`}
                    >
                      Numbers required
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border ${
                        passwordDetails.hasSpecialChar
                          ? "bg-emerald-500/10 text-emerald-800 border-emerald-500/30"
                          : "bg-white/60 text-[#5A6054]/85 border-[#590907]/10"
                      }`}
                    >
                      Special chars optional
                    </span>
                  </div>
                )}
              </div>

              {/* Confirm Password Input (Sign Up Only) */}
              {isSignUp && (
                <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                  <Lock size={16} className="text-[#5A6054] shrink-0" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="confirm_password_prevent_autofill"
                    autoComplete="new-password"
                    spellCheck={false}
                    autoCapitalize="none"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    onFocus={() => setFocusedField("confirmPassword")}
                    onBlur={() => setFocusedField((prev) => (prev === "confirmPassword" ? null : prev))}
                    placeholder="Confirm Password"
                    required
                    className="min-w-0 flex-1 w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                  />
                </div>
              )}

              {/* CTA Button Row */}
              {isSignUp ? (
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 mt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 min-w-[150px] py-2.5 sm:py-3 px-4 sm:px-5 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] font-bold text-xs sm:text-sm tracking-wide whitespace-nowrap shadow-[0_8px_20px_rgba(89,9,7,0.3)] hover:shadow-[0_10px_26px_rgba(89,9,7,0.4)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                  >
                    <span>{loading ? "Processing..." : "Create Account"}</span>
                    <ArrowRight size={14} className="stroke-[2.5] shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSignUpQuickNext}
                    disabled={loading}
                    className="shrink-0 py-2.5 sm:py-3 px-4 sm:px-5 rounded-full bg-white border border-[#590907]/25 hover:border-[#590907]/60 hover:bg-[#FAF4EB] text-[#590907] font-bold text-xs sm:text-sm whitespace-nowrap shadow-xs hover:-translate-y-0.5 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-75"
                  >
                    <span>Next</span>
                    <ArrowRight size={14} className="stroke-[2.5] shrink-0" />
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3 px-6 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] font-bold text-xs sm:text-sm tracking-wide shadow-[0_8px_20px_rgba(89,9,7,0.3)] hover:shadow-[0_10px_26px_rgba(89,9,7,0.4)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                >
                  <span>{loading ? "Processing..." : "Sign In"}</span>
                  <ArrowRight size={14} className="stroke-[2.5]" />
                </button>
              )}
            </form>

            {/* Forgot Password Link (Sign In Only) */}
            {!isSignUp && (
              <div className="text-center mt-3">
                <button
                  type="button"
                  onClick={openForgotPassword}
                  className="text-xs text-[#5A6054] hover:text-[#590907] font-medium transition-colors cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Social Divider */}
            <div className="flex items-center gap-3 my-3">
              <div className="h-[1px] flex-1 bg-[#590907]/12" />
              <span className="text-[11px] font-medium text-[#5A6054]/80">
                or continue with
              </span>
              <div className="h-[1px] flex-1 bg-[#590907]/12" />
            </div>

            {/* Social Login Round Buttons */}
            <div className="flex items-center justify-center gap-4">
              {/* Google */}
              <button
                type="button"
                onClick={() => handleSocialAuth("Google")}
                className="w-11 h-11 rounded-full bg-white/90 hover:bg-white border border-[#590907]/15 flex items-center justify-center shadow-[0_2px_8px_rgba(89,9,7,0.06)] hover:shadow-[0_4px_12px_rgba(89,9,7,0.15)] hover:scale-105 transition-all cursor-pointer"
                aria-label="Continue with Google"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.27 21.36 7.35 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.97 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.27 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
              </button>

              {/* GitHub */}
              <button
                type="button"
                onClick={() => handleSocialAuth("GitHub")}
                className="w-11 h-11 rounded-full bg-white/90 hover:bg-white border border-[#590907]/15 flex items-center justify-center shadow-[0_2px_8px_rgba(89,9,7,0.06)] hover:shadow-[0_4px_12px_rgba(89,9,7,0.15)] hover:scale-105 transition-all text-[#220709] cursor-pointer"
                aria-label="Continue with GitHub"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
              </button>
            </div>

            {/* Bottom Mode Switcher */}
            <p className="text-center text-xs text-[#5A6054] mt-4">
              {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
              <button
                type="button"
                onClick={() => switchMode(!isSignUp)}
                className="font-bold text-[#590907] hover:underline transition-all cursor-pointer inline-block"
              >
                {isSignUp ? "Sign in" : "Sign up"}
              </button>
            </p>
              </>
            )}
          </div>
        </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#E8D2B5]" />}>
      <LoginContent />
    </Suspense>
  );
}
