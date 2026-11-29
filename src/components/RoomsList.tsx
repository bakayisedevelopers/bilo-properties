import React, { useState } from 'react';
import { 
  DoorOpen, 
  KeyRound, 
  UserCheck, 
  Search, 
  Filter, 
  CheckCircle2, 
  Clock, 
  Wrench, 
  Plus, 
  Building2,
  Car,
  UserX,
  Edit2,
  Layers
} from 'lucide-react';
import { Room, Property, RoomStatus, RoomType, GarageBay, PropertyKey, PropertyKeyType } from '../types';
import { useAuth } from '../context/AuthContext';
import { KeyBundleModal } from './KeyBundleModal';
import { RoomFormModal } from './RoomFormModal';

interface RoomsListProps {
  rooms: Room[];
  properties: Property[];
  garages: GarageBay[];
  propertyKeys?: PropertyKey[];
  selectedPropertyId?: string;
  onSelectPropertyFilter: (propId: string) => void;
  onAssignTenant: (room: Room, property: Property) => void;
  onVacateRoom: (roomId: string) => void;
  onEditRoomPrice: (room: Room) => void;
  onPrintKeyTags: (property: Property) => void;
  onAssignKeysToRoom?: (roomId: string, keyIds: string[]) => Promise<void>;
  onCreateKey?: (keyData: {
    propertyId: string;
    name: string;
    keyNumber: string;
    type: PropertyKeyType;
    totalQuantity: number;
    notes?: string;
  }) => Promise<PropertyKey>;
  onSaveRoom?: (roomData: {
    id?: string;
    propertyId: string;
    roomNumber: string;
    name: string;
    type: RoomType;
    price: number;
    notes?: string;
  }) => Promise<void>;
  onDeleteRoom?: (roomId: string) => Promise<void>;
}

