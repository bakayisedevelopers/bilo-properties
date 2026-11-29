import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  onSnapshot 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { 
  Property, 
  Room, 
  RoomType,
  GarageBay, 
  LeaseAgreement, 
  AdditionalKeyTag,
  PropertyKey,
  PropertyKeyType,
  KeyScope,
  LeaseType,
  LeaseStatus,
  LeaseKeyItem,
  LeaseSnapshot,
  LeaseRevision,
  LeaseTemplate,
  UserProfile
} from '../types';
import { generateCodePrefix, generateRoomKeyTag, generateGarageKeyTag } from '../utils/keyTagGenerator';

const PROPERTIES_KEY = 'bilo_properties_v2';
const ROOMS_KEY = 'bilo_rooms_v2';
const GARAGES_KEY = 'bilo_garages_v2';
const LEASES_KEY = 'bilo_leases_v2';
const KEYS_KEY = 'bilo_property_keys_v2';
const TEMPLATES_KEY = 'bilo_lease_templates_v2';
const USERS_KEY = 'bilo_cached_users_v2';

// Default standard lease templates seeded for the 3 unit types: room, bachelor, flat
export const DEFAULT_LEASE_TEMPLATES: LeaseTemplate[] = [
  {
    id: 'template-room-v1',
    title: 'Standard Commune Room Lease Template',
    version: '1.0.0',
    leaseType: 'room',
    specialConditions: 'Rental includes municipal water. Electricity is billed via prepaid sub-meter. Common areas, shared kitchen, and shared bathrooms must remain clean and unobstructed. No loud noise between 22:00 and 07:00.',
    standardClauses: [
      'Monthly rental is payable strictly in advance on or before the 1st day of each calendar month.',
      'Deposit equals one month rental, held in trust and refundable at termination subject to exit inspection.',
      'Communal amenities (kitchen, bathrooms, yard) are shared cooperatively among all residents.',
      'Subletting or unauthorized transfer of key tags is strictly prohibited.',
      'Tenant is responsible for replacement fees in the event of lost physical door keys or security gate remotes.'
    ],
    durationMonths: 12,
    depositMultiplier: 1,
    isDefault: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'template-bachelor-v1',
    title: 'Self-Contained Bachelor Unit Lease Template',
    version: '1.0.0',
    leaseType: 'bachelor',
    specialConditions: 'Includes private kitchenette and private en-suite bathroom. Tenant receives dedicated unit entrance and security gate keys. Water included; prepaid electricity sub-meter applies.',
    standardClauses: [
      'Monthly rental is payable in advance on or before the 1st day of each month.',
      'Tenant retains exclusive private possession of the bachelor living quarters, kitchenette, and en-suite.',
      'All physical key tags and remotes listed on the key schedule must be returned upon vacating.',
      'Any alterations or fixtures require prior written consent from property management.'
    ],
    durationMonths: 12,
    depositMultiplier: 1,
    isDefault: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'template-flat-v1',
    title: 'Residential Flat Whole-Unit Lease Template',
    version: '1.0.0',
    leaseType: 'flat',
    specialConditions: 'Exclusive occupancy of entire flat/residence. All internal maintenance and cleanliness under tenant purview. Municipal water and refuse included unless stated otherwise.',
    standardClauses: [
      'Rent is due on or before the 1st of each calendar month into the designated landlord account.',
      'Security deposit equivalent to one month rental held in interest-bearing custody.',
      'Full inventory of keys, garage openers, and gate remotes acknowledged upon handover.',
      'Standard residential lease covenants as governed by the Rental Housing Act 50 of 1999 apply.'
    ],
    durationMonths: 12,
    depositMultiplier: 1,
    isDefault: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
];

// Clean out any legacy mock placeholder storage keys from previous builds
try {
  localStorage.removeItem('bilo_properties_data');
  localStorage.removeItem('bilo_rooms_data');
  localStorage.removeItem('bilo_garages_data');
  localStorage.removeItem('bilo_leases_data');
} catch (e) {}

// Deep sanitizer helper: eliminates undefined fields so Firestore setDoc/updateDoc never throws
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) return null as any;
  if (Array.isArray(data)) {
    return data.map(item => sanitizeForFirestore(item)).filter(item => item !== undefined) as any;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        clean[key] = sanitizeForFirestore(value);
      }
    }
    return clean as any;
  }
  return data;
}

// Helper to read local cache
function loadLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn(`Failed reading localStorage key: ${key}`, e);
  }
  return [];
}

function saveLocal<T>(key: string, data: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {}
}

// Timeout helper so network requests never hang the UI
function withTimeout<T>(promise: Promise<T>, timeoutMs = 6000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Firestore request timed out; using local cache')), timeoutMs)
    ),
  ]);
}

