import React, { useState, useEffect } from 'react';
import { 
  X, 
  FileSignature, 
  Building2, 
  DoorOpen, 
  KeyRound, 
  Calendar, 
  ShieldCheck, 
  Eye, 
  ArrowLeft, 
  CheckCircle2, 
  AlertCircle,
  FileCheck,
  FileText
} from 'lucide-react';
import { 
  Property, 
  Room, 
  GarageBay, 
  PropertyKey, 
  LeaseAgreement, 
  LeaseType, 
  LeaseStatus, 
  LeaseKeyItem 
} from '../types';

interface LeaseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  properties: Property[];
  rooms: Room[];
  garages: GarageBay[];
  propertyKeys?: PropertyKey[];
  existingLease?: LeaseAgreement | null; // If editing a draft
  onSaveLease: (params: {
    leaseId?: string;
    property: Property;
    leaseType: LeaseType;
    room?: Room;
    unitTitle: string;
    tenant: { id: string; name: string; email: string; phone?: string; idNumber?: string };
    monthlyRent: number;
    deposit: number;
    startDate: string;
    endDate: string;
    garageAssigned?: boolean;
    garageCode?: string;
    keysIncluded: LeaseKeyItem[];
    version: string;
    specialConditions?: string;
    status: LeaseStatus;
  }) => Promise<void>;
}

