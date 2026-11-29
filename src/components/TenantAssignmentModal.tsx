import React, { useState, useEffect } from 'react';
import { 
  X, 
  UserCheck, 
  DoorOpen, 
  KeyRound, 
  Car, 
  FileText, 
  Calendar, 
  CheckCircle2, 
  FileSignature,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Building2,
  FileCheck,
  Eye,
  Lock,
  Sparkles,
  Users
} from 'lucide-react';
import { 
  Room, 
  Property, 
  GarageBay, 
  PropertyKey, 
  LeaseKeyItem, 
  LeaseStatus, 
  LeaseTemplate, 
  UserProfile 
} from '../types';

interface TenantAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: Room | null;
  property: Property | null;
  availableGarages: GarageBay[];
  propertyKeys?: PropertyKey[];
  templates?: LeaseTemplate[];
  registeredUsers?: UserProfile[];
  onConfirmAssignment: (
    tenant: { id: string; name: string; email: string; phone?: string; idNumber?: string },
    monthlyRent: number,
    garageId?: string,
    garageCode?: string,
    options?: {
      version?: string;
      deposit?: number;
      startDate?: string;
      endDate?: string;
      specialConditions?: string;
      keysIncluded?: LeaseKeyItem[];
      status?: LeaseStatus;
      reviewedByAdmin?: boolean;
      templateId?: string;
    }
  ) => Promise<void>;
  onSaveTenantUser?: (userData: { displayName: string; surname?: string; email: string; phone?: string; idNumber?: string }) => Promise<UserProfile>;
}

