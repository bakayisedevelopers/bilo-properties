import React, { useState, useEffect } from 'react';
import { 
  KeyRound, 
  Printer, 
  Building2, 
  DoorOpen, 
  Car, 
  Tag, 
  Scissors, 
  Check, 
  Plus, 
  Trash2, 
  Layers, 
  AlertCircle, 
  Sparkles, 
  Info,
  Search,
  Filter,
  ShieldCheck,
  User,
  FileText,
  CheckCircle2,
  Hash,
  ShieldAlert,
  ClipboardCheck,
  PackageCheck
} from 'lucide-react';
import { Property, Room, GarageBay, PropertyKey, PropertyKeyType, KeyScope, LeaseAgreement } from '../types';

interface KeyTagPrintViewProps {
  properties: Property[];
  rooms: Room[];
  garages: GarageBay[];
  propertyKeys: PropertyKey[];
  leases?: LeaseAgreement[];
  selectedProperty?: Property | null;
  onCreateKey?: (keyData: {
    propertyId: string;
    scope?: KeyScope;
    roomId?: string;
    name: string;
    keyNumber: string;
    type: PropertyKeyType;
    totalQuantity: number;
    notes?: string;
  }) => Promise<PropertyKey>;
  onDeleteKey?: (keyId: string) => Promise<void>;
  onUpdateKeyQuantity?: (keyId: string, newTotal: number) => Promise<void>;
  onAssignKeysToRoom?: (roomId: string, keyIds: string[]) => Promise<void>;
}

