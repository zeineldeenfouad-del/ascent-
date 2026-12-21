import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { trackOrderByNumberApi } from '../lib/backendApi';
import { validatePhoneNumber } from '../lib/firebase';
import {
  APP_OWNER_EMAIL,
  type EmailMessage,
  type Gender,
  type OrderRecord,
  type OrderStatus,
  type OwnerMessage,
  type UserAccount,
} from '../types/studio';

export type AccountTab = 'inbox' | 'orders' | 'owner' | 'profile' | 'track' | 'messages';

interface AccountModalProps {
  open: boolean;
  initialMode?: 'register' | 'login';
  initialTab?: AccountTab;
  prefillEmail?: string;
  account: UserAccount | null;
  preferredGender: Gender;
  inbox: EmailMessage[];
  orders: OrderRecord[];
  allCustomerOrders: OrderRecord[];
  ownerMessages: OwnerMessage[];
  onClose: () => void;
  onCreateAccount: (params: {
    displayName: string;
    email: string;
    password: string;
    gender: Gender;
    phone?: string;
    phoneVerified?: boolean;
  }) => Promise<{ ok: boolean; notice?: string; error?: string }>;
  onSignIn: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string }>;
  onUpdateGender: (gender: Gender) => void;
  onUpdatePhone: (phone: string, phoneVerified: boolean) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onRefreshOwnerOrders: () => Promise<void>;
  onSendOwnerMessage: (params: {
    senderName: string;
    senderEmail: string;
    message: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRefreshOwnerMessages: () => Promise<void>;
  onSignOut: () => void;
}

export function AccountModal({
  open,
  initialMode = 'register',
  initialTab = 'orders',
  prefillEmail = '',
  account,
  preferredGender,
  inbox,
  orders,
  allCustomerOrders,
  ownerMessages,
  onClose,
  onCreateAccount,
  onSignIn,
  onGoogleSignIn,
  onUpdateGender,
  onUpdatePhone,
  onUpdateOrderStatus,
  onRefreshOwnerOrders,
  onSendOwnerMessage,
  onRefreshOwnerMessages,
  onSignOut,
}: AccountModalProps) {
  const [authTab, setAuthTab] = useState<'register' | 'login'>(initialMode);
  const [accountTab, setAccountTab] = useState<AccountTab>(initialTab);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const gender: Gender = preferredGender;
  void onUpdateGender;

  const [phoneInput, setPhoneInput] = useState(account?.phone || '');
  const [phoneStatusMsg, setPhoneStatusMsg] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(Boolean(account?.phoneVerified));

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [trackQuery, setTrackQuery] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);

  const [contactName, setContactName] = useState(account?.displayName || '');
  const [contactEmail, setContactEmail] = useState(account?.email || prefillEmail || '');
  const [contactBody, setContactBody] = useState('');
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSent, setContactSent] = useState<string | null>(null);

  const isAppOwner = account?.email.toLowerCase() === APP_OWNER_EMAIL;

  const handleTrackOrderLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackQuery.trim().toUpperCase();
    if (!cleaned) {
      setTrackError('Enter your order number (e.g. ASC-123456).');
      return;
    }
    setTrackBusy(true);
    setTrackError(null);
    try {
      const remote = await trackOrderByNumberApi(cleaned);
      const localMatch =
        remote ??
        orders.find((o) => o.orderNumber.toUpperCase() === cleaned) ??
        allCustomerOrders.find((o) => o.orderNumber.toUpperCase() === cleaned) ??
        null;
      if (!localMatch) {
        setTrackedOrder(null);
        setTrackError(`No order found matching "${cleaned}".`);
      } else {
        setTrackedOrder(localMatch);
      }
    } catch {
      setTrackError('Unable to reach order tracker right now.');
    } finally {
      setTrackBusy(false);
    }
  };

  const handleSendAtelierMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const sName = (account?.displayName || contactName).trim();
    const sEmail = (account?.email || contactEmail).trim().toLowerCase();
    const sMsg = contactBody.trim();
    if (!sName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sEmail) || sMsg.length < 3) {
      setContactError('Enter your name, a valid email, and a short message.');
      setContactSent(null);
      return;
    }
    setContactBusy(true);
    setContactError(null);
    setContactSent(null);
    const res = await onSendOwnerMessage({
      senderName: sName,
      senderEmail: sEmail,
      message: sMsg,
    });
    setContactBusy(false);
    if (!res.ok) {
      setContactError(res.error || 'Could not send message right now.');
      return;
    }
    setContactBody('');
    setContactSent('Message delivered to Ascent Shop Atelier.');
  };

  useEffect(() => {
    if (open) {
      setAuthTab(initialMode);
      if (prefillEmail) setEmail(prefillEmail);
      if (account?.email.toLowerCase() === APP_OWNER_EMAIL && initialTab === 'owner') {
        setAccountTab('owner');
        void onRefreshOwnerOrders();
        void onRefreshOwnerMessages();
      } else {
        setAccountTab(initialTab);
      }
      setErrorMsg(null);
      setPhoneInput(account?.phone || '');
      setPhoneVerified(Boolean(account?.phoneVerified));
      setPhoneStatusMsg(null);
      setPhoneError(null);
      if (account?.displayName) setContactName(account.displayName);
      if (account?.email) setContactEmail(account.email);
      setContactError(null);
      setContactSent(null);
    }
  }, [open, initialMode, initialTab, prefillEmail, account?.displayName, account?.email, account?.phone, account?.phoneVerified, onRefreshOwnerOrders, onRefreshOwnerMessages]);

  if (!open) return null;

  const handleSaveProfilePhone = () => {
    setPhoneError(null);
    setPhoneStatusMsg(null);
    const check = validatePhoneNumber(phoneInput);
    if (!check.valid) {
      setPhoneVerified(false);
      setPhoneError(check.error || 'The phone number does not exist.');
      return;
    }
    setPhoneInput(check.formatted || check.normalized);
    setPhoneVerified(true);
    setPhoneStatusMsg(`Saved real phone: ${check.formatted || check.normalized}`);
    if (account) {
      onUpdatePhone(check.normalized, true);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    const cleanName = displayName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Re-enter both fields identically.');
      return;
    }
    let validatedPhone: string | undefined;
    let isRealPhone = false;
    if (phoneInput.trim()) {
      const check = validatePhoneNumber(phoneInput);
      if (!check.valid) {
        const msg = check.error || 'The phone number does not exist.';
        setPhoneError(msg);
        setErrorMsg(msg);
        return;
      }
      validatedPhone = check.normalized;
      isRealPhone = true;
    }

    setSubmitting(true);
    const res = await onCreateAccount({
      displayName: cleanName,
      email: cleanEmail,
      password,
      gender,
      phone: validatedPhone,
      phoneVerified: isRealPhone,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not create account.');
    } else {
      setNoticeMsg(res.notice || 'Account created and welcome email sent.');
      setAccountTab(cleanEmail === APP_OWNER_EMAIL ? 'owner' : 'inbox');
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const res = await onSignIn(cleanEmail, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Incorrect email or password.');
    } else {
      setPassword('');
      setNoticeMsg('Signed in successfully.');
      if (cleanEmail === APP_OWNER_EMAIL) {
        setAccountTab('owner');
        void onRefreshOwnerOrders();
      }
    }
  };

  const ownerRevenue = allCustomerOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#060A1F]/80 p-0 sm:p-4">
      <div className="w-full max-w-2xl bg-[#0B1130] text-[#F3F1FF] border-t sm:border border-[#232E66] rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[90vh]">
        <div className="px-4 sm:px-6 py-4 border-b border-[#232E66] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">
              {account
                ? isAppOwner
                  ? 'Ascent Shop · Owner Portal'
                  : 'Ascent Shop Account'
                : 'Create Account or Log In'}
            </h2>
            <p className="text-xs text-[#A7B0D6]">
              {account
                ? account.email
                : 'Create an account, sign in, or log in as store owner'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#A7B0D6] hover:text-[#F3F1FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!account ? (
            <div className="space-y-5 max-w-md mx-auto">
              <div className="flex p-1 bg-[#060A1F] border border-[#232E66] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  Log In
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 text-xs bg-red-950/60 border border-red-800/70 text-red-300 rounded-lg">
                  {errorMsg}
                </div>
              )}

              {authTab === 'register' ? (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#F3F1FF] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#F3F1FF] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <div className="space-y-2 p-3.5 bg-[#060A1F] border border-[#232E66] rounded-lg">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#F3F1FF]">
                        Real Phone Number (Optional)
                      </label>
                      {phoneVerified && (
                        <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Valid Number
                        </span>
                      )}
                    </div>

                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        setPhoneVerified(false);
                        setPhoneError(null);
                        setPhoneStatusMsg(null);
                      }}
                      onBlur={() => {
                        if (!phoneInput.trim()) return;
                        const check = validatePhoneNumber(phoneInput);
                        if (!check.valid) {
                          setPhoneVerified(false);
                          setPhoneError(check.error || 'The phone number does not exist.');
                        } else {
                          setPhoneVerified(true);
                          setPhoneError(null);
                          setPhoneInput(check.formatted || check.normalized);
                        }
                      }}
                      placeholder="+964 750 829 2450"
                      className="w-full px-3 py-2 text-sm bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />

                    {phoneError && (
                      <p className="text-xs text-red-400 font-medium">{phoneError}</p>
                    )}

                    {phoneStatusMsg && !phoneError && (
                      <p className="text-xs text-emerald-400">{phoneStatusMsg}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#F3F1FF] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A7B0D6] hover:text-[#F3F1FF] cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#F3F1FF] mb-1">
                      Confirm Password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 text-sm font-semibold bg-[#9333EA] text-white rounded-lg hover:bg-[#A855F7] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Creating Account...' : 'Create Account & Get Welcome Email'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#F3F1FF] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#F3F1FF] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Your exact password"
                        className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A7B0D6] hover:text-[#F3F1FF] cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 text-sm font-semibold bg-[#9333EA] text-white rounded-lg hover:bg-[#A855F7] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Verifying...' : 'Log In'}
                  </button>
                </form>
              )}

              <div className="pt-3 border-t border-[#232E66]">
                <button
                  type="button"
                  onClick={async () => {
                    setErrorMsg(null);
                    const res = await onGoogleSignIn();
                    if (!res.ok) setErrorMsg(res.error || 'Google sign-in failed.');
                  }}
                  className="w-full py-2.5 text-sm font-medium bg-[#060A1F] text-[#F3F1FF] border border-[#232E66] rounded-lg hover:border-[#A855F7] cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>

              {/* Guest Order Number Tracking Lookup */}
              <div className="p-4 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#C084FC] inline-flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5" />
                    Track Order by Number
                  </span>
                  <span className="text-[10px] font-mono-tabular text-[#A7B0D6]">
                    e.g. ASC-482190
                  </span>
                </div>
                <form onSubmit={handleTrackOrderLookup} className="flex gap-2">
                  <input
                    type="text"
                    value={trackQuery}
                    onChange={(e) => setTrackQuery(e.target.value.toUpperCase())}
                    placeholder="ASC-XXXXXX"
                    className="flex-1 px-3 py-2 text-xs font-mono-tabular bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                  />
                  <button
                    type="submit"
                    disabled={trackBusy}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    {trackBusy ? 'Checking...' : 'Track'}
                  </button>
                </form>
                {trackError && <p className="text-xs text-red-400">{trackError}</p>}
                {trackedOrder && (
                  <div className="p-3 rounded-lg bg-[#0B1130] border border-[#232E66] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-bold text-[#F3F1FF]">
                        {trackedOrder.orderNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300 text-[10px] font-semibold capitalize">
                        {trackedOrder.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A7B0D6]">{trackedOrder.itemsSummary}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#E2DDFF]">
                      <span>
                        {trackedOrder.customerName} · {trackedOrder.city}
                      </span>
                      <span className="font-mono-tabular font-bold text-[#C084FC]">
                        ${trackedOrder.totalAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              {/* Guest Contact Atelier Form */}
              <div className="p-4 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#C084FC] inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Contact Atelier
                  </span>
                  <span className="text-[10px] text-[#A7B0D6]">
                    Direct Studio Support
                  </span>
                </div>
                <form onSubmit={handleSendAtelierMessage} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Your name"
                      aria-label="Your name for atelier message"
                      className="px-3 py-2 text-xs bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Your email"
                      aria-label="Your email for atelier message"
                      className="px-3 py-2 text-xs bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={contactBody}
                    onChange={(e) => setContactBody(e.target.value)}
                    placeholder="Ask about custom sizing, team jerseys, or studio orders..."
                    aria-label="Atelier message text"
                    className="w-full px-3 py-2 text-xs bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7] resize-none"
                  />
                  {contactError && <p className="text-xs text-red-400">{contactError}</p>}
                  {contactSent && <p className="text-xs text-emerald-400">{contactSent}</p>}
                  <button
                    type="submit"
                    disabled={contactBusy}
                    className="w-full py-2 text-xs font-semibold bg-[#1B1740] hover:bg-[#9333EA] text-[#E2DDFF] hover:text-white border border-[#3B2E7E] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {contactBusy ? 'Sending...' : 'Send Message to Atelier'}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {noticeMsg && (
                <div className="p-3 text-xs bg-emerald-950/60 border border-emerald-700/70 text-emerald-200 rounded-lg flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>{noticeMsg}</span>
                </div>
              )}

              <div className="flex gap-1 p-1 bg-[#060A1F] border border-[#232E66] rounded-lg overflow-x-auto">
                {isAppOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountTab('owner');
                      void onRefreshOwnerOrders();
                      void onRefreshOwnerMessages();
                    }}
                    className={`flex-1 whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      accountTab === 'owner'
                        ? 'bg-[#C084FC] text-[#060A1F]'
                        : 'text-[#C084FC] hover:text-[#F3F1FF]'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    Owner ({allCustomerOrders.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAccountTab('orders')}
                  className={`flex-1 whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'orders'
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  Orders ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('inbox')}
                  className={`flex-1 whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'inbox'
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Inbox ({inbox.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountTab('messages');
                    void onRefreshOwnerMessages();
                  }}
                  className={`flex-1 whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'messages'
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Atelier ({ownerMessages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('track')}
                  className={`flex-1 whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'track'
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  Track
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('profile')}
                  className={`flex-1 whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'profile'
                      ? 'bg-[#9333EA] text-white'
                      : 'text-[#A7B0D6] hover:text-[#F3F1FF]'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Profile
                </button>
              </div>

              {accountTab === 'owner' && isAppOwner && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-[#060A1F] border border-[#232E66] rounded-lg p-3.5">
                      <span className="text-[11px] text-[#A7B0D6]">Total Orders</span>
                      <p className="font-mono-tabular text-xl font-bold text-[#F3F1FF] mt-0.5">
                        {allCustomerOrders.length}
                      </p>
                    </div>
                    <div className="bg-[#060A1F] border border-[#232E66] rounded-lg p-3.5">
                      <span className="text-[11px] text-[#A7B0D6]">Total Revenue</span>
                      <p className="font-mono-tabular text-xl font-bold text-[#C084FC] mt-0.5">
                        ${ownerRevenue.toFixed(2)}
                      </p>
                    </div>
                    <div className="bg-[#060A1F] border border-[#232E66] rounded-lg p-3.5">
                      <span className="text-[11px] text-[#A7B0D6]">Verified Phones</span>
                      <p className="font-mono-tabular text-xl font-bold text-emerald-400 mt-0.5">
                        {allCustomerOrders.filter((o) => o.phoneVerified).length}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#A7B0D6]">
                      Live orders placed across Ascent Shop ({APP_OWNER_EMAIL})
                    </p>
                    <button
                      type="button"
                      onClick={() => void onRefreshOwnerOrders()}
                      className="text-xs font-semibold text-[#C084FC] hover:underline cursor-pointer"
                    >
                      Refresh Orders
                    </button>
                  </div>

                  {allCustomerOrders.length === 0 ? (
                    <div className="bg-[#060A1F] border border-[#232E66] rounded-xl p-8 text-center text-sm text-[#A7B0D6]">
                      No customer orders yet. Whenever a shopper checks out in 3D Studio, their order, phone verification status, and items appear here.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {allCustomerOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="bg-[#060A1F] border border-[#232E66] rounded-xl p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono-tabular text-xs font-bold text-[#C084FC]">
                                {ord.orderNumber}
                              </span>
                              <span className="text-xs font-semibold text-[#F3F1FF]">
                                {ord.customerName}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <select
                                value={ord.status}
                                onChange={(e) =>
                                  void onUpdateOrderStatus(
                                    ord.id,
                                    e.target.value as OrderStatus,
                                  )
                                }
                                className="px-2 py-1 text-xs font-semibold bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded cursor-pointer"
                              >
                                <option value="confirmed">Confirmed</option>
                                <option value="in_production">In Production</option>
                                <option value="shipped">Shipped</option>
                              </select>
                              <span className="font-mono-tabular text-sm font-bold text-[#F3F1FF]">
                                ${ord.totalAmount.toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-[#A7B0D6] leading-relaxed">
                            {ord.itemsSummary}
                          </p>
                          {(ord.basePriceTotal !== undefined || (ord.customizations && ord.customizations.length > 0)) && (
                            <div className="p-2.5 rounded-lg bg-[#0B1130] border border-[#232E66] space-y-1 text-[11px]">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tabular text-[#A7B0D6]">
                                {ord.basePriceTotal !== undefined && (
                                  <span>Base: ${ord.basePriceTotal.toFixed(2)}</span>
                                )}
                                {ord.designsTotal !== undefined && (
                                  <span>Designs: ${ord.designsTotal.toFixed(2)}</span>
                                )}
                                {ord.namesTotal !== undefined && (
                                  <span>Names: ${ord.namesTotal.toFixed(2)}</span>
                                )}
                                {ord.promoCode && ord.discountAmount !== undefined && ord.discountAmount > 0 && (
                                  <span className="text-emerald-400">
                                    Promo {ord.promoCode}: -${ord.discountAmount.toFixed(2)}
                                  </span>
                                )}
                              </div>
                              {ord.customizations && ord.customizations.length > 0 && (
                                <div className="space-y-0.5 text-[#F3F1FF]">
                                  {ord.customizations.map((c, idx) => (
                                    <div key={`${ord.id}_c_${idx}`} className="flex items-center justify-between gap-2">
                                      <span className="truncate">
                                        {c.kind === 'custom_name' ? 'Name' : 'Design'}: {c.label} ({c.sizeTier.toUpperCase()} · {c.side} · x:{c.x}, y:{c.y})
                                      </span>
                                      <span className="font-mono-tabular text-[#C084FC] shrink-0">
                                        +${c.price.toFixed(2)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-[11px] font-medium text-[#C084FC]">
                            {ord.paymentMethod === 'credit_card'
                              ? `Paid via ${ord.cardBrand || 'Credit Card'} •••• ${ord.cardLast4 || '0000'}`
                              : 'Cash via WhatsApp (+964 750 829 2450)'}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#232E66] text-[11px] text-[#A7B0D6]">
                            <div>
                              <span className="block text-[#F3F1FF]">{ord.customerEmail}</span>
                              <span>
                                {ord.shippingAddress}, {ord.city}
                              </span>
                            </div>
                            <div className="sm:text-right">
                              <span className="inline-flex items-center gap-1 text-[#F3F1FF] font-mono-tabular">
                                <Phone className="w-3 h-3 text-[#C084FC]" />
                                {ord.phone}
                                {ord.phoneVerified && (
                                  <span className="text-emerald-400 font-sans font-semibold ml-1">
                                    · Verified ✓
                                  </span>
                                )}
                              </span>
                              <span className="block">
                                {new Date(ord.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#232E66] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#F3F1FF] inline-flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#C084FC]" />
                        Customer Inquiries ({ownerMessages.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => void onRefreshOwnerMessages()}
                        className="text-xs font-semibold text-[#C084FC] hover:underline cursor-pointer"
                      >
                        Refresh Messages
                      </button>
                    </div>
                    {ownerMessages.length === 0 ? (
                      <p className="text-xs text-[#A7B0D6] py-3">
                        No customer messages yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {ownerMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className="bg-[#060A1F] border border-[#232E66] rounded-lg p-3 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#F3F1FF]">
                                {msg.senderName} · <span className="text-[#C084FC]">{msg.senderEmail}</span>
                              </span>
                              <span className="text-[10px] font-mono-tabular text-[#A7B0D6]">
                                {new Date(msg.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-[#E2DDFF] leading-relaxed">{msg.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {accountTab === 'messages' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleSendAtelierMessage}
                    className="p-4 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-3"
                  >
                    <span className="block text-xs font-semibold text-[#C084FC]">
                      Message Ascent Shop Atelier
                    </span>
                    <textarea
                      rows={3}
                      value={contactBody}
                      onChange={(e) => setContactBody(e.target.value)}
                      placeholder="Ask about custom fabric dyes, jersey kit team orders, or delivery..."
                      aria-label="Atelier message text"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7] resize-none"
                    />
                    {contactError && <p className="text-xs text-red-400">{contactError}</p>}
                    {contactSent && <p className="text-xs text-emerald-400">{contactSent}</p>}
                    <button
                      type="submit"
                      disabled={contactBusy}
                      className="px-4 py-2 text-xs font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {contactBusy ? 'Sending...' : 'Send Message'}
                    </button>
                  </form>

                  <div className="space-y-2.5">
                    {ownerMessages.length === 0 ? (
                      <p className="text-sm text-[#A7B0D6] py-4 text-center">
                        No messages sent yet.
                      </p>
                    ) : (
                      ownerMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className="bg-[#060A1F] border border-[#232E66] rounded-lg p-3.5 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#C084FC]">
                              {msg.senderName}
                            </span>
                            <span className="text-[11px] font-mono-tabular text-[#A7B0D6]">
                              {new Date(msg.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-[#F3F1FF] leading-relaxed">{msg.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {accountTab === 'inbox' && (
                <div className="space-y-3">
                  {inbox.length === 0 ? (
                    <p className="text-sm text-[#A7B0D6] py-6 text-center">
                      No emails yet. Create an account or place an order to receive confirmation emails here.
                    </p>
                  ) : (
                    inbox.map((mail) => (
                      <div
                        key={mail.id}
                        className="bg-[#060A1F] border border-[#232E66] rounded-lg p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-[#F3F1FF]">{mail.subject}</h3>
                          <span className="text-[11px] font-mono-tabular text-[#A7B0D6] shrink-0">
                            {new Date(mail.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-[#A7B0D6]">To: {mail.toEmail}</p>
                        <pre className="text-xs text-[#F3F1FF] whitespace-pre-wrap font-sans leading-relaxed pt-1 border-t border-[#232E66]">
                          {mail.body}
                        </pre>
                      </div>
                    ))
                  )}
                </div>
              )}

              {accountTab === 'orders' && (
                <div className="space-y-3">
                  {orders.length === 0 ? (
                    <p className="text-sm text-[#A7B0D6] py-6 text-center">
                      No orders placed yet. Customize your cloth in 3D and checkout by Credit Card or Cash via WhatsApp.
                    </p>
                  ) : (
                    orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="bg-[#060A1F] border border-[#232E66] rounded-lg p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular text-xs font-bold text-[#F3F1FF]">
                            {ord.orderNumber}
                          </span>
                          <span className="text-xs font-semibold text-emerald-400 capitalize">
                            {ord.status.replace('_', ' ')} ·{' '}
                            {ord.paymentMethod === 'credit_card'
                              ? `${ord.cardBrand || 'Card'} •••• ${ord.cardLast4 || '0000'}`
                              : 'Cash · WhatsApp'}
                          </span>
                        </div>
                        <p className="text-xs text-[#A7B0D6]">{ord.itemsSummary}</p>
                        {(ord.basePriceTotal !== undefined || (ord.customizations && ord.customizations.length > 0)) && (
                          <div className="p-2 rounded-lg bg-[#0B1130] border border-[#232E66] space-y-1 text-[11px]">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tabular text-[#A7B0D6]">
                              {ord.basePriceTotal !== undefined && (
                                <span>Base: ${ord.basePriceTotal.toFixed(2)}</span>
                              )}
                              {ord.designsTotal !== undefined && (
                                <span>Designs: ${ord.designsTotal.toFixed(2)}</span>
                              )}
                              {ord.namesTotal !== undefined && (
                                <span>Names: ${ord.namesTotal.toFixed(2)}</span>
                              )}
                              {ord.promoCode && ord.discountAmount !== undefined && ord.discountAmount > 0 && (
                                <span className="text-emerald-400">
                                  Promo {ord.promoCode}: -${ord.discountAmount.toFixed(2)}
                                </span>
                              )}
                            </div>
                            {ord.customizations && ord.customizations.length > 0 && (
                              <div className="space-y-0.5 text-[#F3F1FF]">
                                {ord.customizations.map((c, idx) => (
                                  <div key={`${ord.id}_mc_${idx}`} className="flex items-center justify-between gap-2">
                                    <span className="truncate">
                                      {c.kind === 'custom_name' ? 'Name' : 'Design'}: {c.label} ({c.sizeTier.toUpperCase()} · {c.side})
                                    </span>
                                    <span className="font-mono-tabular text-[#C084FC] shrink-0">
                                      +${c.price.toFixed(2)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1 text-xs text-[#A7B0D6]">
                          <span>
                            {ord.shippingAddress}, {ord.city} · {ord.phone}
                            {ord.phoneVerified ? ' (Verified)' : ''}
                          </span>
                          <span className="font-mono-tabular font-bold text-[#F3F1FF]">
                            ${ord.totalAmount.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {accountTab === 'track' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleTrackOrderLookup}
                    className="p-4 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-3"
                  >
                    <label className="block text-xs font-semibold text-[#C084FC]">
                      Enter Order Number (e.g. ASC-482190)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={trackQuery}
                        onChange={(e) => setTrackQuery(e.target.value.toUpperCase())}
                        placeholder="ASC-XXXXXX"
                        className="flex-1 px-3.5 py-2.5 text-sm font-mono-tabular bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg focus:outline-none focus:border-[#A855F7]"
                      />
                      <button
                        type="submit"
                        disabled={trackBusy}
                        className="px-4 py-2.5 text-xs font-semibold bg-[#9333EA] hover:bg-[#A855F7] text-white rounded-lg cursor-pointer disabled:opacity-60"
                      >
                        {trackBusy ? 'Checking...' : 'Track Order'}
                      </button>
                    </div>
                    {trackError && <p className="text-xs text-red-400">{trackError}</p>}
                  </form>

                  {trackedOrder && (
                    <div className="p-4 rounded-xl bg-[#060A1F] border border-[#232E66] space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular text-sm font-bold text-[#C084FC]">
                          {trackedOrder.orderNumber}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-700/60 text-emerald-300 font-semibold capitalize">
                          {trackedOrder.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[#E2DDFF]">{trackedOrder.itemsSummary}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-[#232E66] text-[#A7B0D6]">
                        <span>
                          {trackedOrder.customerName} · {trackedOrder.city}
                        </span>
                        <span className="font-mono-tabular font-bold text-[#F3F1FF]">
                          ${trackedOrder.totalAmount.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {accountTab === 'profile' && (
                <div className="space-y-4">
                  <div className="bg-[#060A1F] border border-[#232E66] rounded-lg p-4 space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">Name</span>
                      <span className="font-semibold">{account.displayName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A7B0D6]">Email</span>
                      <span className="font-semibold">{account.email}</span>
                    </div>

                    <div className="pt-2 border-t border-[#232E66] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#A7B0D6]">Real Phone Number</span>
                        {phoneVerified ? (
                          <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Saved
                          </span>
                        ) : (
                          <span className="text-[#C084FC]">Not Added</span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => {
                            setPhoneInput(e.target.value);
                            setPhoneVerified(false);
                            setPhoneError(null);
                            setPhoneStatusMsg(null);
                          }}
                          placeholder="+964 750 829 2450"
                          className="flex-1 px-3 py-1.5 text-sm bg-[#0B1130] text-[#F3F1FF] border border-[#232E66] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={handleSaveProfilePhone}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#9333EA] text-white rounded-lg cursor-pointer hover:bg-[#A855F7]"
                        >
                          Save Phone
                        </button>
                      </div>
                      {phoneError && (
                        <p className="text-xs text-red-400 font-medium">{phoneError}</p>
                      )}
                      {phoneStatusMsg && !phoneError && (
                        <p className="text-xs text-emerald-400">{phoneStatusMsg}</p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full py-2.5 text-xs font-semibold text-red-400 bg-[#060A1F] border border-[#232E66] rounded-lg hover:border-red-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