export const TenantAssignmentModal: React.FC<TenantAssignmentModalProps> = ({
  isOpen,
  onClose,
  room,
  property,
  availableGarages,
  propertyKeys = [],
  templates = [],
  registeredUsers = [],
  onConfirmAssignment,
  onSaveTenantUser,
}) => {
  if (!isOpen || !room) return null;

  const effectiveProperty: Property = property || {
    id: room.propertyId || 'prop-default',
    ownerId: 'default_admin',
    name: 'Main House Residence',
    address: 'Commune Residence',
    codePrefix: room.roomNumber?.split('-')[0] || 'BP',
    classification: 'commune',
    totalRooms: 1,
    standardRooms: 1,
    bachelorRooms: 0,
    sharedBathrooms: 1,
    sharedToilets: 1,
    sharedKitchens: 1,
    amenities: [],
    hasGarage: false,
    garageDoorsCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const today = new Date().toISOString().split('T')[0];

  // Active step: 'details' (configure) | 'document' (review unsigned contract)
  const [currentStep, setCurrentStep] = useState<'details' | 'document'>('details');

  // Filter templates matching this room type or universal
  const matchingTemplates = templates.filter(
    t => t.leaseType === room.type || t.leaseType === 'all'
  );
  const activeTemplates = matchingTemplates.length > 0 ? matchingTemplates : templates;

  // Selected Template
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    activeTemplates[0]?.id || ''
  );

  const activeTemplate = templates.find(t => t.id === selectedTemplateId) || activeTemplates[0];

  // Tenant mode: 'existing' | 'new'
  const [tenantMode, setTenantMode] = useState<'existing' | 'new'>(
    registeredUsers.length > 0 ? 'existing' : 'new'
  );
  const [selectedUserId, setSelectedUserId] = useState<string>('');

  // Tenant Inputs
  const [tenantName, setTenantName] = useState('');
  const [tenantSurname, setTenantSurname] = useState('');
  const [tenantEmail, setTenantEmail] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [tenantIdNumber, setTenantIdNumber] = useState('');

  // Dates
  const [startDate, setStartDate] = useState<string>(today);
  const [endDate, setEndDate] = useState<string>(() => {
    const d = new Date();
    const duration = activeTemplate?.durationMonths || 12;
    d.setMonth(d.getMonth() + duration);
    return d.toISOString().split('T')[0];
  });

  // Custom special conditions (prefilled from template)
  const [specialConditions, setSpecialConditions] = useState<string>('');
  const [selectedGarageId, setSelectedGarageId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Synchronize when template changes
  useEffect(() => {
    if (activeTemplate) {
      setSpecialConditions(activeTemplate.specialConditions || '');
      const d = new Date();
      const duration = activeTemplate.durationMonths || 12;
      d.setMonth(d.getMonth() + duration);
      setEndDate(d.toISOString().split('T')[0]);
    }
  }, [selectedTemplateId]);

  // When picking an existing user from dropdown
  const handleSelectExistingUser = (userId: string) => {
    setSelectedUserId(userId);
    const user = registeredUsers.find(u => u.id === userId);
    if (user) {
      setTenantName(user.displayName || '');
      setTenantSurname(user.surname || '');
      setTenantEmail(user.email || '');
      setTenantPhone(user.phone || '');
      setTenantIdNumber(user.idNumber || '');
    }
  };

  // Rent is locked and directly sourced from room document!
  const monthlyRent = Number(room.price) || 0;
  const depositMultiplier = activeTemplate?.depositMultiplier || 1;
  const deposit = monthlyRent * depositMultiplier;
  const contractVersion = activeTemplate?.version || '1.0.0';

  const unitTypeName = room.type === 'bachelor' 
    ? 'Bachelor Unit' 
    : 'Communal Room';

  const unitFullTitle = `${unitTypeName} ${room.roomNumber} (${room.name})`;

  // Assemble physical key tag schedule:
  // 1. Room-specific keys (both by roomId and in assignedKeyIds)
  // 2. Assigned communal keys
  // 3. Garage key if selected
  const selectedGarage = availableGarages.find(g => g.id === selectedGarageId);

  const roomSpecificKeys = propertyKeys.filter(
    k => (k.roomId === room.id) || (k.scope === 'room_specific' && room.assignedKeyIds?.includes(k.id))
  );

  const bundledCommunalKeys = propertyKeys.filter(
    k => k.scope !== 'room_specific' && room.assignedKeyIds && room.assignedKeyIds.includes(k.id)
  );

  const assembleKeys = (): LeaseKeyItem[] => {
    const keys: LeaseKeyItem[] = [];

    if (roomSpecificKeys.length > 0) {
      roomSpecificKeys.forEach(k => {
        keys.push({
          id: k.id,
          code: k.code || k.keyNumber,
          keyNumber: k.keyNumber,
          name: k.name,
          type: 'room_door',
        });
      });
    } else {
      // Default door key
      keys.push({
        id: room.id,
        code: room.roomNumber,
        keyNumber: room.roomNumber,
        name: `${room.name} Door Key`,
        type: 'room_door',
      });
    }

    bundledCommunalKeys.forEach(k => {
      keys.push({
        id: k.id,
        code: k.code || k.keyNumber,
        keyNumber: k.keyNumber,
        name: k.name,
        type: 'communal',
      });
    });

    if (selectedGarage) {
      keys.push({
        id: selectedGarage.id,
        code: selectedGarage.code,
        keyNumber: selectedGarage.code,
        name: `Garage Bay Key (${selectedGarage.name})`,
        type: 'garage',
      });
    }

    return keys;
  };

  const handleAction = async (status: LeaseStatus) => {
    const fullName = `${tenantName.trim()} ${tenantSurname.trim()}`.trim();
    if (!fullName || !tenantEmail.trim()) {
      alert('Please enter tenant full name and valid email address.');
      setCurrentStep('details');
      return;
    }

    setSubmitting(true);
    try {
      // If newly entered tenant user, persist user record
      let tenantUserId = selectedUserId;
      if (!tenantUserId && onSaveTenantUser) {
        const savedUser = await onSaveTenantUser({
          displayName: tenantName.trim(),
          surname: tenantSurname.trim(),
          email: tenantEmail.trim().toLowerCase(),
          phone: tenantPhone.trim(),
          idNumber: tenantIdNumber.trim(),
        });
        tenantUserId = savedUser.id;
      }

      const keysIncluded = assembleKeys();
      await onConfirmAssignment(
        {
          id: tenantUserId || `tenant-${Date.now()}`,
          name: fullName,
          email: tenantEmail.trim().toLowerCase(),
          phone: tenantPhone.trim() || undefined,
          idNumber: tenantIdNumber.trim() || undefined,
        },
        monthlyRent, // auto-sourced from room record
        selectedGarage?.id,
        selectedGarage?.code,
        {
          templateId: activeTemplate?.id,
          version: contractVersion,
          deposit,
          startDate,
          endDate,
          specialConditions: specialConditions.trim() || activeTemplate?.specialConditions || undefined,
          keysIncluded,
          status,
          reviewedByAdmin: true,
        }
      );
      onClose();
    } catch (e) {
      console.error(e);
      alert('Error finalizing tenancy & lease. Check console.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/85 backdrop-blur-md overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden my-6 flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-lime-400 text-neutral-950 flex items-center justify-center font-bold shadow-md shadow-lime-400/20">
              <FileSignature className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Assign Unit &amp; Generate Lease Agreement</span>
                <span className="text-[10px] font-mono font-bold bg-lime-400/10 text-lime-400 border border-lime-400/30 px-2 py-0.5 rounded-full">
                  Template-Based
                </span>
              </h3>
              <p className="text-xs text-neutral-400">
                Values and key bundles are automatically retrieved from the room record and master lease template.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Tabs */}
        <div className="px-6 py-2.5 bg-neutral-950/90 border-b border-neutral-800 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentStep('details')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                currentStep === 'details'
                  ? 'bg-lime-400 text-neutral-950 shadow-sm shadow-lime-400/20'
                  : 'bg-neutral-900 text-neutral-400 hover:text-white'
              }`}
            >
              <span>1. Tenant &amp; Lease Template</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!tenantName.trim() || !tenantEmail.trim()) {
                  alert('Please enter tenant name and email before reviewing the document.');
                  return;
                }
                setCurrentStep('document');
              }}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                currentStep === 'document'
                  ? 'bg-lime-400 text-neutral-950 shadow-sm shadow-lime-400/20'
                  : 'bg-neutral-900 text-neutral-400 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>2. Review Unsigned Contract</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-neutral-400 text-[11px]">
            <Building2 className="w-3.5 h-3.5 text-neutral-500" />
            <span className="font-semibold text-neutral-200">{effectiveProperty.name}</span>
            <span>&bull;</span>
            <span className="text-lime-400 font-mono font-bold">{room.roomNumber}</span>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-neutral-200">
          
          {/* STEP 1: Details & Terms */}
          {currentStep === 'details' && (
            <div className="space-y-4">
              
              {/* Premises Summary Banner (Auto-populated from Room Document) */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-lime-400/30 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-lime-400/10 text-lime-400 border border-lime-400/20">
                    <DoorOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase tracking-wider text-neutral-400 font-bold">
                        Target Premises Record
                      </span>
                      <span className="bg-neutral-800 text-neutral-300 font-mono text-[10px] px-1.5 py-0.5 rounded">
                        {room.type.toUpperCase()}
                      </span>
                    </div>
                    <span className="font-bold text-white text-base">
                      {unitFullTitle}
                    </span>
                    <p className="text-[11px] text-neutral-400">
                      {effectiveProperty.name} &bull; {effectiveProperty.address}
                    </p>
                  </div>
                </div>

                <div className="text-right p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                  <div className="flex items-center justify-end gap-1 text-[11px] text-lime-400 font-bold">
                    <Lock className="w-3 h-3" />
                    <span>Auto-Sourced from Unit Record</span>
                  </div>
                  <span className="text-base font-black text-white">
                    R{monthlyRent.toLocaleString()} <span className="text-xs text-neutral-400 font-normal">/ month</span>
                  </span>
                  <div className="text-[10px] text-neutral-400 mt-0.5">
                    Deposit ({depositMultiplier}x): R{deposit.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Master Lease Template Selector */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-lime-400" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider">
                      Select Master Lease Template *
                    </span>
                  </div>
                  {activeTemplate && (
                    <span className="font-mono text-[10px] font-bold bg-neutral-800 text-lime-400 px-2 py-0.5 rounded">
                      Version: {activeTemplate.version}
                    </span>
                  )}
                </div>

                <select
                  value={selectedTemplateId ?? ''}
                  onChange={e => setSelectedTemplateId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:border-lime-400 outline-none"
                >
                  {templates.map(tpl => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.title} (v{tpl.version}) - {tpl.leaseType === 'all' ? 'Universal' : tpl.leaseType.toUpperCase()}
                    </option>
                  ))}
                </select>

                {activeTemplate && (
                  <div className="p-3 bg-neutral-900/60 rounded-xl border border-neutral-800 text-[11px] text-neutral-300 space-y-1">
                    <div className="flex items-center justify-between text-neutral-400">
                      <span>Default Duration: <strong>{activeTemplate.durationMonths} months</strong></span>
                      <span>Deposit Multiplier: <strong>{activeTemplate.depositMultiplier}x rent</strong></span>
                      <span>Standard Clauses: <strong>{activeTemplate.standardClauses?.length || 0}</strong></span>
                    </div>
                  </div>
                )}
              </div>

              {/* Tenant Selection: Existing or New */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-lime-400" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider">
                      Tenant Details (Supports Multiple Unit Assignments)
                    </span>
                  </div>

                  {registeredUsers.length > 0 && (
                    <div className="flex items-center gap-1 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
                      <button
                        type="button"
                        onClick={() => setTenantMode('existing')}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                          tenantMode === 'existing'
                            ? 'bg-lime-400 text-neutral-950'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        Existing Tenant
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTenantMode('new');
                          setSelectedUserId('');
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                          tenantMode === 'new'
                            ? 'bg-lime-400 text-neutral-950'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        New Tenant
                      </button>
                    </div>
                  )}
                </div>

                {/* Existing Tenant Picker */}
                {tenantMode === 'existing' && registeredUsers.length > 0 && (
                  <div>
                    <label className="block text-neutral-400 mb-1">
                      Choose Registered Tenant Profile
                    </label>
                    <select
                      value={selectedUserId ?? ''}
                      onChange={e => handleSelectExistingUser(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white focus:border-lime-400 outline-none"
                    >
                      <option value="">-- Select Registered Tenant --</option>
                      {registeredUsers.map(user => (
                        <option key={user.id} value={user.id}>
                          {user.displayName} {user.surname || ''} ({user.email})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Tenant Input Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={tenantName ?? ''}
                      onChange={e => setTenantName(e.target.value)}
                      placeholder="e.g. Sipho"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Surname *
                    </label>
                    <input
                      type="text"
                      value={tenantSurname ?? ''}
                      onChange={e => setTenantSurname(e.target.value)}
                      placeholder="e.g. Ndlovu"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Email Address (Login ID) *
                    </label>
                    <input
                      type="email"
                      required
                      value={tenantEmail ?? ''}
                      onChange={e => setTenantEmail(e.target.value)}
                      placeholder="e.g. sipho@gmail.com"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={tenantPhone ?? ''}
                      onChange={e => setTenantPhone(e.target.value)}
                      placeholder="e.g. +27 82 123 4567"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-neutral-300 mb-1">
                      South African ID / Passport Number
                    </label>
                    <input
                      type="text"
                      value={tenantIdNumber ?? ''}
                      onChange={e => setTenantIdNumber(e.target.value)}
                      placeholder="e.g. 9604125089088"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Tenancy Dates */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-3">
                <span className="text-xs font-bold text-white uppercase tracking-wider block">
                  Lease Duration &amp; Term Dates
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-400 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={startDate ?? ''}
                      onChange={e => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block text-neutral-400 mb-1">End Date</label>
                    <input
                      type="date"
                      value={endDate ?? ''}
                      onChange={e => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-lime-400"
                    />
                  </div>
                </div>
              </div>

              {/* Physical Keys Included in Tag Ring */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-lime-400" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider">
                      Physical Key Tag Schedule for this Unit
                    </span>
                  </div>
                  <span className="text-[11px] text-neutral-400">
                    Handed over at check-in
                  </span>
                </div>

                <div className="space-y-1.5">
                  {/* Room-specific keys */}
                  {roomSpecificKeys.map(k => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-[11px]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-lime-400 font-bold">#{k.keyNumber}</span>
                        <span className="text-white font-medium">{k.name}</span>
                      </div>
                      <span className="text-[10px] bg-lime-400/10 text-lime-400 border border-lime-400/30 px-2 py-0.5 rounded-full font-bold">
                        Room Specific Key
                      </span>
                    </div>
                  ))}

                  {/* If no room-specific keys yet, show default entrance key */}
                  {roomSpecificKeys.length === 0 && (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-lime-400 font-bold">#{room.roomNumber}</span>
                        <span className="text-white font-medium">{room.name} Door Key</span>
                      </div>
                      <span className="text-[10px] bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded-full">
                        Unit Door
                      </span>
                    </div>
                  )}

                  {/* Communal keys assigned to this room */}
                  {bundledCommunalKeys.map(k => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-[11px]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-amber-400 font-bold">#{k.keyNumber || k.code}</span>
                        <span className="text-white font-medium">{k.name}</span>
                      </div>
                      <span className="text-[10px] bg-amber-400/10 text-amber-400 border border-amber-400/30 px-2 py-0.5 rounded-full font-bold">
                        Communal Access
                      </span>
                    </div>
                  ))}
                </div>

                {/* Optional Garage Bay Assignment */}
                {availableGarages.length > 0 && (
                  <div className="pt-2 border-t border-neutral-800">
                    <label className="block text-neutral-300 mb-1 font-semibold">
                      Assign Parking Garage Bay (Optional)
                    </label>
                    <select
                      value={selectedGarageId ?? ''}
                      onChange={e => setSelectedGarageId(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:border-lime-400 outline-none"
                    >
                      <option value="">No Garage Bay Assigned</option>
                      {availableGarages.map(g => (
                        <option key={g.id} value={g.id}>
                          {g.code} - {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Special Conditions */}
              <div>
                <label className="block font-semibold text-neutral-300 mb-1">
                  Special Conditions &amp; Rules (Populated from Template)
                </label>
                <textarea
                  rows={2}
                  value={specialConditions ?? ''}
                  onChange={e => setSpecialConditions(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
                />
              </div>

            </div>
          )}

          {/* STEP 2: Document Review (Unsigned Agreement) */}
          {currentStep === 'document' && (
            <div className="space-y-4">
              
              {/* Review Guidance Banner */}
              <div className="p-3 bg-amber-400/10 border border-amber-400/30 rounded-2xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-neutral-300 leading-relaxed">
                  <span className="font-bold text-amber-400 block mb-0.5">
                    Unsigned Lease Agreement Preview (Template v{contractVersion})
                  </span>
                  This contract is populated directly from room record <strong>{room.roomNumber}</strong> (R{monthlyRent}/mo) and master template <strong>{activeTemplate?.title}</strong>. Review before publishing for tenant signature.
                </div>
              </div>

              {/* Document Container */}
              <div className="bg-white text-neutral-900 rounded-2xl p-6 sm:p-8 shadow-xl font-serif text-[11px] leading-relaxed space-y-5 border border-neutral-300">
                
                {/* Contract Header */}
                <div className="text-center pb-4 border-b-2 border-neutral-900 font-sans">
                  <span className="text-[10px] tracking-widest text-neutral-500 uppercase font-black block">
                    Bilo Properties &bull; Residential Lease Agreement
                  </span>
                  <h1 className="text-xl sm:text-2xl font-black text-neutral-950 mt-1 uppercase tracking-tight">
                    Tenancy Agreement
                  </h1>
                  <div className="flex items-center justify-center gap-3 mt-2 font-mono text-[11px] text-neutral-600">
                    <span>Template: <strong>{activeTemplate?.title}</strong></span>
                    <span>&bull;</span>
                    <span>Version: <strong>{contractVersion}</strong></span>
                    <span>&bull;</span>
                    <span className="text-amber-700 font-bold uppercase">Status: Unsigned</span>
                  </div>
                </div>

                {/* Section 1: The Parties */}
                <div className="space-y-2">
                  <h2 className="font-sans text-xs font-black uppercase text-neutral-950 tracking-wider pb-1 border-b border-neutral-300">
                    1. The Contracting Parties
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans text-[11px]">
                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200">
                      <span className="font-bold text-neutral-700 block mb-1">Landlord / Property Management</span>
                      <p className="font-bold text-neutral-950">Bilo Properties (Pty) Ltd</p>
                      <p className="text-neutral-600">Representing: {effectiveProperty.name}</p>
                      <p className="text-neutral-600">{effectiveProperty.address}</p>
                    </div>

                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200">
                      <span className="font-bold text-neutral-700 block mb-1">The Resident Tenant</span>
                      <p className="font-bold text-neutral-950">{tenantName} {tenantSurname}</p>
                      <p className="text-neutral-600">{tenantEmail}</p>
                      <p className="text-neutral-600">ID / Passport: {tenantIdNumber || 'To be verified upon signature'}</p>
                    </div>
                  </div>
                </div>

                {/* Section 2: Leased Premises & Financials */}
                <div className="space-y-2">
                  <h2 className="font-sans text-xs font-black uppercase text-neutral-950 tracking-wider pb-1 border-b border-neutral-300">
                    2. Leased Premises &amp; Rental Covenants
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-sans text-center">
                    <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200">
                      <span className="text-[10px] text-neutral-500 block">Unit Identifier</span>
                      <span className="font-mono font-bold text-neutral-950">{room.roomNumber}</span>
                    </div>
                    <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200">
                      <span className="text-[10px] text-neutral-500 block">Unit Type</span>
                      <span className="font-bold text-neutral-950">{unitTypeName}</span>
                    </div>
                    <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200">
                      <span className="text-[10px] text-neutral-500 block">Monthly Rent</span>
                      <span className="font-bold text-lime-700">R{monthlyRent.toLocaleString()}</span>
                    </div>
                    <div className="p-2.5 bg-neutral-50 rounded-xl border border-neutral-200">
                      <span className="text-[10px] text-neutral-500 block">Deposit</span>
                      <span className="font-bold text-neutral-950">R{deposit.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Section 3: Physical Key Tag Schedule */}
                <div className="space-y-2">
                  <h2 className="font-sans text-xs font-black uppercase text-neutral-950 tracking-wider pb-1 border-b border-neutral-300">
                    3. Key Inventory Handover Schedule
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans text-[11px]">
                    {assembleKeys().map((k, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                        <span className="font-medium text-neutral-900">{k.name}</span>
                        <span className="font-mono font-bold text-neutral-700">#{k.code}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 4: Standard Clauses & Conditions */}
                <div className="space-y-2">
                  <h2 className="font-sans text-xs font-black uppercase text-neutral-950 tracking-wider pb-1 border-b border-neutral-300">
                    4. Standard Lease Covenants
                  </h2>
                  <div className="space-y-1.5 text-neutral-800">
                    {(activeTemplate?.standardClauses || [
                      'Rent is payable strictly in advance on or before the 1st of each calendar month.',
                      'Deposit is refundable upon termination subject to exit inspection.'
                    ]).map((clause, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="font-bold text-neutral-900">{idx + 1}.</span>
                        <span>{clause}</span>
                      </div>
                    ))}
                  </div>

                  {specialConditions && (
                    <div className="mt-3 p-3 bg-neutral-50 rounded-xl border border-neutral-200">
                      <span className="font-sans font-bold text-[10px] uppercase text-neutral-500 block mb-1">
                        Special Conditions &amp; Rules
                      </span>
                      <p className="text-neutral-800 italic">{specialConditions}</p>
                    </div>
                  )}
                </div>

                {/* Signature Block */}
                <div className="pt-4 border-t-2 border-neutral-900 grid grid-cols-2 gap-8 font-sans">
                  <div>
                    <span className="text-[10px] uppercase text-neutral-500 font-bold block">For Landlord (Reviewed):</span>
                    <div className="h-10 border-b border-neutral-400 mt-2 flex items-end">
                      <span className="text-lime-700 font-bold text-xs">Admin Verified &bull; {today}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-neutral-500 font-bold block">For Resident Tenant:</span>
                    <div className="h-10 border-b border-neutral-400 mt-2 flex items-end">
                      <span className="text-amber-700 italic text-xs">[Pending Tenant Digital Signature]</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer Controls */}
        <div className="px-6 py-4 border-t border-neutral-800 bg-neutral-950/80 flex items-center justify-between shrink-0 flex-wrap gap-2">
          
          {currentStep === 'document' ? (
            <button
              type="button"
              onClick={() => setCurrentStep('details')}
              className="px-4 py-2 bg-neutral-900 text-neutral-300 font-bold rounded-xl hover:bg-neutral-800 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Configure</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-neutral-900 text-neutral-400 font-bold rounded-xl hover:text-white transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}

          <div className="flex items-center gap-2">
            {currentStep === 'details' && (
              <button
                type="button"
                onClick={() => {
                  if (!tenantName.trim() || !tenantEmail.trim()) {
                    alert('Please enter tenant name and email before reviewing the document.');
                    return;
                  }
                  setCurrentStep('document');
                }}
                className="px-5 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-white font-bold rounded-xl flex items-center gap-2 transition-all cursor-pointer"
              >
                <Eye className="w-4 h-4 text-lime-400" />
                <span>Review Document</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {/* Action 1: Save as Draft */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAction('draft')}
              className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
              title="Save as Draft for internal review before publishing"
            >
              <FileCheck className="w-4 h-4 text-neutral-400" />
              <span>Save as Draft</span>
            </button>

            {/* Action 2: Publish & Issue to Tenant */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleAction('pending_signature')}
              className="px-5 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-bold rounded-xl flex items-center gap-2 shadow-lg shadow-lime-400/20 transition-all cursor-pointer"
              title="Publish officially so tenant can review and digitally sign in resident portal"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Assigning...' : 'Publish & Issue Contract'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
