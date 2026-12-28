"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff,
  LoaderCircle, LockKeyhole, Mail, ShieldCheck,
} from "lucide-react";
import { gooeyToast } from "goey-toast";
import { api, type AuthResponse } from "../lib/api-client";
import { VERSION_UPDATES } from "../lib/version-updates";
import VersionUpdatesModal from "../components/VersionUpdatesModal";
import "./admin-login.css";

const rememberedEmailKey = "page_admin_email";
const currentVersion = VERSION_UPDATES.find((update) => update.isLatest)?.version;

type SignInErrors = {
  email?: string;
  password?: string;
  form?: string;
};

function signInError(error: unknown) {
  if (error instanceof Error && "status" in error) {
    if (error.status === 400 || error.status === 401) return "Check your email and password and try again.";
    if (error.status === 403) return error.message;
    if (error.status === 429) return "Too many sign-in attempts. Please try again later.";
    return "PAGE couldn’t sign you in. Please try again later.";
  }
  return "We couldn’t connect to PAGE. Check your connection and try again.";
}

export default function AdminLogin() {
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const rememberRef = useRef<HTMLInputElement>(null);
  const versionButtonRef = useRef<HTMLButtonElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<SignInErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVersionModalOpen, setIsVersionModalOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    localStorage.removeItem("page_user_token");
    localStorage.removeItem("page_user_payload");

    const savedEmail = localStorage.getItem(rememberedEmailKey);
    if (savedEmail && emailRef.current && rememberRef.current) {
      if (!emailRef.current.value) emailRef.current.value = savedEmail;
      rememberRef.current.checked = emailRef.current.value === savedEmail;
    }
  }, []);

  useEffect(() => {
    if (!isVersionModalOpen) return;
    const trigger = versionButtonRef.current;
    document.querySelector<HTMLButtonElement>('.al-page [role="dialog"] button')?.focus();
    return () => trigger?.focus();
  }, [isVersionModalOpen]);

  function clearError(field: "email" | "password") {
    if (errors[field] || errors.form) {
      setErrors({ ...errors, [field]: undefined, form: undefined });
    }
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const emailField = emailRef.current;
    const passwordField = passwordRef.current;
    if (isSubmitting || !emailField || !passwordField) return;

    const email = emailField.value.trim();
    const password = passwordField.value;
    const validation: SignInErrors = {};
    if (!email) validation.email = "Enter your admin email.";
    else if (emailField.validity.typeMismatch) validation.email = "Enter a valid email address.";
    if (!password) validation.password = "Enter your password.";

    setErrors(validation);
    if (validation.email || validation.password) {
      (validation.email ? emailField : passwordField).focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await api.post<AuthResponse>("/login", { email, password });

      if (data.user.role !== "admin") {
        setErrors({ form: "This account doesn’t have admin access. Sign in with an admin account." });
        setIsSubmitting(false);
        return;
      }

      localStorage.setItem("page_user_token", data.token);
      localStorage.setItem("page_user_payload", JSON.stringify(data.user));
      if (rememberRef.current?.checked) localStorage.setItem(rememberedEmailKey, email);
      else localStorage.removeItem(rememberedEmailKey);

      gooeyToast.success("Login successful!");
      router.push("/admin-dashboard");
    } catch (error) {
      setErrors({ form: signInError(error) });
      setIsSubmitting(false);
    }
  }

  return (
    <main className="al-page">
      <header className="al-left" inert={isVersionModalOpen}>
        <Link href="/" className="al-back-btn">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Home
        </Link>

        <div className="al-brand">
          <Image
            src="/PAGE-favicon.png"
            alt=""
            width={200}
            height={200}
            className="al-logo"
            loading="eager"
          />
          <p className="al-org-name">PAGE</p>
          <p className="al-org-full">
            Philippine Association for<br />Graduate Education
          </p>
          <p className="al-portal">Admin Portal</p>
        </div>
      </header>

      <div className="al-right" inert={isVersionModalOpen}>
        <section className="al-card" aria-labelledby="admin-title">
          <h1 id="admin-title" className="al-card-title">Admin Access</h1>
          <p className="al-card-sub">Sign in to manage the PAGE system</p>

          <form method="post" onSubmit={handleSignIn} noValidate>
            <div className="al-field">
              <label htmlFor="adminEmail">Admin email</label>
              <div className="al-input-wrap">
                <Mail size={18} className="al-input-icon" aria-hidden="true" />
                <input
                  ref={emailRef}
                  type="email"
                  id="adminEmail"
                  name="email"
                  className="al-input"
                  placeholder="admin@domain.edu.ph"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  readOnly={isSubmitting}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  onChange={() => clearError("email")}
                />
              </div>
              {errors.email && <p className="al-error" id="email-error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />{errors.email}
              </p>}
            </div>

            <div className="al-field">
              <label htmlFor="adminPassword">Password</label>
              <div className="al-input-wrap">
                <LockKeyhole size={18} className="al-input-icon" aria-hidden="true" />
                <input
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  id="adminPassword"
                  name="password"
                  className="al-input al-input--pw"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  readOnly={isSubmitting}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  onChange={() => clearError("password")}
                />
                <button
                  type="button"
                  className="al-eye-btn"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-controls="adminPassword"
                  disabled={isSubmitting}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {errors.password && <p className="al-error" id="password-error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />{errors.password}
              </p>}
            </div>

            <label className="al-remember">
              <input
                ref={rememberRef}
                type="checkbox"
                disabled={isSubmitting}
                onChange={(event) => {
                  if (!event.target.checked) localStorage.removeItem(rememberedEmailKey);
                }}
              />
              Remember my email
            </label>

            {errors.form && <p className="al-error al-form-error" role="alert">
              <CircleAlert size={18} aria-hidden="true" />{errors.form}
            </p>}

            <button type="submit" className="al-btn" disabled={isSubmitting} aria-live="polite">
              {isSubmitting ? (
                <>
                  <LoaderCircle size={18} className="al-spinner" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </section>

        <footer className="al-footer-meta">
          <p className="al-security-note">
            <ShieldCheck size={17} aria-hidden="true" />
            Secure access. Trusted by PAGE administrators.
          </p>
          <button
            ref={versionButtonRef}
            type="button"
            className="al-version-btn"
            aria-haspopup="dialog"
            onClick={() => setIsVersionModalOpen(true)}
          >
            Version Updates{currentVersion && ` (${currentVersion})`}
          </button>
        </footer>
      </div>

      <VersionUpdatesModal
        isOpen={isVersionModalOpen}
        onClose={() => setIsVersionModalOpen(false)}
      />
    </main>
  );
}