export const LeaseFormModal: React.FC<LeaseFormModalProps> = ({
  isOpen,
  onClose,
  properties,
  rooms,
  garages,
  propertyKeys = [],
  existingLease,
  onSaveLease,
}) => {
  if (!isOpen) return null;

  const today = new Date().toISOString().split('T')[0];
  const nextYearDate = new Date();
  nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
  const defaultEndDate = nextYearDate.toISOString().split('T')[0];

  const [currentStep, setCurrentStep] = useState<'details' | 'document'>('details');

  // Property & Unit
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    existingLease?.propertyId || properties[0]?.id || ''
  );
  const [leaseType, setLeaseType] = useState<LeaseType>(existingLease?.leaseType || 'room');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(existingLease?.roomId || '');
  const [customUnitTitle, setCustomUnitTitle] = useState<string>(
    existingLease?.unitTitle || ''
  );

  // Tenant Details
  const [tenantName, setTenantName] = useState(existingLease?.tenantName || '');
  const [tenantEmail, setTenantEmail] = useState(existingLease?.tenantEmail || '');
  const [tenantPhone, setTenantPhone] = useState(existingLease?.tenantPhone || '');
  const [tenantIdNumber, setTenantIdNumber] = useState(existingLease?.tenantIdNumber || '');

  // Financials & Dates
  const [monthlyRent, setMonthlyRent] = useState<number>(existingLease?.monthlyRent || 4500);
  const [deposit, setDeposit] = useState<number>(existingLease?.deposit || 4500);
  const [startDate, setStartDate] = useState<string>(existingLease?.startDate || today);
  const [endDate, setEndDate] = useState<string>(existingLease?.endDate || defaultEndDate);
  const [version, setVersion] = useState<string>(existingLease?.version || '1.0.0');

  // Garage & Keys
  const [selectedGarageId, setSelectedGarageId] = useState<string>('');
  const [specialConditions, setSpecialConditions] = useState<string>(
    existingLease?.specialConditions ||
      'Rental includes municipal water. Electricity is billed via prepaid sub-meter. Common areas must remain clean and unobstructed.'
  );

  const [selectedCommunalKeyIds, setSelectedCommunalKeyIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Selected Property
  const currentProperty = properties.find(p => p.id === selectedPropertyId) || properties[0];

  // Filtered rooms for this property
  const propertyRooms = rooms.filter(r => r.propertyId === currentProperty?.id);

  // When property changes, adjust available rooms
  useEffect(() => {
    if (!existingLease && propertyRooms.length > 0 && !selectedRoomId) {
      const defaultRoom = propertyRooms.find(r => r.status === 'open') || propertyRooms[0];
      if (defaultRoom) {
        setSelectedRoomId(defaultRoom.id);
        setMonthlyRent(defaultRoom.price);
        setDeposit(defaultRoom.price);
      }
    }
  }, [selectedPropertyId]);

  // Selected Room
  const currentRoom = propertyRooms.find(r => r.id === selectedRoomId);

  // Update rent when room is picked if not in edit mode
  const handleRoomSelect = (roomId: string) => {
    setSelectedRoomId(roomId);
    const rm = propertyRooms.find(r => r.id === roomId);
    if (rm) {
      setMonthlyRent(rm.price);
      setDeposit(rm.price);
      if (rm.assignedKeyIds) {
        setSelectedCommunalKeyIds(rm.assignedKeyIds);
      }
    }
  };

  // Filtered garages for this property
  const propertyGarages = garages.filter(
    g => g.propertyId === currentProperty?.id && (g.status === 'available' || g.code === existingLease?.garageCode)
  );
  const selectedGarage = propertyGarages.find(g => g.id === selectedGarageId);

  // Available communal keys for this property
  const currentPropertyKeys = propertyKeys.filter(k => k.propertyId === currentProperty?.id);

  // Derive final unit title
  const resolvedUnitTitle = (): string => {
    if (leaseType === 'flat') {
      return customUnitTitle.trim() || `${currentProperty?.name} Standalone Flat`;
    }
    if (currentRoom) {
      return `${leaseType === 'bachelor' ? 'Bachelor Unit' : 'Room'} ${currentRoom.roomNumber} (${currentRoom.name})`;
    }
    return customUnitTitle || 'Residential Unit';
  };

  // Compile Key Schedule
  const compileKeySchedule = (): LeaseKeyItem[] => {
    const list: LeaseKeyItem[] = [];

    if (currentRoom) {
      list.push({
        id: currentRoom.id,
        code: currentRoom.roomNumber,
        keyNumber: currentRoom.roomNumber,
        name: `${currentRoom.name} Door Key`,
        type: 'room_door',
      });
    } else {
      list.push({
        id: `flat-key-${Date.now()}`,
        code: customUnitTitle || 'FLAT',
        keyNumber: customUnitTitle || 'FLAT-01',
        name: 'Primary Entrance Key',
        type: 'room_door',
      });
    }

    currentPropertyKeys
      .filter(k => selectedCommunalKeyIds.includes(k.id))
      .forEach(k => {
        list.push({
          id: k.id,
          code: k.code,
          keyNumber: k.keyNumber,
          name: k.name,
          type: 'communal',
        });
      });

    if (selectedGarage) {
      list.push({
        id: selectedGarage.id,
        code: selectedGarage.code,
        keyNumber: selectedGarage.code,
        name: `Garage Bay Key (${selectedGarage.name})`,
        type: 'garage',
      });
    }

    return list;
  };

  const handleSave = async (status: LeaseStatus) => {
    if (!tenantName.trim() || !tenantEmail.trim()) {
      alert('Please enter tenant name and email address');
      setCurrentStep('details');
      return;
    }
    if (!currentProperty) {
      alert('Please select a property');
      return;
    }

    setSaving(true);
    try {
      const keysIncluded = compileKeySchedule();
      await onSaveLease({
        leaseId: existingLease?.id,
        property: currentProperty,
        leaseType,
        room: leaseType !== 'flat' ? currentRoom : undefined,
        unitTitle: resolvedUnitTitle(),
        tenant: {
          id: existingLease?.tenantId || `tenant-${Date.now()}`,
          name: tenantName.trim(),
          email: tenantEmail.trim().toLowerCase(),
          phone: tenantPhone.trim() || undefined,
          idNumber: tenantIdNumber.trim() || undefined,
        },
        monthlyRent: Number(monthlyRent),
        deposit: Number(deposit),
        startDate,
        endDate,
        garageAssigned: !!selectedGarage,
        garageCode: selectedGarage?.code,
        keysIncluded,
        version: version.trim() || '1.0.0',
        specialConditions: specialConditions.trim() || undefined,
        status,
      });
      onClose();
    } catch (e) {
      console.error(e);
      alert('Error saving lease agreement.');
    } finally {
      setSaving(false);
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
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white leading-tight">
                  {existingLease ? 'Review & Edit Lease Agreement' : 'Create New Lease Agreement Document'}
                </h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-neutral-800 text-lime-400 border border-neutral-700">
                  v{version}
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                Craft contract terms, physical key inventory schedule, and version details
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Step Tabs */}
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
              <span>1. Tenancy Terms &amp; Keys</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!tenantName.trim() || !tenantEmail.trim()) {
                  alert('Please enter tenant name and email before previewing the document.');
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
              <span>2. Unsigned Contract Preview</span>
            </button>
          </div>

          {currentProperty && (
            <div className="hidden sm:flex items-center gap-2 text-neutral-400 text-[11px]">
              <Building2 className="w-3.5 h-3.5 text-lime-400" />
              <span className="font-semibold text-neutral-200">{currentProperty.name}</span>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs text-neutral-200">
          
          {currentStep === 'details' && (
            <div className="space-y-4">
              
              {/* Property & Unit Selector */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-3">
                <span className="text-xs font-bold text-white uppercase tracking-wider block">
                  1. Property &amp; Premises Details
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Target Property *
                    </label>
                    <select
                      value={selectedPropertyId ?? ''}
                      onChange={e => setSelectedPropertyId(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400"
                    >
                      {properties.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.address})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Lease Unit Type *
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['room', 'bachelor', 'flat'] as LeaseType[]).map(t => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setLeaseType(t)}
                          className={`py-2 text-center rounded-xl font-bold uppercase text-[10px] border transition-all cursor-pointer ${
                            leaseType === t
                              ? 'bg-lime-400 text-neutral-950 border-lime-400'
                              : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
                          }`}
                        >
                          {t === 'room' ? 'Room' : t === 'bachelor' ? 'Bachelor' : 'Flat'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {leaseType !== 'flat' ? (
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Select Room / Unit ({propertyRooms.length} available)
                    </label>
                    <select
                      value={selectedRoomId ?? ''}
                      onChange={e => handleRoomSelect(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400"
                    >
                      <option value="">-- Choose Unit --</option>
                      {propertyRooms.map(r => (
                        <option key={r.id} value={r.id}>
                          {r.roomNumber} - {r.name} (R{r.price}/mo) {r.status === 'occupied' ? '[Currently Occupied]' : '[Available]'}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Standalone Flat Title &amp; Unit Code *
                    </label>
                    <input
                      type="text"
                      value={customUnitTitle ?? ''}
                      onChange={e => setCustomUnitTitle(e.target.value)}
                      placeholder="e.g. Entire Flat 2B - Garden Villa"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400"
                    />
                  </div>
                )}
              </div>

              {/* Tenant Details */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-3">
                <span className="text-xs font-bold text-white uppercase tracking-wider block">
                  2. Tenant / Resident Profile
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Full Legal Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={tenantName ?? ''}
                      onChange={e => setTenantName(e.target.value)}
                      placeholder="e.g. Sipho Ndlovu"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Email Address (Portal Account) *
                    </label>
                    <input
                      type="email"
                      required
                      value={tenantEmail ?? ''}
                      onChange={e => setTenantEmail(e.target.value)}
                      placeholder="e.g. sipho@gmail.com"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={tenantPhone ?? ''}
                      onChange={e => setTenantPhone(e.target.value)}
                      placeholder="+27 82 123 4567"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      ID / Passport Number
                    </label>
                    <input
                      type="text"
                      value={tenantIdNumber ?? ''}
                      onChange={e => setTenantIdNumber(e.target.value)}
                      placeholder="e.g. 9604125089088"
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Financials, Dates & Version */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-3">
                <span className="text-xs font-bold text-white uppercase tracking-wider block">
                  3. Financial Terms &amp; Contract Version
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Monthly Rental (ZAR) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 font-bold">R</span>
                      <input
                        type="number"
                        required
                        value={Number.isNaN(monthlyRent) ? '' : (monthlyRent ?? '')}
                        onChange={e => setMonthlyRent(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                        className="w-full pl-7 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-lime-400 font-bold text-sm focus:outline-none focus:border-lime-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Deposit Amount (ZAR) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 font-bold">R</span>
                      <input
                        type="number"
                        required
                        value={Number.isNaN(deposit) ? '' : (deposit ?? '')}
                        onChange={e => setDeposit(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                        className="w-full pl-7 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white font-bold text-sm focus:outline-none focus:border-lime-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Contract Version *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lime-400 font-mono font-bold text-xs">v</span>
                      <input
                        type="text"
                        required
                        value={version ?? ''}
                        onChange={e => setVersion(e.target.value)}
                        placeholder="1.0.0"
                        className="w-full pl-7 pr-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white font-mono text-sm focus:outline-none focus:border-lime-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Commencement Date
                    </label>
                    <input
                      type="date"
                      value={startDate ?? ''}
                      onChange={e => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-neutral-300 text-xs focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Termination Date
                    </label>
                    <input
                      type="date"
                      value={endDate ?? ''}
                      onChange={e => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-neutral-300 text-xs focus:outline-none focus:border-lime-400"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-neutral-300 mb-1">
                      Garage Bay Allocation
                    </label>
                    <select
                      value={selectedGarageId ?? ''}
                      onChange={e => setSelectedGarageId(e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400"
                    >
                      <option value="">No Garage Bay</option>
                      {propertyGarages.map(g => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-neutral-300 mb-1">
                    Special Conditions / Custom Clauses
                  </label>
                  <textarea
                    rows={2}
                    value={specialConditions ?? ''}
                    onChange={e => setSpecialConditions(e.target.value)}
                    placeholder="Enter any tailored terms, deposit refund conditions, or property house rules..."
                    className="w-full p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400 resize-none"
                  />
                </div>
              </div>

              {/* Key Custody Schedule Picker */}
              <div className="p-4 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-lime-400" />
                    <span>4. Key Custody Schedule Selection</span>
                  </span>
                  <span className="text-[10px] text-neutral-400">
                    Included on the official lease annexure
                  </span>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] text-neutral-400 block font-semibold">
                    Communal / Property Keys to Include:
                  </span>
                  {currentPropertyKeys.length === 0 ? (
                    <p className="text-[11px] text-neutral-500 italic">
                      No communal keys defined for {currentProperty?.name}. (Add them in Keys Registry)
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {currentPropertyKeys.map(k => {
                        const checked = selectedCommunalKeyIds.includes(k.id);
                        return (
                          <label
                            key={k.id}
                            className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                              checked
                                ? 'bg-neutral-900 border-lime-400/40 text-white'
                                : 'bg-neutral-900/50 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={e => {
                                  if (e.target.checked) {
                                    setSelectedCommunalKeyIds([...selectedCommunalKeyIds, k.id]);
                                  } else {
                                    setSelectedCommunalKeyIds(
                                      selectedCommunalKeyIds.filter(id => id !== k.id)
                                    );
                                  }
                                }}
                                className="accent-lime-400 rounded"
                              />
                              <span className="text-xs font-semibold">{k.name}</span>
                            </div>
                            <span className="font-mono text-[10px] font-bold text-lime-400">
                              #{k.keyNumber}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Document Preview */}
          {currentStep === 'document' && (
            <div className="space-y-4">
              <div className="p-4 bg-lime-400/10 border border-lime-400/30 rounded-2xl flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-lime-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-bold text-lime-400 block">
                    Admin Document Review (Contract Version v{version})
                  </span>
                  <p className="text-neutral-300 mt-0.5 leading-relaxed">
                    Verify all contractual and key details before creating. Saving as a <strong>Draft</strong> keeps it internal for further admin edits. <strong>Publishing</strong> creates an unsigned contract ready for the resident to sign.
                  </p>
                </div>
              </div>

              {/* Formatted Contract Document */}
              <div className="bg-neutral-950 p-6 sm:p-7 rounded-2xl border border-neutral-800 space-y-5 font-sans leading-relaxed text-neutral-300 shadow-inner">
                <div className="text-center pb-4 border-b border-neutral-800">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-lime-400 block mb-1">
                    Republic of South Africa &bull; Residential Tenancies
                  </span>
                  <h3 className="text-base font-black text-white tracking-tight">
                    RESIDENTIAL LEASE AGREEMENT
                  </h3>
                  <div className="flex items-center justify-center gap-2 mt-1">
                    <span className="text-[11px] text-neutral-400">
                      Standard Tenancy Contract
                    </span>
                    <span className="px-2 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono font-bold text-[10px] text-lime-400">
                      VERSION {version}
                    </span>
                    <span className="px-2 py-0.5 bg-amber-400/15 border border-amber-400/30 rounded font-bold text-[10px] text-amber-400">
                      UNSIGNED CONTRACT
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[11px] p-4 bg-neutral-900/60 rounded-xl border border-neutral-850">
                  <div>
                    <span className="text-neutral-500 uppercase tracking-wider text-[10px] font-bold block mb-0.5">
                      1. Landlord
                    </span>
                    <span className="font-bold text-white block">Bilo Properties (Pty) Ltd</span>
                    <span className="text-neutral-400">{currentProperty?.name} Management</span>
                  </div>

                  <div>
                    <span className="text-neutral-500 uppercase tracking-wider text-[10px] font-bold block mb-0.5">
                      2. Resident / Tenant
                    </span>
                    <span className="font-bold text-white block">
                      {tenantName || '[ Tenant Name ]'}
                    </span>
                    <span className="text-neutral-400 block">
                      {tenantEmail || '[ tenant@email.com ]'}
                    </span>
                    {tenantPhone && <span className="text-neutral-400 block">Tel: {tenantPhone}</span>}
                    <span className="text-neutral-400 block">
                      ID/Passport: {tenantIdNumber || '[ Not Specified ]'}
                    </span>
                  </div>

                  <div>
                    <span className="text-neutral-500 uppercase tracking-wider text-[10px] font-bold block mb-0.5">
                      3. Property &amp; Premises Address
                    </span>
                    <span className="font-bold text-neutral-200 block">{currentProperty?.name}</span>
                    <span className="text-neutral-400">{currentProperty?.address}</span>
                  </div>

                  <div>
                    <span className="text-neutral-500 uppercase tracking-wider text-[10px] font-bold block mb-0.5">
                      4. Unit / Room Details
                    </span>
                    <span className="font-bold text-lime-400 block font-mono">
                      {resolvedUnitTitle()}
                    </span>
                    <span className="text-neutral-400">
                      Classification: {leaseType.toUpperCase()}
                      {selectedGarage && ` &bull; Garage ${selectedGarage.code}`}
                    </span>
                  </div>
                </div>

                {/* Financials */}
                <div className="p-3.5 bg-neutral-900/60 rounded-xl border border-neutral-850 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                  <div>
                    <span className="text-neutral-500 block text-[10px]">Monthly Rental</span>
                    <span className="font-bold text-white text-sm">
                      R{Number(monthlyRent).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block text-[10px]">Security Deposit</span>
                    <span className="font-bold text-white text-sm">
                      R{Number(deposit).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block text-[10px]">Commencement</span>
                    <span className="font-bold text-neutral-200">{startDate}</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 block text-[10px]">Expiration</span>
                    <span className="font-bold text-neutral-200">{endDate}</span>
                  </div>
                </div>

                {/* Keys Schedule */}
                <div className="space-y-2">
                  <span className="font-bold text-white text-xs block">
                    Key Schedule &amp; Physical Access Tags Issued:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    {compileKeySchedule().map((k, i) => (
                      <div key={i} className="p-2 bg-neutral-900 rounded-lg border border-neutral-800 flex items-center justify-between">
                        <span className="text-neutral-300">{k.name}</span>
                        <span className="font-mono font-bold text-lime-400">#{k.keyNumber || k.code}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Special Conditions */}
                {specialConditions && (
                  <div className="space-y-1 text-[11px]">
                    <span className="font-bold text-white block">
                      Special Conditions &amp; Specific Terms:
                    </span>
                    <p className="p-3 bg-neutral-900/80 rounded-xl border border-neutral-800 text-neutral-300 italic">
                      &ldquo;{specialConditions}&rdquo;
                    </p>
                  </div>
                )}

                {/* Status indicator */}
                <div className="pt-4 border-t border-neutral-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                    <span className="text-neutral-500 block text-[10px] uppercase font-bold">Admin Preparation &amp; Review</span>
                    <span className="font-bold text-white block mt-0.5">Reviewed by Administrator</span>
                    <span className="text-[10px] text-neutral-400">Document approved for publication</span>
                  </div>

                  <div className="p-3 bg-neutral-900 rounded-xl border border-amber-500/30">
                    <span className="text-amber-400 block text-[10px] uppercase font-bold">Tenant Digital Signature Status</span>
                    <span className="font-mono font-bold text-amber-300 block mt-0.5">
                      [ UNSIGNED - AWAITING TENANT REVIEW ]
                    </span>
                    <span className="text-[10px] text-neutral-400">
                      Resident will review and digitally sign upon portal login
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-neutral-800 bg-neutral-950/80 flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <div>
            {currentStep === 'document' ? (
              <button
                type="button"
                onClick={() => setCurrentStep('details')}
                className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit Terms</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!tenantName.trim() || !tenantEmail.trim()) {
                    alert('Please enter tenant name and email before previewing.');
                    return;
                  }
                  setCurrentStep('document');
                }}
                className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-lime-400 border border-neutral-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Contract Document</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-neutral-400 hover:text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-750 text-neutral-200 font-bold rounded-xl text-xs border border-neutral-700 transition-all cursor-pointer flex items-center gap-1.5"
              title="Save as Draft: Keep under review for further edits"
            >
              <FileText className="w-3.5 h-3.5 text-neutral-400" />
              <span>Save as Draft (Under Review)</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('pending_signature')}
              className="px-5 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-black rounded-xl text-xs shadow-md shadow-lime-400/20 transition-all cursor-pointer flex items-center gap-1.5"
              title="Publish for Signature: The unsigned contract (v1.0.0) is published for tenant to sign"
            >
              <FileCheck className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Publish for Tenant Signature'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
