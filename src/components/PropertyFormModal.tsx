import React, { useState, useEffect } from 'react';
import { 
  X, 
  Building2, 
  Home, 
  DoorOpen, 
  KeyRound, 
  Car, 
  Bath, 
  UtensilsCrossed, 
  Plus, 
  Trash2, 
  Sparkles, 
  Check, 
  DollarSign, 
  Info,
  Layers,
  HelpCircle,
  Tag
} from 'lucide-react';
import { Property, Room, GarageBay, PropertyClassification, RoomType, AdditionalKeyTag } from '../types';
import { generateCodePrefix, generateRoomKeyTag, generateGarageKeyTag } from '../utils/keyTagGenerator';
import { useAuth } from '../context/AuthContext';

interface RoomDraft {
  id?: string;
  roomNumber: string;
  name: string;
  type: RoomType;
  price: number;
  status: 'open' | 'occupied' | 'maintenance';
  notes?: string;
  isCustomizedCode?: boolean;
}

interface GarageDraft {
  id?: string;
  code: string;
  name: string;
  status: 'available' | 'assigned';
}

interface PropertyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    property: Omit<Property, 'id' | 'createdAt' | 'updatedAt'>,
    rooms: Array<Omit<Room, 'id' | 'propertyId' | 'createdAt' | 'updatedAt'>>,
    garages: Array<Omit<GarageBay, 'id' | 'propertyId'>>,
    existingId?: string
  ) => Promise<void>;
  existingProperty?: Property | null;
  existingRooms?: Room[];
  existingGarages?: GarageBay[];
}

