export type PropertyClassification = 'commune' | 'flat';

export type RoomType = 'room' | 'bachelor';

export type RoomStatus = 'open' | 'occupied' | 'maintenance';

export type UserRole = 'admin' | 'tenant';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  surname?: string;
  idNumber?: string;
  photoURL?: string;
  roles: UserRole[]; // Array containing 'admin', 'tenant', or both
  role?: UserRole; // Helper for primary view
  phone?: string;
  createdAt: string;
}

export interface AdditionalKeyTag {
  id: string;
  name: string; // e.g. "Main Motor Gate Remote", "Pedestrian Security Gate", "Kitchen Back Door"
  code: string; // e.g. "IRIS-GATE", "IRIS-PED01"
  category?: 'gate' | 'door' | 'alarm' | 'remote' | 'other' | string;
  type?: 'gate' | 'door' | 'alarm' | 'remote' | 'other' | string;
  totalQuantity?: number; // Total physical copies available in inventory
  notes?: string;
}

export type KeyScope = 'communal' | 'room_specific';

export type PropertyKeyType = 
  | 'room_door' 
  | 'security_gate' 
  | 'postbox' 
  | 'gate' 
  | 'front_door' 
  | 'back_door' 
  | 'refuse' 
  | 'alarm' 
  | 'garage' 
  | 'garage_remote'
  | 'other';

export interface PropertyKey {
  id: string;
  propertyId: string;
  scope: KeyScope; // 'communal' (shared across property) or 'room_specific' (dedicated to a room/bachelor/flat)
  roomId?: string; // If scope === 'room_specific', which unit it belongs to
  name: string; // e.g. "Main Motor Gate Key/Remote", "Bachelor 1 Security Trellidor"
  code: string; // e.g. "IRIS-GATE", "IRIS-B01-SG"
  keyNumber: string; // Clean display code/number, e.g. "MG-01", "B01-SG"
  type: PropertyKeyType;
  category?: string;
  totalQuantity: number; // Total physical copies (e.g. 1, 2, 5)
  availableQuantity?: number; // Total minus currently assigned
  assignedQuantity?: number; // Number of units currently assigned
  assignedCount?: number;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Room {
  id: string;
  propertyId: string;
  roomNumber: string; // e.g. "IRIS-R01", "IRIS-B02" - printed on key tags
  name: string; // e.g. "Room 1 - Garden Side"
  type: RoomType; // 'room' (standard) or 'bachelor' (self-contained)
  price: number; // Monthly rental price
  status: RoomStatus;
  currentTenantId?: string;
  currentTenantName?: string;
  currentTenantEmail?: string;
  keyTagId: string; // Clean tag string for physical key tag
  assignedKeyIds?: string[]; // IDs of PropertyKey communal keys included on this room's physical key tag bundle
  notes?: string;
  photos?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface GarageBay {
  id: string;
  propertyId: string;
  code: string; // e.g. "IRIS-G01"
  name: string; // e.g. "Garage Bay 1"
  assignedTenantId?: string;
  assignedTenantName?: string;
  status: 'available' | 'assigned';
  keyTagId: string;
}

export interface Property {
  id: string;
  ownerId: string;
  name: string; // e.g. "17 Iris Street"
  codePrefix: string; // e.g. "IRIS"
  address: string;
  classification: PropertyClassification; // 'commune' or 'flat'
  fullUnitPrice?: number; // Monthly price if rented out as a whole flat/unit
  totalRooms: number;
  standardRooms?: number;
  bachelorRooms?: number;
  hasGarage: boolean;
  garageDoorsCount: number;
  sharedBathrooms: number;
  sharedToilets: number;
  sharedKitchens: number;
  description?: string;
  amenities: string[];
  additionalKeyTags?: AdditionalKeyTag[]; // Legacy custom manual key tags
  createdAt: string;
  updatedAt: string;
}

export type LeaseType = 'room' | 'bachelor' | 'flat';
export type LeaseStatus = 'draft' | 'pending_signature' | 'active' | 'terminated';

export interface LeaseKeyItem {
  id: string;
  code: string;
  keyNumber?: string;
  name: string;
  type: 'room_door' | 'communal' | 'garage' | string;
}

export interface LeaseSnapshot {
  propertyName: string;
  propertyAddress: string;
  classification: PropertyClassification;
  unitTitle: string;
  unitType: LeaseType;
  unitCode: string;
  tenantName: string;
  tenantEmail: string;
  tenantPhone?: string;
  tenantIdNumber?: string;
  monthlyRent: number;
  deposit: number;
  startDate: string;
  endDate: string;
  garageAssigned: boolean;
  garageCode?: string;
  keysIncluded: LeaseKeyItem[];
  termsVersion: string;
  signedDate: string;
  signedByName: string;
  signedByIdNumber?: string;
}

export interface LeaseRevision {
  version: string; // e.g. '1.0.0', '1.0.1'
  createdAt: string;
  monthlyRent: number;
  deposit: number;
  changeReason?: string;
  status: LeaseStatus;
  signedDate?: string;
  keysIncluded?: LeaseKeyItem[];
  specialConditions?: string;
  reviewedByAdmin?: boolean;
}

export interface LeaseTemplate {
  id: string;
  title: string; // e.g. "Standard Commune Room Lease Template (v1.0)"
  version: string; // e.g. "1.0.0"
  leaseType: LeaseType | 'all'; // 'room' | 'bachelor' | 'flat' | 'all'
  propertyId?: string; // Optional: applies to specific property or universal
  roomId?: string; // Optional: applies to specific unit
  specialConditions: string;
  standardClauses: string[];
  durationMonths: number;
  depositMultiplier: number;
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaseAgreement {
  id: string;
  templateId?: string; // ID of the LeaseTemplate used to generate this contract
  leaseType: LeaseType; // 'room' | 'bachelor' | 'flat'
  version: string; // Semantic version: '1.0.0' (initial), '1.0.1' (revision)
  propertyId: string;
  propertyName: string;
  propertyAddress?: string;
  roomId?: string; // Optional if whole flat
  roomCode?: string;
  unitTitle: string; // e.g. "Room 1 (IRIS-R01)", "Bachelor Unit 2 (IRIS-B02)", "Entire Flat (BK-FLAT)"
  tenantId: string;
  tenantName: string;
  tenantEmail: string;
  tenantPhone?: string;
  tenantIdNumber?: string;
  monthlyRent: number;
  deposit: number;
  garageAssigned: boolean;
  garageCode?: string;
  keysIncluded: LeaseKeyItem[]; // Physical keys bundled on this tenant's tag ring
  startDate: string;
  endDate: string;
  status: LeaseStatus; // 'draft' (in admin review) | 'pending_signature' (published unsigned) | 'active' (signed) | 'terminated'
  termsVersion: string; // Standard terms template version e.g. '1.0.0'
  specialConditions?: string; // Custom terms or conditions added by admin
  reviewedByAdmin?: boolean; // Indicates if admin has reviewed the agreement before publishing
  reviewedDate?: string; // Date admin approved/published the lease
  signedDate?: string;
  signatureName?: string;
  signatureIdNumber?: string;
  revisionNotes?: string;
  revisions?: LeaseRevision[];
  snapshot?: LeaseSnapshot; // Populated and frozen upon signature
  createdAt: string;
  updatedAt: string;
}
