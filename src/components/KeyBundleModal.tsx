import React, { useState, useEffect } from 'react';
import { 
  X, 
  KeyRound, 
  DoorOpen, 
  Plus, 
  Check, 
  AlertCircle, 
  ShieldCheck, 
  Layers,
  Sparkles
} from 'lucide-react';
import { Room, Property, PropertyKey, PropertyKeyType } from '../types';

interface KeyBundleModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: Room | null;
  property: Property | null;
  propertyKeys: PropertyKey[];
  onSave: (roomId: string, assignedKeyIds: string[]) => Promise<void>;
  onCreateKey: (keyData: {
    propertyId: string;
    name: string;
    keyNumber: string;
    type: PropertyKeyType;
    totalQuantity: number;
    notes?: string;
  }) => Promise<PropertyKey>;
}

export const KeyBundleModal: React.FC<KeyBundleModalProps> = ({
  isOpen,
  onClose,
  room,
  property,
  propertyKeys,
  onSave,
  onCreateKey,
}) => {
  if (!isOpen || !room) return null;

  const effectiveProperty: Property = property || {
    id: room.propertyId || 'prop-default',
    ownerId: 'default_admin',
    name: 'Main Residence',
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

  const [selectedKeyIds, setSelectedKeyIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [showAddKeyForm, setShowAddKeyForm] = useState(false);

  // New key form state
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyNumber, setNewKeyNumber] = useState('');
  const [newKeyType, setNewKeyType] = useState<PropertyKeyType>('gate');
  const [newKeyQuantity, setNewKeyQuantity] = useState<number>(5);
  const [creatingKey, setCreatingKey] = useState(false);

  useEffect(() => {
    setSelectedKeyIds(room.assignedKeyIds || []);
  }, [room]);

  // Keys relevant to this property
  const relevantKeys = propertyKeys.filter(k => k.propertyId === effectiveProperty.id);

  const toggleKey = (keyId: string) => {
    const isCurrentlySelected = selectedKeyIds.includes(keyId);
    if (isCurrentlySelected) {
      setSelectedKeyIds(selectedKeyIds.filter(id => id !== keyId));
    } else {
      const keyObj = relevantKeys.find(k => k.id === keyId);
      if (keyObj && keyObj.availableQuantity <= 0) {
        alert(`Cannot assign ${keyObj.name}. No spare keys are currently available (0 of ${keyObj.totalQuantity} available).`);
        return;
      }
      setSelectedKeyIds([...selectedKeyIds, keyId]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(room.id, selectedKeyIds);
      onClose();
    } catch (e) {
      console.error(e);
      alert('Failed to update key bundle.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNewKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim() || !newKeyNumber.trim() || newKeyQuantity < 1) {
      alert('Please fill all key fields with valid values.');
      return;
    }

    setCreatingKey(true);
    try {
      const created = await onCreateKey({
        propertyId: effectiveProperty.id,
        name: newKeyName.trim(),
        keyNumber: newKeyNumber.trim().toUpperCase(),
        type: newKeyType,
        totalQuantity: Number(newKeyQuantity),
      });

      // Automatically bundle this newly created key into this room!
      setSelectedKeyIds(prev => [...prev, created.id]);
      setNewKeyName('');
      setNewKeyNumber('');
      setNewKeyQuantity(5);
      setShowAddKeyForm(false);
    } catch (e) {
      console.error(e);
      alert('Failed to log new communal key.');
    } finally {
      setCreatingKey(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden my-6">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/40">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-lime-400 text-neutral-950 flex items-center justify-center font-bold shadow-md shadow-lime-400/20">
              <Layers className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white leading-tight">
                Configure Room Key Tag Bundle
              </h2>
              <p className="text-xs text-neutral-400">
                Assign communal keys (gates, front door, refuse) to {room.roomNumber}&apos;s primary tag
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Room Header Info */}
        <div className="px-6 py-3 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <DoorOpen className="w-4 h-4 text-lime-400" />
            <span className="font-mono font-bold text-lime-400">{room.roomNumber}</span>
            <span className="text-neutral-300 font-medium">({room.name})</span>
            <span className="text-[10px] uppercase font-bold bg-neutral-800 px-2 py-0.5 rounded text-neutral-300">
              {room.type}
            </span>
          </div>
          <span className="text-neutral-400 font-medium">{effectiveProperty.name}</span>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs max-h-[65vh] overflow-y-auto">
          
          {/* 1. Primary Room Tag (Auto Included) */}
          <div className="p-3.5 bg-neutral-950 rounded-2xl border border-lime-500/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-lime-400/10 text-lime-400 flex items-center justify-center font-bold font-mono text-xs">
                #1
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-lime-400 block">
                  Primary Unit Tag (Auto Included)
                </span>
                <span className="font-mono font-bold text-white text-sm">
                  {room.roomNumber}
                </span>
                <span className="text-[11px] text-neutral-400 block">
                  Room door cylinder key &amp; main tag ring
                </span>
              </div>
            </div>

            <span className="px-2.5 py-1 bg-lime-400/20 text-lime-400 rounded-lg text-[10px] font-bold border border-lime-400/30">
              Default Tag
            </span>
          </div>

          {/* 2. Communal Keys List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-white flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-lime-400" />
                  <span>Communal Household Keys</span>
                </h3>
                <p className="text-[11px] text-neutral-400">
                  Select which property keys are assigned to this room tag bundle. Available quantities decrease automatically.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddKeyForm(!showAddKeyForm)}
                className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-750 text-lime-400 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddKeyForm ? 'Cancel' : 'Log New Key'}</span>
              </button>
            </div>

            {/* Quick Create New Key Form */}
            {showAddKeyForm && (
              <form onSubmit={handleCreateNewKey} className="p-4 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-3">
                <div className="flex items-center gap-1.5 text-lime-400 font-bold text-xs">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Log New Physical Communal Key for {effectiveProperty.name}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-neutral-400 text-[11px] mb-1">Key Description *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Main Gate Key"
                      value={newKeyName ?? ''}
                      onChange={e => setNewKeyName(e.target.value)}
                      className="w-full px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-neutral-400 text-[11px] mb-1">Key Number / Code *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. MG-01"
                      value={newKeyNumber ?? ''}
                      onChange={e => setNewKeyNumber(e.target.value.toUpperCase())}
                      className="w-full px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-lime-400 text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-neutral-400 text-[11px] mb-1">Key Category</label>
                    <select
                      value={newKeyType ?? 'gate'}
                      onChange={e => setNewKeyType(e.target.value as PropertyKeyType)}
                      className="w-full px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs"
                    >
                      <option value="gate">Gate Key / Remote</option>
                      <option value="front_door">Front Door Communal</option>
                      <option value="security_gate">Security Gate Key</option>
                      <option value="refuse">Refuse Area Key</option>
                      <option value="garage">Garage Key</option>
                      <option value="communal">General Communal Key</option>
                      <option value="custom">Other Custom Key</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-neutral-400 text-[11px] mb-1">Total Copies Available *</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      required
                      value={Number.isNaN(newKeyQuantity) ? '' : (newKeyQuantity ?? '')}
                      onChange={e => setNewKeyQuantity(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                      className="w-full px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-white text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddKeyForm(false)}
                    className="px-3 py-1 bg-neutral-800 text-neutral-300 rounded-lg text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingKey}
                    className="px-4 py-1 bg-lime-400 text-neutral-950 font-bold rounded-lg text-xs hover:bg-lime-300"
                  >
                    {creatingKey ? 'Logging...' : 'Save & Bundle Key'}
                  </button>
                </div>
              </form>
            )}

            {/* Keys Table / Selection list */}
            {relevantKeys.length === 0 ? (
              <div className="p-5 bg-neutral-950 rounded-2xl border border-neutral-800 text-center space-y-2">
                <AlertCircle className="w-5 h-5 text-neutral-500 mx-auto" />
                <p className="text-neutral-400">
                  No communal keys logged yet for this property. Click &ldquo;Log New Key&rdquo; above to add Main Gate, Front Door, or Refuse keys.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {relevantKeys.map(k => {
                  const isAssignedToThisRoom = selectedKeyIds.includes(k.id);
                  const isUnavailable = !isAssignedToThisRoom && k.availableQuantity <= 0;

                  return (
                    <div
                      key={k.id}
                      onClick={() => !isUnavailable && toggleKey(k.id)}
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 select-none ${
                        isAssignedToThisRoom
                          ? 'bg-neutral-950 border-lime-400/50 shadow-sm'
                          : isUnavailable
                          ? 'bg-neutral-950/40 border-neutral-900 opacity-60 cursor-not-allowed'
                          : 'bg-neutral-950 border-neutral-800 hover:border-neutral-700 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                            isAssignedToThisRoom
                              ? 'bg-lime-400 border-lime-400 text-neutral-950'
                              : isUnavailable
                              ? 'border-neutral-800 bg-neutral-900'
                              : 'border-neutral-700 bg-neutral-900'
                          }`}
                        >
                          {isAssignedToThisRoom && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-xs">{k.name}</span>
                            <span className="font-mono text-[11px] font-bold text-lime-400 bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-800">
                              #{k.keyNumber}
                            </span>
                            <span className="text-[10px] uppercase font-semibold text-neutral-400 bg-neutral-900 px-1.5 py-0.5 rounded">
                              {k.type}
                            </span>
                          </div>
                          <span className="text-[11px] text-neutral-400 block mt-0.5">
                            Inventory: <strong className="text-neutral-200">{k.availableQuantity} spare left</strong> (of {k.totalQuantity} copies total)
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {isAssignedToThisRoom ? (
                          <span className="text-[10px] font-bold text-lime-400 bg-lime-400/10 px-2 py-0.5 rounded-full border border-lime-400/30">
                            Bundled in Tag
                          </span>
                        ) : isUnavailable ? (
                          <span className="text-[10px] font-bold text-rose-400 bg-rose-400/10 px-2 py-0.5 rounded-full border border-rose-400/30">
                            0 Spare Left
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-neutral-500">
                            Click to Add
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-neutral-800 flex items-center justify-between bg-neutral-950/40">
          <div className="text-[11px] text-neutral-400">
            <span>Selected for {room.roomNumber}: </span>
            <strong className="text-lime-400">{selectedKeyIds.length} communal key(s)</strong> + Primary Room Tag
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-neutral-800 text-neutral-300 hover:text-white rounded-xl font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold rounded-xl shadow-md shadow-lime-400/20 transition-all cursor-pointer"
            >
              {saving ? 'Updating...' : 'Save Tag Bundle'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