export const RoomsList: React.FC<RoomsListProps> = ({
  rooms,
  properties,
  garages,
  propertyKeys = [],
  selectedPropertyId,
  onSelectPropertyFilter,
  onAssignTenant,
  onVacateRoom,
  onEditRoomPrice,
  onPrintKeyTags,
  onAssignKeysToRoom,
  onCreateKey,
  onSaveRoom,
  onDeleteRoom,
}) => {
  const { isAdmin } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | RoomType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RoomStatus>('all');

  // Key bundle modal state
  const [bundlingRoom, setBundlingRoom] = useState<Room | null>(null);

  // Room create / edit modal state
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  // Filtered rooms
  const filteredRooms = rooms.filter(room => {
    if (selectedPropertyId && room.propertyId !== selectedPropertyId) return false;
    if (typeFilter !== 'all' && room.type !== typeFilter) return false;
    if (statusFilter !== 'all' && room.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNumber = room.roomNumber.toLowerCase().includes(q);
      const matchName = room.name.toLowerCase().includes(q);
      const matchTenant = room.currentTenantName?.toLowerCase().includes(q);
      return matchNumber || matchName || matchTenant;
    }
    return true;
  });

  const selectedProperty = properties.find(p => p.id === selectedPropertyId);

  // Helper to get or build valid property context
  const getEffectiveProperty = (propertyId: string, roomNumber?: string): Property => {
    const existing = properties.find(p => p.id === propertyId);
    if (existing) return existing;

    const prefix = roomNumber?.split('-')[0] || 'PROP';
    return {
      id: propertyId,
      ownerId: 'default_admin',
      name: `${prefix} Residence`,
      address: 'Commune Location',
      codePrefix: prefix,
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
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6">
      
      {/* Header & Property Filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
            <DoorOpen className="w-6 h-6 text-lime-400" />
            <span>Rooms & Resident Directory</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-0.5">
            Manage unit statuses, key tags, and assign tenants across all commune locations
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {isAdmin && (
            <button
              id="btn-add-room"
              onClick={() => {
                setEditingRoom(null);
                setRoomModalOpen(true);
              }}
              className="px-4 py-2 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold text-xs rounded-xl shadow-md shadow-lime-400/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Room / Unit</span>
            </button>
          )}

          {/* Property Selector Pill list */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
            <button
              onClick={() => onSelectPropertyFilter('')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                !selectedPropertyId
                  ? 'bg-lime-400 text-neutral-950 shadow-md shadow-lime-400/20'
                  : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              All Properties ({rooms.length})
            </button>

            {properties.map(p => {
              const count = rooms.filter(r => r.propertyId === p.id).length;
              return (
                <button
                  key={p.id}
                  onClick={() => onSelectPropertyFilter(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    selectedPropertyId === p.id
                      ? 'bg-lime-400 text-neutral-950 shadow-md shadow-lime-400/20'
                      : 'bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-800'
                  }`}
                >
                  {p.name} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Controls Bar: Search & Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-900 p-3 rounded-2xl border border-neutral-800">
        
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery ?? ''}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by code (e.g. IRIS-R01) or tenant..."
            className="w-full pl-9 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
          />
        </div>

        {/* Type & Status Filters */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <select
            value={typeFilter ?? 'all'}
            onChange={e => setTypeFilter(e.target.value as any)}
            className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300 font-semibold focus:outline-none focus:border-lime-400"
          >
            <option value="all">All Room Types</option>
            <option value="room">Standard Rooms</option>
            <option value="bachelor">Bachelor Units</option>
          </select>

          <select
            value={statusFilter ?? 'all'}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300 font-semibold focus:outline-none focus:border-lime-400"
          >
            <option value="all">All Statuses</option>
            <option value="open">Available (Open)</option>
            <option value="occupied">Occupied</option>
            <option value="maintenance">Under Maintenance</option>
          </select>

          {selectedProperty && (
            <button
              onClick={() => onPrintKeyTags(selectedProperty)}
              className="px-3 py-2 bg-lime-400 hover:bg-lime-300 text-neutral-950 rounded-xl font-bold flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Print Tags</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredRooms.length === 0 ? (
        <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-neutral-800 text-lime-400 flex items-center justify-center mx-auto">
            <DoorOpen className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-white">No Rooms Found</h2>
          <p className="text-xs text-neutral-400 max-w-sm mx-auto">
            {rooms.length === 0 
              ? 'No rooms have been added yet. Create a property to generate and configure your unit keys and rooms.'
              : 'No rooms match your current search or filter selections.'}
          </p>
        </div>
      ) : (
        /* Rooms Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRooms.map(room => {
            const property = properties.find(p => p.id === room.propertyId);
            const isOccupied = room.status === 'occupied';

            return (
              <div
                key={room.id}
                className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 shadow-lg flex flex-col justify-between hover:border-lime-500/30 transition-all space-y-4"
              >
                <div>
                  {/* Top Bar: Code & Status */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-base font-black text-lime-400">
                        {room.roomNumber}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700">
                        {room.type === 'bachelor' ? 'Bachelor' : 'Room'}
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        room.status === 'occupied'
                          ? 'bg-emerald-400/15 text-emerald-400 border border-emerald-400/30'
                          : room.status === 'maintenance'
                          ? 'bg-amber-400/15 text-amber-400 border border-amber-400/30'
                          : 'bg-lime-400/15 text-lime-400 border border-lime-400/30'
                      }`}
                    >
                      {room.status}
                    </span>
                  </div>

                  {/* Room Name & Property */}
                  <h3 className="text-sm font-bold text-white leading-snug">
                    {room.name}
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5 line-clamp-1">
                    {property?.name || 'Commune'} &bull; {property?.address}
                  </p>

                  {/* Pricing & Key Tag Details */}
                  <div className="mt-3 p-3 bg-neutral-950 rounded-2xl border border-neutral-800 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-400">Monthly Rent:</span>
                      <span className="font-bold text-white">
                        R{room.price.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-400">Primary Tag:</span>
                      <span className="font-mono font-bold text-lime-400 text-[11px]">
                        {room.keyTagId || room.roomNumber}
                      </span>
                    </div>

                    {/* Bundled Communal Keys */}
                    <div className="pt-1.5 border-t border-neutral-900">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-neutral-400 font-semibold flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-lime-400" />
                          <span>Tag Bundle Keys:</span>
                        </span>
                        {isAdmin && onAssignKeysToRoom && (
                          <button
                            type="button"
                            onClick={() => setBundlingRoom(room)}
                            className="text-lime-400 hover:text-lime-300 font-bold hover:underline cursor-pointer"
                          >
                            Configure
                          </button>
                        )}
                      </div>

                      {(() => {
                        const bundled = propertyKeys.filter(k => 
                          room.assignedKeyIds && room.assignedKeyIds.includes(k.id)
                        );
                        if (bundled.length === 0) {
                          return (
                            <span className="text-neutral-500 italic text-[11px]">
                              Primary door key only (no communal keys added)
                            </span>
                          );
                        }
                        return (
                          <div className="flex flex-wrap gap-1">
                            {bundled.map(k => (
                              <span
                                key={k.id}
                                className="px-1.5 py-0.5 rounded bg-neutral-900 text-neutral-300 font-mono text-[10px] border border-neutral-800"
                                title={k.name}
                              >
                                #{k.keyNumber}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Current Tenant Info */}
                  <div className="mt-3 pt-3 border-t border-neutral-800/80 text-xs">
                    {isOccupied && room.currentTenantName ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-400">Tenant:</span>
                          <span className="font-bold text-white">{room.currentTenantName}</span>
                        </div>
                        {room.currentTenantEmail && (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-neutral-500">Email:</span>
                            <span className="text-neutral-400 truncate max-w-[150px]">{room.currentTenantEmail}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-neutral-500 italic text-[11px]">
                        Currently vacant &bull; Ready for assignment
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Action Buttons */}
                {isAdmin && (
                  <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-2">
                    {isOccupied ? (
                      <button
                        onClick={() => {
                          if (window.confirm(`Vacate ${room.name} (${room.roomNumber})?`)) {
                            onVacateRoom(room.id);
                          }
                        }}
                        className="w-full py-2 px-3 bg-neutral-950 hover:bg-neutral-800 text-rose-400 border border-neutral-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>Vacate Room</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          const effProp = getEffectiveProperty(room.propertyId, room.roomNumber);
                          onAssignTenant(room, effProp);
                        }}
                        className="w-full py-2 px-3 bg-lime-400 hover:bg-lime-300 text-neutral-950 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Assign Tenant</span>
                      </button>
                    )}

                    <button
                      onClick={() => setBundlingRoom(room)}
                      className="p-2 text-neutral-400 hover:text-lime-400 hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
                      title="Configure Tag Bundle (Gate / Front Door Keys)"
                    >
                      <Layers className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => {
                        setEditingRoom(room);
                        setRoomModalOpen(true);
                      }}
                      className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
                      title="Edit Room / Unit Details"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Key Bundle Modal */}
      {bundlingRoom && (
        <KeyBundleModal
          isOpen={!!bundlingRoom}
          onClose={() => setBundlingRoom(null)}
          room={bundlingRoom}
          property={getEffectiveProperty(bundlingRoom.propertyId, bundlingRoom.roomNumber)}
          propertyKeys={propertyKeys}
          onSave={async (roomId, keyIds) => {
            if (onAssignKeysToRoom) {
              await onAssignKeysToRoom(roomId, keyIds);
            }
          }}
          onCreateKey={onCreateKey}
        />
      )}

      {/* Room Create / Edit Modal */}
      {roomModalOpen && (
        <RoomFormModal
          isOpen={roomModalOpen}
          onClose={() => {
            setRoomModalOpen(false);
            setEditingRoom(null);
          }}
          existingRoom={editingRoom}
          properties={properties}
          defaultPropertyId={selectedPropertyId || (properties.length > 0 ? properties[0].id : editingRoom?.propertyId || '')}
          existingRoomsCount={rooms.length}
          onSave={onSaveRoom || (async () => {})}
          onDelete={onDeleteRoom}
        />
      )}
    </div>
  );
};
