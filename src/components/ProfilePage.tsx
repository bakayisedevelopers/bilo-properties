import React, { useState } from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  ShieldCheck, 
  UserCheck, 
  Calendar, 
  LogOut, 
  Save, 
  Sparkles, 
  CheckCircle2, 
  KeyRound,
  Building2,
  Copy,
  Check,
  ArrowLeft
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ProfilePageProps {
  onBackToDashboard: () => void;
  onSecretVerificationTrigger?: (mode: 'admin' | 'admin-tenant') => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  onBackToDashboard,
  onSecretVerificationTrigger,
}) => {
  const { 
    currentUser, 
    roles, 
    isAdmin, 
    isTenant, 
    hasBothRoles, 
    activeDashboard, 
    setActiveDashboard, 
    signOut,
    updateUserProfile 
  } = useAuth();

  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  React.useEffect(() => {
    if (currentUser) {
      setDisplayName(currentUser.displayName ?? '');
      setPhone(currentUser.phone ?? '');
    }
  }, [currentUser]);

  const getInitials = (name?: string, email?: string) => {
    if (name) {
      const parts = name.trim().split(' ');
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      return parts[0].slice(0, 2).toUpperCase();
    }
    if (email) return email.slice(0, 2).toUpperCase();
    return 'BP';
  };

  const initials = getInitials(currentUser?.displayName, currentUser?.email);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const copyUrl = (path: string) => {
    const full = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(full);
    setCopiedText(path);
    setTimeout(() => setCopiedText(null), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <button
          onClick={onBackToDashboard}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 text-xs font-semibold transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>

        <div className="text-right">
          <span className="text-xs font-bold text-lime-400 uppercase tracking-wider block">Account Settings</span>
          <span className="text-xs text-neutral-400">Manage your identity and permissions</span>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-lime-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-5">
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-2xl object-cover border-2 border-lime-400 shadow-lg shadow-lime-400/20"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-lime-400/10 border-2 border-lime-400/40 text-lime-400 font-black text-2xl flex items-center justify-center shadow-lg shadow-lime-400/10">
                {initials}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  {currentUser?.displayName || 'User Profile'}
                </h1>

                {/* Role Badges */}
                {roles.map(r => (
                  <span
                    key={r}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-lime-400/15 border border-lime-400/40 text-lime-400 uppercase tracking-wide"
                  >
                    {r === 'admin' ? <ShieldCheck className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    <span>{r}</span>
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-neutral-500" />
                  <span>{currentUser?.email || 'No email'}</span>
                </span>
                {currentUser?.phone && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-neutral-500" />
                    <span>{currentUser.phone}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => signOut()}
            className="px-4 py-2.5 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-rose-400 hover:text-rose-300 border border-neutral-800 text-xs font-bold transition-all flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Profile Edit Form */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 shadow-xl">
        <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
          <User className="w-4 h-4 text-lime-400" />
          <span>Edit Details</span>
        </h2>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1.5">
                Full Display Name
              </label>
              <input
                type="text"
                value={displayName ?? ''}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400/30 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-400 mb-1.5">
                Phone Number (WhatsApp / Calls)
              </label>
              <input
                type="text"
                value={phone ?? ''}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+27 82 123 4567"
                className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400/30 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-400 mb-1.5">
              Google Account Email (Fixed)
            </label>
            <input
              type="text"
              disabled
              value={currentUser?.email ?? ''}
              className="w-full px-3.5 py-2.5 bg-neutral-950/60 border border-neutral-800/80 rounded-xl text-sm text-neutral-500 cursor-not-allowed"
            />
          </div>

          <div className="pt-2 flex items-center justify-between">
            {savedSuccess ? (
              <div className="flex items-center gap-2 text-xs text-lime-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Profile updated successfully!</span>
              </div>
            ) : <span />}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-bold text-xs rounded-xl shadow-md shadow-lime-400/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Role Management & Secret URL Activators */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
        <div className="flex items-center gap-2 text-white font-bold text-base">
          <ShieldCheck className="w-4 h-4 text-lime-400" />
          <span>Role Elevation & Secret URLs</span>
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          As requested, users who log in default to <strong>tenant</strong> status. To elevate your account to administrative management (for managing properties, units, and leases), you can use the secret URLs below or click to activate immediately:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {/* Admin Verification Card */}
          <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-lime-400 font-mono">/admin-verification</span>
              <button
                onClick={() => copyUrl('/admin-verification')}
                className="text-[11px] text-neutral-400 hover:text-white flex items-center gap-1 px-2 py-0.5 bg-neutral-900 rounded"
              >
                {copiedText === '/admin-verification' ? <Check className="w-3 h-3 text-lime-400" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </button>
            </div>
            <p className="text-[11px] text-neutral-400 leading-normal">
              Makes the logged-in user an <strong>Admin only</strong>.
            </p>
            <button
              onClick={() => onSecretVerificationTrigger?.('admin')}
              className="w-full py-2 bg-neutral-900 hover:bg-neutral-800 text-white border border-neutral-750 rounded-xl text-xs font-semibold transition-colors"
            >
              Activate Admin Role Now
            </button>
          </div>

          {/* Admin-Tenant Verification Card */}
          <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-lime-400 font-mono">/admin-tenant-verification</span>
              <button
                onClick={() => copyUrl('/admin-tenant-verification')}
                className="text-[11px] text-neutral-400 hover:text-white flex items-center gap-1 px-2 py-0.5 bg-neutral-900 rounded"
              >
                {copiedText === '/admin-tenant-verification' ? <Check className="w-3 h-3 text-lime-400" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </button>
            </div>
            <p className="text-[11px] text-neutral-400 leading-normal">
              Grants <strong>both Admin & Tenant</strong> roles, enabling view switching.
            </p>
            <button
              onClick={() => onSecretVerificationTrigger?.('admin-tenant')}
              className="w-full py-2 bg-lime-400/10 hover:bg-lime-400/20 text-lime-400 border border-lime-400/30 rounded-xl text-xs font-semibold transition-colors"
            >
              Activate Both Roles Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
