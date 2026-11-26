"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

  // Mode: Sign In vs Sign Up
  const [isSignUp, setIsSignUp] = useState(false);

  // Form Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Status & Feedback
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const switchMode = (signUp: boolean) => {
    setIsSignUp(signUp);
    setError(null);
    setSuccess(null);
    setPassword("");
    setConfirmPassword("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (isSignUp) {
      if (!name.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (!email.trim() || !email.includes("@")) {
        setError("Please enter a valid work email address.");
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-enter.");
        return;
      }

      setLoading(true);
      setTimeout(() => {
        setLoading(false);
        setSuccess("Account created successfully! Redirecting to dashboard...");
        setTimeout(() => {
          router.push("/");
        }, 1200);
      }, 800);
    } else {
      if (!email.trim() || !password) {
        setError("Please enter both email and password.");
        return;
      }

      setLoading(true);
      setTimeout(() => {
        setLoading(false);
        setSuccess("Signed in successfully! Redirecting...");
        setTimeout(() => {
          router.push("/");
        }, 1000);
      }, 700);
    }
  };

  return (
    <main className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden selection:bg-[#590907] selection:text-[#FAF4EB]">
      {/* Background Image: Uploaded Mountain & Clouds Landscape */}
      <Image
        src="/images/login-bg.jpg"
        alt="Mountain Clouds Landscape"
        fill
        priority
        className="object-cover object-center pointer-events-none -z-10"
        quality={100}
      />

      {/* Top Header Overlay with Back Button */}
      <header className="relative z-20 flex items-center justify-between px-6 md:px-12 py-5 sm:py-6 w-full max-w-7xl mx-auto">
        <Link href="/" className="flex items-center group">
          <Image
            src="/images/desiqo-logo.png"
            alt="DesiQo Logo"
            width={140}
            height={40}
            priority
            className="h-8 sm:h-9 w-auto object-contain transition-transform duration-300 group-hover:scale-105 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
          />
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/35 hover:bg-black/55 text-[#FAF4EB] text-xs font-semibold uppercase tracking-wider backdrop-blur-md border border-white/20 transition-all duration-300 shadow-md hover:-translate-x-0.5 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Back</span>
        </Link>
      </header>

      {/* Centered Auth Card */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[390px] sm:max-w-[420px] bg-[#FAF5ED]/95 backdrop-blur-2xl rounded-[34px] p-7 sm:p-9 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.7)_inset,0_0_40px_rgba(89,9,7,0.08)] border border-[#590907]/12 transition-all">
          {/* Brand Logo */}
          <div className="flex justify-center mb-3">
            <Link href="/" className="inline-block transition-transform duration-300 hover:scale-105">
              <Image
                src="/images/desiqo-logo.png"
                alt="DesiQo"
                width={130}
                height={38}
                priority
                className="h-8 sm:h-9 w-auto object-contain drop-shadow-sm"
              />
            </Link>
          </div>

          {/* Heading & Subtitle */}
          <div className="text-center">
            <h1 className="text-2xl sm:text-3xl font-black text-[#220709] tracking-tight leading-snug">
              {isSignUp ? "Create Your Account" : "Welcome Back!"}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#5A6054] mt-1">
              {isSignUp ? "Sign up to start automating your creative pipeline" : "Sign in to continue"}
            </p>
          </div>

          {/* Star Divider */}
          <div className="flex items-center gap-3 my-4">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#590907]/20 to-[#590907]/30" />
            <span className="text-[#590907] text-xs select-none">✦</span>
            <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#590907]/20 to-[#590907]/30" />
          </div>

          {/* Error / Success Feedback */}
          {error && (
            <div className="mb-3.5 p-3 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center gap-2.5 text-xs text-red-800 font-medium animate-fadeIn">
              <AlertCircle size={15} className="text-red-700 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-3.5 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-800 font-medium animate-fadeIn">
              <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Form with strict autocomplete disabled */}
          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
            {/* Full Name Input (Sign Up Only) */}
            {isSignUp && (
              <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                <User size={16} className="text-[#5A6054] shrink-0" />
                <input
                  type="text"
                  name="fullname_prevent_autofill"
                  autoComplete="off"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  required
                  className="w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                />
              </div>
            )}

            {/* Email Address Input */}
            <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
              <Mail size={16} className="text-[#5A6054] shrink-0" />
              <input
                type="email"
                name="email_prevent_autofill"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Work email address"
                required
                className="w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
              />
            </div>

            {/* Password Input */}
            <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
              <Lock size={16} className="text-[#5A6054] shrink-0" />
              <input
                type={showPassword ? "text" : "password"}
                name="password_prevent_autofill"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignUp ? "Create Password (min. 6 chars)" : "Password"}
                required
                className="w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[#5A6054] hover:text-[#220709] transition-colors shrink-0 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {/* Confirm Password Input (Sign Up Only) */}
            {isSignUp && (
              <div className="bg-white/90 border border-[#590907]/15 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-[inset_0_1px_2px_rgba(89,9,7,0.05)] focus-within:border-[#590907]/50 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(89,9,7,0.08)] transition-all">
                <Lock size={16} className="text-[#5A6054] shrink-0" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="confirm_password_prevent_autofill"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm Password"
                  required
                  className="w-full bg-transparent outline-none text-xs sm:text-sm text-[#220709] placeholder:text-[#5A6054]/75"
                />
              </div>
            )}

            {/* CTA Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-3 py-3.5 px-6 rounded-full bg-gradient-to-r from-[#590907] via-[#480806] to-[#2e0504] hover:from-[#6e0c09] hover:to-[#3e0705] text-[#FAF4EB] font-bold text-xs sm:text-sm tracking-wide shadow-[0_8px_20px_rgba(89,9,7,0.3)] hover:shadow-[0_10px_26px_rgba(89,9,7,0.4)] hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
            >
              <span>{loading ? "Processing..." : isSignUp ? "Create Account" : "Sign In"}</span>
              <ArrowRight size={14} className="stroke-[2.5]" />
            </button>
          </form>

          {/* Forgot Password Link (Sign In Only) */}
          {!isSignUp && (
            <div className="text-center mt-3">
              <a
                href="mailto:contact@kalpanaaa.com?subject=DESIQO%20Password%20Reset"
                className="text-xs text-[#5A6054] hover:text-[#590907] font-medium transition-colors"
              >
                Forgot password?
              </a>
            </div>
          )}

          {/* Social Divider */}
          <div className="flex items-center gap-3 my-4">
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
              onClick={() => {
                setSuccess("Google sign-in initiated...");
                setTimeout(() => router.push("/"), 900);
              }}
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
              onClick={() => {
                setSuccess("GitHub sign-in initiated...");
                setTimeout(() => router.push("/"), 900);
              }}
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

            {/* Apple */}
            <button
              type="button"
              onClick={() => {
                setSuccess("Apple sign-in initiated...");
                setTimeout(() => router.push("/"), 900);
              }}
              className="w-11 h-11 rounded-full bg-white/90 hover:bg-white border border-[#590907]/15 flex items-center justify-center shadow-[0_2px_8px_rgba(89,9,7,0.06)] hover:shadow-[0_4px_12px_rgba(89,9,7,0.15)] hover:scale-105 transition-all text-[#220709] cursor-pointer"
              aria-label="Continue with Apple"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.62-.77 1.04-1.85.93-2.93-.9.04-1.98.6-2.63 1.37-.58.67-1.08 1.77-.95 2.82 1 .08 2.02-.49 2.65-1.26" />
              </svg>
            </button>
          </div>

          {/* Bottom Mode Switcher */}
          <p className="text-center text-xs text-[#5A6054] mt-5">
            {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              type="button"
              onClick={() => switchMode(!isSignUp)}
              className="font-bold text-[#590907] hover:underline transition-all cursor-pointer inline-block"
            >
              {isSignUp ? "Sign in" : "Sign up"}
            </button>
          </p>
        </div>
      </div>

      {/* Subtle Bottom Spacer */}
      <div className="py-2" />
    </main>
  );
}
