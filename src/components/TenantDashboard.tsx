import React, { useState } from 'react';
import { 
  Building2, 
  DoorOpen, 
  KeyRound, 
  Car, 
  FileText, 
  CheckCircle2, 
  Phone, 
  Mail, 
  ShieldCheck, 
  Calendar, 
  Sparkles, 
  AlertCircle,
  FileSignature,
  FileCheck,
  Tag,
  Clock
} from 'lucide-react';
import { Property, Room, GarageBay, LeaseAgreement, PropertyKey } from '../types';
import { useAuth } from '../context/AuthContext';
import { LeaseSigningModal } from './LeaseSigningModal';

interface TenantDashboardProps {
  properties: Property[];
  rooms: Room[];
  garages: GarageBay[];
  leases: LeaseAgreement[];
  propertyKeys?: PropertyKey[];
  onSignLease?: (leaseId: string, signature: { name: string; idNumber?: string }) => Promise<void>;
}

export const TenantDashboard: React.FC<TenantDashboardProps> = ({
  properties,
  rooms,
  garages,
  leases,
  propertyKeys = [],
  onSignLease,
}) => {
  const { currentUser } = useAuth();
  const [showSigningModal, setShowSigningModal] = useState(false);

  const tenantEmail = currentUser?.email?.toLowerCase();
  
  // Find real lease or room assigned to this user
  const tenantLease = leases.find(
    l => l.tenantEmail.toLowerCase() === tenantEmail || (currentUser?.id && l.tenantId === currentUser.id)
  );

  const assignedRoom = tenantLease 
    ? rooms.find(r => r.id === tenantLease.roomId) 
    : rooms.find(r => r.currentTenantEmail?.toLowerCase() === tenantEmail || (currentUser?.id && r.currentTenantId === currentUser.id));

  const assignedProperty = assignedRoom 
    ? properties.find(p => p.id === assignedRoom.propertyId)
    : null;

  const assignedGarage = tenantLease?.garageCode 
    ? garages.find(g => g.code === tenantLease.garageCode)
    : null;

  const isDraft = tenantLease && tenantLease.status === 'draft';
  const isPendingSignature = tenantLease && tenantLease.status === 'pending_signature';
  const isSigned = tenantLease && tenantLease.status === 'active';

  // Calculate bundled keys for this tenant
  const bundledCommunalKeys = propertyKeys.filter(k => 
    assignedRoom?.assignedKeyIds && assignedRoom.assignedKeyIds.includes(k.id)
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto p-4 sm:p-6">
      
      {/* Welcome Banner for Tenant */}
      <div className="bg-neutral-900 border border-neutral-800 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-lime-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-lime-400/15 border border-lime-400/30 text-lime-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Resident Portal • Bilo Properties</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Welcome, <span className="text-lime-400">{currentUser?.displayName || 'Resident'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-300 max-w-xl leading-relaxed">
            View your unit details, physical key tags, communal gate keys, and review or digitally sign your residential lease agreement.
          </p>
        </div>
      </div>

      {/* DRAFT UNDER ADMIN REVIEW BANNER */}
      {isDraft && (
        <div className="bg-neutral-900 border border-violet-500/30 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-violet-400/15 border border-violet-400/30 text-violet-400 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white">
                  Lease Agreement Under Admin Review
                </h2>
                <span className="text-[10px] font-mono font-bold bg-neutral-800 text-violet-300 px-2 py-0.5 rounded border border-neutral-700">
                  v{tenantLease.version || '1.0.0'}
                </span>
              </div>
              <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
                Management is preparing and reviewing the official tenancy contract for your unit ({tenantLease.roomCode || tenantLease.unitTitle}). Once finalized and officially published, you will be able to review and digitally sign the agreement here.
              </p>
            </div>
          </div>

          <div className="px-3.5 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-violet-300 text-xs font-bold shrink-0">
            Draft in Review
          </div>
        </div>
      )}

      {/* PENDING SIGNATURE ACTION BANNER */}
      {isPendingSignature && (
        <div className="bg-gradient-to-r from-amber-500/20 via-neutral-900 to-neutral-900 border-2 border-amber-500/50 rounded-3xl p-6 shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-400 flex items-center justify-center shrink-0">
              <FileSignature className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white">
                  Lease Agreement Ready for Review &amp; Signature
                </h2>
                <span className="text-[10px] font-mono font-bold bg-amber-400/20 text-amber-400 px-2 py-0.5 rounded border border-amber-400/30">
                  v{tenantLease.version || '1.0.0'}
                </span>
              </div>
              <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
                Management has issued your residential tenancy contract. Review the monthly rental (R{tenantLease.monthlyRent}), dates, and key schedule, then sign digitally.
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowSigningModal(true)}
            className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black rounded-xl text-xs shadow-lg shadow-amber-400/20 transition-all cursor-pointer shrink-0"
          >
            Review &amp; Sign Lease
          </button>
        </div>
      )}

      {/* ACTIVE LEASE CONFIRMATION BADGE */}
      {isSigned && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <FileCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <span className="font-bold text-white block">
                Lease Agreement Signed &amp; Active (v{tenantLease.version})
              </span>
              <span className="text-neutral-400 text-[11px]">
                Signed on {tenantLease.signedDate} &bull; Certified snapshot stored securely
              </span>
            </div>
          </div>

          <button
            onClick={() => setShowSigningModal(true)}
            className="px-3.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            View Signed Contract
          </button>
        </div>
      )}

      {/* If Tenant has no room assigned yet */}
      {!assignedRoom && !tenantLease ? (
        <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-8 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-neutral-800 border border-neutral-700 text-neutral-400 flex items-center justify-center mx-auto">
            <DoorOpen className="w-7 h-7 text-lime-400" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white">No Room Assigned Yet</h2>
            <p className="text-xs text-neutral-400 max-w-md mx-auto leading-relaxed">
              Your account is registered as a tenant. Provide your email <strong className="text-lime-400 font-mono">{currentUser?.email}</strong> to Bilo Properties management to assign your room and generate your lease agreement.
            </p>
          </div>
          <div className="pt-2">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-neutral-300">
              <Phone className="w-4 h-4 text-lime-400" />
              <span>Contact Management: <strong>+27 82 123 4567</strong></span>
            </div>
          </div>
        </div>
      ) : (
        /* Tenancy Details Overview */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Room & Key Tag Card */}
            <div className="bg-neutral-900 rounded-3xl p-6 border border-neutral-800 shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Assigned Room &amp; Key Tag
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                  isSigned 
                    ? 'bg-lime-400/20 text-lime-400 border-lime-400/40'
                    : 'bg-amber-400/20 text-amber-400 border-amber-400/40'
                }`}>
                  {isSigned ? 'ACTIVE TENANCY' : 'PENDING SIGNATURE'}
                </span>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-2xl sm:text-3xl font-black text-lime-400">
                    {assignedRoom?.roomNumber || tenantLease?.roomCode}
                  </span>
                  <span className="text-xs font-bold text-neutral-300 bg-neutral-800 px-2 py-0.5 rounded border border-neutral-700">
                    {assignedRoom?.type === 'bachelor' ? 'Bachelor Unit' : 'Standard Room'}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">
                  {assignedRoom?.name || 'Assigned Room'}
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {assignedProperty?.name} &bull; {assignedProperty?.address}
                </p>
              </div>

              {/* Physical Key Tag Identifier */}
              <div className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800 text-xs text-neutral-300 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Primary Door Tag:</span>
                  <span className="font-mono font-bold text-lime-400 text-sm">
                    {assignedRoom?.keyTagId || assignedRoom?.roomNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Classification:</span>
                  <span className="font-bold text-white capitalize">
                    {assignedProperty?.classification || 'Commune'}
                  </span>
                </div>
              </div>
            </div>

            {/* Monthly Rent & Garage Card */}
            <div className="bg-neutral-900 rounded-3xl p-6 border border-neutral-800 shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Rent &amp; Parking Bay
                </span>
                <KeyRound className="w-4 h-4 text-lime-400" />
              </div>

              <div>
                <span className="text-xs text-neutral-400 font-medium">Monthly Rental Rate</span>
                <div className="text-2xl sm:text-3xl font-black text-white mt-0.5">
                  R{(tenantLease?.monthlyRent || assignedRoom?.price || 0).toLocaleString()}
                  <span className="text-xs font-normal text-neutral-400"> / month</span>
                </div>
                <span className="text-[11px] text-neutral-500 block mt-0.5">
                  Payable on the 1st of each calendar month
                </span>
              </div>

              <div className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800 text-xs text-neutral-300 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400 flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-neutral-400" />
                    Allocated Garage:
                  </span>
                  <span className="font-mono font-bold text-lime-400">
                    {tenantLease?.garageCode || 'No Garage Bay'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Lease Reference:</span>
                  <span className="font-mono text-neutral-400">
                    {tenantLease?.id.slice(-8).toUpperCase() || 'Active'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Complete Key Tag Bundle in Resident Possession */}
          <div className="bg-neutral-900 rounded-3xl p-6 border border-neutral-800 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-lime-400" />
                <h3 className="text-sm font-bold text-white">
                  Physical Keys &amp; Tags Assigned to Your Custody
                </h3>
              </div>
              <span className="text-xs text-neutral-400 font-mono">
                {1 + bundledCommunalKeys.length + (tenantLease?.garageCode ? 1 : 0)} Total Keys
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {/* 1. Primary Door Key */}
              <div className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-1">
                <span className="text-[10px] uppercase font-bold text-lime-400 block">
                  Primary Unit Tag
                </span>
                <span className="font-mono font-bold text-white text-base">
                  {assignedRoom?.roomNumber || tenantLease?.roomCode}
                </span>
                <span className="text-[11px] text-neutral-400 block">
                  Room door cylinder key
                </span>
              </div>

              {/* 2. Communal Keys */}
              {bundledCommunalKeys.map(k => (
                <div key={k.id} className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-cyan-400 block">
                    {k.type.replace('_', ' ')}
                  </span>
                  <span className="font-mono font-bold text-white text-base">
                    #{k.keyNumber}
                  </span>
                  <span className="text-[11px] text-neutral-400 block truncate">
                    {k.name}
                  </span>
                </div>
              ))}

              {/* 3. Garage Key if assigned */}
              {tenantLease?.garageCode && (
                <div className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-amber-400 block">
                    Garage Bay Key
                  </span>
                  <span className="font-mono font-bold text-white text-base">
                    {tenantLease.garageCode}
                  </span>
                  <span className="text-[11px] text-neutral-400 block">
                    Vehicle parking access
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Property Amenities & Shared Areas */}
          {assignedProperty && (
            <div className="bg-neutral-900 rounded-3xl p-6 border border-neutral-800 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-lime-400" />
                <span>Property Amenities &amp; Shared Facilities</span>
              </h3>
              
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-neutral-300">
                <div className="p-3 bg-neutral-950 rounded-2xl border border-neutral-800">
                  <span className="font-bold block text-white mb-0.5">Shared Bathrooms</span>
                  <span className="text-neutral-400">{assignedProperty.sharedBathrooms} Bathrooms &bull; {assignedProperty.sharedToilets} Toilets</span>
                </div>
                <div className="p-3 bg-neutral-950 rounded-2xl border border-neutral-800">
                  <span className="font-bold block text-white mb-0.5">Communal Kitchen</span>
                  <span className="text-neutral-400">{assignedProperty.sharedKitchens} Fully Equipped Kitchen</span>
                </div>
                <div className="p-3 bg-neutral-950 rounded-2xl border border-neutral-800 col-span-2 sm:col-span-1">
                  <span className="font-bold block text-white mb-0.5">Management Contact</span>
                  <span className="text-neutral-400">Bakayise &amp; Co.</span>
                </div>
              </div>
            </div>
          )}

          {/* Contact Landlord Bar */}
          <div className="p-4 bg-neutral-900 border border-neutral-800 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-300">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-lime-400 shrink-0" />
              <span>For repairs or key duplicates, contact Landlord: <strong className="text-white">+27 82 123 4567</strong></span>
            </div>
            <div className="text-[11px] text-neutral-400">
              Email: <span className="text-lime-400">bakayise.developers@gmail.com</span>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Signing Modal */}
      {tenantLease && showSigningModal && (
        <LeaseSigningModal
          isOpen={showSigningModal}
          onClose={() => setShowSigningModal(false)}
          lease={tenantLease}
          onSign={async (leaseId, sig) => {
            if (onSignLease) {
              await onSignLease(leaseId, sig);
            }
          }}
          readOnly={isSigned}
        />
      )}
    </div>
  );
};
