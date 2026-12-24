import { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Eye, EyeOff, Loader2, ShieldCheck, X } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { COUNTRIES, DEFAULT_STORE_COUNTRY } from '../../lib/i18n';
import type { CountryCode } from '../../types/marketplace';
import type { Gender } from '../../types/studio';
import { AscentLogo } from './AscentLogo';
import { MARKETPLACE_MEDIA } from './marketplaceMedia';

interface WelcomeAuthScreenProps {
  defaultCountry?: CountryCode;
  onClose?: () => void;
  onContinueGuest: () => void;
  onLogin: (email: string, password: string, remember: boolean) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (params: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    password: string;
    country: CountryCode;
    dateOfBirth: string;
    gender: Gender;
  }) => Promise<{ ok: boolean; notice?: string; error?: string }>;
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string }>;
  onOpenAdmin?: () => void;
}

export function WelcomeAuthScreen({
  defaultCountry = DEFAULT_STORE_COUNTRY,
  onClose,
  onContinueGuest,
  onLogin,
  onRegister,
  onGoogleSignIn,
  onOpenAdmin,
}: WelcomeAuthScreenProps) {
  const [mode, setMode] = useState<'welcome' | 'login' | 'register' | 'forgot'>('welcome');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [country, setCountry] = useState<CountryCode>(defaultCountry);
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Forgot password
  const [resetEmail, setResetEmail] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!loginIdentifier.trim() || loginPassword.length < 6) {
      setError('Enter your email and password (minimum 6 characters).');
      return;
    }
    setLoading(true);
    try {
      const res = await onLogin(loginIdentifier.trim(), loginPassword, rememberMe);
      if (!res.ok) setError(res.error || 'Sign-in failed.');
      else onContinueGuest();
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!firstName.trim() || !lastName.trim() || !username.trim()) {
      setError('Please enter your first name, last name, and username.');
      return;
    }
    if (!regEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please agree to the Terms of Service and Privacy Policy.');
      return;
    }
    setLoading(true);
    try {
      const res = await onRegister({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: username.trim().replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        country,
        dateOfBirth: dob,
        gender,
      });
      if (!res.ok) setError(res.error || 'Registration failed.');
      else {
        setNotice(res.notice || 'Account created! Please check your email to verify.');
        setTimeout(() => onContinueGuest(), 900);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!resetEmail.includes('@')) {
      setError('Enter the email address registered to your account.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail.trim().toLowerCase());
      setNotice('If an account exists for that email, a password reset link has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#060A1F]/80 p-3 backdrop-blur-md">
      <div className="ascent-sheet-in relative grid w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl md:grid-cols-2 dark:bg-[#0B1130] dark:text-white">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication"
            className="absolute top-3.5 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0] dark:bg-white/10 dark:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Promotional Brand Column */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[#070C24] p-8 text-white md:flex">
          <img
            src={MARKETPLACE_MEDIA.hero}
            alt="Ascent Shop editorial showcase"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060A1F] via-[#060A1F]/70 to-[#060A1F]/55" />
          <div className="relative">
            <AscentLogo />
          </div>
          <div className="relative space-y-3">
            <h2 className="text-[28px] font-extrabold leading-tight">
              Your global style destination, powered by 3D customization.
            </h2>
            <p className="text-[13.5px] text-[#CBD5E1]">
              Sign in for synced carts, multi-collection wishlists, verified order tracking, and Ascent Rewards.
            </p>
            <div className="inline-flex items-center gap-2 text-[12px] text-[#93C5FD]">
              <ShieldCheck className="h-4 w-4" />
              <span>Firebase Authentication · No plaintext passwords stored</span>
            </div>
          </div>
        </div>

        {/* Interactive Form Column */}
        <div className="p-6 sm:p-8 max-h-[88vh] overflow-y-auto">
          <div className="mb-5 md:hidden">
            <AscentLogo lightText={false} />
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
              {notice}
            </div>
          )}

          {mode === 'welcome' && (
            <div className="space-y-4">
              <h1 className="text-[24px] font-extrabold text-[#0F172A] dark:text-white">
                Welcome to Ascent Shop
              </h1>
              <p className="text-[13.5px] text-[#64748B] dark:text-[#A7B0D6]">
                Wear your style across curated global departments and our live 3D clothing customization studio.
              </p>
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => { setError(null); setMode('login'); }}
                  className="h-11 w-full rounded-xl bg-[#2563EB] text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
                >
                  Login to Your Account
                </button>
                <button
                  type="button"
                  onClick={() => { setError(null); setMode('register'); }}
                  className="h-11 w-full rounded-xl border border-[#2563EB] text-[14px] font-bold text-[#2563EB] hover:bg-[#EFF6FF] dark:border-[#60A5FA] dark:text-[#60A5FA] dark:hover:bg-[#121A44]"
                >
                  Create Account
                </button>
                <button
                  type="button"
                  data-testid="welcome-google-signin-btn"
                  onClick={async () => {
                    setLoading(true);
                    setError(null);
                    const res = await onGoogleSignIn();
                    setLoading(false);
                    if (res.ok) onContinueGuest();
                    else setError(res.error || 'Google sign-in failed.');
                  }}
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[13.5px] font-bold text-[#0F172A] shadow-sm transition hover:bg-[#F8FAFC] disabled:opacity-60 dark:border-[#2F4180] dark:bg-white dark:text-[#0F172A]"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true">
                      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                    </svg>
                  )}
                  <span>Continue with Google</span>
                </button>
                <button
                  type="button"
                  onClick={onContinueGuest}
                  className="h-10 w-full text-[13px] font-semibold text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"
                >
                  Continue as Guest
                </button>
                {onOpenAdmin && (
                  <button
                    type="button"
                    data-testid="welcome-owner-admin-btn"
                    onClick={onOpenAdmin}
                    className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-50 text-[12px] font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Store Owner? Open Admin Sign-In</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <h1 className="text-[22px] font-extrabold">Sign In</h1>
              <div>
                <label className="text-[12px] font-semibold text-[#475569] dark:text-[#A7B0D6]">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-[#475569] dark:text-[#A7B0D6]">
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white pl-3 pr-10 text-[13.5px] dark:border-[#232E66] dark:bg-[#121A44]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 text-[#64748B]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-[12.5px]">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="accent-[#2563EB]"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => { setResetEmail(loginIdentifier); setError(null); setMode('forgot'); }}
                  className="font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
                >
                  Forgot password?
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-[14px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setLoading(true);
                  const res = await onGoogleSignIn();
                  setLoading(false);
                  if (res.ok) onContinueGuest();
                  else setError(res.error || 'Google sign-in failed.');
                }}
                className="h-10 w-full rounded-xl border border-[#CBD5E1] text-[13px] font-semibold hover:bg-[#F8FAFC] dark:border-[#232E66] dark:hover:bg-[#121A44]"
              >
                Sign in with Google
              </button>
              <p className="pt-1 text-center text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                New to Ascent Shop?{' '}
                <button type="button" onClick={() => setMode('register')} className="font-semibold text-[#2563EB] hover:underline">
                  Create Account
                </button>
              </p>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <h1 className="text-[22px] font-extrabold">Create Account</h1>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="Email address"
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Password (6+ chars)"
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value as CountryCode)}
                  aria-label="Country"
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  aria-label="Date of birth"
                  className="h-10 rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-[13px] dark:border-[#232E66] dark:bg-[#121A44]"
                />
              </div>
              <div className="flex gap-2">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`h-9 flex-1 rounded-lg border text-[12px] font-semibold capitalize ${
                      gender === g
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:bg-[#121A44] dark:text-[#60A5FA]'
                        : 'border-[#CBD5E1] dark:border-[#232E66]'
                    }`}
                  >
                    {g} fit preference
                  </button>
                ))}
              </div>
              <label className="flex items-start gap-2 text-[12px] text-[#475569] dark:text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 accent-[#2563EB]"
                />
                <span>I agree to the Ascent Shop Terms of Service and Privacy Policy. A verification email will be sent.</span>
              </label>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-[14px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Create Account</span>
              </button>
              <p className="text-center text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                Already have an account?{' '}
                <button type="button" onClick={() => setMode('login')} className="font-semibold text-[#2563EB] hover:underline">
                  Sign In
                </button>
              </p>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <h1 className="text-[22px] font-extrabold">Reset Password</h1>
              <p className="text-[13px] text-[#64748B] dark:text-[#A7B0D6]">
                We&rsquo;ll send a secure account recovery link via Firebase Authentication.
              </p>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-[13.5px] dark:border-[#232E66] dark:bg-[#121A44]"
              />
              <button
                type="submit"
                disabled={loading}
                className="h-11 w-full rounded-xl bg-[#2563EB] text-[14px] font-bold text-white hover:bg-[#1D4ED8]"
              >
                Send Recovery Link
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-[13px] font-semibold text-[#2563EB] hover:underline"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
