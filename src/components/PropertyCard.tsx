import React from 'react';
import { 
  Building2, 
  DoorOpen, 
  KeyRound, 
  Car, 
  Bath, 
  Users, 
  Edit3, 
  Trash2, 
  Home,
  Tag
} from 'lucide-react';
import { Property, Room, GarageBay } from '../types';
import { useAuth } from '../context/AuthContext';

interface PropertyCardProps {
  property: Property;
  rooms: Room[];
  garages: GarageBay[];
  onEdit: (property: Property) => void;
  onDelete: (propertyId: string) => void;
  onViewRooms: (propertyId: string) => void;
  onPrintKeyTags: (property: Property) => void;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  rooms,
  garages,
  onEdit,
  onDelete,
  onViewRooms,
  onPrintKeyTags,
}) => {
  const { isAdmin } = useAuth();
  const propertyRooms = rooms.filter(r => r.propertyId === property.id);
  const propertyGarages = garages.filter(g => g.propertyId === property.id);

  const occupiedCount = propertyRooms.filter(r => r.status === 'occupied').length;
  const bachelorCount = propertyRooms.filter(r => r.type === 'bachelor').length;
  const standardCount = propertyRooms.filter(r => r.type === 'room').length;

  const minPrice = propertyRooms.length > 0 
    ? Math.min(...propertyRooms.map(r => r.price)) 
    : 0;
  const maxPrice = propertyRooms.length > 0 
    ? Math.max(...propertyRooms.map(r => r.price)) 
    : 0;

  return (
    <div 
      id={`property-card-${property.id}`}
      className="bg-neutral-900 rounded-3xl border border-neutral-800 hover:border-lime-500/40 shadow-xl transition-all overflow-hidden flex flex-col justify-between group"
    >
      <div>
        {/* Card Header & Badges */}
        <div className="p-6 pb-4 border-b border-neutral-800">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                {property.classification === 'commune' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-lime-400/15 text-lime-400 uppercase tracking-wide border border-lime-400/30">
                    <DoorOpen className="w-3 h-3 text-lime-400" />
                    Commune
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400/15 text-emerald-400 uppercase tracking-wide border border-emerald-400/30">
                    <Home className="w-3 h-3 text-emerald-400" />
                    Full Flat / Unit
                  </span>
                )}
                <span className="font-mono text-[10px] font-bold text-neutral-300 bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800">
                  CODE: {property.codePrefix}
                </span>
              </div>

              <h3 className="text-lg font-bold text-white group-hover:text-lime-400 transition-colors">
                {property.name}
              </h3>
              <p className="text-xs text-neutral-400 line-clamp-1 mt-0.5">
                {property.address}
              </p>
            </div>

            {/* Price Tag */}
            <div className="text-right shrink-0">
              {property.classification === 'flat' && property.fullUnitPrice ? (
                <div>
                  <span className="text-lg font-black text-lime-400 block leading-tight">
                    R{property.fullUnitPrice.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-neutral-400 font-medium">full unit / mo</span>
                </div>
              ) : (
                <div>
                  <span className="text-base font-black text-lime-400 block leading-tight">
                    {minPrice > 0 ? `R${minPrice.toLocaleString()} - R${maxPrice.toLocaleString()}` : 'Custom Pricing'}
                  </span>
                  <span className="text-[10px] text-neutral-400 font-medium">per room / mo</span>
                </div>
              )}
            </div>
          </div>

          {property.description && (
            <p className="text-xs text-neutral-400 line-clamp-2 mt-2 leading-relaxed">
              {property.description}
            </p>
          )}
        </div>

        {/* Units Breakdown & Facilities */}
        <div className="px-6 py-4 bg-neutral-950/60 border-b border-neutral-800 text-xs text-neutral-300 space-y-3">
          
          {/* Occupancy bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-neutral-400">Occupancy</span>
              <span className="font-bold text-white">
                {occupiedCount} of {propertyRooms.length} occupied
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-neutral-800 overflow-hidden">
              <div 
                className="h-full bg-lime-400 rounded-full transition-all duration-500"
                style={{ width: `${propertyRooms.length > 0 ? (occupiedCount / propertyRooms.length) * 100 : 0}%` }}
              />
            </div>
          </div>

          {/* Quick specs grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
            <div className="flex items-center gap-1.5 text-neutral-300">
              <DoorOpen className="w-3.5 h-3.5 text-lime-400 shrink-0" />
              <span>{standardCount} Rooms &bull; {bachelorCount} Bach</span>
            </div>

            <div className="flex items-center gap-1.5 text-neutral-300">
              <Bath className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <span>{property.sharedBathrooms} Baths &bull; {property.sharedToilets} Toilets</span>
            </div>

            <div className="flex items-center gap-1.5 text-neutral-300 col-span-2 sm:col-span-1">
              <Car className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <span>
                {property.hasGarage 
                  ? `${property.garageDoorsCount} Garage Bay(s)` 
                  : 'No Garage'}
              </span>
            </div>
          </div>

          {/* Key tags preview (garages + additional custom tags) */}
          {(propertyGarages.length > 0 || (property.additionalKeyTags && property.additionalKeyTags.length > 0)) && (
            <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="font-semibold text-neutral-400">Keys:</span>
              {propertyGarages.map(g => (
                <span key={g.id} className="font-mono px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-lime-400 font-bold">
                  {g.code}
                </span>
              ))}
              {property.additionalKeyTags?.map(k => (
                <span key={k.id} className="font-mono px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300 font-bold flex items-center gap-1">
                  <Tag className="w-2.5 h-2.5 text-lime-400" />
                  {k.code}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-4 bg-neutral-900 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            id={`prop-${property.id}-view-rooms-btn`}
            onClick={() => onViewRooms(property.id)}
            className="px-3.5 py-2 bg-lime-400 hover:bg-lime-300 text-neutral-950 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Manage Rooms ({propertyRooms.length})</span>
          </button>

          <button
            id={`prop-${property.id}-keytags-btn`}
            onClick={() => onPrintKeyTags(property)}
            className="px-3 py-2 bg-neutral-800 hover:bg-neutral-750 text-neutral-200 hover:text-white rounded-xl text-xs font-semibold border border-neutral-700 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Generate & print physical key tags"
          >
            <KeyRound className="w-3.5 h-3.5 text-lime-400" />
            <span className="hidden sm:inline">Print Key Tags</span>
          </button>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-1">
            <button
              id={`prop-${property.id}-edit-btn`}
              onClick={() => onEdit(property)}
              className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
              title="Edit Property & Units"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              id={`prop-${property.id}-delete-btn`}
              onClick={() => {
                if (window.confirm(`Are you sure you want to delete "${property.name}" and all associated rooms from Firestore?`)) {
                  onDelete(property.id);
                }
              }}
              className="p-2 text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
              title="Delete Property"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
