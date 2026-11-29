import React, { useState } from 'react';
import { 
  Building2, 
  LogIn, 
  ShieldCheck, 
  KeyRound, 
  DoorOpen, 
  FileText, 
  CheckCircle2, 
  Sparkles,
  Info,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface LandingPageProps {
  onSecretVerificationTrigger?: (mode: 'admin' | 'admin-tenant') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onSecretVerificationTrigger }) => {
  const { signInWithGoogle, loading } = useAuth();
  const [showDomainInfo, setShowDomainInfo] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState<string | null>(null);
  const [secretInput, setSecretInput] = useState('');
  const [showSecretBar, setShowSecretBar] = useState(false);

  // Exact domains to add to Firebase Console Authorized Domains
  const devDomain = 'ais-dev-zbcev6qkq7obolhmzo7jf3-229838325895.europe-west1.run.app';
  const preDomain = 'ais-pre-zbcev6qkq7obolhmzo7jf3-229838325895.europe-west1.run.app';

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedDomain(text);
    setTimeout(() => setCopiedDomain(null), 2000);
  };

  const handleSecretSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = secretInput.trim().toLowerCase();
    if (clean === '/admin-verification' || clean === 'admin-verification') {
      onSecretVerificationTrigger?.('admin');
    } else if (clean === '/admin-tenant-verification' || clean === 'admin-tenant-verification') {
      onSecretVerificationTrigger?.('admin-tenant');
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between bg-neutral-950 text-neutral-100 px-3.5 py-4 sm:p-6 lg:p-8 font-sans relative overflow-y-auto overflow-x-hidden">
      {/* Subtle lime ambient light glows */}
      <div className="absolute -top-32 -left-32 w-72 sm:w-96 h-72 sm:h-96 bg-lime-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-72 sm:w-96 h-72 sm:h-96 bg-lime-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Bar */}
      <header className="flex items-center justify-between z-10 max-w-5xl w-full mx-auto pb-3 sm:pb-4 gap-2 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-lime-400 text-neutral-950 flex items-center justify-center font-bold shadow-lg shadow-lime-400/20 shrink-0">
            <Building2 className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-sm sm:text-lg font-black tracking-tight text-white block leading-tight">
              Bilo Properties
            </span>
            <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase text-lime-400 block">
              Commune &amp; Flat Management
            </span>
          </div>
        </div>

        <button
          onClick={() => setShowDomainInfo(!showDomainInfo)}
          className="text-xs text-neutral-400 hover:text-lime-400 flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-lg bg-neutral-900/80 border border-neutral-800 transition-colors shrink-0"
          title="Firebase Authorized Domains Info"
        >
          <Info className="w-3.5 h-3.5 text-lime-400 shrink-0" />
          <span className="hidden sm:inline">Firebase Domain Setup</span>
          <span className="inline sm:hidden text-[11px]">Domains</span>
        </button>
      </header>

      {/* Main Center Card */}
      <main className="flex-1 flex items-center justify-center my-3 sm:my-6 z-10 max-w-4xl w-full mx-auto">
        <div className="w-full bg-neutral-900/90 backdrop-blur-xl border border-neutral-800 rounded-2xl sm:rounded-3xl p-4 sm:p-8 lg:p-10 shadow-2xl flex flex-col justify-between relative">
          
          {/* Top Tag */}
          <div className="flex items-center justify-between gap-2 mb-3.5 sm:mb-6">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 rounded-full bg-lime-400/10 border border-lime-400/30 text-lime-400 text-[11px] sm:text-xs font-semibold tracking-wide">
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Property &amp; Resident Portal</span>
            </div>

            <button
              onClick={() => setShowSecretBar(!showSecretBar)}
              className="text-[11px] text-neutral-500 hover:text-lime-400 transition-colors underline-offset-2 hover:underline cursor-pointer"
            >
              {showSecretBar ? 'Hide secret' : 'Secret access'}
            </button>
          </div>

          {/* Secret URL Activator Input */}
          {showSecretBar && (
            <form onSubmit={handleSecretSubmit} className="mb-4 sm:mb-6 p-2.5 sm:p-3 bg-neutral-950/90 border border-lime-500/40 rounded-xl flex items-center gap-2">
              <span className="text-xs text-lime-400 font-mono select-none">/</span>
              <input
                type="text"
                value={secretInput ?? ''}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="admin-verification or admin-tenant-verification"
                className="flex-1 min-w-0 bg-transparent border-none text-xs text-white placeholder-neutral-500 focus:outline-none font-mono"
              />
              <button
                type="submit"
                className="px-3 py-1 bg-lime-400 text-neutral-950 font-bold text-xs rounded-lg hover:bg-lime-300 transition-colors shrink-0"
              >
                Go
              </button>
            </form>
          )}

          {/* Title & Greeting */}
          <div className="space-y-2 sm:space-y-3 mb-4 sm:mb-7">
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight">
              Hi, welcome to <span className="text-lime-400">Bilo Properties</span>
            </h1>
            <p className="text-xs sm:text-sm lg:text-base text-neutral-300 leading-relaxed max-w-2xl">
              A bespoke property management system for managing our communes, flats, and residents. Generate physical key tags with precision room codes, track communal and room key inventory, manage shared facilities, and access signed lease agreements.
            </p>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 mb-5 sm:mb-7">
            <div className="bg-neutral-950/60 border border-neutral-800/80 rounded-xl sm:rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center gap-2 mb-1 sm:mb-2">
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-lime-400/10 text-lime-400 flex items-center justify-center shrink-0">
                  <DoorOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <h2 className="text-xs sm:text-sm font-bold text-white">For Residents &amp; Tenants</h2>
              </div>
              <p className="text-[11px] sm:text-xs text-neutral-400 leading-relaxed">
                Log in to view your room status, check physical key tag codes, inspect your garage bay assignment, and digitally sign your lease agreement.
              </p>
            </div>

            <div className="bg-neutral-950/60 border border-neutral-800/80 rounded-xl sm:rounded-2xl p-3.5 sm:p-4">
              <div className="flex items-center gap-2 mb-1 sm:mb-2">
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-lime-400/10 text-lime-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <h2 className="text-xs sm:text-sm font-bold text-white">For Property Owners</h2>
              </div>
              <p className="text-[11px] sm:text-xs text-neutral-400 leading-relaxed">
                Manage communal key inventory quantities, assign communal keys to room tags, generate lease contracts, and track occupancy across all locations.
              </p>
            </div>
          </div>

          {/* Bottom Authentication Button */}
          <div className="pt-3.5 sm:pt-4 border-t border-neutral-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
            <div className="text-[11px] sm:text-xs text-neutral-400 text-center sm:text-left">
              <span>Secure authentication via </span>
              <span className="text-white font-medium">Google Firebase Auth</span>
            </div>

            <button
              id="landing-google-login-btn"
              onClick={() => signInWithGoogle()}
              disabled={loading}
              className="w-full sm:w-auto px-6 sm:px-8 py-3 sm:py-4 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold text-xs sm:text-sm rounded-xl sm:rounded-2xl transition-all shadow-lg shadow-lime-400/25 flex items-center justify-center gap-2.5 active:scale-98 disabled:opacity-50 cursor-pointer"
            >
              <LogIn className="w-4 h-4 sm:w-5 sm:h-5 text-neutral-950 stroke-[2.5] shrink-0" />
              <span>{loading ? 'Connecting with Google...' : 'Log in with my Google account'}</span>
            </button>
          </div>
        </div>
      </main>

      {/* Authorized Domains Helper Modal / Overlay */}
      {showDomainInfo && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2 text-lime-400 font-bold text-sm">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Firebase Authorized Domains</span>
              </div>
              <button
                onClick={() => setShowDomainInfo(false)}
                className="text-neutral-400 hover:text-white text-xs px-2 py-1 rounded"
              >
                Close
              </button>
            </div>

            <p className="text-xs text-neutral-300 leading-relaxed">
              To allow Google Sign-In popups to authenticate properly from this application, ensure these domains are added in your <strong className="text-white">Firebase Console &gt; Authentication &gt; Settings &gt; Authorized domains</strong>:
            </p>

            <div className="space-y-2">
              <div className="bg-neutral-950 p-2.5 rounded-xl border border-neutral-800 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] sm:text-[11px] text-lime-400 truncate select-all">{devDomain}</span>
                <button
                  onClick={() => copyToClipboard(devDomain)}
                  className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-xs rounded text-neutral-200 flex items-center gap-1 shrink-0"
                >
                  {copiedDomain === devDomain ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedDomain === devDomain ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="bg-neutral-950 p-2.5 rounded-xl border border-neutral-800 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] sm:text-[11px] text-lime-400 truncate select-all">{preDomain}</span>
                <button
                  onClick={() => copyToClipboard(preDomain)}
                  className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-xs rounded text-neutral-200 flex items-center gap-1 shrink-0"
                >
                  {copiedDomain === preDomain ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedDomain === preDomain ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="text-[11px] text-neutral-500 pt-1">
              Note: If Google Auth is blocked in preview iframe before adding domains, you can also use the secret URL <code className="text-lime-400">/admin-verification</code> to set up administrative access.
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center text-[10px] sm:text-xs text-neutral-600 z-10 py-3 sm:py-4">
        Bilo Properties Management System &bull; Bakayise &amp; Wife &bull; All Rights Reserved
      </footer>
    </div>
  );
};