export const propertyService = {
  // Synchronous cache access for instantaneous UI rendering
  getCachedProperties: (): Property[] => loadLocal<Property>(PROPERTIES_KEY),
  
  getCachedRooms: (propertyId?: string): Room[] => {
    const all = loadLocal<Room>(ROOMS_KEY);
    return propertyId ? all.filter(r => r.propertyId === propertyId) : all;
  },

  getCachedGarages: (propertyId?: string): GarageBay[] => {
    const all = loadLocal<GarageBay>(GARAGES_KEY);
    return propertyId ? all.filter(g => g.propertyId === propertyId) : all;
  },

  getCachedKeys: (propertyId?: string): PropertyKey[] => {
    const all = loadLocal<PropertyKey>(KEYS_KEY);
    return propertyId ? all.filter(k => k.propertyId === propertyId) : all;
  },

  getCachedPropertyKeys: (propertyId?: string): PropertyKey[] => {
    const all = loadLocal<PropertyKey>(KEYS_KEY);
    return propertyId ? all.filter(k => k.propertyId === propertyId) : all;
  },

  getCachedLeases: (tenantId?: string): LeaseAgreement[] => {
    const all = loadLocal<LeaseAgreement>(LEASES_KEY);
    return tenantId ? all.filter(l => l.tenantId === tenantId || l.tenantEmail === tenantId) : all;
  },

  getCachedTemplates: (): LeaseTemplate[] => {
    const all = loadLocal<LeaseTemplate>(TEMPLATES_KEY);
    return all.length > 0 ? all : DEFAULT_LEASE_TEMPLATES;
  },

  // Properties with network timeout and cache syncing
  getProperties: async (): Promise<Property[]> => {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'properties')));
      let firestoreData = snap.docs.map(d => ({ id: d.id, ...d.data() } as Property));

      // Auto-heal check: if properties empty or if orphan rooms exist
      if (firestoreData.length === 0) {
        firestoreData = await propertyService.autoHealOrphanedProperties();
      }

      saveLocal(PROPERTIES_KEY, firestoreData);
      return firestoreData;
    } catch (e) {
      console.warn('Firestore properties fallback:', e);
    }
    return loadLocal<Property>(PROPERTIES_KEY);
  },

  // Auto-heal: Reconstruct missing property documents and mint missing physical keys for orphaned rooms
  autoHealOrphanedProperties: async (): Promise<Property[]> => {
    try {
      const roomSnap = await getDocs(collection(db, 'rooms'));
      const garageSnap = await getDocs(collection(db, 'garages'));
      const propSnap = await getDocs(collection(db, 'properties'));

      const existingPropIds = new Set(propSnap.docs.map(d => d.id));
      const orphanPropertyIds = new Set<string>();

      roomSnap.docs.forEach(d => {
        const data = d.data();
        if (data.propertyId && !existingPropIds.has(data.propertyId)) {
          orphanPropertyIds.add(data.propertyId);
        }
      });
      garageSnap.docs.forEach(d => {
        const data = d.data();
        if (data.propertyId && !existingPropIds.has(data.propertyId)) {
          orphanPropertyIds.add(data.propertyId);
        }
      });

      const now = new Date().toISOString();
      const healedProperties: Property[] = propSnap.docs.map(d => ({ id: d.id, ...d.data() } as Property));

      for (const propId of orphanPropertyIds) {
        const roomsForProp = roomSnap.docs
          .filter(d => d.data().propertyId === propId)
          .map(d => ({ id: d.id, ...d.data() } as Room));
        const garagesForProp = garageSnap.docs
          .filter(d => d.data().propertyId === propId)
          .map(d => ({ id: d.id, ...d.data() } as GarageBay));

        const sampleRoom = roomsForProp[0];
        let prefix = 'MAIN';
        if (sampleRoom?.roomNumber && sampleRoom.roomNumber.includes('-')) {
          prefix = sampleRoom.roomNumber.split('-')[0];
        }

        const healedProp: Property = {
          id: propId,
          ownerId: 'default_admin',
          name: `${prefix} House Residence`,
          address: `12 ${prefix} Street, Hatfield, Pretoria`,
          codePrefix: prefix,
          classification: 'commune',
          description: `Primary residence featuring ${roomsForProp.length} units and ${garagesForProp.length} garage bays.`,
          totalRooms: roomsForProp.length,
          standardRooms: roomsForProp.filter(r => r.type !== 'bachelor').length,
          bachelorRooms: roomsForProp.filter(r => r.type === 'bachelor').length,
          sharedBathrooms: 2,
          sharedToilets: 2,
          sharedKitchens: 1,
          amenities: ['Fiber WiFi', 'Automated Access Gate', 'Washing Machine Area'],
          hasGarage: garagesForProp.length > 0,
          garageDoorsCount: garagesForProp.length,
          additionalKeyTags: [
            { id: `tag-${propId}-gate`, name: 'Main Gate Motor Remote', code: `${prefix}-GATE`, category: 'remote' },
            { id: `tag-${propId}-front`, name: 'Front Entrance Security Gate', code: `${prefix}-FRONT-SEC`, category: 'security_gate' },
            { id: `tag-${propId}-kitchen`, name: 'Communal Kitchen Door', code: `${prefix}-KITCHEN`, category: 'communal' },
            { id: `tag-${propId}-refuse`, name: 'Refuse & Yard Pedestrian Gate', code: `${prefix}-REFUSE`, category: 'communal' }
          ],
          createdAt: now,
          updatedAt: now,
        };

        await setDoc(doc(db, 'properties', propId), sanitizeForFirestore(healedProp));
        healedProperties.push(healedProp);
      }

      if (orphanPropertyIds.size > 0) {
        saveLocal(PROPERTIES_KEY, healedProperties);
      }
      return healedProperties;
    } catch (e) {
      console.warn('Auto-heal orphaned properties check error:', e);
      return loadLocal<Property>(PROPERTIES_KEY);
    }
  },

  // Rooms
  getRooms: async (propertyId?: string): Promise<Room[]> => {
    try {
      const q = collection(db, 'rooms');
      const snap = propertyId
        ? await withTimeout(getDocs(query(q, where('propertyId', '==', propertyId))))
        : await withTimeout(getDocs(q));

      const firestoreData = snap.docs.map(d => ({ id: d.id, ...d.data() } as Room));
      if (propertyId) {
        const all = loadLocal<Room>(ROOMS_KEY);
        const merged = [...all.filter(r => r.propertyId !== propertyId), ...firestoreData];
        saveLocal(ROOMS_KEY, merged);
        return firestoreData;
      } else {
        saveLocal(ROOMS_KEY, firestoreData);
        return firestoreData;
      }
    } catch (e) {
      console.warn('Firestore rooms fallback:', e);
    }
    const allRooms = loadLocal<Room>(ROOMS_KEY);
    return propertyId ? allRooms.filter(r => r.propertyId === propertyId) : allRooms;
  },

  // Garages
  getGarages: async (propertyId?: string): Promise<GarageBay[]> => {
    try {
      const q = collection(db, 'garages');
      const snap = propertyId
        ? await withTimeout(getDocs(query(q, where('propertyId', '==', propertyId))))
        : await withTimeout(getDocs(q));

      const firestoreData = snap.docs.map(d => ({ id: d.id, ...d.data() } as GarageBay));
      if (propertyId) {
        const all = loadLocal<GarageBay>(GARAGES_KEY);
        const merged = [...all.filter(g => g.propertyId !== propertyId), ...firestoreData];
        saveLocal(GARAGES_KEY, merged);
        return firestoreData;
      } else {
        saveLocal(GARAGES_KEY, firestoreData);
        return firestoreData;
      }
    } catch (e) {
      console.warn('Firestore garages fallback:', e);
    }
    const allGarages = loadLocal<GarageBay>(GARAGES_KEY);
    return propertyId ? allGarages.filter(g => g.propertyId === propertyId) : allGarages;
  },

  // Keys (Physical keys inventory: communal and room-specific)
  getKeys: async (propertyId?: string): Promise<PropertyKey[]> => {
    try {
      const q = collection(db, 'propertyKeys');
      const snap = propertyId
        ? await withTimeout(getDocs(query(q, where('propertyId', '==', propertyId))))
        : await withTimeout(getDocs(q));

      const firestoreData = snap.docs.map(d => ({ id: d.id, ...d.data() } as PropertyKey));
      if (propertyId) {
        const all = loadLocal<PropertyKey>(KEYS_KEY);
        const merged = [...all.filter(k => k.propertyId !== propertyId), ...firestoreData];
        saveLocal(KEYS_KEY, merged);
        return firestoreData;
      } else {
        saveLocal(KEYS_KEY, firestoreData);
        return firestoreData;
      }
    } catch (e) {
      console.warn('Firestore keys fallback:', e);
    }
    const allKeys = loadLocal<PropertyKey>(KEYS_KEY);
    return propertyId ? allKeys.filter(k => k.propertyId === propertyId) : allKeys;
  },

  // Save or update key (communal or room-specific)
  savePropertyKey: async (
    keyData: Omit<PropertyKey, 'id' | 'createdAt'>,
    existingId?: string
  ): Promise<PropertyKey> => {
    const keyId = existingId || `key-${Date.now()}`;
    const now = new Date().toISOString();
    const rawKey: PropertyKey = {
      ...keyData,
      id: keyId,
      createdAt: now,
      updatedAt: now,
    };

    const cleanKey = sanitizeForFirestore(rawKey);

    const currentKeys = loadLocal<PropertyKey>(KEYS_KEY);
    const updated = existingId
      ? currentKeys.map(k => (k.id === keyId ? cleanKey : k))
      : [cleanKey, ...currentKeys];
    saveLocal(KEYS_KEY, updated);

    // If room-specific and roomId is provided, attach to room's assignedKeyIds
    if (cleanKey.scope === 'room_specific' && cleanKey.roomId) {
      const allRooms = loadLocal<Room>(ROOMS_KEY);
      const room = allRooms.find(r => r.id === cleanKey.roomId);
      if (room && !room.assignedKeyIds?.includes(keyId)) {
        room.assignedKeyIds = [...(room.assignedKeyIds || []), keyId];
        saveLocal(ROOMS_KEY, allRooms);
        try {
          await updateDoc(doc(db, 'rooms', room.id), {
            assignedKeyIds: room.assignedKeyIds,
            updatedAt: now,
          });
        } catch (e) {}
      }
    }

    try {
      await setDoc(doc(db, 'propertyKeys', keyId), cleanKey);
    } catch (e) {
      console.warn('Firestore save key note:', e);
    }

    return cleanKey;
  },

  deletePropertyKey: async (keyId: string): Promise<void> => {
    const currentKeys = loadLocal<PropertyKey>(KEYS_KEY);
    saveLocal(KEYS_KEY, currentKeys.filter(k => k.id !== keyId));

    // Also remove from any room that held this key
    const allRooms = loadLocal<Room>(ROOMS_KEY);
    let changed = false;
    const updatedRooms = allRooms.map(r => {
      if (r.assignedKeyIds && r.assignedKeyIds.includes(keyId)) {
        changed = true;
        return {
          ...r,
          assignedKeyIds: r.assignedKeyIds.filter(id => id !== keyId),
        };
      }
      return r;
    });
    if (changed) {
      saveLocal(ROOMS_KEY, updatedRooms);
    }

    try {
      await deleteDoc(doc(db, 'propertyKeys', keyId));
    } catch (e) {
      console.warn('Firestore delete key note:', e);
    }
  },

  // Calculate availability of a communal key based on total copies and assigned rooms
  calculateKeyAvailability: (key: PropertyKey, allRooms: Room[]) => {
    if (key.scope === 'room_specific') {
      const assigned = key.assignedQuantity ?? 1;
      return {
        total: key.totalQuantity,
        assigned,
        available: Math.max(0, key.totalQuantity - assigned),
      };
    }
    const assignedCount = allRooms.filter(
      r => r.propertyId === key.propertyId && r.assignedKeyIds && r.assignedKeyIds.includes(key.id)
    ).length;
    const available = Math.max(0, key.totalQuantity - assignedCount);
    return {
      total: key.totalQuantity,
      assigned: assignedCount,
      available,
    };
  },

  getPropertyKeys: async (propertyId?: string): Promise<PropertyKey[]> => {
    return propertyService.getKeys(propertyId);
  },

  createPropertyKey: async (keyData: {
    propertyId: string;
    scope?: KeyScope;
    roomId?: string;
    name: string;
    keyNumber: string;
    type: PropertyKeyType;
    totalQuantity: number;
    code?: string;
    category?: string;
    notes?: string;
  }): Promise<PropertyKey> => {
    return propertyService.savePropertyKey({
      propertyId: keyData.propertyId,
      scope: keyData.scope || (keyData.roomId ? 'room_specific' : 'communal'),
      roomId: keyData.roomId,
      name: keyData.name,
      code: keyData.code || keyData.keyNumber,
      keyNumber: keyData.keyNumber,
      type: keyData.type,
      category: keyData.category || keyData.type,
      totalQuantity: Number(keyData.totalQuantity) || 1,
      notes: keyData.notes,
    });
  },

  updateKeyQuantity: async (keyId: string, newTotal: number): Promise<PropertyKey> => {
    const currentKeys = loadLocal<PropertyKey>(KEYS_KEY);
    const target = currentKeys.find(k => k.id === keyId);
    if (!target) throw new Error(`Key ${keyId} not found`);

    const updatedKey: PropertyKey = {
      ...target,
      totalQuantity: Math.max(1, newTotal),
      updatedAt: new Date().toISOString(),
    };

    const updated = currentKeys.map(k => (k.id === keyId ? updatedKey : k));
    saveLocal(KEYS_KEY, updated);

    try {
      await updateDoc(doc(db, 'propertyKeys', keyId), {
        totalQuantity: updatedKey.totalQuantity,
        updatedAt: updatedKey.updatedAt,
      });
    } catch (e) {
      console.warn('Firestore update key quantity note:', e);
    }

    return updatedKey;
  },

  assignKeysToRoom: async (roomId: string, keyIds: string[]): Promise<Room> => {
    const allRooms = loadLocal<Room>(ROOMS_KEY);
    const room = allRooms.find(r => r.id === roomId);
    if (!room) throw new Error(`Room ${roomId} not found`);

    const updatedRoom: Room = {
      ...room,
      assignedKeyIds: keyIds,
      updatedAt: new Date().toISOString(),
    };

    const updatedRooms = allRooms.map(r => (r.id === roomId ? updatedRoom : r));
    saveLocal(ROOMS_KEY, updatedRooms);

    try {
      await updateDoc(doc(db, 'rooms', roomId), {
        assignedKeyIds: keyIds,
        updatedAt: updatedRoom.updatedAt,
      });
    } catch (e) {
      console.warn('Firestore assign keys note:', e);
    }

    return updatedRoom;
  },

  // Registered Users / Tenants
  getRegisteredUsers: async (): Promise<UserProfile[]> => {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'users')));
      if (!snap.empty) {
        const users = snap.docs.map(d => ({ id: d.id, ...d.data() } as UserProfile));
        saveLocal(USERS_KEY, users);
        return users;
      }
    } catch (e) {
      console.warn('Firestore users fallback:', e);
    }
    const cachedUsers = loadLocal<UserProfile>(USERS_KEY);
    if (cachedUsers.length > 0) return cachedUsers;

    // Read logged in user as fallback
    const localUser = localStorage.getItem('bilo_properties_user_v2');
    if (localUser) {
      try {
        const parsed = JSON.parse(localUser);
        return [parsed];
      } catch (e) {}
    }
    return [];
  },

  createOrUpdateTenantUser: async (userData: {
    id?: string;
    displayName: string;
    surname?: string;
    email: string;
    phone?: string;
    idNumber?: string;
  }): Promise<UserProfile> => {
    const userId = userData.id || `tenant-${Date.now()}`;
    const now = new Date().toISOString();
    const profile: UserProfile = {
      id: userId,
      email: userData.email.trim().toLowerCase(),
      displayName: userData.displayName.trim(),
      surname: userData.surname?.trim() || '',
      phone: userData.phone?.trim() || '',
      idNumber: userData.idNumber?.trim() || '',
      roles: ['tenant'],
      role: 'tenant',
      createdAt: now,
    };

    const clean = sanitizeForFirestore(profile);
    const cached = loadLocal<UserProfile>(USERS_KEY);
    const updated = cached.some(u => u.id === userId)
      ? cached.map(u => (u.id === userId ? clean : u))
      : [clean, ...cached];
    saveLocal(USERS_KEY, updated);

    try {
      await setDoc(doc(db, 'users', userId), clean, { merge: true });
    } catch (e) {
      console.warn('Firestore create tenant user error:', e);
    }

    return clean;
  },

  // Lease Templates (Versioned master contracts)
  getLeaseTemplates: async (): Promise<LeaseTemplate[]> => {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'leaseTemplates')));
      if (!snap.empty) {
        const templates = snap.docs.map(d => ({ id: d.id, ...d.data() } as LeaseTemplate));
        saveLocal(TEMPLATES_KEY, templates);
        return templates;
      }
    } catch (e) {
      console.warn('Firestore templates fallback:', e);
    }

    const cached = loadLocal<LeaseTemplate>(TEMPLATES_KEY);
    if (cached.length > 0) return cached;

    // Seed default templates
    for (const t of DEFAULT_LEASE_TEMPLATES) {
      try {
        await setDoc(doc(db, 'leaseTemplates', t.id), sanitizeForFirestore(t));
      } catch (e) {}
    }
    saveLocal(TEMPLATES_KEY, DEFAULT_LEASE_TEMPLATES);
    return DEFAULT_LEASE_TEMPLATES;
  },

  saveLeaseTemplate: async (
    templateData: Omit<LeaseTemplate, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ): Promise<LeaseTemplate> => {
    const id = existingId || `template-${Date.now()}`;
    const now = new Date().toISOString();
    const template: LeaseTemplate = {
      ...templateData,
      id,
      createdAt: now,
      updatedAt: now,
    };

    const clean = sanitizeForFirestore(template);
    const current = loadLocal<LeaseTemplate>(TEMPLATES_KEY);
    const updated = existingId
      ? current.map(t => (t.id === id ? clean : t))
      : [clean, ...current];
    saveLocal(TEMPLATES_KEY, updated);

    try {
      await setDoc(doc(db, 'leaseTemplates', id), clean);
    } catch (e) {
      console.warn('Firestore save template note:', e);
    }

    return clean;
  },

  deleteLeaseTemplate: async (templateId: string): Promise<void> => {
    const current = loadLocal<LeaseTemplate>(TEMPLATES_KEY);
    saveLocal(TEMPLATES_KEY, current.filter(t => t.id !== templateId));
    try {
      await deleteDoc(doc(db, 'leaseTemplates', templateId));
    } catch (e) {
      console.warn('Firestore delete template note:', e);
    }
  },

  // Leases
  getLeases: async (tenantId?: string): Promise<LeaseAgreement[]> => {
    try {
      const q = collection(db, 'leases');
      const snap = tenantId 
        ? await withTimeout(getDocs(query(q, where('tenantId', '==', tenantId))))
        : await withTimeout(getDocs(q));

      const firestoreData = snap.docs.map(d => ({ id: d.id, ...d.data() } as LeaseAgreement));
      saveLocal(LEASES_KEY, firestoreData);
      return firestoreData;
    } catch (e) {
      console.warn('Firestore leases fallback:', e);
    }
    const allLeases = loadLocal<LeaseAgreement>(LEASES_KEY);
    return tenantId ? allLeases.filter(l => l.tenantId === tenantId || l.tenantEmail === tenantId) : allLeases;
  },

  // Save or update Property with all rooms, garages, and automatic room-specific key documents
  savePropertyWithRooms: async (
    propertyData: Omit<Property, 'id' | 'createdAt' | 'updatedAt'>,
    roomsData: Array<Omit<Room, 'id' | 'propertyId' | 'createdAt' | 'updatedAt'> & { id?: string }>,
    garagesData?: Array<Omit<GarageBay, 'id' | 'propertyId'> & { id?: string }>,
    existingPropertyId?: string,
    additionalKeyTags?: AdditionalKeyTag[]
  ): Promise<{ property: Property; rooms: Room[]; garages: GarageBay[] }> => {
    const now = new Date().toISOString();
    const propertyId = existingPropertyId || `prop-${Date.now()}`;
    const codePrefix = (propertyData.codePrefix || generateCodePrefix(propertyData.name)).toUpperCase();

    const rawProperty: Property = {
      ...propertyData,
      id: propertyId,
      codePrefix,
      additionalKeyTags: additionalKeyTags || [],
      createdAt: now,
      updatedAt: now,
    };

    // Sanitize property object before Firestore write (removes any undefined fields like fullUnitPrice)
    const cleanProperty = sanitizeForFirestore(rawProperty);

    // Save property document explicitly to Firestore
    try {
      await setDoc(doc(db, 'properties', propertyId), cleanProperty);
      console.log('Successfully persisted property document in Firestore:', propertyId);
    } catch (e) {
      console.error('Firestore save property error:', e);
    }

    const currentProps = loadLocal<Property>(PROPERTIES_KEY);
    const updatedProps = existingPropertyId
      ? currentProps.map(p => (p.id === propertyId ? cleanProperty : p))
      : [cleanProperty, ...currentProps];
    saveLocal(PROPERTIES_KEY, updatedProps);

    // Build rooms
    const createdRooms: Room[] = roomsData.map((r, index) => {
      const defaultTag = generateRoomKeyTag(codePrefix, r.type, index + 1);
      const roomId = r.id || `room-${propertyId}-${index + 1}`;

      return {
        ...r,
        id: roomId,
        propertyId,
        roomNumber: r.roomNumber || defaultTag,
        keyTagId: r.keyTagId || defaultTag,
        assignedKeyIds: r.assignedKeyIds || [],
        createdAt: now,
        updatedAt: now,
      };
    });

    // Save rooms to Firestore & local cache and create room-specific key documents
    for (const room of createdRooms) {
      const cleanRoom = sanitizeForFirestore(room);
      try {
        await setDoc(doc(db, 'rooms', room.id), cleanRoom);
      } catch (e) {
        console.warn('Firestore room save note:', e);
      }

      // Automatically create room-specific door key document in propertyKeys if not existing
      try {
        const doorKeyId = `key-${room.id}-door`;
        const roomDoorKey: PropertyKey = {
          id: doorKeyId,
          propertyId,
          scope: 'room_specific',
          roomId: room.id,
          name: `${room.name} Door Key`,
          code: room.roomNumber,
          keyNumber: room.roomNumber,
          type: 'room_door',
          totalQuantity: 2,
          assignedQuantity: 1,
          availableQuantity: 1,
          notes: `Master entrance key for ${room.name}`,
          createdAt: now,
          updatedAt: now,
        };

        await setDoc(doc(db, 'propertyKeys', doorKeyId), sanitizeForFirestore(roomDoorKey));

        // Ensure room's local assigned keys reference this key
        if (!room.assignedKeyIds.includes(doorKeyId)) {
          room.assignedKeyIds.push(doorKeyId);
        }

        // Cache the key
        const currentKeys = loadLocal<PropertyKey>(KEYS_KEY);
        if (!currentKeys.some(k => k.id === doorKeyId)) {
          saveLocal(KEYS_KEY, [roomDoorKey, ...currentKeys]);
        }
      } catch (keyErr) {
        console.warn('Auto room key creation note:', keyErr);
      }
    }

    const currentRooms = loadLocal<Room>(ROOMS_KEY).filter(r => r.propertyId !== propertyId);
    saveLocal(ROOMS_KEY, [...createdRooms, ...currentRooms]);

    // Build garages
    const createdGarages: GarageBay[] = [];
    if (garagesData && garagesData.length > 0) {
      for (let i = 0; i < garagesData.length; i++) {
        const gd = garagesData[i];
        const garage: GarageBay = {
          ...gd,
          id: gd.id || `garage-${propertyId}-${i + 1}`,
          propertyId,
        };
        createdGarages.push(garage);
        try {
          await setDoc(doc(db, 'garages', garage.id), sanitizeForFirestore(garage));
        } catch (e) {
          console.warn('Firestore garage save note:', e);
        }
      }
    } else if (cleanProperty.hasGarage && cleanProperty.garageDoorsCount > 0) {
      for (let i = 1; i <= cleanProperty.garageDoorsCount; i++) {
        const garageCode = generateGarageKeyTag(codePrefix, i);
        const garage: GarageBay = {
          id: `garage-${propertyId}-${i}`,
          propertyId,
          code: garageCode,
          name: `Garage Bay ${i}`,
          status: 'available',
          keyTagId: garageCode,
        };
        createdGarages.push(garage);

        try {
          await setDoc(doc(db, 'garages', garage.id), sanitizeForFirestore(garage));
        } catch (e) {
          console.warn('Firestore garage save note:', e);
        }
      }
    }

    // Mint physical keys in propertyKeys for all garages
    for (const garage of createdGarages) {
      try {
        const garageKeyId = `key-${garage.id}-remote`;
        const garageKey: PropertyKey = {
          id: garageKeyId,
          propertyId,
          scope: 'communal',
          name: `${garage.name} Remote & Key`,
          code: garage.code,
          keyNumber: garage.code,
          type: 'garage_remote',
          category: 'garage',
          totalQuantity: 2,
          assignedQuantity: 0,
          availableQuantity: 2,
          notes: `Handheld remote & door key for ${garage.name}`,
          createdAt: now,
          updatedAt: now,
        };
        await setDoc(doc(db, 'propertyKeys', garageKeyId), sanitizeForFirestore(garageKey));
        const currentKeys = loadLocal<PropertyKey>(KEYS_KEY);
        if (!currentKeys.some(k => k.id === garageKeyId)) {
          saveLocal(KEYS_KEY, [garageKey, ...currentKeys]);
        }
      } catch (e) {
        console.warn('Garage key minting note:', e);
      }
    }

    // Mint physical keys in propertyKeys for all communal additionalKeyTags
    for (const tag of cleanProperty.additionalKeyTags || []) {
      try {
        const tagKeyId = `key-${propertyId}-${tag.id}`;
        const communalKey: PropertyKey = {
          id: tagKeyId,
          propertyId,
          scope: 'communal',
          name: tag.name,
          code: tag.code,
          keyNumber: tag.code,
          type: (tag.category === 'remote' ? 'gate' : tag.category === 'security_gate' ? 'security_gate' : 'communal_door') as PropertyKeyType,
          category: tag.category || 'communal',
          totalQuantity: 5,
          assignedQuantity: 0,
          availableQuantity: 5,
          notes: tag.notes || `Communal tag for ${cleanProperty.name}`,
          createdAt: now,
          updatedAt: now,
        };
        await setDoc(doc(db, 'propertyKeys', tagKeyId), sanitizeForFirestore(communalKey));
        const currentKeys = loadLocal<PropertyKey>(KEYS_KEY);
        if (!currentKeys.some(k => k.id === tagKeyId)) {
          saveLocal(KEYS_KEY, [communalKey, ...currentKeys]);
        }
      } catch (e) {
        console.warn('Communal tag key minting note:', e);
      }
    }

    const currentGarages = loadLocal<GarageBay>(GARAGES_KEY).filter(g => g.propertyId !== propertyId);
    saveLocal(GARAGES_KEY, [...createdGarages, ...currentGarages]);

    return {
      property: cleanProperty,
      rooms: createdRooms,
      garages: createdGarages,
    };
  },

  // Add a single room to a property directly (with key tag and physical key document)
  addRoomToProperty: async (roomData: {
    propertyId: string;
    roomNumber: string;
    name: string;
    type: RoomType;
    price: number;
    notes?: string;
  }): Promise<Room> => {
    const now = new Date().toISOString();
    const roomId = `room-${roomData.propertyId}-${Date.now()}`;
    const doorKeyId = `key-${roomId}-door`;

    const newRoom: Room = {
      id: roomId,
      propertyId: roomData.propertyId,
      roomNumber: roomData.roomNumber,
      name: roomData.name,
      type: roomData.type,
      price: roomData.price,
      status: 'open',
      keyTagId: roomData.roomNumber,
      assignedKeyIds: [doorKeyId],
      notes: roomData.notes,
      createdAt: now,
      updatedAt: now,
    };

    // 1. Save room to Firestore
    try {
      await setDoc(doc(db, 'rooms', roomId), sanitizeForFirestore(newRoom));
    } catch (e) {
      console.warn('Firestore add room note:', e);
    }

    // 2. Create room door key in propertyKeys
    try {
      const roomDoorKey: PropertyKey = {
        id: doorKeyId,
        propertyId: roomData.propertyId,
        scope: 'room_specific',
        roomId,
        name: `${newRoom.name} Door Key`,
        code: newRoom.roomNumber,
        keyNumber: newRoom.roomNumber,
        type: 'room_door',
        category: 'room_door',
        totalQuantity: 2,
        assignedQuantity: 1,
        availableQuantity: 1,
        notes: `Master entrance key for ${newRoom.name}`,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(db, 'propertyKeys', doorKeyId), sanitizeForFirestore(roomDoorKey));

      const allKeys = loadLocal<PropertyKey>(KEYS_KEY);
      saveLocal(KEYS_KEY, [roomDoorKey, ...allKeys]);
    } catch (keyErr) {
      console.warn('Key minting on addRoom note:', keyErr);
    }

    // 3. Update local rooms cache
    const allRooms = loadLocal<Room>(ROOMS_KEY);
    saveLocal(ROOMS_KEY, [newRoom, ...allRooms]);

    // 4. Update parent property totalRooms count
    const allProps = loadLocal<Property>(PROPERTIES_KEY);
    const pIndex = allProps.findIndex(p => p.id === roomData.propertyId);
    if (pIndex !== -1) {
      const updatedProp = {
        ...allProps[pIndex],
        totalRooms: (allProps[pIndex].totalRooms || 0) + 1,
        updatedAt: now,
      };
      allProps[pIndex] = updatedProp;
      saveLocal(PROPERTIES_KEY, allProps);
      try {
        await updateDoc(doc(db, 'properties', roomData.propertyId), {
          totalRooms: updatedProp.totalRooms,
          updatedAt: now,
        });
      } catch (e) {}
    }

    return newRoom;
  },

  // Delete single room and clean up associated key
  deleteRoom: async (roomId: string): Promise<void> => {
    const allRooms = loadLocal<Room>(ROOMS_KEY);
    const room = allRooms.find(r => r.id === roomId);
    if (!room) return;

    // 1. Delete from local cache and Firestore
    saveLocal(ROOMS_KEY, allRooms.filter(r => r.id !== roomId));
    try {
      await deleteDoc(doc(db, 'rooms', roomId));
    } catch (e) {
      console.warn('Firestore delete room note:', e);
    }

    // 2. Clean up associated key in propertyKeys
    const allKeys = loadLocal<PropertyKey>(KEYS_KEY);
    const relatedKey = allKeys.find(k => k.roomId === roomId || (room.assignedKeyIds && room.assignedKeyIds.includes(k.id)));
    if (relatedKey) {
      saveLocal(KEYS_KEY, allKeys.filter(k => k.id !== relatedKey.id));
      try {
        await deleteDoc(doc(db, 'propertyKeys', relatedKey.id));
      } catch (e) {}
    }

    // 3. Update property totalRooms count
    const allProps = loadLocal<Property>(PROPERTIES_KEY);
    const pIndex = allProps.findIndex(p => p.id === room.propertyId);
    if (pIndex !== -1) {
      const updatedProp = {
        ...allProps[pIndex],
        totalRooms: Math.max(0, (allProps[pIndex].totalRooms || 1) - 1),
        updatedAt: new Date().toISOString(),
      };
      allProps[pIndex] = updatedProp;
      saveLocal(PROPERTIES_KEY, allProps);
      try {
        await updateDoc(doc(db, 'properties', room.propertyId), {
          totalRooms: updatedProp.totalRooms,
        });
      } catch (e) {}
    }
  },

  // Update single room
  updateRoom: async (roomId: string, updates: Partial<Room>): Promise<Room> => {
    const allRooms = loadLocal<Room>(ROOMS_KEY);
    const index = allRooms.findIndex(r => r.id === roomId);
    if (index === -1) {
      throw new Error(`Room ${roomId} not found`);
    }

    const updatedRoom: Room = {
      ...allRooms[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    allRooms[index] = updatedRoom;
    saveLocal(ROOMS_KEY, allRooms);

    try {
      await updateDoc(doc(db, 'rooms', roomId), sanitizeForFirestore(updates));
    } catch (e) {
      console.warn('Firestore room update note:', e);
    }

    // If propertyId, roomNumber, or name changed, also update associated room door key
    if (updates.propertyId || updates.roomNumber || updates.name) {
      try {
        const allKeys = loadLocal<PropertyKey>(KEYS_KEY);
        const keyIndex = allKeys.findIndex(k => k.roomId === roomId || (updatedRoom.assignedKeyIds && updatedRoom.assignedKeyIds.includes(k.id)));
        if (keyIndex !== -1) {
          const targetKey = allKeys[keyIndex];
          const keyUpdates: Partial<PropertyKey> = {
            propertyId: updatedRoom.propertyId,
            keyNumber: updatedRoom.roomNumber,
            code: updatedRoom.roomNumber,
            name: `${updatedRoom.name} Door Key`,
            updatedAt: updatedRoom.updatedAt,
          };
          allKeys[keyIndex] = { ...targetKey, ...keyUpdates };
          saveLocal(KEYS_KEY, allKeys);
          await updateDoc(doc(db, 'propertyKeys', targetKey.id), sanitizeForFirestore(keyUpdates));
        }
      } catch (e) {
        console.warn('Sync key update on room update error:', e);
      }
    }

    return updatedRoom;
  },

  // Delete property and cascading units
  deleteProperty: async (propertyId: string): Promise<void> => {
    const properties = loadLocal<Property>(PROPERTIES_KEY);
    saveLocal(PROPERTIES_KEY, properties.filter(p => p.id !== propertyId));

    const rooms = loadLocal<Room>(ROOMS_KEY);
    const propertyRooms = rooms.filter(r => r.propertyId === propertyId);
    saveLocal(ROOMS_KEY, rooms.filter(r => r.propertyId !== propertyId));

    const garages = loadLocal<GarageBay>(GARAGES_KEY);
    const propertyGarages = garages.filter(g => g.propertyId === propertyId);
    saveLocal(GARAGES_KEY, garages.filter(g => g.propertyId !== propertyId));

    const keys = loadLocal<PropertyKey>(KEYS_KEY);
    saveLocal(KEYS_KEY, keys.filter(k => k.propertyId !== propertyId));

    try {
      await deleteDoc(doc(db, 'properties', propertyId));
      for (const r of propertyRooms) {
        await deleteDoc(doc(db, 'rooms', r.id));
      }
      for (const g of propertyGarages) {
        await deleteDoc(doc(db, 'garages', g.id));
      }
    } catch (e) {
      console.warn('Firestore delete note:', e);
    }
  },

  // Update room key bundle
  updateRoomKeyBundle: async (roomId: string, assignedKeyIds: string[]): Promise<Room> => {
    return propertyService.updateRoom(roomId, { assignedKeyIds });
  },

  // Assign room from a versioned Lease Template (auto-populates rent, deposit, unit info from room document)
  assignRoomFromTemplate: async (params: {
    property: Property;
    room: Room;
    tenant: UserProfile;
    template: LeaseTemplate;
    startDate?: string;
    endDate?: string;
    garageId?: string;
    garageCode?: string;
    specialConditions?: string;
    status?: LeaseStatus;
  }): Promise<LeaseAgreement> => {
    const { property, room, tenant, template } = params;
    const now = new Date();
    const nextYear = new Date();
    nextYear.setFullYear(now.getFullYear() + (template.durationMonths ? Math.round(template.durationMonths / 12) : 1));

    // Rent comes strictly from the room's document!
    const monthlyRent = Number(room.price) || 0;
    const deposit = monthlyRent * (template.depositMultiplier || 1);

    // 1. Gather all physical keys for this room: both room-specific and communal
    const allKeys = loadLocal<PropertyKey>(KEYS_KEY);
    const keysIncluded: LeaseKeyItem[] = [];

    // Check room-specific keys belonging to this room or assigned to it
    const associatedKeys = allKeys.filter(
      k => (k.roomId === room.id) || (room.assignedKeyIds && room.assignedKeyIds.includes(k.id))
    );

    if (associatedKeys.length > 0) {
      associatedKeys.forEach(k => {
        keysIncluded.push({
          id: k.id,
          code: k.code || k.keyNumber,
          keyNumber: k.keyNumber,
          name: k.name,
          type: k.scope === 'room_specific' ? 'room_door' : 'communal',
        });
      });
    } else {
      keysIncluded.push({
        id: room.id,
        code: room.roomNumber,
        keyNumber: room.roomNumber,
        name: `${room.name} Door Key`,
        type: 'room_door',
      });
    }

    if (params.garageCode) {
      keysIncluded.push({
        id: params.garageId || `garage-${params.garageCode}`,
        code: params.garageCode,
        keyNumber: params.garageCode,
        name: `Garage Bay Key (${params.garageCode})`,
        type: 'garage',
      });
    }

    // 2. Mark this room as occupied by this tenant without disturbing other assignments!
    const tenantFullName = `${tenant.displayName}${tenant.surname ? ' ' + tenant.surname : ''}`.trim();
    await propertyService.updateRoom(room.id, {
      status: 'occupied',
      currentTenantId: tenant.id,
      currentTenantName: tenantFullName,
      currentTenantEmail: tenant.email,
      price: monthlyRent,
    });

    // 3. Mark garage as assigned if any
    if (params.garageId) {
      const garages = loadLocal<GarageBay>(GARAGES_KEY);
      const garIndex = garages.findIndex(g => g.id === params.garageId);
      if (garIndex !== -1) {
        garages[garIndex].status = 'assigned';
        garages[garIndex].assignedTenantId = tenant.id;
        garages[garIndex].assignedTenantName = tenantFullName;
        saveLocal(GARAGES_KEY, garages);
        try {
          await updateDoc(doc(db, 'garages', params.garageId), {
            status: 'assigned',
            assignedTenantId: tenant.id,
            assignedTenantName: tenantFullName,
          });
        } catch (e) {}
      }
    }

    // 4. Create lease agreement document linked to template and version
    const leaseType: LeaseType = room.type === 'bachelor' ? 'bachelor' : 'room';
    const unitTitle = `${room.type === 'bachelor' ? 'Bachelor Unit' : 'Room'} ${room.roomNumber} (${room.name})`;
    const leaseStatus: LeaseStatus = params.status || 'pending_signature';

    const lease: LeaseAgreement = {
      id: `lease-${Date.now()}`,
      templateId: template.id,
      leaseType,
      version: template.version || '1.0.0',
      propertyId: property.id,
      propertyName: property.name,
      propertyAddress: property.address,
      roomId: room.id,
      roomCode: room.roomNumber,
      unitTitle,
      tenantId: tenant.id,
      tenantName: tenantFullName,
      tenantEmail: tenant.email,
      tenantPhone: tenant.phone || '',
      tenantIdNumber: tenant.idNumber || '',
      monthlyRent,
      deposit,
      garageAssigned: !!params.garageCode,
      garageCode: params.garageCode,
      keysIncluded,
      startDate: params.startDate || now.toISOString().split('T')[0],
      endDate: params.endDate || nextYear.toISOString().split('T')[0],
      status: leaseStatus,
      termsVersion: template.version || '1.0.0',
      specialConditions: params.specialConditions || template.specialConditions,
      reviewedByAdmin: true,
      reviewedDate: now.toISOString().split('T')[0],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const cleanLease = sanitizeForFirestore(lease);
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    saveLocal(LEASES_KEY, [cleanLease, ...leases]);

    try {
      await setDoc(doc(db, 'leases', lease.id), cleanLease);
    } catch (e) {
      console.warn('Firestore lease creation note:', e);
    }

    return cleanLease;
  },

  // Direct lease assignment helper (backwards compatibility)
  assignRoomToTenant: async (
    property: Property,
    room: Room,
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
  ): Promise<LeaseAgreement> => {
    // 1. Update room
    await propertyService.updateRoom(room.id, {
      status: 'occupied',
      currentTenantId: tenant.id,
      currentTenantName: tenant.name,
      currentTenantEmail: tenant.email,
      price: monthlyRent,
    });

    // 2. Update garage if assigned
    if (garageId) {
      const garages = loadLocal<GarageBay>(GARAGES_KEY);
      const garIndex = garages.findIndex(g => g.id === garageId);
      if (garIndex !== -1) {
        garages[garIndex].status = 'assigned';
        garages[garIndex].assignedTenantId = tenant.id;
        garages[garIndex].assignedTenantName = tenant.name;
        saveLocal(GARAGES_KEY, garages);
        try {
          await updateDoc(doc(db, 'garages', garageId), {
            status: 'assigned',
            assignedTenantId: tenant.id,
            assignedTenantName: tenant.name,
          });
        } catch (e) {}
      }
    }

    // 3. Assemble key items on this room's physical key tag bundle
    let keysIncluded: LeaseKeyItem[] = options?.keysIncluded || [];
    if (keysIncluded.length === 0) {
      const allKeys = loadLocal<PropertyKey>(KEYS_KEY);
      const roomKeys = allKeys.filter(
        k => (k.roomId === room.id) || (room.assignedKeyIds && room.assignedKeyIds.includes(k.id))
      );
      if (roomKeys.length > 0) {
        roomKeys.forEach(k => {
          keysIncluded.push({
            id: k.id,
            code: k.code || k.keyNumber,
            keyNumber: k.keyNumber,
            name: k.name,
            type: k.scope === 'room_specific' ? 'room_door' : 'communal',
          });
        });
      } else {
        keysIncluded.push({
          id: room.id,
          code: room.roomNumber,
          keyNumber: room.roomNumber,
          name: `${room.name} Door Key`,
          type: 'room_door',
        });
      }

      if (garageCode) {
        keysIncluded.push({
          id: garageId || `garage-${garageCode}`,
          code: garageCode,
          keyNumber: garageCode,
          name: 'Garage Bay Key',
          type: 'garage',
        });
      }
    }

    // 4. Create Lease Agreement
    const now = new Date();
    const nextYear = new Date();
    nextYear.setFullYear(now.getFullYear() + 1);

    const leaseType: LeaseType = room.type === 'bachelor' ? 'bachelor' : 'room';
    const unitTitle = `${room.type === 'bachelor' ? 'Bachelor Unit' : 'Room'} ${room.roomNumber} (${room.name})`;
    const leaseStatus: LeaseStatus = options?.status || 'pending_signature';
    const contractVersion = options?.version || '1.0.0';

    const lease: LeaseAgreement = {
      id: `lease-${Date.now()}`,
      templateId: options?.templateId,
      leaseType,
      version: contractVersion,
      propertyId: property.id,
      propertyName: property.name,
      propertyAddress: property.address,
      roomId: room.id,
      roomCode: room.roomNumber,
      unitTitle,
      tenantId: tenant.id,
      tenantName: tenant.name,
      tenantEmail: tenant.email,
      tenantPhone: tenant.phone,
      tenantIdNumber: tenant.idNumber,
      monthlyRent,
      deposit: options?.deposit !== undefined ? options.deposit : monthlyRent,
      garageAssigned: !!garageCode,
      garageCode,
      keysIncluded,
      startDate: options?.startDate || now.toISOString().split('T')[0],
      endDate: options?.endDate || nextYear.toISOString().split('T')[0],
      status: leaseStatus,
      termsVersion: '1.0.0',
      specialConditions: options?.specialConditions,
      reviewedByAdmin: options?.reviewedByAdmin ?? true,
      reviewedDate: (options?.reviewedByAdmin ?? true) ? now.toISOString().split('T')[0] : undefined,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const cleanLease = sanitizeForFirestore(lease);
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    saveLocal(LEASES_KEY, [cleanLease, ...leases]);

    try {
      await setDoc(doc(db, 'leases', lease.id), cleanLease);
    } catch (e) {
      console.warn('Firestore lease creation note:', e);
    }

    return cleanLease;
  },

  // Create direct lease agreement (e.g. for Flat, or custom generation)
  createDirectLeaseAgreement: async (params: {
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
    version?: string;
    specialConditions?: string;
    status?: LeaseStatus;
    reviewedByAdmin?: boolean;
    templateId?: string;
  }): Promise<LeaseAgreement> => {
    const now = new Date();
    const lease: LeaseAgreement = {
      id: `lease-${Date.now()}`,
      templateId: params.templateId,
      leaseType: params.leaseType,
      version: params.version || '1.0.0',
      propertyId: params.property.id,
      propertyName: params.property.name,
      propertyAddress: params.property.address,
      roomId: params.room?.id,
      roomCode: params.room?.roomNumber || params.unitTitle,
      unitTitle: params.unitTitle,
      tenantId: params.tenant.id,
      tenantName: params.tenant.name,
      tenantEmail: params.tenant.email,
      tenantPhone: params.tenant.phone,
      tenantIdNumber: params.tenant.idNumber,
      monthlyRent: params.monthlyRent,
      deposit: params.deposit,
      garageAssigned: !!params.garageAssigned,
      garageCode: params.garageCode,
      keysIncluded: params.keysIncluded,
      startDate: params.startDate,
      endDate: params.endDate,
      status: params.status || 'pending_signature',
      termsVersion: '1.0.0',
      specialConditions: params.specialConditions,
      reviewedByAdmin: params.reviewedByAdmin ?? true,
      reviewedDate: (params.reviewedByAdmin ?? true) ? now.toISOString().split('T')[0] : undefined,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    if (params.room) {
      await propertyService.updateRoom(params.room.id, {
        status: 'occupied',
        currentTenantId: params.tenant.id,
        currentTenantName: params.tenant.name,
        currentTenantEmail: params.tenant.email,
        price: params.monthlyRent,
      });
    }

    const cleanLease = sanitizeForFirestore(lease);
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    saveLocal(LEASES_KEY, [cleanLease, ...leases]);

    try {
      await setDoc(doc(db, 'leases', lease.id), cleanLease);
    } catch (e) {
      console.warn('Firestore lease creation note:', e);
    }

    return cleanLease;
  },

  // Publish an admin draft lease agreement for tenant signature
  publishLeaseDraft: async (leaseId: string, publishNotes?: string): Promise<LeaseAgreement> => {
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    const index = leases.findIndex(l => l.id === leaseId);
    if (index === -1) throw new Error(`Lease ${leaseId} not found`);

    const now = new Date();
    const lease = leases[index];
    const updatedLease: LeaseAgreement = {
      ...lease,
      status: 'pending_signature',
      reviewedByAdmin: true,
      reviewedDate: now.toISOString().split('T')[0],
      revisionNotes: publishNotes || lease.revisionNotes || 'Reviewed & published by admin for tenant signature',
      updatedAt: now.toISOString(),
    };

    leases[index] = updatedLease;
    saveLocal(LEASES_KEY, leases);

    try {
      await updateDoc(doc(db, 'leases', leaseId), {
        status: 'pending_signature',
        reviewedByAdmin: true,
        reviewedDate: updatedLease.reviewedDate,
        revisionNotes: updatedLease.revisionNotes,
        updatedAt: updatedLease.updatedAt,
      });
    } catch (e) {
      console.warn('Firestore publish lease draft note:', e);
    }

    return updatedLease;
  },

  // Update an existing draft lease agreement before publishing
  updateLeaseDraft: async (
    leaseId: string,
    updates: Partial<LeaseAgreement>
  ): Promise<LeaseAgreement> => {
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    const index = leases.findIndex(l => l.id === leaseId);
    if (index === -1) throw new Error(`Lease ${leaseId} not found`);

    const now = new Date().toISOString();
    const updatedLease: LeaseAgreement = {
      ...leases[index],
      ...updates,
      updatedAt: now,
    };

    leases[index] = updatedLease;
    saveLocal(LEASES_KEY, leases);

    try {
      await updateDoc(doc(db, 'leases', leaseId), sanitizeForFirestore(updates));
    } catch (e) {
      console.warn('Firestore update lease draft note:', e);
    }

    return updatedLease;
  },

  // Update lease agreement revision (triggered when price, keys, or terms change)
  updateLeaseRevision: async (
    leaseId: string,
    updates: {
      monthlyRent?: number;
      deposit?: number;
      keysIncluded?: LeaseKeyItem[];
      revisionNotes?: string;
    }
  ): Promise<LeaseAgreement> => {
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    const index = leases.findIndex(l => l.id === leaseId);
    if (index === -1) throw new Error(`Lease ${leaseId} not found`);

    const currentLease = leases[index];
    const currentVersion = currentLease.version || '1.0.0';

    const parts = currentVersion.split('.').map(p => parseInt(p, 10) || 0);
    const nextVersion = `${parts[0] || 1}.${parts[1] || 0}.${(parts[2] || 0) + 1}`;

    const now = new Date().toISOString();

    const previousRevision: LeaseRevision = {
      version: currentVersion,
      createdAt: currentLease.updatedAt || currentLease.createdAt,
      monthlyRent: currentLease.monthlyRent,
      deposit: currentLease.deposit,
      changeReason: updates.revisionNotes || 'Terms or pricing update',
      status: currentLease.status,
      signedDate: currentLease.signedDate,
    };

    const existingRevisions = currentLease.revisions || [];

    const updatedLease: LeaseAgreement = {
      ...currentLease,
      version: nextVersion,
      monthlyRent: updates.monthlyRent !== undefined ? updates.monthlyRent : currentLease.monthlyRent,
      deposit: updates.deposit !== undefined ? updates.deposit : currentLease.deposit,
      keysIncluded: updates.keysIncluded !== undefined ? updates.keysIncluded : currentLease.keysIncluded,
      revisionNotes: updates.revisionNotes || `Revision ${nextVersion}: Price or key schedule updated`,
      status: 'pending_signature',
      signedDate: undefined,
      signatureName: undefined,
      signatureIdNumber: undefined,
      snapshot: undefined,
      revisions: [previousRevision, ...existingRevisions],
      updatedAt: now,
    };

    leases[index] = updatedLease;
    saveLocal(LEASES_KEY, leases);

    try {
      await updateDoc(doc(db, 'leases', leaseId), {
        version: nextVersion,
        monthlyRent: updatedLease.monthlyRent,
        deposit: updatedLease.deposit,
        keysIncluded: updatedLease.keysIncluded,
        revisionNotes: updatedLease.revisionNotes,
        status: 'pending_signature',
        signedDate: null,
        signatureName: null,
        signatureIdNumber: null,
        snapshot: null,
        revisions: updatedLease.revisions,
        updatedAt: now,
      });
    } catch (e) {
      console.warn('Firestore lease revision note:', e);
    }

    return updatedLease;
  },

  // Tenant signs lease agreement - creates immutable frozen snapshot!
  signLeaseAgreement: async (
    leaseId: string,
    signature: { name: string; idNumber?: string }
  ): Promise<LeaseAgreement> => {
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    const index = leases.findIndex(l => l.id === leaseId);
    if (index === -1) throw new Error(`Lease ${leaseId} not found`);

    const lease = leases[index];
    const nowStr = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString();

    const snapshot: LeaseSnapshot = {
      propertyName: lease.propertyName,
      propertyAddress: lease.propertyAddress || '',
      classification: lease.leaseType === 'flat' ? 'flat' : 'commune',
      unitTitle: lease.unitTitle,
      unitType: lease.leaseType,
      unitCode: lease.roomCode || lease.unitTitle,
      tenantName: lease.tenantName,
      tenantEmail: lease.tenantEmail,
      tenantPhone: lease.tenantPhone,
      tenantIdNumber: signature.idNumber,
      monthlyRent: lease.monthlyRent,
      deposit: lease.deposit,
      startDate: lease.startDate,
      endDate: lease.endDate,
      garageAssigned: lease.garageAssigned,
      garageCode: lease.garageCode,
      keysIncluded: lease.keysIncluded || [],
      termsVersion: lease.termsVersion || '1.0.0',
      signedDate: nowStr,
      signedByName: signature.name,
      signedByIdNumber: signature.idNumber,
    };

    const signedLease: LeaseAgreement = {
      ...lease,
      status: 'active',
      signedDate: nowStr,
      signatureName: signature.name,
      signatureIdNumber: signature.idNumber,
      snapshot,
      updatedAt: now,
    };

    leases[index] = signedLease;
    saveLocal(LEASES_KEY, leases);

    try {
      await updateDoc(doc(db, 'leases', leaseId), {
        status: 'active',
        signedDate: nowStr,
        signatureName: signature.name,
        signatureIdNumber: signature.idNumber || '',
        snapshot,
        updatedAt: now,
      });
    } catch (e) {
      console.warn('Firestore sign lease note:', e);
    }

    return signedLease;
  },

  // Convenience methods
  createProperty: async (
    propertyData: Omit<Property, 'id' | 'createdAt' | 'updatedAt'>,
    roomsData: Array<Omit<Room, 'id' | 'propertyId' | 'createdAt' | 'updatedAt'>>,
    garagesData?: Array<Omit<GarageBay, 'id' | 'propertyId'>>
  ) => {
    return propertyService.savePropertyWithRooms(
      propertyData, 
      roomsData, 
      garagesData, 
      undefined, 
      propertyData.additionalKeyTags
    );
  },

  updateProperty: async (
    propertyId: string,
    updates: Partial<Property>
  ) => {
    const currentProps = loadLocal<Property>(PROPERTIES_KEY);
    const index = currentProps.findIndex(p => p.id === propertyId);
    if (index !== -1) {
      const updated = { ...currentProps[index], ...updates, updatedAt: new Date().toISOString() };
      currentProps[index] = updated;
      saveLocal(PROPERTIES_KEY, currentProps);
      try {
        await updateDoc(doc(db, 'properties', propertyId), sanitizeForFirestore(updates));
      } catch (e) {}
      return updated;
    }
    return null;
  },

  assignTenantToRoom: async (
    roomId: string,
    propertyId: string,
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
  ) => {
    const currentProps = loadLocal<Property>(PROPERTIES_KEY);
    const property = currentProps.find(p => p.id === propertyId);
    const rooms = loadLocal<Room>(ROOMS_KEY);
    const room = rooms.find(r => r.id === roomId);
    if (!property || !room) throw new Error('Property or Room not found');
    return propertyService.assignRoomToTenant(property, room, tenant, monthlyRent, garageId, garageCode, options);
  },

  // When updating room price, if tenant exists, automatically create lease revision!
  updateRoomPrice: async (roomId: string, price: number) => {
    const room = await propertyService.updateRoom(roomId, { price });
    
    // Check if there is an active or pending lease for this room
    if (room.currentTenantId) {
      const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
      const activeLease = leases.find(l => l.roomId === roomId && l.status !== 'terminated');
      if (activeLease && activeLease.monthlyRent !== price) {
        await propertyService.updateLeaseRevision(activeLease.id, {
          monthlyRent: price,
          deposit: price,
          revisionNotes: `Rental rate updated from R${activeLease.monthlyRent} to R${price}`,
        });
      }
    }

    return room;
  },

  deleteLease: async (leaseId: string): Promise<void> => {
    const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
    saveLocal(LEASES_KEY, leases.filter(l => l.id !== leaseId));
    try {
      await deleteDoc(doc(db, 'leases', leaseId));
    } catch (e) {
      console.warn('Firestore lease delete note:', e);
    }
  },

  vacateRoom: async (roomId: string): Promise<void> => {
    const rooms = loadLocal<Room>(ROOMS_KEY);
    const room = rooms.find(r => r.id === roomId);
    
    // Terminate associated lease
    if (room && room.currentTenantId) {
      const leases = loadLocal<LeaseAgreement>(LEASES_KEY);
      const activeLease = leases.find(l => l.roomId === roomId && l.status !== 'terminated');
      if (activeLease) {
        activeLease.status = 'terminated';
        activeLease.updatedAt = new Date().toISOString();
        saveLocal(LEASES_KEY, leases);
        try {
          await updateDoc(doc(db, 'leases', activeLease.id), {
            status: 'terminated',
            updatedAt: activeLease.updatedAt,
          });
        } catch (e) {}
      }
    }

    await propertyService.updateRoom(roomId, {
      status: 'open',
      currentTenantId: undefined,
      currentTenantName: undefined,
      currentTenantEmail: undefined,
    });
  }
};