export const PropertyFormModal: React.FC<PropertyFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  existingProperty,
  existingRooms = [],
  existingGarages = [],
}) => {
  const { currentUser } = useAuth();

  // Basic Property State
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [codePrefix, setCodePrefix] = useState('');
  const [classification, setClassification] = useState<PropertyClassification>('commune');
  const [fullUnitPrice, setFullUnitPrice] = useState<number>(12000);
  const [totalRoomsCount, setTotalRoomsCount] = useState<number>(6);
  
  // Amenities & facilities
  const [hasGarage, setHasGarage] = useState(true);
  const [garageDoorsCount, setGarageDoorsCount] = useState<number>(2);
  const [sharedBathrooms, setSharedBathrooms] = useState<number>(2);
  const [sharedToilets, setSharedToilets] = useState<number>(2);
  const [sharedKitchens, setSharedKitchens] = useState<number>(1);
  const [description, setDescription] = useState('');

  // Generated / Editable Room sections
  const [roomDrafts, setRoomDrafts] = useState<RoomDraft[]>([]);
  const [garageDrafts, setGarageDrafts] = useState<GarageDraft[]>([]);
  const [additionalKeyTags, setAdditionalKeyTags] = useState<AdditionalKeyTag[]>([]);
  const [saving, setSaving] = useState(false);

  // Initialize form when opened or when existingProperty changes
  useEffect(() => {
    if (!isOpen) return;

    if (existingProperty) {
      setName(existingProperty.name || '');
      setAddress(existingProperty.address || '');
      setCodePrefix(existingProperty.codePrefix || 'BP');
      setClassification(existingProperty.classification || 'commune');
      setFullUnitPrice(Number(existingProperty.fullUnitPrice) || 12000);
      setTotalRoomsCount(Number(existingProperty.totalRooms) || 4);
      setHasGarage(Boolean(existingProperty.hasGarage));
      setGarageDoorsCount(Number(existingProperty.garageDoorsCount) || 0);
      setSharedBathrooms(Number(existingProperty.sharedBathrooms) || 0);
      setSharedToilets(Number(existingProperty.sharedToilets) || 0);
      setSharedKitchens(Number(existingProperty.sharedKitchens) || 0);
      setDescription(existingProperty.description || '');
      setAdditionalKeyTags(
        (existingProperty.additionalKeyTags || []).map(tag => ({
          ...tag,
          name: tag.name || '',
          code: tag.code || '',
        }))
      );

      if (existingRooms.length > 0) {
        setRoomDrafts(
          existingRooms.map(r => ({
            id: r.id,
            roomNumber: r.roomNumber || '',
            name: r.name || '',
            type: r.type || 'room',
            price: Number(r.price) || 2600,
            status: r.status || 'open',
            notes: r.notes || '',
            isCustomizedCode: true,
          }))
        );
      }

      if (existingGarages.length > 0) {
        setGarageDrafts(
          existingGarages.map(g => ({
            id: g.id,
            code: g.code || '',
            name: g.name || '',
            status: g.status || 'available',
          }))
        );
      }
    } else {
      // Reset for new property
      setName('');
      setAddress('');
      setCodePrefix('BP');
      setClassification('commune');
      setFullUnitPrice(12000);
      setTotalRoomsCount(4);
      setHasGarage(true);
      setGarageDoorsCount(1);
      setSharedBathrooms(2);
      setSharedToilets(2);
      setSharedKitchens(1);
      setDescription('');
      setAdditionalKeyTags([]);
      generateRoomsForCount(4, 'BP');
      generateGaragesForCount(1, 'BP');
    }
  }, [existingProperty, isOpen]);

  // Handle property name typing to suggest prefix
  const handleNameChange = (val: string) => {
    setName(val);
    if (!existingProperty) {
      const suggested = generateCodePrefix(val);
      setCodePrefix(suggested);
      generateRoomsForCount(totalRoomsCount, suggested);
      if (hasGarage) generateGaragesForCount(garageDoorsCount, suggested);
    }
  };

  const handlePrefixChange = (val: string) => {
    const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    setCodePrefix(clean);
    updateDraftCodesWithPrefix(clean);
  };

  const updateDraftCodesWithPrefix = (prefix: string) => {
    setRoomDrafts(prev =>
      prev.map((r, i) => ({
        ...r,
        roomNumber: r.isCustomizedCode ? r.roomNumber : generateRoomKeyTag(prefix, r.type, i + 1),
      }))
    );
    setGarageDrafts(prev =>
      prev.map((g, i) => ({
        ...g,
        code: generateGarageKeyTag(prefix, i + 1),
      }))
    );
  };

  const generateRoomsForCount = (count: number, prefix: string) => {
    const current = [...roomDrafts];
    const newDrafts: RoomDraft[] = [];

    for (let i = 0; i < count; i++) {
      if (current[i]) {
        newDrafts.push(current[i]);
      } else {
        const roomType: RoomType = i === 0 ? 'bachelor' : 'room';
        newDrafts.push({
          roomNumber: generateRoomKeyTag(prefix, roomType, i + 1),
          name: `${roomType === 'bachelor' ? 'Bachelor Unit' : 'Room'} ${i + 1}`,
          type: roomType,
          price: roomType === 'bachelor' ? 4500 : 3200,
          status: 'open',
          isCustomizedCode: false,
        });
      }
    }
    setRoomDrafts(newDrafts);
  };

  const generateGaragesForCount = (count: number, prefix: string) => {
    const current = [...garageDrafts];
    const newGarages: GarageDraft[] = [];

    for (let i = 0; i < count; i++) {
      if (current[i]) {
        newGarages.push(current[i]);
      } else {
        newGarages.push({
          code: generateGarageKeyTag(prefix, i + 1),
          name: `Garage Bay ${i + 1}`,
          status: 'available',
        });
      }
    }
    setGarageDrafts(newGarages);
  };

  const handleRoomCountChange = (count: number) => {
    if (Number.isNaN(count)) return;
    const safeCount = Math.max(1, Math.min(50, count));
    setTotalRoomsCount(safeCount);
    generateRoomsForCount(safeCount, codePrefix);
  };

  const handleGarageCountChange = (count: number) => {
    if (Number.isNaN(count)) return;
    const safeCount = Math.max(0, Math.min(10, count));
    setGarageDoorsCount(safeCount);
    generateGaragesForCount(safeCount, codePrefix);
  };

  const handleRoomTypeChange = (index: number, newType: RoomType) => {
    setRoomDrafts(prev => {
      const updated = [...prev];
      const target = updated[index];
      const autoCode = generateRoomKeyTag(codePrefix, newType, index + 1);
      
      updated[index] = {
        ...target,
        type: newType,
        roomNumber: target.isCustomizedCode ? target.roomNumber : autoCode,
        name: target.name.startsWith('Room') || target.name.startsWith('Bachelor')
          ? `${newType === 'bachelor' ? 'Bachelor Unit' : 'Room'} ${index + 1}`
          : target.name,
        price: target.price || (newType === 'bachelor' ? 4500 : 3200),
      };
      return updated;
    });
  };

  const updateRoomField = (index: number, field: keyof RoomDraft, val: any) => {
    setRoomDrafts(prev => {
      const updated = [...prev];
      let safeVal = val;
      if (field === 'price') {
        safeVal = Number.isNaN(val) ? 0 : val;
      } else if (val === null || val === undefined) {
        safeVal = '';
      }
      updated[index] = {
        ...updated[index],
        [field]: safeVal,
        ...(field === 'roomNumber' ? { isCustomizedCode: true } : {}),
      };
      return updated;
    });
  };

  const updateGarageField = (index: number, field: keyof GarageDraft, val: any) => {
    setGarageDrafts(prev => {
      const updated = [...prev];
      const safeVal = val === null || val === undefined ? '' : val;
      updated[index] = {
        ...updated[index],
        [field]: safeVal,
      };
      return updated;
    });
  };

  // Additional manual key tags management
  const addAdditionalKeyTag = () => {
    const newTag: AdditionalKeyTag = {
      id: `tag-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      code: `${codePrefix || 'BP'}-GATE`,
      name: 'Main Motor Gate Remote',
      category: 'gate',
      notes: 'Handed over on arrival',
    };
    setAdditionalKeyTags(prev => [...prev, newTag]);
  };

  const updateAdditionalKeyTag = (index: number, field: keyof AdditionalKeyTag, val: any) => {
    setAdditionalKeyTags(prev => {
      const updated = [...prev];
      const safeVal = val === null || val === undefined ? '' : val;
      updated[index] = { ...updated[index], [field]: safeVal };
      return updated;
    });
  };

  const removeAdditionalKeyTag = (index: number) => {
    setAdditionalKeyTags(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Please enter a property name');
      return;
    }

    setSaving(true);
    try {
      const propertyPayload: Omit<Property, 'id' | 'createdAt' | 'updatedAt'> = {
        ownerId: currentUser?.id || 'admin-bakayise',
        name: name.trim(),
        codePrefix: codePrefix.toUpperCase().trim() || 'BP',
        address: address.trim() || `${name.trim()} Main Address`,
        classification,
        fullUnitPrice: classification === 'flat' ? Number(fullUnitPrice) : undefined,
        totalRooms: roomDrafts.length,
        hasGarage,
        garageDoorsCount: hasGarage ? garageDoorsCount : 0,
        sharedBathrooms: Number(sharedBathrooms),
        sharedToilets: Number(sharedToilets),
        sharedKitchens: Number(sharedKitchens),
        description: description.trim(),
        additionalKeyTags,
        amenities: [
          hasGarage ? `${garageDoorsCount} Garage Bay(s)` : 'No Garage',
          classification === 'commune' ? `${sharedBathrooms} Shared Bathrooms` : 'Private Flat',
          classification === 'commune' ? `${sharedToilets} Shared Toilets` : '',
          'Key Tag Identifiers',
        ].filter(Boolean),
      };

      const roomsPayload = roomDrafts.map((rd, i) => ({
        id: rd.id,
        roomNumber: rd.roomNumber.trim() || generateRoomKeyTag(codePrefix, rd.type, i + 1),
        name: rd.name.trim() || `Room ${i + 1}`,
        type: rd.type,
        price: Number(rd.price) || (rd.type === 'bachelor' ? 4500 : 3200),
        status: rd.status || 'open',
        keyTagId: rd.roomNumber.trim() || generateRoomKeyTag(codePrefix, rd.type, i + 1),
        notes: rd.notes || '',
        photos: [],
      }));

      const garagesPayload = hasGarage
        ? garageDrafts.map((gd, i) => ({
            id: gd.id,
            code: gd.code.trim() || generateGarageKeyTag(codePrefix, i + 1),
            name: gd.name.trim() || `Garage ${i + 1}`,
            status: gd.status || 'available',
            keyTagId: gd.code.trim() || generateGarageKeyTag(codePrefix, i + 1),
          }))
        : [];

      await onSave(propertyPayload, roomsPayload, garagesPayload, existingProperty?.id);
      onClose();
    } catch (err) {
      console.error('Error saving property:', err);
      alert('Error saving property. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/80 backdrop-blur-md overflow-y-auto">
      <div 
        className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden my-6 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-lime-400 text-neutral-950 flex items-center justify-center font-bold shadow-md shadow-lime-400/20">
              <Building2 className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-tight">
                {existingProperty ? 'Edit Property & Units' : 'Add New Property'}
              </h2>
              <p className="text-xs text-neutral-400">
                Configure rooms, key tag prefixes, shared amenities, and manual keys
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Scroll Area */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 flex-1 text-neutral-200 text-xs">
          
          {/* Section 1: Property Identity & Classification */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-neutral-800">
              <Building2 className="w-4 h-4 text-lime-400" />
              <span className="font-bold text-sm text-white">1. Property Identity & Code Prefix</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Property Name *
                </label>
                <input
                  type="text"
                  required
                  value={name ?? ''}
                  onChange={e => handleNameChange(e.target.value)}
                  placeholder="e.g. Iris Commune, Brooklyn Flat"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Key Tag Code Prefix (Letters only, 2-6 chars) *
                </label>
                <input
                  type="text"
                  required
                  value={codePrefix ?? ''}
                  onChange={e => handlePrefixChange(e.target.value)}
                  placeholder="e.g. IRIS, BK"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-sm uppercase text-lime-400 font-bold focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  value={address ?? ''}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="e.g. 14 Iris Street, Pretoria"
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Property Classification
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setClassification('commune')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      classification === 'commune'
                        ? 'bg-lime-400 text-neutral-950 border-lime-400 shadow-md shadow-lime-400/20'
                        : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:border-neutral-700'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>Commune</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClassification('flat')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      classification === 'flat'
                        ? 'bg-lime-400 text-neutral-950 border-lime-400 shadow-md shadow-lime-400/20'
                        : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:border-neutral-700'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>Flat / Unit</span>
                  </button>
                </div>
              </div>
            </div>

            {classification === 'flat' && (
              <div className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-white block">Full Unit Monthly Rent</span>
                  <span className="text-[11px] text-neutral-400">If leased as an entire whole apartment/house</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-neutral-400 font-bold">R</span>
                  <input
                    type="number"
                    value={Number.isNaN(fullUnitPrice) ? '' : (fullUnitPrice ?? '')}
                    onChange={e => setFullUnitPrice(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                    className="w-28 px-3 py-1.5 bg-neutral-900 border border-neutral-700 rounded-lg font-bold text-lime-400 text-right focus:outline-none focus:border-lime-400"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Shared Amenities */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-neutral-800">
              <Bath className="w-4 h-4 text-lime-400" />
              <span className="font-bold text-sm text-white">2. Shared Facilities & Bathrooms</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-neutral-400 mb-1">Shared Bathrooms</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={Number.isNaN(sharedBathrooms) ? '' : (sharedBathrooms ?? '')}
                  onChange={e => setSharedBathrooms(e.target.value === '' ? 0 : Number(e.target.value))}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white font-bold"
                />
              </div>

              <div>
                <label className="block text-neutral-400 mb-1">Shared Toilets</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={Number.isNaN(sharedToilets) ? '' : (sharedToilets ?? '')}
                  onChange={e => setSharedToilets(e.target.value === '' ? 0 : Number(e.target.value))}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white font-bold"
                />
              </div>

              <div>
                <label className="block text-neutral-400 mb-1">Communal Kitchens</label>
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={Number.isNaN(sharedKitchens) ? '' : (sharedKitchens ?? '')}
                  onChange={e => setSharedKitchens(e.target.value === '' ? 0 : Number(e.target.value))}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white font-bold"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Rooms & Bachelors with Key Tag Codes */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <DoorOpen className="w-4 h-4 text-lime-400" />
                <span className="font-bold text-sm text-white">3. Rooms & Bachelor Units ({roomDrafts.length})</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-neutral-400">Total Rooms:</span>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={Number.isNaN(totalRoomsCount) ? '' : (totalRoomsCount ?? '')}
                  onChange={e => handleRoomCountChange(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                  className="w-16 px-2 py-1 bg-neutral-950 border border-neutral-800 rounded-lg text-white font-bold text-center"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {roomDrafts.map((rd, index) => (
                <div 
                  key={index}
                  className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800/90 flex flex-wrap items-center gap-3 justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-neutral-800 text-neutral-400 text-xs font-bold flex items-center justify-center">
                      {index + 1}
                    </span>

                    {/* Room Type Selector */}
                    <div className="flex bg-neutral-900 rounded-lg p-0.5 border border-neutral-800">
                      <button
                        type="button"
                        onClick={() => handleRoomTypeChange(index, 'room')}
                        className={`px-2 py-1 text-[11px] font-bold rounded ${
                          rd.type === 'room' ? 'bg-lime-400 text-neutral-950' : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        Room
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoomTypeChange(index, 'bachelor')}
                        className={`px-2 py-1 text-[11px] font-bold rounded ${
                          rd.type === 'bachelor' ? 'bg-lime-400 text-neutral-950' : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        Bachelor
                      </button>
                    </div>

                    {/* Key Tag Code (Editable) */}
                    <div className="flex items-center gap-1 bg-neutral-900 px-2 py-1 rounded-lg border border-neutral-800">
                      <KeyRound className="w-3.5 h-3.5 text-lime-400" />
                      <input
                        type="text"
                        value={rd.roomNumber ?? ''}
                        onChange={e => updateRoomField(index, 'roomNumber', e.target.value.toUpperCase())}
                        className="bg-transparent font-mono text-xs font-bold text-lime-400 w-24 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Display Name */}
                    <input
                      type="text"
                      value={rd.name ?? ''}
                      onChange={e => updateRoomField(index, 'name', e.target.value)}
                      placeholder="Room Name"
                      className="bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded-lg text-xs text-white w-32 focus:outline-none focus:border-lime-400"
                    />

                    {/* Price */}
                    <div className="flex items-center gap-1 bg-neutral-900 px-2 py-1 rounded-lg border border-neutral-800">
                      <span className="text-neutral-500 text-[10px]">R</span>
                      <input
                        type="number"
                        value={Number.isNaN(rd.price) ? '' : (rd.price ?? '')}
                        onChange={e => updateRoomField(index, 'price', e.target.value === '' ? ('' as any) : Number(e.target.value))}
                        className="bg-transparent text-xs font-bold text-white w-16 text-right focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Parking & Garage Key Tags */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <Car className="w-4 h-4 text-lime-400" />
                <span className="font-bold text-sm text-white">4. Parking Garage Bays & Key Tags</span>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasGarage}
                  onChange={e => {
                    setHasGarage(e.target.checked);
                    if (e.target.checked && garageDoorsCount === 0) handleGarageCountChange(1);
                  }}
                  className="rounded border-neutral-700 text-lime-400 focus:ring-lime-400"
                />
                <span className="text-xs font-semibold text-white">Includes Garage</span>
              </label>
            </div>

            {hasGarage && (
              <div className="space-y-3 bg-neutral-950 p-4 rounded-2xl border border-neutral-800">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400">Number of Garage Bays:</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={Number.isNaN(garageDoorsCount) ? '' : (garageDoorsCount ?? '')}
                    onChange={e => handleGarageCountChange(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                    className="w-16 px-2 py-1 bg-neutral-900 border border-neutral-800 rounded-lg text-white font-bold text-center"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {garageDrafts.map((gd, idx) => (
                    <div key={idx} className="p-2.5 bg-neutral-900 rounded-xl border border-neutral-800 flex items-center justify-between">
                      <input
                        type="text"
                        value={gd.name ?? ''}
                        onChange={e => updateGarageField(idx, 'name', e.target.value)}
                        className="bg-transparent text-xs font-bold text-white focus:outline-none"
                      />
                      <div className="flex items-center gap-1 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800">
                        <KeyRound className="w-3 h-3 text-lime-400" />
                        <input
                          type="text"
                          value={gd.code ?? ''}
                          onChange={e => updateGarageField(idx, 'code', e.target.value.toUpperCase())}
                          className="bg-transparent font-mono text-xs font-bold text-lime-400 w-20 focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Additional Custom Key Tags (Manual additions like Gate Remotes, Pedestrian Keys) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-lime-400" />
                <span className="font-bold text-sm text-white">5. Additional Manual Key Tags (Remotes, Pedestrian Gates, etc.)</span>
              </div>

              <button
                type="button"
                onClick={addAdditionalKeyTag}
                className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-750 text-lime-400 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Key Tag</span>
              </button>
            </div>

            {additionalKeyTags.length === 0 ? (
              <p className="text-neutral-500 text-xs italic">
                No custom additional key tags added. You can add extra tags for front gate remotes, pedestrian gates, alarm pads, or refuse keys.
              </p>
            ) : (
              <div className="space-y-2">
                {additionalKeyTags.map((tag, idx) => (
                  <div key={tag.id || idx} className="p-3 bg-neutral-950 rounded-xl border border-neutral-800 flex flex-wrap items-center gap-2 justify-between">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <input
                        type="text"
                        value={tag.name ?? ''}
                        onChange={e => updateAdditionalKeyTag(idx, 'name', e.target.value)}
                        placeholder="Tag Description (e.g. Front Gate Remote)"
                        className="bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded-lg text-xs text-white flex-1 focus:outline-none focus:border-lime-400"
                      />
                      <input
                        type="text"
                        value={tag.code ?? ''}
                        onChange={e => updateAdditionalKeyTag(idx, 'code', e.target.value.toUpperCase())}
                        placeholder="Code (e.g. IRIS-GATE)"
                        className="bg-neutral-900 border border-neutral-800 px-2.5 py-1 rounded-lg font-mono text-xs font-bold text-lime-400 w-28 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAdditionalKeyTag(idx)}
                      className="p-1.5 text-neutral-500 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 6: Description */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-300">
              General Property Notes
            </label>
            <textarea
              rows={2}
              value={description ?? ''}
              onChange={e => setDescription(e.target.value)}
              placeholder="e.g. Quiet student commune close to university, includes high-speed Wi-Fi..."
              className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
            />
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-neutral-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-750 text-neutral-300 text-xs font-bold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-neutral-950 text-xs font-extrabold shadow-md shadow-lime-400/20 transition-all cursor-pointer"
            >
              {saving ? 'Saving...' : existingProperty ? 'Update Property' : 'Save Property & Key Tags'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
