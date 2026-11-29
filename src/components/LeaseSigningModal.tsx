import React, { useState } from 'react';
import { 
  X, 
  FileSignature, 
  ShieldCheck, 
  KeyRound, 
  DoorOpen, 
  Car, 
  Calendar, 
  Check, 
  AlertCircle,
  FileCheck,
  Building2,
  Printer
} from 'lucide-react';
import { LeaseAgreement } from '../types';

interface LeaseSigningModalProps {
  isOpen: boolean;
  onClose: () => void;
  lease: LeaseAgreement;
  onSign: (leaseId: string, signature: { name: string; idNumber?: string }) => Promise<void>;
  readOnly?: boolean;
}

export const LeaseSigningModal: React.FC<LeaseSigningModalProps> = ({
  isOpen,
  onClose,
  lease,
  onSign,
  readOnly = false,
}) => {
  if (!isOpen || !lease) return null;

  const [legalName, setLegalName] = useState(lease.tenantName || '');
  const [idNumber, setIdNumber] = useState(lease.tenantIdNumber || '');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [signing, setSigning] = useState(false);

  React.useEffect(() => {
    if (lease) {
      setLegalName(lease.tenantName ?? '');
      setIdNumber(lease.tenantIdNumber ?? '');
    }
  }, [lease]);

  const isSigned = lease.status === 'active';
  const snapshot = lease.snapshot;

  const handleSignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreedToTerms) {
      alert('Please check the acknowledgment box to confirm you agree to the tenancy terms.');
      return;
    }
    if (!legalName.trim()) {
      alert('Please provide your full legal name as your digital signature.');
      return;
    }

    setSigning(true);
    try {
      await onSign(lease.id, {
        name: legalName.trim(),
        idNumber: idNumber.trim() || undefined,
      });
      onClose();
    } catch (e) {
      console.error(e);
      alert('Failed to record digital signature. Please try again.');
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/85 backdrop-blur-md overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold ${
              isSigned ? 'bg-emerald-400 text-neutral-950' : 'bg-lime-400 text-neutral-950'
            }`}>
              {isSigned ? <FileCheck className="w-5 h-5 stroke-[2.5]" /> : <FileSignature className="w-5 h-5 stroke-[2.5]" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white leading-tight">
                  {isSigned ? 'Signed Residential Lease Agreement' : 'Review & Sign Tenancy Agreement'}
                </h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-neutral-800 text-lime-400 border border-neutral-700">
                  v{lease.version || '1.0.0'}
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                {isSigned ? 'Legally binding signed snapshot on record' : 'Digital review, key schedule acceptance & signature'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSigned && (
              <button
                type="button"
                onClick={() => window.print()}
                className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl"
                title="Print Lease"
              >
                <Printer className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Contract Body Scrollable */}
        <div className="p-6 space-y-6 overflow-y-auto text-xs text-neutral-300">
          
          {/* Status Alert Banner */}
          {isSigned ? (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-emerald-400 block">
                  Legally Signed &amp; Frozen Snapshot Active
                </span>
                <p className="text-neutral-300 mt-0.5 leading-relaxed">
                  Signed by <strong>{snapshot?.signedByName || lease.signatureName}</strong>
                  {snapshot?.signedByIdNumber && ` (ID: ${snapshot.signedByIdNumber})`} on{' '}
                  <strong>{snapshot?.signedDate || lease.signedDate}</strong>. Terms and key schedule are locked.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-amber-400 block">
                  Action Required: Review &amp; Digital Signature
                </span>
                <p className="text-neutral-300 mt-0.5 leading-relaxed">
                  Please review the monthly rental, term dates, and the assigned key tags. Once satisfied, check the agreement box and provide your legal signature below.
                </p>
              </div>
            </div>
          )}

          {/* Contract Overview Box */}
          <div className="bg-neutral-950 p-5 rounded-2xl border border-neutral-800 space-y-4">
            <div className="border-b border-neutral-800 pb-3 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-lime-400 tracking-wider uppercase block">
                  Republic of South Africa &bull; Standard Lease
                </span>
                <h3 className="text-base font-black text-white mt-0.5">
                  BILO PROPERTIES (PTY) LTD
                </h3>
                <p className="text-neutral-400 text-[11px] mt-0.5">
                  {lease.propertyName} &bull; {lease.propertyAddress}
                </p>
              </div>
              <span className="text-right font-mono text-[11px] text-neutral-400">
                Ref: {lease.id.slice(-8).toUpperCase()}
              </span>
            </div>

            {/* Grid of Parties & Terms */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                <span className="text-neutral-500 block text-[10px] font-bold uppercase">Landlord</span>
                <span className="font-bold text-white text-xs">Bilo Properties</span>
                <span className="text-neutral-400 block mt-0.5">Management &amp; Leasing</span>
              </div>

              <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                <span className="text-neutral-500 block text-[10px] font-bold uppercase">Resident / Tenant</span>
                <span className="font-bold text-white text-xs">{lease.tenantName}</span>
                <span className="text-neutral-400 block mt-0.5">{lease.tenantEmail}</span>
              </div>

              <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                <span className="text-neutral-500 block text-[10px] font-bold uppercase">Leased Unit / Room</span>
                <span className="font-mono font-bold text-lime-400 text-xs">{lease.unitTitle}</span>
                <span className="text-neutral-400 block mt-0.5">Classification: {lease.leaseType.toUpperCase()}</span>
              </div>

              <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                <span className="text-neutral-500 block text-[10px] font-bold uppercase">Rental &amp; Deposit</span>
                <span className="font-bold text-white text-xs">R{lease.monthlyRent.toLocaleString()} / month</span>
                <span className="text-neutral-400 block mt-0.5">Deposit: R{lease.deposit.toLocaleString()}</span>
              </div>

              <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800 sm:col-span-2 flex items-center justify-between">
                <div>
                  <span className="text-neutral-500 block text-[10px] font-bold uppercase">Tenancy Period</span>
                  <span className="font-semibold text-white">
                    {lease.startDate} &rarr; {lease.endDate}
                  </span>
                </div>
                {lease.garageCode && (
                  <div className="text-right">
                    <span className="text-neutral-500 block text-[10px] font-bold uppercase">Allocated Garage</span>
                    <span className="font-mono font-bold text-amber-400">{lease.garageCode}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Key Bundle Schedule */}
          <div className="bg-neutral-950 p-5 rounded-2xl border border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-lime-400" />
                <span>Schedule of Keys &amp; Physical Tags Issued</span>
              </h4>
              <span className="text-[10px] text-neutral-400 font-mono">
                {(lease.keysIncluded || []).length} key(s) in custody
              </span>
            </div>

            <p className="text-[11px] text-neutral-400">
              The tenant acknowledges receiving custody of the following official physical key tags and keys:
            </p>

            <div className="space-y-2">
              {(lease.keysIncluded || []).map((k, idx) => (
                <div
                  key={idx}
                  className="p-2.5 bg-neutral-900 rounded-xl border border-neutral-800 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-lime-400/10 text-lime-400 font-mono font-bold flex items-center justify-center text-[10px]">
                      #{idx + 1}
                    </span>
                    <div>
                      <span className="font-bold text-white block text-xs">{k.name}</span>
                      <span className="text-[10px] text-neutral-400 uppercase font-semibold">
                        Tag Category: {k.type.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <span className="font-mono text-xs font-bold text-lime-400 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800">
                    #{k.keyNumber}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Special Conditions if set by Admin */}
          {lease.specialConditions && (
            <div className="bg-neutral-950 p-5 rounded-2xl border border-neutral-800 space-y-1.5">
              <h4 className="font-bold text-white text-xs">Admin Special Conditions &amp; House Rules:</h4>
              <p className="text-[11px] text-neutral-300 italic p-3 bg-neutral-900 rounded-xl border border-neutral-850">
                &ldquo;{lease.specialConditions}&rdquo;
              </p>
            </div>
          )}

          {/* Admin Review Badge */}
          <div className="p-3 bg-neutral-950 rounded-xl border border-neutral-800 flex items-center justify-between text-[11px]">
            <span className="text-neutral-400">Admin Document Preparation:</span>
            <span className="text-lime-400 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Reviewed &amp; Approved by Property Administration</span>
            </span>
          </div>

          {/* Standard Tenancy Clauses */}
          <div className="bg-neutral-950 p-5 rounded-2xl border border-neutral-800 space-y-2 text-[11px] text-neutral-400 leading-relaxed">
            <h4 className="font-bold text-white text-xs mb-1">Standard Tenancy Covenants:</h4>
            <p>1. <strong>Payment:</strong> Rent is strictly payable on or before the 1st day of each calendar month into the designated Bilo Properties account.</p>
            <p>2. <strong>Key Tag Custody:</strong> The tenant accepts full custody of all listed keys. Duplication of commune keys without written permission is prohibited. Lost keys must be reported immediately and will incur replacement costs.</p>
            <p>3. <strong>Common Areas:</strong> Communal facilities (kitchen, bathrooms, living areas) must be maintained in a clean, hygienic state at all times.</p>
            <p>4. <strong>Noise &amp; Conduct:</strong> Quiet hours apply between 22:00 and 07:00 daily to respect all residents in the commune.</p>
          </div>

          {/* Revision History if applicable */}
          {lease.revisions && lease.revisions.length > 0 && (
            <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 space-y-2">
              <span className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider block">
                Contract Revision History ({lease.revisions.length})
              </span>
              <div className="space-y-1.5">
                {lease.revisions.map((rev, i) => (
                  <div key={i} className="p-2 bg-neutral-900 rounded-lg text-[11px] flex items-center justify-between text-neutral-400">
                    <div>
                      <span className="font-mono font-bold text-lime-400">v{rev.version}</span> &bull; {rev.changeReason}
                    </div>
                    <span className="text-[10px] text-neutral-500">
                      R{rev.monthlyRent} / mo
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Digital Signature Form / Certificate */}
          {!isSigned && !readOnly && (
            <form onSubmit={handleSignSubmit} className="p-5 bg-neutral-950 border-2 border-lime-500/30 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 text-lime-400 font-bold text-xs">
                <FileSignature className="w-4 h-4" />
                <span>Execute Digital Signature</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                    Full Legal Name (Signature) *
                  </label>
                  <input
                    type="text"
                    required
                    value={legalName ?? ''}
                    onChange={e => setLegalName(e.target.value)}
                    placeholder="Enter full legal name"
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-lime-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-neutral-300 mb-1">
                    SA ID or Passport Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={idNumber ?? ''}
                    onChange={e => setIdNumber(e.target.value)}
                    placeholder="e.g. 9801015024089"
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-lime-400"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer pt-1 select-none">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={e => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 rounded border-neutral-700 bg-neutral-900 text-lime-400 focus:ring-lime-400"
                />
                <span className="text-[11px] text-neutral-300 leading-snug">
                  I confirm that I have reviewed this lease agreement (v{lease.version}), accept custody of the key tags listed in the schedule, and agree to abide by all property terms.
                </span>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-neutral-800 text-neutral-300 hover:text-white rounded-xl text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={signing || !agreedToTerms}
                  className="px-5 py-2 bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-neutral-950 font-extrabold rounded-xl text-xs shadow-md shadow-lime-400/20 transition-all cursor-pointer"
                >
                  {signing ? 'Recording Signature...' : 'Sign Agreement Digitally'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer for signed view */}
        {isSigned && (
          <div className="px-6 py-3 border-t border-neutral-800 flex items-center justify-between bg-neutral-950/60 shrink-0">
            <span className="text-[11px] text-neutral-400">
              Verified digital certificate &bull; Bilo Properties
            </span>
            <button
              onClick={onClose}
              className="px-5 py-1.5 bg-neutral-800 text-white hover:bg-neutral-700 font-bold rounded-xl text-xs"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
