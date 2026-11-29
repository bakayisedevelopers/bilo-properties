import React, { useState, useEffect } from 'react';
import { 
  X, 
  DoorOpen, 
  Tag, 
  KeyRound, 
  Trash2, 
  Save, 
  AlertCircle,
  Building2,
  CheckCircle2
} from 'lucide-react';
import { Room, Property, RoomType } from '../types';
import { generateRoomKeyTag } from '../utils/keyTagGenerator';

interface RoomFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (roomData: {
    id?: string;
    propertyId: string;
    roomNumber: string;
    name: string;
    type: RoomType;
    price: number;
    notes?: string;
  }) => Promise<void>;
  onDelete?: (roomId: string) => Promise<void>;
  existingRoom?: Room | null;
  properties: Property[];
  defaultPropertyId?: string;
  existingRoomsCount?: number;
}

export const RoomFormModal: React.FC<RoomFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  existingRoom,
  properties,
  defaultPropertyId,
  existingRoomsCount = 0,
}) => {
  if (!isOpen) return null;

  const isEditing = !!existingRoom;

  // Selected property
  const initialPropId = existingRoom?.propertyId || defaultPropertyId || properties[0]?.id || '';
  const [propertyId, setPropertyId] = useState<string>(initialPropId);
  const selectedProp = properties.find(p => p.id === propertyId) || properties[0];

  // Room details
  const [type, setType] = useState<RoomType>(existingRoom?.type || 'room');
  const [roomNumber, setRoomNumber] = useState<string>(existingRoom?.roomNumber || '');
  const [name, setName] = useState<string>(existingRoom?.name || '');
  const [price, setPrice] = useState<number | string>(existingRoom?.price ?? 2600);
  const [notes, setNotes] = useState<string>(existingRoom?.notes || '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-fill defaults for new room
  useEffect(() => {
    if (!isEditing && selectedProp) {
      const nextNum = existingRoomsCount + 1;
      const code = generateRoomKeyTag(selectedProp.codePrefix || 'BP', type, nextNum);
      if (!roomNumber) {
        setRoomNumber(code);
      }
      if (!name) {
        setName(type === 'bachelor' ? `Bachelor Unit ${nextNum}` : `Room ${nextNum}`);
      }
      if (price === 2600 && type === 'bachelor') {
        setPrice(3800);
      }
    }
  }, [isEditing, propertyId, type]);

  const handleTypeSwitch = (newType: RoomType) => {
    setType(newType);
    if (!isEditing && selectedProp) {
      const nextNum = existingRoomsCount + 1;
      const code = generateRoomKeyTag(selectedProp.codePrefix || 'BP', newType, nextNum);
      setRoomNumber(code);
      setName(newType === 'bachelor' ? `Bachelor Unit ${nextNum}` : `Room ${nextNum}`);
      setPrice(newType === 'bachelor' ? 3800 : 2550);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!propertyId) {
      setError('Please select a property.');
      return;
    }
    if (!roomNumber.trim()) {
      setError('Please enter a room/tag number.');
      return;
    }
    if (!name.trim()) {
      setError('Please enter a room name.');
      return;
    }
    const numPrice = typeof price === 'string' ? parseFloat(price) : price;
    if (Number.isNaN(numPrice) || numPrice <= 0) {
      setError('Price must be greater than zero.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: existingRoom?.id,
        propertyId,
        roomNumber: roomNumber.trim().toUpperCase(),
        name: name.trim(),
        type,
        price: Number(price) || 0,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to save room details.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingRoom || !onDelete) return;
    if (existingRoom.status === 'occupied') {
      alert('Cannot delete an occupied room. Please vacate the tenant first.');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete ${existingRoom.name} (${existingRoom.roomNumber})?`)) {
      return;
    }

    setDeleting(true);
    try {
      await onDelete(existingRoom.id);
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to delete room.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-lime-400/10 border border-lime-400/20 text-lime-400 rounded-2xl">
              <DoorOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {isEditing ? 'Edit Room / Unit Details' : 'Add Room / Bachelor Unit'}
              </h2>
              <p className="text-xs text-neutral-400">
                {isEditing ? `Configure ${existingRoom?.name} (${existingRoom?.roomNumber})` : 'Create a new rentable unit with key tag identification'}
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

        {/* Error banner */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-rose-950/50 border border-rose-800/80 rounded-xl text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {/* Property Selector */}
          <div>
            <label className="block text-xs font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
              Assigned Property
            </label>
            <div className="relative">
              <select
                value={propertyId ?? ''}
                onChange={e => setPropertyId(e.target.value)}
                disabled={properties.length <= 1 && properties.some(p => p.id === propertyId)}
                className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-sm font-medium focus:outline-none focus:border-lime-400 disabled:opacity-60 cursor-pointer"
              >
                {!properties.some(p => p.id === propertyId) && propertyId && (
                  <option value={propertyId}>
                    ⚠ Currently Unlinked (ID: {propertyId}) — Select below to re-link
                  </option>
                )}
                {properties.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.codePrefix}) • {p.address}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Unit Type (Room vs Bachelor) */}
          <div>
            <label className="block text-xs font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
              Unit Classification
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleTypeSwitch('room')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  type === 'room'
                    ? 'bg-lime-400 text-neutral-950 border-lime-400 shadow-md shadow-lime-400/20'
                    : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white'
                }`}
              >
                <DoorOpen className="w-4 h-4" />
                <span>Standard Room</span>
              </button>

              <button
                type="button"
                onClick={() => handleTypeSwitch('bachelor')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  type === 'bachelor'
                    ? 'bg-lime-400 text-neutral-950 border-lime-400 shadow-md shadow-lime-400/20'
                    : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-white'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>Bachelor Unit</span>
              </button>
            </div>
          </div>

          {/* Room Number / Tag Code & Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
                Key Tag / Unit Code
              </label>
              <div className="flex items-center gap-2 bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 focus-within:border-lime-400">
                <KeyRound className="w-4 h-4 text-lime-400 shrink-0" />
                <input
                  type="text"
                  value={roomNumber ?? ''}
                  onChange={e => setRoomNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. MAIN-R01"
                  required
                  className="bg-transparent font-mono text-sm font-bold text-lime-400 w-full focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
                Monthly Rental (ZAR)
              </label>
              <div className="flex items-center gap-1.5 bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 focus-within:border-lime-400">
                <span className="text-neutral-500 font-bold text-sm">R</span>
                <input
                  type="number"
                  min="500"
                  max="100000"
                  step="50"
                  value={typeof price === 'number' && Number.isNaN(price) ? '' : (price ?? '')}
                  onChange={e => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  required
                  className="bg-transparent text-sm font-bold text-white w-full focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Room Display Name */}
          <div>
            <label className="block text-xs font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
              Unit Name / Label
            </label>
            <input
              type="text"
              value={name ?? ''}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Room 1 or North Garden Bachelor"
              required
              className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-sm focus:outline-none focus:border-lime-400"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
              Features & Amenities Notes (Optional)
            </label>
            <textarea
              value={notes ?? ''}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Private balcony, fitted cupboards, furnished single bed"
              rows={2}
              className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:outline-none focus:border-lime-400 resize-none"
            />
          </div>

          {/* Occupancy info if editing an occupied room */}
          {isEditing && existingRoom?.status === 'occupied' && (
            <div className="p-3 bg-neutral-950 rounded-xl border border-neutral-800 text-xs text-neutral-400 flex items-center justify-between">
              <span>Current Tenant:</span>
              <span className="text-white font-bold">{existingRoom.currentTenantName}</span>
            </div>
          )}

          {/* Actions */}
          <div className="pt-3 border-t border-neutral-800 flex items-center justify-between gap-3">
            {isEditing && onDelete ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || existingRoom?.status === 'occupied'}
                className="px-3.5 py-2 bg-neutral-950 hover:bg-neutral-800 text-rose-400 border border-neutral-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleting ? 'Deleting...' : 'Delete Unit'}</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving || deleting}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-xl text-xs font-bold transition-colors"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || deleting}
                className="px-5 py-2 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-lime-400/20 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Unit'}</span>
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
};