export const KeyTagPrintView: React.FC<KeyTagPrintViewProps> = ({
  properties,
  rooms,
  garages,
  propertyKeys,
  leases = [],
  selectedProperty,
  onCreateKey,
  onDeleteKey,
  onUpdateKeyQuantity,
  onAssignKeysToRoom,
}) => {
  // Navigation & Sub-views:
  // 'registry' = Unified master keys register & custody tracker
  // 'print_sheets' = Printable cut-out key tag cards for plastic holders
  // 'inventory' = Key inventory stock, spares, & circulation editor
  const [subView, setSubView] = useState<'registry' | 'print_sheets' | 'inventory'>('registry');

  // Property filter: specific property ID or 'all'
  const [activePropertyId, setActivePropertyId] = useState<string>(
    selectedProperty ? selectedProperty.id : (properties[0]?.id || 'all')
  );

  useEffect(() => {
    if (selectedProperty) {
      setActivePropertyId(selectedProperty.id);
    } else if (activePropertyId !== 'all' && properties.length > 0 && !properties.some(p => p.id === activePropertyId)) {
      setActivePropertyId(properties[0].id);
    }
  }, [selectedProperty, properties]);

  // Print mode: 'tags' = card cut-outs, 'audit_sheet' = tabular handover audit register
  const [printMode, setPrintMode] = useState<'tags' | 'audit_sheet'>('audit_sheet');

  // Registry search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'room' | 'communal' | 'garage'>('all');
  const [custodyFilter, setCustodyFilter] = useState<'all' | 'issued' | 'in_cabinet'>('all');
  const [inventoryScopeFilter, setInventoryScopeFilter] = useState<'all' | 'communal' | 'room_specific'>('all');

  // New key form modal state (supports both Room-Specific and Communal keys)
  const [showAddModal, setShowAddModal] = useState(false);
  const [keyScope, setKeyScope] = useState<KeyScope>('room_specific');
  const [keyRoomId, setKeyRoomId] = useState<string>('');
  const [keyName, setKeyName] = useState('');
  const [keyNumber, setKeyNumber] = useState('');
  const [keyType, setKeyType] = useState<PropertyKeyType>('room_door');
  const [keyQuantity, setKeyQuantity] = useState<number>(2);
  const [keyNotes, setKeyNotes] = useState('');
  const [savingKey, setSavingKey] = useState(false);

  // Room key bundling modal state
  const [bundlingRoom, setBundlingRoom] = useState<Room | null>(null);
  const [selectedBundleKeyIds, setSelectedBundleKeyIds] = useState<string[]>([]);
  const [savingBundle, setSavingBundle] = useState(false);

  // Current selected property (if not 'all')
  const currentProperty = properties.find(p => p.id === activePropertyId);

  // Filtered dataset according to activePropertyId
  const scopedRooms = activePropertyId === 'all'
    ? rooms 
    : rooms.filter(r => r.propertyId === activePropertyId);

  const scopedGarages = activePropertyId === 'all'
    ? garages 
    : garages.filter(g => g.propertyId === activePropertyId);

  const scopedAllKeys = activePropertyId === 'all'
    ? propertyKeys 
    : propertyKeys.filter(k => k.propertyId === activePropertyId);

  const scopedCommunalKeys = scopedAllKeys.filter(k => k.scope !== 'room_specific');
  const scopedRoomSpecificKeys = scopedAllKeys.filter(k => k.scope === 'room_specific');

  // Active property object for tag printing (falls back to first property if 'all' is selected)
  const tagProperty = currentProperty || properties[0] || null;
  const tagRooms = activePropertyId === 'all'
    ? rooms 
    : (tagProperty ? rooms.filter(r => r.propertyId === tagProperty.id) : scopedRooms);
  const tagGarages = activePropertyId === 'all'
    ? garages 
    : (tagProperty ? garages.filter(g => g.propertyId === tagProperty.id) : scopedGarages);
  const tagKeys = activePropertyId === 'all'
    ? propertyKeys 
    : (tagProperty ? propertyKeys.filter(k => k.propertyId === tagProperty.id) : scopedAllKeys);

  const getPropName = (propId?: string) => {
    if (!propId) return tagProperty?.name || 'Bilo Properties';
    const found = properties.find(p => p.id === propId);
    return found ? found.name : (tagProperty?.name || 'Bilo Properties');
  };

  // Unified master registry items
  interface MasterKeyItem {
    id: string;
    rawId: string;
    keyTagId: string;
    name: string;
    category: 'room' | 'communal' | 'garage';
    typeLabel: string;
    propertyId: string;
    propertyName: string;
    custodyStatus: 'issued' | 'in_cabinet' | 'multi_copy';
    holderName?: string;
    holderEmail?: string;
    unitNumber?: string;
    totalQuantity: number;
    assignedQuantity: number;
    availableQuantity: number;
    bundledKeyNumbers: string[];
    leaseStatus?: string;
    notes?: string;
  }

  const masterKeyItems: MasterKeyItem[] = [];

  // 1. Map Room Keys
  scopedRooms.forEach(room => {
    const prop = properties.find(p => p.id === room.propertyId);
    const bundledKeys = propertyKeys.filter(k => 
      room.assignedKeyIds && room.assignedKeyIds.includes(k.id)
    );
    const relatedLease = leases.find(l => l.roomId === room.id && l.status === 'active') 
      || leases.find(l => l.roomId === room.id && l.status === 'pending_signature');

    const isOccupied = room.status === 'occupied' && !!room.currentTenantName;

    // Room-specific keys from propertyKeys
    const roomSpecificKeys = scopedRoomSpecificKeys.filter(k => 
      k.roomId === room.id || (room.assignedKeyIds && room.assignedKeyIds.includes(k.id))
    );

    if (roomSpecificKeys.length > 0) {
      roomSpecificKeys.forEach(rk => {
        const copies = rk.totalQuantity || 1;
        masterKeyItems.push({
          id: `roomkey-${rk.id}`,
          rawId: rk.id,
          keyTagId: rk.keyNumber || rk.code,
          name: `${rk.name} (${room.roomNumber})`,
          category: 'room',
          typeLabel: `${room.type === 'bachelor' ? 'Bachelor' : 'Room'} ${rk.type.replace('_', ' ')}`,
          propertyId: room.propertyId,
          propertyName: prop?.name || 'Property',
          custodyStatus: isOccupied ? 'issued' : 'in_cabinet',
          holderName: isOccupied ? room.currentTenantName : undefined,
          holderEmail: isOccupied ? room.currentTenantEmail : undefined,
          unitNumber: room.roomNumber,
          totalQuantity: copies,
          assignedQuantity: isOccupied ? 1 : 0,
          availableQuantity: isOccupied ? Math.max(0, copies - 1) : copies,
          bundledKeyNumbers: bundledKeys.filter(bk => bk.id !== rk.id).map(bk => bk.keyNumber || bk.code),
          leaseStatus: relatedLease?.status,
          notes: rk.notes,
        });
      });
    } else {
      masterKeyItems.push({
        id: `room-${room.id}`,
        rawId: room.id,
        keyTagId: room.keyTagId || room.roomNumber,
        name: `${room.roomNumber} Door Key - ${room.name}`,
        category: 'room',
        typeLabel: room.type === 'bachelor' ? 'Bachelor Unit Door' : 'Standard Room Door',
        propertyId: room.propertyId,
        propertyName: prop?.name || 'Property',
        custodyStatus: isOccupied ? 'issued' : 'in_cabinet',
        holderName: isOccupied ? room.currentTenantName : undefined,
        holderEmail: isOccupied ? room.currentTenantEmail : undefined,
        unitNumber: room.roomNumber,
        totalQuantity: 1,
        assignedQuantity: isOccupied ? 1 : 0,
        availableQuantity: isOccupied ? 0 : 1,
        bundledKeyNumbers: bundledKeys.map(bk => bk.keyNumber || bk.code),
        leaseStatus: relatedLease?.status,
      });
    }
  });

  // 2. Map Garage Keys
  scopedGarages.forEach(garage => {
    const prop = properties.find(p => p.id === garage.propertyId);
    const isAssigned = garage.status === 'assigned' && !!garage.assignedTenantName;

    masterKeyItems.push({
      id: `garage-${garage.id}`,
      rawId: garage.id,
      keyTagId: garage.keyTagId || garage.code,
      name: `${garage.code} Access - ${garage.name}`,
      category: 'garage',
      typeLabel: 'Garage Bay Key / Remote',
      propertyId: garage.propertyId,
      propertyName: prop?.name || 'Property',
      custodyStatus: isAssigned ? 'issued' : 'in_cabinet',
      holderName: isAssigned ? garage.assignedTenantName : undefined,
      unitNumber: garage.code,
      totalQuantity: 1,
      assignedQuantity: isAssigned ? 1 : 0,
      availableQuantity: isAssigned ? 0 : 1,
      bundledKeyNumbers: [],
    });
  });

  // 3. Map Communal Keys
  scopedCommunalKeys.forEach(key => {
    const prop = properties.find(p => p.id === key.propertyId);
    const assignedRooms = rooms.filter(r => 
      r.assignedKeyIds && r.assignedKeyIds.includes(key.id)
    );
    const assignedRoomsCount = assignedRooms.length;
    const total = key.totalQuantity || 1;
    const available = Math.max(0, total - assignedRoomsCount);

    masterKeyItems.push({
      id: `communal-${key.id}`,
      rawId: key.id,
      keyTagId: key.keyNumber || key.code,
      name: key.name,
      category: 'communal',
      typeLabel: `${key.type.replace('_', ' ').toUpperCase()} Communal`,
      propertyId: key.propertyId,
      propertyName: prop?.name || 'Property',
      custodyStatus: 'multi_copy',
      totalQuantity: total,
      assignedQuantity: assignedRoomsCount,
      availableQuantity: available,
      bundledKeyNumbers: assignedRooms.map(r => r.roomNumber),
      notes: key.notes,
    });
  });

  // KPI calculations
  const totalPhysicalKeys = masterKeyItems.reduce((sum, item) => sum + item.totalQuantity, 0);
  const keysInTenantCustody = masterKeyItems.reduce((sum, item) => sum + item.assignedQuantity, 0);
  const keysInKeyCabinet = Math.max(0, totalPhysicalKeys - keysInTenantCustody);
  const lowReserveCommunalCount = scopedCommunalKeys.filter(k => {
    const assignedCount = rooms.filter(r => r.assignedKeyIds && r.assignedKeyIds.includes(k.id)).length;
    const available = Math.max(0, (k.totalQuantity || 1) - assignedCount);
    return available <= 1;
  }).length;

  // Search & Filter Logic
  const filteredMasterKeys = masterKeyItems.filter(item => {
    // Category filter
    if (categoryFilter !== 'all' && item.category !== categoryFilter) {
      return false;
    }

    // Custody filter
    if (custodyFilter === 'issued') {
      if (item.category === 'communal') {
        if (item.assignedQuantity === 0) return false;
      } else if (item.custodyStatus !== 'issued') {
        return false;
      }
    } else if (custodyFilter === 'in_cabinet') {
      if (item.category === 'communal') {
        if (item.availableQuantity === 0) return false;
      } else if (item.custodyStatus !== 'in_cabinet') {
        return false;
      }
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTag = item.keyTagId.toLowerCase().includes(q);
      const matchName = item.name.toLowerCase().includes(q);
      const matchHolder = (item.holderName || '').toLowerCase().includes(q);
      const matchUnit = (item.unitNumber || '').toLowerCase().includes(q);
      const matchProp = item.propertyName.toLowerCase().includes(q);
      const matchBundles = item.bundledKeyNumbers.some(b => b.toLowerCase().includes(q));

      return matchTag || matchName || matchHolder || matchUnit || matchProp || matchBundles;
    }

    return true;
  });

  // Print Handlers
  const handlePrintAuditSheet = () => {
    setPrintMode('audit_sheet');
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const handlePrintTagSheets = () => {
    setPrintMode('tags');
    setTimeout(() => {
      window.print();
    }, 100);
  };

  // Room selection helper
  const handleSelectKeyRoom = (roomId: string) => {
    setKeyRoomId(roomId);
    const rm = scopedRooms.find(r => r.id === roomId);
    if (rm) {
      setKeyName(`${rm.name} Door Key`);
      setKeyNumber(`${rm.roomNumber}-DOOR`);
      setKeyType('room_door');
      setKeyQuantity(2);
    }
  };

  // Preset quick tags for room keys
  const handleApplyRoomPreset = (nameLabel: string, suffix: string, type: PropertyKeyType) => {
    const rm = scopedRooms.find(r => r.id === keyRoomId);
    const baseCode = rm ? rm.roomNumber : (tagProperty ? tagProperty.codePrefix : 'KEY');
    setKeyName(rm ? `${rm.name} ${nameLabel}` : nameLabel);
    setKeyNumber(`${baseCode}-${suffix}`.toUpperCase());
    setKeyType(type);
    setKeyQuantity(2);
  };

  // Preset quick tags for communal keys
  const handleApplyCommunalPreset = (nameLabel: string, suffix: string, type: PropertyKeyType, qty: number = 5) => {
    const basePrefix = tagProperty ? tagProperty.codePrefix : 'BP';
    setKeyName(nameLabel);
    setKeyNumber(`${basePrefix}-${suffix}`.toUpperCase());
    setKeyType(type);
    setKeyQuantity(qty);
  };

  // Submit new key (handles room-specific or communal keys)
  const handleCreateKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagProperty || !keyName.trim() || !keyNumber.trim() || keyQuantity < 1) {
      alert('Please fill out all required fields.');
      return;
    }
    if (keyScope === 'room_specific' && !keyRoomId) {
      alert('Please select which room or bachelor unit this key belongs to.');
      return;
    }

    if (!onCreateKey) return;

    setSavingKey(true);
    try {
      await onCreateKey({
        propertyId: tagProperty.id,
        scope: keyScope,
        roomId: keyScope === 'room_specific' ? keyRoomId : undefined,
        name: keyName.trim(),
        keyNumber: keyNumber.trim().toUpperCase(),
        type: keyType,
        totalQuantity: Number(keyQuantity),
        notes: keyNotes.trim() || undefined,
      });
      setKeyName('');
      setKeyNumber('');
      setKeyNotes('');
      setKeyQuantity(2);
      setKeyRoomId('');
      setShowAddModal(false);
    } catch (e) {
      console.error(e);
      alert('Failed to log new key.');
    } finally {
      setSavingKey(false);
    }
  };

  // Save room key bundling
  const handleSaveRoomBundle = async () => {
    if (!bundlingRoom || !onAssignKeysToRoom) return;
    setSavingBundle(true);
    try {
      await onAssignKeysToRoom(bundlingRoom.id, selectedBundleKeyIds);
      setBundlingRoom(null);
    } catch (e) {
      console.error(e);
      alert('Failed to update room key bundle.');
    } finally {
      setSavingBundle(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
      
      {/* ========================================================================= */}
      {/* PRINTABLE SHEETS (Visible ONLY during window.print()) */}
      {/* ========================================================================= */}

      {/* PRINT MODE 1: OFFICIAL KEY CUSTODY & HANDOVER REGISTER SHEET */}
      <div className={`${printMode === 'audit_sheet' ? 'block' : 'hidden'} hidden print:block bg-white text-black p-4`}>
        <div className="border-b-2 border-black pb-4 mb-4 flex justify-between items-start">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-neutral-600 block">
              Bilo Properties &bull; Official Registry
            </span>
            <h1 className="text-2xl font-black text-black tracking-tight">
              KEY CUSTODY &amp; HANDOVER AUDIT REGISTER
            </h1>
            <p className="text-xs text-neutral-700 mt-1">
              Property: <strong>{tagProperty?.name || 'All Properties'}</strong> ({tagProperty?.codePrefix || 'BP'}) &bull; Address: {tagProperty?.address || 'Portfolio Master'}
            </p>
          </div>
          <div className="text-right text-xs text-neutral-600">
            <div>Date of Audit: <strong>{new Date().toLocaleDateString('en-ZA', { year: 'numeric', month: 'long', day: 'numeric' })}</strong></div>
            <div>Total Physical Keys Tracked: <strong>{totalPhysicalKeys}</strong></div>
          </div>
        </div>

        {/* Audit Table */}
        <table className="w-full text-left border-collapse border border-black text-xs">
          <thead>
            <tr className="bg-neutral-100 border-b border-black">
              <th className="border border-black p-2 font-bold w-24">Key Tag #</th>
              <th className="border border-black p-2 font-bold">Key Description / Purpose</th>
              <th className="border border-black p-2 font-bold w-28">Category</th>
              <th className="border border-black p-2 font-bold">Current Custodian (Tenant or Safe)</th>
              <th className="border border-black p-2 font-bold w-20">Unit</th>
              <th className="border border-black p-2 font-bold w-28">Handover Sign</th>
              <th className="border border-black p-2 font-bold w-24">Return Date</th>
            </tr>
          </thead>
          <tbody>
            {masterKeyItems.map((item, idx) => (
              <tr key={item.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-neutral-50'}>
                <td className="border border-black p-2 font-mono font-bold">{item.keyTagId}</td>
                <td className="border border-black p-2">
                  <div className="font-semibold">{item.name}</div>
                  {item.bundledKeyNumbers.length > 0 && (
                    <div className="text-[10px] text-neutral-600">
                      Bundled keys: {item.bundledKeyNumbers.join(', ')}
                    </div>
                  )}
                </td>
                <td className="border border-black p-2 uppercase text-[10px]">{item.typeLabel}</td>
                <td className="border border-black p-2 font-medium">
                  {item.custodyStatus === 'issued' ? (
                    <span className="font-bold">{item.holderName}</span>
                  ) : item.category === 'communal' ? (
                    <span>{item.assignedQuantity} Issued &bull; {item.availableQuantity} In Safe</span>
                  ) : (
                    <span className="italic text-neutral-600">In Office Key Safe</span>
                  )}
                </td>
                <td className="border border-black p-2 font-mono">{item.unitNumber || '—'}</td>
                <td className="border border-black p-2 text-center text-neutral-400">
                  {item.custodyStatus === 'issued' ? 'Signed' : '________________'}
                </td>
                <td className="border border-black p-2 text-center text-neutral-400">____/____/____</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Landlord Audit Sign-Off Box */}
        <div className="mt-8 pt-4 border-t-2 border-black flex justify-between items-end text-xs">
          <div className="space-y-4 max-w-md">
            <p className="text-[11px] text-neutral-700 italic">
              Certification: I hereby certify that the physical keys listed above have been audited against the Bilo Properties registry and represent true custody and safe storage at this inspection.
            </p>
            <div className="flex gap-8">
              <div>
                <div className="border-b border-black w-48 mb-1"></div>
                <span className="text-[10px] uppercase font-bold">Property Manager Signature</span>
              </div>
              <div>
                <div className="border-b border-black w-32 mb-1"></div>
                <span className="text-[10px] uppercase font-bold">Inspection Date</span>
              </div>
            </div>
          </div>
          <div className="text-right text-[10px] text-neutral-500">
            Page 1 of 1 &bull; Bilo Properties Key Management System
          </div>
        </div>
      </div>

      {/* PRINT MODE 2: PLASTIC TAG CUT-OUT SHEETS */}
      <div className={`${printMode === 'tags' ? 'block' : 'hidden'} hidden print:block bg-white text-black p-4`}>
        <div className="border-b border-black pb-3 mb-4 flex justify-between items-end">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-600 block">
              BILO PROPERTIES &bull; PLASTIC TAG INSERT CARDS
            </span>
            <h2 className="text-xl font-black">
              {tagProperty?.name || 'Property'} &bull; {tagProperty?.codePrefix}
            </h2>
            <p className="text-xs text-neutral-700">{tagProperty?.address}</p>
          </div>
          <div className="text-right text-xs">
            <div className="flex items-center gap-1 font-semibold text-black">
              <Scissors className="w-3.5 h-3.5" />
              <span>Cut along dashed borders (~65mm x 35mm)</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* Room Key Tags */}
          {tagRooms.map(room => {
            const bundledKeys = tagKeys.filter(k => 
              room.assignedKeyIds && room.assignedKeyIds.includes(k.id)
            );

            return (
              <div
                key={room.id}
                className="border-2 border-dashed border-black rounded-lg p-2.5 flex flex-col justify-between min-h-[110px] text-left"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="truncate">{getPropName(room.propertyId)}</span>
                    <span>{room.type === 'bachelor' ? 'BACHELOR' : 'ROOM'}</span>
                  </div>
                  <div className="font-mono text-2xl font-black text-black tracking-tight mt-0.5">
                    {room.roomNumber}
                  </div>
                  <div className="mt-1 pt-1 border-t border-gray-300 text-[9px] text-black">
                    <span className="font-bold">Bundle: </span>
                    {bundledKeys.length > 0 ? (
                      <span className="font-mono">{bundledKeys.map(bk => `#${bk.keyNumber}`).join(', ')}</span>
                    ) : (
                      <span className="italic text-gray-500">Unit Tag Only</span>
                    )}
                  </div>
                </div>
                <div className="border-t border-gray-400 pt-1 flex justify-between text-[9px] font-mono text-gray-700">
                  <span className="truncate">{room.name}</span>
                  <span className="font-bold">Bilo Prop</span>
                </div>
              </div>
            );
          })}

          {/* Garage Key Tags */}
          {tagGarages.map(garage => (
            <div
              key={garage.id}
              className="border-2 border-dashed border-black rounded-lg p-2.5 flex flex-col justify-between min-h-[110px] text-left"
            >
              <div>
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="truncate">{getPropName(garage.propertyId)}</span>
                  <span>GARAGE</span>
                </div>
                <div className="font-mono text-2xl font-black text-black tracking-tight mt-0.5">
                  {garage.code}
                </div>
                <div className="mt-1 pt-1 border-t border-gray-300 text-[9px] text-gray-700">
                  Vehicle Bay Parking Access
                </div>
              </div>
              <div className="border-t border-gray-400 pt-1 flex justify-between text-[9px] font-mono text-gray-700">
                <span>{garage.name}</span>
                <span className="font-bold">Bilo Prop</span>
              </div>
            </div>
          ))}

          {/* Communal Master Tags */}
          {tagKeys.map(key => (
            <div
              key={key.id}
              className="border-2 border-dashed border-black rounded-lg p-2.5 flex flex-col justify-between min-h-[110px] text-left"
            >
              <div>
                <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                  <span className="truncate">{getPropName(key.propertyId)}</span>
                  <span>{key.type}</span>
                </div>
                <div className="font-mono text-2xl font-black text-black tracking-tight mt-0.5">
                  #{key.keyNumber}
                </div>
                <div className="mt-1 pt-1 border-t border-gray-300 text-[9px] text-gray-700">
                  Total {key.totalQuantity} copies minted
                </div>
              </div>
              <div className="border-t border-gray-400 pt-1 flex justify-between text-[9px] font-mono text-gray-700">
                <span className="truncate">{key.name}</span>
                <span className="font-bold">Bilo Prop</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SCREEN UI (Hidden during window.print()) */}
      {/* ========================================================================= */}
      <div className="space-y-6 print:hidden">
        
        {/* Top Header Card */}
        <div className="bg-neutral-900 rounded-3xl p-5 sm:p-6 border border-neutral-800 shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-lime-400 bg-lime-400/10 border border-lime-400/30 px-2.5 py-0.5 rounded-full">
                  Inventory &bull; Custody &bull; Tag Printing
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
                <KeyRound className="w-6 h-6 text-lime-400" />
                <span>Keys Registry &amp; Tag Center</span>
              </h1>
              <p className="text-xs text-neutral-400 mt-1">
                Comprehensive audit register of all room door keys, communal gate remotes, and vehicle bay keys across properties
              </p>
            </div>

            {/* Top Quick Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                id="btn-print-audit-sheet"
                onClick={handlePrintAuditSheet}
                className="px-4 py-2.5 bg-neutral-950 hover:bg-neutral-800 text-neutral-200 hover:text-white border border-neutral-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
                title="Print official paper register for landlord binder or check-in sign-offs"
              >
                <Printer className="w-4 h-4 text-lime-400" />
                <span>Print Audit Register</span>
              </button>

              <button
                id="btn-print-tags-sheet"
                onClick={handlePrintTagSheets}
                className="px-4 py-2.5 bg-neutral-950 hover:bg-neutral-800 text-neutral-200 hover:text-white border border-neutral-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
                title="Print cut-out cards for plastic key tags (~65mm x 35mm)"
              >
                <Tag className="w-4 h-4 text-lime-400" />
                <span>Print Key Tags</span>
              </button>

              {onCreateKey && (
                <button
                  id="btn-log-new-key"
                  onClick={() => setShowAddModal(true)}
                  className="px-4 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold rounded-xl text-xs shadow-md shadow-lime-400/20 flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Log Communal Key</span>
                </button>
              )}
            </div>
          </div>

          {/* Sub-view Navigation Tabs & Property Selector Bar */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pt-3 border-t border-neutral-800">
            
            {/* Primary Sub-Tabs */}
            <div className="flex bg-neutral-950 p-1 rounded-xl border border-neutral-800 text-xs w-full md:w-auto">
              <button
                id="subtab-master-registry"
                onClick={() => setSubView('registry')}
                className={`flex-1 md:flex-initial px-4 py-2 rounded-lg font-bold transition-all flex items-center justify-center gap-2 ${
                  subView === 'registry'
                    ? 'bg-lime-400 text-neutral-950 shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Master Keys Register ({masterKeyItems.length})</span>
              </button>

              <button
                id="subtab-print-sheets"
                onClick={() => setSubView('print_sheets')}
                className={`flex-1 md:flex-initial px-4 py-2 rounded-lg font-bold transition-all flex items-center justify-center gap-2 ${
                  subView === 'print_sheets'
                    ? 'bg-lime-400 text-neutral-950 shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Key Tag Cut-Out Station</span>
              </button>

              <button
                id="subtab-communal-inventory"
                onClick={() => setSubView('inventory')}
                className={`flex-1 md:flex-initial px-4 py-2 rounded-lg font-bold transition-all flex items-center justify-center gap-2 ${
                  subView === 'inventory'
                    ? 'bg-lime-400 text-neutral-950 shadow-sm'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Communal Spares Stock ({scopedCommunalKeys.length})</span>
              </button>
            </div>

            {/* Property Selector */}
            <div className="flex items-center gap-2 w-full md:w-auto justify-end">
              <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider shrink-0">
                Filter Property:
              </span>
              <select
                id="select-registry-property"
                value={activePropertyId ?? 'all'}
                onChange={(e) => setActivePropertyId(e.target.value)}
                className="py-1.5 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-bold text-white outline-none focus:border-lime-400 cursor-pointer"
              >
                <option value="all">All Properties (Portfolio)</option>
                {properties.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.codePrefix})
                  </option>
                ))}
                {Array.from(new Set([...rooms.map(r => r.propertyId), ...garages.map(g => g.propertyId)]))
                  .filter(propId => propId && !properties.some(p => p.id === propId))
                  .map(orphanedId => (
                    <option key={orphanedId} value={orphanedId}>
                      ⚠ Unlinked Location: {orphanedId}
                    </option>
                  ))
                }
              </select>
            </div>
          </div>
        </div>

        {/* KPI Metric Summary Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
              Total Physical Keys
            </span>
            <div className="text-2xl font-black text-white flex items-baseline gap-2">
              <span>{totalPhysicalKeys}</span>
              <span className="text-xs text-neutral-500 font-normal">minted copies</span>
            </div>
            <div className="text-[11px] text-neutral-400">
              {scopedRooms.length} room tags &bull; {scopedGarages.length} garage tags
            </div>
          </div>

          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-lime-400 block">
              In Resident Custody
            </span>
            <div className="text-2xl font-black text-lime-400 flex items-baseline gap-2">
              <span>{keysInTenantCustody}</span>
              <span className="text-xs text-neutral-400 font-normal">active keys handed over</span>
            </div>
            <div className="text-[11px] text-neutral-400">
              With active registered tenants
            </div>
          </div>

          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block">
              In Key Cabinet / Safe
            </span>
            <div className="text-2xl font-black text-cyan-400 flex items-baseline gap-2">
              <span>{keysInKeyCabinet}</span>
              <span className="text-xs text-neutral-400 font-normal">spares &amp; available</span>
            </div>
            <div className="text-[11px] text-neutral-400">
              Ready for immediate issue
            </div>
          </div>

          <div className={`bg-neutral-900 border rounded-2xl p-4 space-y-1 ${
            lowReserveCommunalCount > 0 ? 'border-amber-400/40 bg-amber-400/5' : 'border-neutral-800'
          }`}>
            <span className={`text-[10px] font-bold uppercase tracking-wider block ${
              lowReserveCommunalCount > 0 ? 'text-amber-400' : 'text-neutral-400'
            }`}>
              Low Reserve Spares
            </span>
            <div className="text-2xl font-black text-white flex items-baseline gap-2">
              <span className={lowReserveCommunalCount > 0 ? 'text-amber-400' : 'text-neutral-300'}>
                {lowReserveCommunalCount}
              </span>
              <span className="text-xs text-neutral-400 font-normal">keys &le; 1 spare copy</span>
            </div>
            <div className="text-[11px] text-neutral-400">
              {lowReserveCommunalCount > 0 ? 'Duplicate copies recommended' : 'Healthy inventory buffers'}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SUBVIEW 1: MASTER KEYS REGISTER (Unified custody directory) */}
        {/* ========================================================================= */}
        {subView === 'registry' && (
          <div className="space-y-4">
            
            {/* Filter & Search Bar */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-3">
              
              {/* Search input */}
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="search-keys-registry"
                  type="text"
                  value={searchQuery ?? ''}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search key code, room, tenant, or name..."
                  className="w-full pl-9 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
                />
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
                {/* Category selector */}
                <div className="flex bg-neutral-950 p-1 rounded-xl border border-neutral-800 text-[11px] font-bold">
                  <button
                    onClick={() => setCategoryFilter('all')}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      categoryFilter === 'all' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    All Types
                  </button>
                  <button
                    onClick={() => setCategoryFilter('room')}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      categoryFilter === 'room' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Room Doors
                  </button>
                  <button
                    onClick={() => setCategoryFilter('communal')}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      categoryFilter === 'communal' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Communal / Gates
                  </button>
                  <button
                    onClick={() => setCategoryFilter('garage')}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      categoryFilter === 'garage' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Garages
                  </button>
                </div>

                {/* Custody status filter */}
                <select
                  value={custodyFilter ?? 'all'}
                  onChange={(e) => setCustodyFilter(e.target.value as any)}
                  className="py-1.5 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-xs font-bold text-neutral-300 outline-none focus:border-lime-400"
                >
                  <option value="all">All Custody</option>
                  <option value="issued">In Tenant Possession</option>
                  <option value="in_cabinet">In Safe / Available</option>
                </select>
              </div>
            </div>

            {/* Results Count & Quick Print Summary */}
            <div className="flex items-center justify-between text-xs text-neutral-400 px-1">
              <span>
                Showing <strong>{filteredMasterKeys.length}</strong> of {masterKeyItems.length} registered keys
              </span>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-lime-400 hover:underline cursor-pointer"
                >
                  Clear Search
                </button>
              )}
            </div>

            {/* Master Key Registry Table */}
            {filteredMasterKeys.length === 0 ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-neutral-800 text-lime-400 flex items-center justify-center mx-auto">
                  <KeyRound className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white">No Matching Keys Found</h3>
                  <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                    Try refining your search terms or changing the category/custody filters above.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-neutral-950/80 border-b border-neutral-800 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                        <th className="py-3 px-4">Key Tag ID</th>
                        <th className="py-3 px-4">Key Name &amp; Description</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Property</th>
                        <th className="py-3 px-4">Current Custody Status</th>
                        <th className="py-3 px-4">Circulation / Bundles</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/60">
                      {filteredMasterKeys.map((item) => (
                        <tr 
                          key={item.id}
                          className="hover:bg-neutral-800/40 transition-colors group"
                        >
                          {/* Tag ID */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-mono text-xs font-black text-lime-400 bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-lg inline-flex items-center gap-1">
                              <Hash className="w-3 h-3 text-neutral-500 shrink-0" />
                              <span>{item.keyTagId}</span>
                            </span>
                          </td>

                          {/* Key Name & Details */}
                          <td className="py-3 px-4 min-w-[180px]">
                            <div className="font-bold text-white text-xs">
                              {item.name}
                            </div>
                            {item.notes && (
                              <div className="text-[11px] text-neutral-400 italic mt-0.5">
                                {item.notes}
                              </div>
                            )}
                          </td>

                          {/* Category badge */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase border ${
                              item.category === 'room'
                                ? 'bg-lime-400/10 text-lime-400 border-lime-400/20'
                                : item.category === 'garage'
                                ? 'bg-amber-400/10 text-amber-400 border-amber-400/20'
                                : 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20'
                            }`}>
                              {item.typeLabel}
                            </span>
                          </td>

                          {/* Property */}
                          <td className="py-3 px-4 whitespace-nowrap text-neutral-300 font-medium">
                            {item.propertyName}
                          </td>

                          {/* Custody Status */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            {item.category === 'communal' ? (
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold px-2 py-0.5 bg-neutral-950 text-neutral-300 border border-neutral-800 rounded-md">
                                  {item.assignedQuantity} Issued
                                </span>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  item.availableQuantity > 0
                                    ? 'bg-lime-400/10 text-lime-400 border-lime-400/30'
                                    : 'bg-rose-400/10 text-rose-400 border-rose-400/30'
                                }`}>
                                  {item.availableQuantity > 0 ? `${item.availableQuantity} in Safe` : '0 Spares Left'}
                                </span>
                              </div>
                            ) : item.custodyStatus === 'issued' ? (
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5 font-bold text-lime-400 text-xs">
                                  <User className="w-3.5 h-3.5 shrink-0" />
                                  <span>{item.holderName}</span>
                                </div>
                                <span className="text-[10px] text-neutral-400 block font-mono">
                                  Unit {item.unitNumber} &bull; {item.leaseStatus ? 'Lease Certified' : 'Active'}
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-neutral-400">
                                <PackageCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                <span className="font-semibold text-xs text-neutral-300">In Office Key Safe</span>
                                <span className="text-[10px] text-neutral-500">(Available)</span>
                              </div>
                            )}
                          </td>

                          {/* Circulation / Bundled communal keys */}
                          <td className="py-3 px-4">
                            {item.category === 'communal' ? (
                              <div className="text-[11px] text-neutral-400">
                                {item.bundledKeyNumbers.length > 0 ? (
                                  <div className="flex flex-wrap gap-1 max-w-[200px]">
                                    {item.bundledKeyNumbers.map((roomNum, i) => (
                                      <span key={i} className="font-mono text-[9px] bg-neutral-950 text-lime-400 px-1.5 py-0.5 rounded border border-neutral-800">
                                        {roomNum}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="italic text-neutral-500">Not assigned to any bundle</span>
                                )}
                              </div>
                            ) : item.bundledKeyNumbers.length > 0 ? (
                              <div className="flex flex-wrap gap-1 max-w-[200px]">
                                {item.bundledKeyNumbers.map((bk, i) => (
                                  <span key={i} className="font-mono text-[9px] bg-neutral-950 text-cyan-400 px-1.5 py-0.5 rounded border border-neutral-800">
                                    #{bk}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-neutral-500 italic">Unit tag only</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* SUBVIEW 2: KEY TAG CUT-OUT STATION */}
        {/* ========================================================================= */}
        {subView === 'print_sheets' && (
          <div className="bg-neutral-900 rounded-3xl p-6 sm:p-8 border border-neutral-800 shadow-xl space-y-6">
            
            {/* Sheet Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800">
              <div>
                <span className="text-[10px] font-bold tracking-widest uppercase text-lime-400 block">
                  BILO PROPERTIES &bull; KEY TAG REGISTER
                </span>
                <h2 className="text-lg font-black text-white">
                  {tagProperty?.name || 'All Properties'} &bull; {tagProperty?.codePrefix}
                </h2>
                <p className="text-xs text-neutral-400">
                  {tagProperty?.address}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrintTagSheets}
                  className="px-5 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold rounded-xl text-xs shadow-md shadow-lime-400/20 flex items-center gap-2 transition-all cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-neutral-950 stroke-[2.5]" />
                  <span>Print All Tags on Paper</span>
                </button>
              </div>
            </div>

            {/* Grid of Key Tag Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              
              {/* 1. Room Tags with Bundled Communal Keys */}
              {tagRooms.map(room => {
                const bundledKeys = tagKeys.filter(k => 
                  room.assignedKeyIds && room.assignedKeyIds.includes(k.id)
                );

                return (
                  <div
                    key={room.id}
                    className="bg-neutral-950 border-2 border-dashed border-neutral-700 hover:border-lime-400 rounded-2xl p-4 flex flex-col justify-between min-h-[130px] text-left transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-neutral-400 font-semibold">
                        <span className="truncate max-w-[120px]">{getPropName(room.propertyId)}</span>
                        <span className="font-bold text-lime-400">
                          {room.type === 'bachelor' ? 'BACHELOR' : 'ROOM'}
                        </span>
                      </div>
                      
                      <div className="font-mono text-2xl font-black text-lime-400 tracking-tight mt-0.5">
                        {room.roomNumber}
                      </div>

                      <div className="mt-1 pt-1 border-t border-neutral-800 text-[10px] text-neutral-300 leading-tight">
                        <span className="font-semibold text-neutral-400">Bundle: </span>
                        {bundledKeys.length > 0 ? (
                          <span className="font-mono font-bold text-white">
                            {bundledKeys.map(bk => `#${bk.keyNumber}`).join(', ')}
                          </span>
                        ) : (
                          <span className="italic text-neutral-500">Unit Tag Only</span>
                        )}
                      </div>
                    </div>

                    <div className="border-t border-neutral-800 pt-1.5 flex items-center justify-between text-[10px] text-neutral-400 font-mono">
                      <span className="truncate">{room.name}</span>
                      <span className="shrink-0 font-bold text-lime-400">Bilo Prop</span>
                    </div>
                  </div>
                );
              })}

              {/* 2. Garage Bay Tags */}
              {tagGarages.map(garage => (
                <div
                  key={garage.id}
                  className="bg-neutral-950 border-2 border-dashed border-neutral-700 hover:border-amber-400 rounded-2xl p-4 flex flex-col justify-between min-h-[130px] text-left transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-neutral-400 font-semibold">
                      <span className="truncate max-w-[120px]">{getPropName(garage.propertyId)}</span>
                      <span className="font-bold text-amber-400">GARAGE</span>
                    </div>
                    
                    <div className="font-mono text-2xl font-black text-amber-400 tracking-tight mt-0.5">
                      {garage.code}
                    </div>

                    <div className="mt-1 pt-1 border-t border-neutral-800 text-[10px] text-neutral-400">
                      Vehicle Bay Access Key
                    </div>
                  </div>

                  <div className="border-t border-neutral-800 pt-1.5 flex items-center justify-between text-[10px] text-neutral-400 font-mono">
                    <span>{garage.name}</span>
                    <span className="shrink-0 font-bold text-amber-400">Bilo Prop</span>
                  </div>
                </div>
              ))}

              {/* 3. Standalone Communal Master Keys */}
              {tagKeys.map(key => (
                <div
                  key={key.id}
                  className="bg-neutral-950 border-2 border-dashed border-neutral-700 hover:border-cyan-400 rounded-2xl p-4 flex flex-col justify-between min-h-[130px] text-left transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-neutral-400 font-semibold">
                      <span className="truncate max-w-[120px]">{getPropName(key.propertyId)}</span>
                      <span className="font-bold text-cyan-400 uppercase">{key.type}</span>
                    </div>
                    
                    <div className="font-mono text-2xl font-black text-cyan-400 tracking-tight mt-0.5">
                      #{key.keyNumber}
                    </div>

                    <div className="mt-1 pt-1 border-t border-neutral-800 text-[10px] text-neutral-400">
                      Total {key.totalQuantity} copies minted
                    </div>
                  </div>

                  <div className="border-t border-neutral-800 pt-1.5 flex items-center justify-between text-[10px] text-neutral-400 font-mono">
                    <span className="truncate">{key.name}</span>
                    <span className="shrink-0 font-bold text-cyan-400">Bilo Prop</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SUBVIEW 3: KEY INVENTORY & PHYSICAL CIRCULATION (Room-Specific + Communal) */}
        {/* ========================================================================= */}
        {subView === 'inventory' && (
          <div className="space-y-6">
            
            {/* Key Inventory Summary banner */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Layers className="w-5 h-5 text-lime-400" />
                    <span>Physical Key Inventory &bull; {tagProperty?.name || 'All Properties'}</span>
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Track individual room-specific keys (doors, security trellis gates, bachelors) and communal property keys
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300">
                    Total Minted: <strong className="text-lime-400">{scopedAllKeys.reduce((acc, k) => acc + (k.totalQuantity || 1), 0)}</strong>
                  </span>
                  <span className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300">
                    Room Specific: <strong className="text-cyan-400">{scopedRoomSpecificKeys.length}</strong>
                  </span>
                  <span className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300">
                    Communal: <strong className="text-amber-400">{scopedCommunalKeys.length}</strong>
                  </span>

                  {onCreateKey && (
                    <button
                      onClick={() => {
                        setKeyScope('room_specific');
                        if (scopedRooms.length > 0) {
                          handleSelectKeyRoom(scopedRooms[0].id);
                        }
                        setShowAddModal(true);
                      }}
                      className="px-4 py-2 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-lime-400/20 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      <span>Log Key</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Scope filter tabs */}
              <div className="flex items-center gap-2 pt-2 border-t border-neutral-800 flex-wrap">
                <span className="text-[11px] text-neutral-400 font-semibold mr-1">Filter Inventory:</span>
                <button
                  onClick={() => setInventoryScopeFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    inventoryScopeFilter === 'all'
                      ? 'bg-neutral-800 text-white border border-neutral-700'
                      : 'text-neutral-400 hover:text-white bg-neutral-950/50'
                  }`}
                >
                  All Keys ({scopedAllKeys.length})
                </button>
                <button
                  onClick={() => setInventoryScopeFilter('room_specific')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    inventoryScopeFilter === 'room_specific'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-neutral-400 hover:text-white bg-neutral-950/50'
                  }`}
                >
                  Room Specific ({scopedRoomSpecificKeys.length})
                </button>
                <button
                  onClick={() => setInventoryScopeFilter('communal')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    inventoryScopeFilter === 'communal'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'text-neutral-400 hover:text-white bg-neutral-950/50'
                  }`}
                >
                  Communal Keys ({scopedCommunalKeys.length})
                </button>
              </div>
            </div>

            {/* Keys List */}
            {scopedAllKeys.length === 0 ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-neutral-800 text-lime-400 flex items-center justify-center mx-auto">
                  <KeyRound className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white">No Keys Logged in Registry Yet</h3>
                  <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                    Log room-specific keys (like bachelor entrance keys, security gates) or communal access keys (main gate remotes, alarm clickers).
                  </p>
                </div>
                {onCreateKey && (
                  <button
                    onClick={() => {
                      setKeyScope('room_specific');
                      setShowAddModal(true);
                    }}
                    className="px-5 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-bold rounded-xl text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Log First Key</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scopedAllKeys
                  .filter(k => 
                    inventoryScopeFilter === 'all' 
                      ? true 
                      : inventoryScopeFilter === 'room_specific' 
                        ? k.scope === 'room_specific' 
                        : k.scope !== 'room_specific'
                  )
                  .map(key => {
                    const isRoomSpecific = key.scope === 'room_specific';
                    const targetRoom = scopedRooms.find(r => r.id === key.roomId) 
                      || scopedRooms.find(r => r.assignedKeyIds && r.assignedKeyIds.includes(key.id));
                    
                    const assignedRooms = scopedRooms.filter(r => 
                      r.assignedKeyIds && r.assignedKeyIds.includes(key.id)
                    );

                    const total = key.totalQuantity || 1;
                    const assignedCount = isRoomSpecific 
                      ? (targetRoom?.status === 'occupied' ? 1 : 0)
                      : assignedRooms.length;
                    const available = Math.max(0, total - assignedCount);

                    return (
                      <div
                        key={key.id}
                        className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 shadow-lg flex flex-col justify-between space-y-4"
                      >
                        <div>
                          {/* Top Bar */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-sm font-black text-lime-400 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800">
                                #{key.keyNumber}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                                  isRoomSpecific
                                    ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                                    : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                }`}
                              >
                                {isRoomSpecific ? 'Room Specific' : 'Communal'}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded">
                                {key.type.replace('_', ' ')}
                              </span>
                            </div>

                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                                available > 0
                                  ? 'bg-lime-400/10 text-lime-400 border-lime-400/30'
                                  : 'bg-rose-400/10 text-rose-400 border-rose-400/30'
                              }`}
                            >
                              {available > 0 ? `${available} Spare in Cabinet` : 'All Issued'}
                            </span>
                          </div>

                          <h3 className="text-sm font-bold text-white flex items-center justify-between">
                            <span>{key.name}</span>
                            {targetRoom && (
                              <span className="text-xs font-mono text-cyan-400 font-normal">
                                {targetRoom.roomNumber} ({targetRoom.name})
                              </span>
                            )}
                          </h3>

                          {/* Circulation Bar */}
                          <div className="mt-3 p-3 bg-neutral-950 rounded-2xl border border-neutral-800 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-neutral-400">Circulation:</span>
                              <span className="font-bold text-white">
                                {assignedCount} issued &bull; {available} in cabinet
                              </span>
                            </div>

                            <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden flex">
                              <div
                                style={{ width: `${Math.min(100, (assignedCount / total) * 100)}%` }}
                                className="bg-amber-400 h-full"
                                title="Issued to tenant"
                              />
                              <div
                                style={{ width: `${Math.min(100, (available / total) * 100)}%` }}
                                className="bg-lime-400 h-full"
                                title="Available in cabinet"
                              />
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-neutral-400 pt-1">
                              <span>Total copies minted: <strong>{total}</strong></span>
                              {onUpdateKeyQuantity && (
                                <button
                                  onClick={() => {
                                    const val = prompt(`Update total copies for ${key.name}:`, String(total));
                                    if (val) {
                                      const n = Number(val);
                                      if (!isNaN(n) && n >= assignedCount) {
                                        onUpdateKeyQuantity(key.id, n);
                                      } else {
                                        alert(`Cannot set total below currently assigned count (${assignedCount}).`);
                                      }
                                    }
                                  }}
                                  className="text-lime-400 hover:underline cursor-pointer"
                                >
                                  Edit Total
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Unit Holder or Assigned Rooms */}
                          <div className="mt-3 pt-3 border-t border-neutral-800 text-xs">
                            {isRoomSpecific ? (
                              <div className="space-y-1">
                                <span className="text-neutral-400 block font-semibold text-[11px]">
                                  Dedicated Unit Assignment:
                                </span>
                                {targetRoom ? (
                                  <div className="flex items-center justify-between bg-neutral-950 p-2 rounded-xl border border-neutral-800 text-xs">
                                    <span className="font-mono text-cyan-400 font-bold">
                                      {targetRoom.roomNumber} - {targetRoom.name}
                                    </span>
                                    <span className="text-[11px] text-neutral-400">
                                      {targetRoom.status === 'occupied' ? (
                                        <span className="text-emerald-400 font-semibold">
                                          Occupied by {targetRoom.currentTenantName}
                                        </span>
                                      ) : (
                                        <span className="text-neutral-500 italic">
                                          Vacant (Key stored in cabinet)
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-neutral-500 italic text-[11px]">
                                    Not tied to a specific room document
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div>
                                <span className="text-neutral-400 block mb-1 font-semibold text-[11px]">
                                  Assigned to Room Bundles ({assignedRooms.length}):
                                </span>
                                {assignedRooms.length === 0 ? (
                                  <span className="text-neutral-500 italic text-[11px]">
                                    Not currently bundled into any room tag
                                  </span>
                                ) : (
                                  <div className="flex flex-wrap gap-1.5">
                                    {assignedRooms.map(r => (
                                      <span
                                        key={r.id}
                                        className="font-mono text-[10px] font-bold bg-neutral-950 text-lime-400 border border-neutral-800 px-2 py-0.5 rounded"
                                      >
                                        {r.roomNumber} ({r.currentTenantName || 'Vacant'})
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="pt-2 border-t border-neutral-800 flex items-center justify-between">
                          {isRoomSpecific && targetRoom && onAssignKeysToRoom && (
                            <button
                              onClick={() => {
                                setBundlingRoom(targetRoom);
                                setSelectedBundleKeyIds(targetRoom.assignedKeyIds || []);
                              }}
                              className="text-xs text-lime-400 hover:underline cursor-pointer flex items-center gap-1"
                            >
                              <Tag className="w-3.5 h-3.5" />
                              <span>Manage Unit Keys Bundle</span>
                            </button>
                          )}
                          {!isRoomSpecific && <div />}

                          {onDeleteKey && (
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete key ${key.name} (${key.keyNumber})?`)) {
                                  onDeleteKey(key.id);
                                }
                              }}
                              className="p-1.5 text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer ml-auto"
                              title="Delete Key"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* ROOM KEY BUNDLING MODAL */}
      {/* ========================================================================= */}
      {bundlingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-lg shadow-2xl p-6 space-y-4 my-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-lime-400" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    Bundle Keys for Unit {bundlingRoom.roomNumber}
                  </h3>
                  <p className="text-xs text-neutral-400">
                    {bundlingRoom.name} ({bundlingRoom.type}) &bull; Select keys included on tenant handover tag
                  </p>
                </div>
              </div>
              <button
                onClick={() => setBundlingRoom(null)}
                className="text-neutral-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              <p className="text-xs text-neutral-300">
                Check all keys that must be bundled onto this room&apos;s physical keyring upon assignment:
              </p>

              <div className="space-y-2">
                {scopedAllKeys.map(k => {
                  const isChecked = selectedBundleKeyIds.includes(k.id);
                  const isRoomKey = k.scope === 'room_specific';
                  return (
                    <label
                      key={k.id}
                      className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-neutral-950 border-lime-400/50'
                          : 'bg-neutral-950/50 border-neutral-800 hover:border-neutral-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={e => {
                          if (e.target.checked) {
                            setSelectedBundleKeyIds(prev => [...prev, k.id]);
                          } else {
                            setSelectedBundleKeyIds(prev => prev.filter(id => id !== k.id));
                          }
                        }}
                        className="mt-1 accent-lime-400 rounded"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-lime-400">
                            #{k.keyNumber}
                          </span>
                          <span className="text-xs font-semibold text-white">
                            {k.name}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                              isRoomKey
                                ? 'bg-cyan-500/20 text-cyan-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {isRoomKey ? 'Room Specific' : 'Communal'}
                          </span>
                        </div>
                        <span className="text-[11px] text-neutral-400 block mt-0.5">
                          {k.notes || `${k.type.replace('_', ' ')} key`}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-neutral-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBundlingRoom(null)}
                className="px-4 py-2 bg-neutral-800 text-neutral-300 rounded-xl font-semibold hover:bg-neutral-700 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingBundle}
                onClick={handleSaveRoomBundle}
                className="px-5 py-2 bg-lime-400 text-neutral-950 font-bold rounded-xl hover:bg-lime-300 text-xs cursor-pointer"
              >
                {savingBundle ? 'Saving...' : 'Save Unit Bundle'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* LOG NEW KEY MODAL (Room-Specific or Communal) */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-lg shadow-2xl p-6 space-y-4 my-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-lime-400" />
                <h3 className="text-base font-bold text-white">Log Physical Key into Registry</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-neutral-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateKeySubmit} className="space-y-4 text-xs">
              {/* 1. Scope Selector */}
              <div>
                <label className="block text-neutral-300 font-semibold mb-1.5">
                  Key Scope *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setKeyScope('room_specific');
                      if (!keyRoomId && scopedRooms.length > 0) {
                        handleSelectKeyRoom(scopedRooms[0].id);
                      }
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      keyScope === 'room_specific'
                        ? 'bg-cyan-500/10 border-cyan-400 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-cyan-400">
                      <DoorOpen className="w-4 h-4" />
                      <span>Room Specific Key</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      Assigned to an individual room, bachelor, or flat (multiple keys allowed)
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setKeyScope('communal');
                      setKeyType('gate');
                      setKeyQuantity(5);
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      keyScope === 'communal'
                        ? 'bg-amber-500/10 border-amber-400 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-amber-400">
                      <KeyRound className="w-4 h-4" />
                      <span>Communal Key</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1">
                      Shared property access (main gate, refuse area, alarm remotes)
                    </p>
                  </button>
                </div>
              </div>

              {/* 2. Target Room (If Room Specific) */}
              {keyScope === 'room_specific' && (
                <div className="space-y-2 bg-neutral-950 p-3 rounded-2xl border border-neutral-800">
                  <label className="block text-neutral-300 font-semibold">
                    Target Room / Bachelor Unit *
                  </label>
                  <select
                    value={keyRoomId ?? ''}
                    onChange={e => handleSelectKeyRoom(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs font-semibold focus:border-lime-400 focus:outline-none"
                  >
                    <option value="">-- Select Room / Bachelor --</option>
                    {scopedRooms.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.roomNumber} - {r.name} ({r.type === 'bachelor' ? 'Bachelor Unit' : 'Room'})
                      </option>
                    ))}
                  </select>

                  {/* Preset quick buttons for room keys */}
                  <div className="pt-2">
                    <span className="text-[10px] text-neutral-400 block mb-1 font-semibold">
                      Quick Key Types for Unit:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleApplyRoomPreset('Entrance Door Key', 'DOOR', 'room_door')}
                        className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                      >
                        + Entrance Door
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyRoomPreset('Security Trellis Gate', 'GATE', 'security_gate')}
                        className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-cyan-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                      >
                        + Security Gate
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyRoomPreset('Balcony / Patio Key', 'BALCONY', 'other')}
                        className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                      >
                        + Balcony Key
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyRoomPreset('Postbox Key', 'POST', 'postbox')}
                        className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                      >
                        + Postbox Key
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyRoomPreset('Burglar Bar Key', 'BURG', 'other')}
                        className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                      >
                        + Burglar Bar Key
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Quick communal presets */}
              {keyScope === 'communal' && (
                <div className="space-y-1 bg-neutral-950 p-3 rounded-2xl border border-neutral-800">
                  <span className="text-[10px] text-neutral-400 block font-semibold mb-1">
                    Quick Communal Presets:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplyCommunalPreset('Main Motor Gate Remote', 'MG-REMOTE', 'gate', 8)}
                      className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-amber-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                    >
                      + Main Gate Remote
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyCommunalPreset('Front Security Gate Key', 'FRONT-GATE', 'front_door', 8)}
                      className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                    >
                      + Front Gate Key
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyCommunalPreset('Kitchen / Back Door Key', 'BACK-DOOR', 'back_door', 8)}
                      className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                    >
                      + Kitchen Door
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyCommunalPreset('Refuse Area / Bin Gate', 'REFUSE', 'refuse', 4)}
                      className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                    >
                      + Refuse Area
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyCommunalPreset('Alarm Remote / Panic Button', 'ALARM', 'alarm', 6)}
                      className="px-2 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 rounded-lg text-[10px] border border-neutral-800 cursor-pointer"
                    >
                      + Alarm Remote
                    </button>
                  </div>
                </div>
              )}

              {/* Key Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Key Description *</label>
                  <input
                    type="text"
                    required
                    placeholder={keyScope === 'room_specific' ? "e.g. Unit 3 Security Gate" : "e.g. Main Motor Gate Remote"}
                    value={keyName ?? ''}
                    onChange={e => setKeyName(e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Key Code / Tag Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. IRIS-R1-GATE"
                    value={keyNumber ?? ''}
                    onChange={e => setKeyNumber(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-lime-400 text-xs font-bold"
                  />
                </div>
              </div>

              {/* Category & Quantity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Key Category</label>
                  <select
                    value={keyType ?? 'room_door'}
                    onChange={e => setKeyType(e.target.value as PropertyKeyType)}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs"
                  >
                    {keyScope === 'room_specific' ? (
                      <>
                        <option value="room_door">Room / Unit Door Key</option>
                        <option value="security_gate">Security Trellis Gate</option>
                        <option value="postbox">Postbox Key</option>
                        <option value="other">Other Unit Specific Key</option>
                      </>
                    ) : (
                      <>
                        <option value="gate">Main Gate Remote / Key</option>
                        <option value="front_door">Front Security Gate / Door</option>
                        <option value="back_door">Kitchen / Back Door</option>
                        <option value="refuse">Refuse Area / Bin Gate</option>
                        <option value="alarm">Alarm Remote / Panic Tag</option>
                        <option value="garage">Garage Remote / Clicker</option>
                        <option value="other">Other Communal Key</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Total Copies Minted *</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={Number.isNaN(keyQuantity) ? '' : (keyQuantity ?? '')}
                    onChange={e => setKeyQuantity(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs font-bold"
                  />
                  <span className="text-[10px] text-neutral-500 mt-0.5 block">
                    {keyScope === 'room_specific' ? 'Usually 2: 1 for tenant, 1 spare' : 'Total physical copies minted'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-neutral-300 font-semibold mb-1">Internal Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Yale 5-pin cylinder key, copy in cabinet hook #4"
                  value={keyNotes ?? ''}
                  onChange={e => setKeyNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs"
                />
              </div>

              <div className="pt-3 border-t border-neutral-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-neutral-800 text-neutral-300 rounded-xl font-semibold hover:bg-neutral-700 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingKey}
                  className="px-5 py-2 bg-lime-400 text-neutral-950 font-bold rounded-xl hover:bg-lime-300 text-xs cursor-pointer"
                >
                  {savingKey ? 'Logging...' : 'Save to Registry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
