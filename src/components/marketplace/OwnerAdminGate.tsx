import { useEffect, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  checkAdminSessionApi,
  fetchAdminPasscodeStatusApi,
  loginAdminPasscodeApi,
  setupAdminPasscodeApi,
} from '../../lib/marketplaceApi';
import { isAuthorizedAdminEmail } from '../../types/marketplace';
import type { UserAccount } from '../../types/studio';
import { AscentLogo } from './AscentLogo';

interface OwnerAdminGateProps {
  account: UserAccount | null;
  onLogin: (
    email: string,
    password: string,
    remember: boolean,
  ) => Promise<{ ok: boolean; error?: string; account?: UserAccount }>;
  onGoogleSignIn: (opts?: { loginHint?: string }) => Promise<{ ok: boolean; error?: string; account?: UserAccount }>;
  onSignOut: () => Promise<void>;
  onVerified: (verifiedEmail: string, meta?: { authMethod?: 'passcode' | 'firebase'; displayName?: string }) => void;
  onToast: (msg: string) => void;
}

export function OwnerAdminGate({
  account,
  onLogin,
  onGoogleSignIn,
  onSignOut,
  onVerified,
  onToast,
}: OwnerAdminGateProps) {
  const [authTab, setAuthTab] = useState<'passcode' | 'google'>('passcode');
  const [passcodeStatus, setPasscodeStatus] = useState<'loading' | 'configured' | 'unconfigured'>('loading');
  const [passcodeSource, setPasscodeSource] = useState<'env' | 'setup' | 'none'>('none');

  const [ownerName, setOwnerName] = useState(account?.displayName ?? '');
  const [email, setEmail] = useState(
    account && isAuthorizedAdminEmail(account.email) ? account.email : '',
  );
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [firebasePassword, setFirebasePassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const isUnauthorizedDomainError = Boolean(
    error && /not authorized for Google Sign-In|unauthorized-domain/i.test(error),
  );

  const isEmailAuthorized = Boolean(account && isAuthorizedAdminEmail(account.email));
  const isUnverifiedOwner = Boolean(
    isEmailAuthorized && account && !account.isLocalFallback && !account.emailVerified,
  );
  const isWrongAccount = Boolean(account && !isEmailAuthorized);

  useEffect(() => {
    let cancelled = false;
    void fetchAdminPasscodeStatusApi()
      .then((res) => {
        if (cancelled) return;
        setPasscodeSource(res.source);
        setPasscodeStatus(res.configured ? 'configured' : 'unconfigured');
      })
      .catch(() => {
        if (cancelled) return;
        setPasscodeStatus('unconfigured');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const verifyWithBackend = async (meta?: { authMethod?: 'passcode' | 'firebase'; displayName?: string }) => {
    setError(null);
    const check = await checkAdminSessionApi();
    if (check.ok && check.owner?.email) {
      onToast(`Welcome back, ${meta?.displayName || ownerName.trim() || account?.displayName || 'Owner'}.`);
      onVerified(check.owner.email, meta);
      return true;
    }
    setError(check.error || 'Backend could not verify your owner session.');
    return false;
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    const displayName = ownerName.trim() || 'Store Owner';

    if (!normalizedEmail.includes('@')) {
      setError('Enter your registered owner email address.');
      return;
    }
    if (!isAuthorizedAdminEmail(normalizedEmail)) {
      setError('This email is not registered as the ASCENT SHOP store owner.');
      return;
    }

    if (passcodeStatus === 'unconfigured') {
      if (passcode.length < 8) {
        setError('Choose an Owner Panel passcode with at least 8 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
      setBusy(true);
      try {
        const res = await setupAdminPasscodeApi({
          name: displayName,
          email: normalizedEmail,
          passcode,
          confirmPasscode,
        });
        if (!res.ok || !res.owner) {
          setError(res.error || 'Unable to set up Owner Panel passcode.');
          return;
        }
        setPasscodeStatus('configured');
        setPasscode('');
        setConfirmPasscode('');
        await verifyWithBackend({ authMethod: 'passcode', displayName: res.owner.displayName });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!passcode) {
      setError('Enter your Owner Panel passcode.');
      return;
    }

    setBusy(true);
    try {
      const res = await loginAdminPasscodeApi({
        name: displayName,
        email: normalizedEmail,
        passcode,
      });
      if (!res.ok || !res.owner) {
        setError(res.error || 'Incorrect Owner Panel passcode.');
        return;
      }
      setPasscode('');
      await verifyWithBackend({ authMethod: 'passcode', displayName: res.owner.displayName });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.includes('@')) {
      setError('Enter your registered owner email address.');
      return;
    }
    if (!isAuthorizedAdminEmail(normalizedEmail)) {
      setError('This email is not registered as the ASCENT SHOP store owner.');
      return;
    }
    if (firebasePassword.length < 6) {
      setError('Enter your Firebase account password (minimum 6 characters).');
      return;
    }

    setBusy(true);
    try {
      const res = await onLogin(normalizedEmail, firebasePassword, true);
      if (!res.ok) {
        setError(res.error || 'Sign-in failed. Use Owner Passcode or Google Sign-In.');
        return;
      }
      if (res.account?.isLocalFallback || !auth.currentUser) {
        setError(
          'Local-only password fallback cannot unlock the backend Admin Panel. Use the Owner Passcode tab or verified Google Sign-In.',
        );
        return;
      }
      await auth.currentUser.reload().catch(() => {});
      if (!auth.currentUser.emailVerified) {
        setNotice(
          'Signed in! Verify your email below, or switch to the Owner Passcode tab.',
        );
        return;
      }
      await verifyWithBackend({ authMethod: 'firebase', displayName: res.account?.displayName });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const hint = email.trim().toLowerCase() || undefined;
      const res = await onGoogleSignIn({ loginHint: hint });
      if (!res.ok) {
        setError(res.error || 'Google sign-in failed.');
        return;
      }
      const signedEmail = res.account?.email || auth.currentUser?.email || '';
      if (!isAuthorizedAdminEmail(signedEmail)) {
        setError(
          `Signed in as ${signedEmail}, which is not the authorized ASCENT SHOP owner account.`,
        );
        return;
      }
      if (auth.currentUser) {
        await auth.currentUser.getIdToken(true).catch(() => {});
      }
      await verifyWithBackend({ authMethod: 'firebase', displayName: res.account?.displayName });
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) {
      setError('Please sign in first to resend your verification email.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setNotice(`Verification link sent to ${auth.currentUser.email}. Check your inbox and spam folder.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification email right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) {
      setError('No active Firebase session found. Please sign in below.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await auth.currentUser.reload();
      if (!auth.currentUser.emailVerified) {
        setNotice('Email is still not verified yet. Open the link from your inbox, then click Refresh again.');
        return;
      }
      await auth.currentUser.getIdToken(true);
      await verifyWithBackend({ authMethod: 'firebase', displayName: account?.displayName });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh verification status.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-[#233266] bg-[#080F2B] p-6 text-white shadow-2xl sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2A55] pb-5">
        <AscentLogo sizeClass="h-16" />
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#93C5FD]">
          <Shield className="h-4 w-4" />
          Owner Admin Panel Only
        </span>
      </div>

      <h1 className="mt-5 text-[24px] font-bold tracking-tight text-white">
        Unlock Owner Admin Panel
      </h1>
      <p className="mt-1.5 text-[13px] leading-relaxed text-[#94A3B8]">
        This private passcode is only for the ASCENT SHOP Owner Admin Panel — separate from customer sign-in. Passcodes are hashed securely on the server and never stored in app code.
      </p>

      {/* Verified owner shortcut when already signed in with Google/Firebase */}
      {isEmailAuthorized && account && !account.isLocalFallback && account.emailVerified && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/35 p-4 text-[12.5px]">
          <span className="text-emerald-100">
            Verified owner session active for <strong className="text-white">{account.email}</strong>.
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void verifyWithBackend({ authMethod: 'firebase', displayName: account.displayName })}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 text-[12px] font-bold text-white hover:bg-[#15803D] disabled:opacity-60"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Enter Admin Panel
          </button>
        </div>
      )}

      {isWrongAccount && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#233266] bg-[#10193F] p-3.5 text-[12.5px]">
          <span className="text-[#CBD5E1]">
            Storefront signed in as <strong className="text-white">{account?.email}</strong>. You can still unlock the Owner Panel below with your Owner Passcode.
          </span>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#334685] px-2.5 text-[11.5px] font-semibold text-white hover:bg-[#182559]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      )}

      {/* Auth Method Switcher */}
      <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0D163A] p-1">
        <button
          type="button"
          data-testid="owner-tab-passcode"
          onClick={() => {
            setAuthTab('passcode');
            setError(null);
            setNotice(null);
          }}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-bold transition ${
            authTab === 'passcode'
              ? 'bg-[#2563EB] text-white shadow'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
          Owner Passcode
        </button>
        <button
          type="button"
          data-testid="owner-tab-google"
          onClick={() => {
            setAuthTab('google');
            setError(null);
            setNotice(null);
          }}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-bold transition ${
            authTab === 'google'
              ? 'bg-[#2563EB] text-white shadow'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          <Shield className="h-3.5 w-3.5" />
          Google / Firebase
        </button>
      </div>

      {error && (
        <div className="mt-4 space-y-2.5 rounded-xl border border-red-500/40 bg-red-950/60 p-3.5 text-[12.5px] text-red-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
          {isUnauthorizedDomainError && currentHost && (
            <div className="rounded-lg border border-red-400/25 bg-[#080F2B]/80 p-3 text-[12px] text-[#E2E8F0]">
              <p className="font-semibold text-white">Copy this domain and add it in Firebase Console → Authentication → Settings → Authorized domains:</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded bg-[#111B45] px-2 py-1 font-mono text-[11.5px] text-[#93C5FD] break-all">
                  {currentHost}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(currentHost);
                    setCopiedHost(true);
                    window.setTimeout(() => setCopiedHost(false), 2000);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#2563EB] px-2.5 text-[11px] font-bold text-white hover:bg-[#1D4ED8]"
                >
                  <Copy className="h-3 w-3" />
                  {copiedHost ? 'Copied!' : 'Copy Domain'}
                </button>
                <a
                  href="https://console.firebase.google.com/project/tidal-ember-hxq1s/authentication/settings"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#3B82F6]/50 px-2.5 text-[11px] font-semibold text-[#93C5FD] hover:bg-[#182761]"
                >
                  Open Firebase Settings
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {notice && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-950/60 p-3.5 text-[12.5px] text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {authTab === 'passcode' ? (
        passcodeStatus === 'loading' ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-[#94A3B8]">
            <Loader2 className="h-4 w-4 animate-spin text-[#60A5FA]" />
            Checking Owner Panel setup…
          </div>
        ) : (
          <form onSubmit={handlePasscodeSubmit} className="mt-5 space-y-3.5">
            {passcodeStatus === 'unconfigured' ? (
              <div className="rounded-xl border border-[#2563EB]/40 bg-[#101C4A] p-3.5 text-[12.5px] text-[#CBD5E1]">
                <strong className="text-white">First-Time Owner Panel Setup:</strong> Choose your own private Admin Panel passcode below (minimum 8 characters). It is saved securely as a server hash and setup locks immediately afterward.
              </div>
            ) : (
              <div className="rounded-xl border border-[#1E2A55] bg-[#0D163A] p-3 text-[12px] text-[#94A3B8]">
                {passcodeSource === 'env'
                  ? 'Protected by your server OWNER_ADMIN_PASSCODE secret.'
                  : 'Enter your registered owner email and private Owner Panel passcode.'}
              </div>
            )}

            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                Registered Owner Name
              </label>
              <input
                type="text"
                autoComplete="name"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Fouad"
                className="h-11 w-full rounded-xl border border-[#233266] bg-[#0F183D] px-3.5 text-[13.5px] text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                Registered Owner Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered owner email"
                className="h-11 w-full rounded-xl border border-[#233266] bg-[#0F183D] px-3.5 text-[13.5px] text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                {passcodeStatus === 'unconfigured' ? 'Create Owner Panel Passcode' : 'Owner Panel Passcode'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  data-testid="owner-passcode-input"
                  autoComplete={passcodeStatus === 'unconfigured' ? 'new-password' : 'current-password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder={passcodeStatus === 'unconfigured' ? 'At least 8 characters' : 'Enter your Owner Panel passcode'}
                  className="h-11 w-full rounded-xl border border-[#233266] bg-[#0F183D] pr-11 pl-3.5 text-[13.5px] text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                  className="absolute top-3 right-3 text-[#94A3B8] hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {passcodeStatus === 'unconfigured' && (
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#CBD5E1]">
                  Confirm Owner Panel Passcode
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  data-testid="owner-passcode-confirm-input"
                  autoComplete="new-password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter your passcode"
                  className="h-11 w-full rounded-xl border border-[#233266] bg-[#0F183D] px-3.5 text-[13.5px] text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              data-testid="owner-passcode-submit-btn"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-[14px] font-bold text-white shadow-lg shadow-[#2563EB]/25 transition hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              <span>
                {passcodeStatus === 'unconfigured'
                  ? 'Save Passcode & Open Admin Panel'
                  : 'Unlock Admin Panel'}
              </span>
            </button>
          </form>
        )
      ) : (
        <div className="mt-5 space-y-4">
          {isUnverifiedOwner && (
            <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-950/35 p-4">
              <div className="flex items-center gap-2 text-[14px] font-bold text-amber-200">
                <MailCheck className="h-5 w-5" />
                Email Verification Required
              </div>
              <p className="text-[12.5px] text-amber-100/90">
                You are signed in as <strong>{account?.email}</strong>, but your email has not been verified yet. Verify your inbox link, use Google Sign-In, or switch to the Owner Passcode tab.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRefreshVerification()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#16A34A] px-4 text-[12.5px] font-semibold text-white hover:bg-[#15803D] disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
                  I&rsquo;ve Verified — Enter Panel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResendVerification()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-amber-400/50 bg-transparent px-4 text-[12.5px] font-semibold text-amber-100 hover:bg-amber-900/40"
                >
                  Resend Verification Email
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            data-testid="owner-google-signin-btn"
            onClick={() => void handleGoogleLogin()}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-white text-[13.5px] font-bold text-[#0F172A] shadow-lg transition hover:bg-slate-100 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
            ) : (
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
            )}
            <span>Sign in with Google Account</span>
          </button>

          <div className="flex items-center gap-3 text-[11.5px] text-[#64748B]">
            <div className="h-px flex-1 bg-[#1E2A55]" />
            <span>OR FIREBASE EMAIL &amp; PASSWORD</span>
            <div className="h-px flex-1 bg-[#1E2A55]" />
          </div>

          <form onSubmit={handlePasswordLogin} className="space-y-3">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Registered owner email"
              className="h-11 w-full rounded-xl border border-[#233266] bg-[#0F183D] px-3.5 text-[13.5px] text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
            />
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={firebasePassword}
                onChange={(e) => setFirebasePassword(e.target.value)}
                placeholder="Firebase account password"
                className="h-11 w-full rounded-xl border border-[#233266] bg-[#0F183D] pr-11 pl-3.5 text-[13.5px] text-white placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-3 right-3 text-[#94A3B8] hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#2F4180] bg-[#121D4A] text-[13.5px] font-bold text-white transition hover:border-[#60A5FA] hover:bg-[#182761] disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Sign In with Firebase</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
