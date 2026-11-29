import React, { useState, useEffect, useRef, Component } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar, NavTab } from './components/Sidebar';
import { LandingPage } from './components/LandingPage';
import { PropertyCard } from './components/PropertyCard';
import { PropertyFormModal } from './components/PropertyFormModal';
import { RoomsList } from './components/RoomsList';
import { KeyTagPrintView } from './components/KeyTagPrintView';
import { LeasesList } from './components/LeasesList';
import { TenantAssignmentModal } from './components/TenantAssignmentModal';
import { TenantDashboard } from './components/TenantDashboard';
import { ProfilePage } from './components/ProfilePage';
import { propertyService } from './services/propertyService';
import { Property, Room, RoomType, GarageBay, LeaseAgreement, PropertyKey, KeyScope, LeaseType, LeaseStatus, LeaseKeyItem } from './types';
import { 
  Building2, 
  Plus, 
  RefreshCw,
  Sparkles,
  CheckCircle2
} from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-neutral-950 flex items-center justify-center p-6 text-neutral-100 font-sans">
          <div className="max-w-md w-full bg-neutral-900 rounded-3xl p-8 shadow-2xl border border-neutral-800 text-center space-y-4">
            <div className="w-12 h-12 bg-lime-400 text-neutral-950 rounded-2xl flex items-center justify-center mx-auto font-black shadow-lg shadow-lime-400/20">
              <Building2 className="w-6 h-6 stroke-[2.5]" />
            </div>
            <h2 className="text-xl font-black text-white">Bilo Properties Recovery</h2>
            <p className="text-xs text-neutral-400">
              An unexpected render issue occurred. Click below to reload cleanly.
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-5 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold text-xs rounded-xl transition-all shadow-md shadow-lime-400/20"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function MainApp() {
  const { 
    currentUser, 
    roles, 
    isAdmin, 
    isTenant, 
    hasBothRoles, 
    activeDashboard, 
    setActiveDashboard,
    activateSecretVerification,
    signInWithGoogle
  } = useAuth();

  const [properties, setProperties] = useState<Property[]>(() => propertyService.getCachedProperties());
  const [rooms, setRooms] = useState<Room[]>(() => propertyService.getCachedRooms());
  const [garages, setGarages] = useState<GarageBay[]>(() => propertyService.getCachedGarages());
  const [leases, setLeases] = useState<LeaseAgreement[]>(() => propertyService.getCachedLeases());
  const [propertyKeys, setPropertyKeys] = useState<PropertyKey[]>(() => propertyService.getCachedPropertyKeys());
  const [loading, setLoading] = useState<boolean>(false);

  // Active view tab
  const [activeTab, setActiveTab] = useState<NavTab>('properties');
  
  // Modals state
  const [propertyModalOpen, setPropertyModalOpen] = useState<boolean>(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);

  const [assignModalOpen, setAssignModalOpen] = useState<boolean>(false);
  const [assigningRoom, setAssigningRoom] = useState<Room | null>(null);
  const [assigningProperty, setAssigningProperty] = useState<Property | null>(null);

  const [selectedKeyTagProperty, setSelectedKeyTagProperty] = useState<Property | null>(null);
  const [selectedPropertyFilter, setSelectedPropertyFilter] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Track if initial URL verification has been handled to prevent any infinite loops
  const secretVerificationHandledRef = useRef(false);

  // Detect secret verification URL path on initial load (/admin-verification or /admin-tenant-verification)
  useEffect(() => {
    if (secretVerificationHandledRef.current) return;

    try {
      const pathname = window.location.pathname.toLowerCase();
      const search = window.location.search.toLowerCase();

      if (pathname.includes('admin-tenant-verification') || search.includes('admin-tenant-verification')) {
        secretVerificationHandledRef.current = true;
        try {
          window.history.replaceState({}, document.title, window.location.pathname.replace(/admin-tenant-verification/gi, ''));
        } catch (e) {}
        handleSecretVerification('admin-tenant');
      } else if (pathname.includes('admin-verification') || search.includes('admin-verification')) {
        secretVerificationHandledRef.current = true;
        try {
          window.history.replaceState({}, document.title, window.location.pathname.replace(/admin-verification/gi, ''));
        } catch (e) {}
        handleSecretVerification('admin');
      }
    } catch (e) {
      console.warn('URL check error:', e);
    }
  }, []);

  // Adjust active tab when activeDashboard changes
  useEffect(() => {
    if (activeDashboard === 'tenant' && activeTab !== 'profile' && activeTab !== 'tenant-portal') {
      setActiveTab('tenant-portal');
    } else if (activeDashboard === 'admin' && activeTab === 'tenant-portal') {
      setActiveTab('properties');
    }
  }, [activeDashboard, activeTab]);

  // Initial load from Firestore keyed on stable user id
  useEffect(() => {
    if (currentUser?.id) {
      loadAllData();
    }
  }, [currentUser?.id]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleSecretVerification = async (mode: 'admin' | 'admin-tenant') => {
    if (!currentUser) {
      try {
        await signInWithGoogle();
      } catch (e) {
        console.warn('Google sign in canceled or redirected', e);
        return;
      }
    }
    const success = await activateSecretVerification(mode);
    if (success) {
      showToast(
        mode === 'admin' 
          ? 'Admin access activated successfully! Welcome to Bilo Properties management.'
          : 'Dual Admin & Tenant access activated! You can now switch between views in the sidebar.'
      );
      setActiveDashboard('admin');
      setActiveTab('properties');
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [fetchedProps, fetchedRooms, fetchedGarages, fetchedLeases, fetchedKeys] = await Promise.all([
        propertyService.getProperties(),
        propertyService.getRooms(),
        propertyService.getGarages(),
        propertyService.getLeases(),
        propertyService.getPropertyKeys(),
      ]);

      setProperties(fetchedProps);
      setRooms(fetchedRooms);
      setGarages(fetchedGarages);
      setLeases(fetchedLeases);
      setPropertyKeys(fetchedKeys);
    } catch (error) {
      console.warn('Could not refresh from Firestore. Using cached state:', error);
    } finally {
      setLoading(false);
    }
  };

  // Property handlers
  const handleSaveProperty = async (
    propData: Omit<Property, 'id' | 'createdAt' | 'updatedAt'>,
    roomsData: Array<Omit<Room, 'id' | 'propertyId' | 'createdAt' | 'updatedAt'>>,
    garagesData: Array<Omit<GarageBay, 'id' | 'propertyId'>>,
    existingId?: string
  ) => {
    try {
      if (existingId) {
        await propertyService.savePropertyWithRooms(
          propData,
          roomsData,
          garagesData,
          existingId,
          propData.additionalKeyTags
        );
        showToast(`Updated "${propData.name}" and unit details successfully!`);
      } else {
        await propertyService.savePropertyWithRooms(
          propData,
          roomsData,
          garagesData,
          undefined,
          propData.additionalKeyTags
        );
        showToast(`Created property "${propData.name}", room units, and initial door keys!`);
      }
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Error saving property. Please try again.');
    }
  };

  const handleDeleteProperty = async (propertyId: string) => {
    try {
      await propertyService.deleteProperty(propertyId);
      showToast('Property and units deleted successfully.');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Error deleting property.');
    }
  };

  const handleDeleteLease = async (leaseId: string) => {
    try {
      await propertyService.deleteLease(leaseId);
      showToast('Lease agreement deleted successfully.');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Error deleting lease.');
    }
  };

  const handleOpenEditProperty = (prop: Property) => {
    setEditingProperty(prop);
    setPropertyModalOpen(true);
  };

  const handleOpenKeyTagsForProperty = (prop: Property) => {
    setSelectedKeyTagProperty(prop);
    setActiveTab('keytags');
  };

  const handleViewRoomsForProperty = (propertyId: string) => {
    setSelectedPropertyFilter(propertyId);
    setActiveTab('rooms');
  };

  // Room Assignment handlers
  const handleAssignTenant = (room: Room, property?: Property) => {
    const prop: Property = property || properties.find(p => p.id === room.propertyId) || {
      id: room.propertyId,
      ownerId: 'default_admin',
      name: `${room.roomNumber.split('-')[0] || 'Main'} Residence`,
      address: 'Commune Location',
      codePrefix: room.roomNumber.split('-')[0] || 'MAIN',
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
    setAssigningRoom(room);
    setAssigningProperty(prop);
    setAssignModalOpen(true);
  };

  const handleConfirmAssignment = async (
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
    }
  ) => {
    if (!assigningRoom) return;
    const effectiveProp: Property = assigningProperty || properties.find(p => p.id === assigningRoom.propertyId) || {
      id: assigningRoom.propertyId,
      ownerId: 'default_admin',
      name: `${assigningRoom.roomNumber.split('-')[0] || 'Main'} Residence`,
      address: 'Commune Location',
      codePrefix: assigningRoom.roomNumber.split('-')[0] || 'MAIN',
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

    try {
      const lease = await propertyService.assignTenantToRoom(
        assigningRoom.id,
        effectiveProp.id,
        tenant,
        monthlyRent,
        garageId,
        garageCode,
        options
      );
      if (options?.status === 'draft') {
        showToast(`Created draft lease (v${lease.version || '1.0.0'}) for ${tenant.name} under admin review.`);
      } else {
        showToast(`Published unsigned lease (v${lease.version || '1.0.0'}) for ${tenant.name} to sign!`);
      }
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Failed to complete assignment.');
    }
  };

  const handlePublishLeaseDraft = async (leaseId: string) => {
    try {
      await propertyService.publishLeaseDraft(leaseId);
      showToast('Lease agreement published successfully for tenant signature!');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Error publishing lease draft.');
    }
  };

  const handleSaveDirectLease = async (params: {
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
  }) => {
    try {
      if (params.leaseId) {
        await propertyService.updateLeaseDraft(params.leaseId, {
          propertyName: params.property.name,
          propertyAddress: params.property.address,
          propertyId: params.property.id,
          leaseType: params.leaseType,
          roomId: params.room?.id,
          roomCode: params.room?.roomNumber,
          unitTitle: params.unitTitle,
          tenantName: params.tenant.name,
          tenantEmail: params.tenant.email,
          tenantPhone: params.tenant.phone,
          tenantIdNumber: params.tenant.idNumber,
          monthlyRent: params.monthlyRent,
          deposit: params.deposit,
          startDate: params.startDate,
          endDate: params.endDate,
          garageAssigned: params.garageAssigned,
          garageCode: params.garageCode,
          keysIncluded: params.keysIncluded,
          version: params.version,
          specialConditions: params.specialConditions,
          status: params.status,
          reviewedByAdmin: true,
          reviewedDate: new Date().toISOString().split('T')[0],
        });
        showToast(
          params.status === 'pending_signature'
            ? `Published updated lease agreement (v${params.version}) for tenant signature!`
            : `Saved draft lease agreement (v${params.version}) under admin review.`
        );
      } else {
        await propertyService.createDirectLeaseAgreement({
          property: params.property,
          leaseType: params.leaseType,
          room: params.room,
          unitTitle: params.unitTitle,
          tenant: params.tenant,
          monthlyRent: params.monthlyRent,
          deposit: params.deposit,
          startDate: params.startDate,
          endDate: params.endDate,
          garageAssigned: params.garageAssigned,
          garageCode: params.garageCode,
          keysIncluded: params.keysIncluded,
          version: params.version,
          specialConditions: params.specialConditions,
          status: params.status,
          reviewedByAdmin: true,
        });
        showToast(
          params.status === 'pending_signature'
            ? `Published new lease agreement (v${params.version}) for tenant signature!`
            : `Created new draft lease agreement (v${params.version}) under admin review.`
        );
      }
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Error saving lease agreement.');
    }
  };

  const handleVacateRoom = async (roomId: string) => {
    try {
      await propertyService.vacateRoom(roomId);
      showToast('Room vacated successfully.');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Failed to vacate room.');
    }
  };

  const handleEditRoomPrice = async (room: Room) => {
    const newPriceStr = prompt(`Enter new monthly rental price for ${room.name} (${room.roomNumber}):`, String(room.price));
    if (newPriceStr) {
      const p = Number(newPriceStr);
      if (!isNaN(p) && p > 0) {
        await propertyService.updateRoomPrice(room.id, p);
        showToast(`Updated price for ${room.roomNumber} to R${p.toLocaleString()}`);
        await loadAllData();
      }
    }
  };

  const handleSaveRoom = async (roomData: {
    id?: string;
    propertyId: string;
    roomNumber: string;
    name: string;
    type: RoomType;
    price: number;
    notes?: string;
  }) => {
    try {
      if (roomData.id) {
        await propertyService.updateRoom(roomData.id, {
          propertyId: roomData.propertyId,
          roomNumber: roomData.roomNumber,
          name: roomData.name,
          type: roomData.type,
          price: roomData.price,
          notes: roomData.notes,
        });
        showToast(`Updated room ${roomData.roomNumber} successfully!`);
      } else {
        await propertyService.addRoomToProperty({
          propertyId: roomData.propertyId,
          roomNumber: roomData.roomNumber,
          name: roomData.name,
          type: roomData.type,
          price: roomData.price,
          notes: roomData.notes,
        });
        showToast(`Created new unit ${roomData.roomNumber} with entrance key tag!`);
      }
      await loadAllData();
    } catch (e) {
      console.error('Save room error:', e);
      alert('Error saving room details.');
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await propertyService.deleteRoom(roomId);
      showToast('Room and associated key tag deleted successfully.');
      await loadAllData();
    } catch (e) {
      console.error('Delete room error:', e);
      alert('Error deleting room.');
    }
  };

  // Key & Bundle Handlers
  const handleAssignKeysToRoom = async (roomId: string, keyIds: string[]) => {
    try {
      await propertyService.assignKeysToRoom(roomId, keyIds);
      showToast('Room key bundle successfully updated!');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Failed to update room key bundle.');
    }
  };

  const handleCreateKey = async (keyData: {
    propertyId: string;
    scope?: KeyScope;
    roomId?: string;
    name: string;
    keyNumber: string;
    type: any;
    totalQuantity: number;
    code?: string;
    category?: string;
    notes?: string;
  }): Promise<PropertyKey> => {
    try {
      const created = await propertyService.createPropertyKey(keyData);
      showToast(`Key "${keyData.name}" logged successfully!`);
      await loadAllData();
      return created;
    } catch (e) {
      console.error(e);
      alert('Failed to log property key.');
      throw e;
    }
  };

  const handleDeleteKey = async (keyId: string) => {
    try {
      await propertyService.deletePropertyKey(keyId);
      showToast('Key deleted from registry.');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Failed to delete key.');
    }
  };

  const handleUpdateKeyQuantity = async (keyId: string, newTotal: number) => {
    try {
      await propertyService.updateKeyQuantity(keyId, newTotal);
      showToast('Key inventory quantity updated.');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Failed to update key quantity.');
    }
  };

  // Lease Signing and Revision Handlers
  const handleSignLease = async (leaseId: string, signature: { name: string; idNumber?: string }) => {
    try {
      await propertyService.signLeaseAgreement(leaseId, signature);
      showToast('Lease agreement digitally signed & certified!');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Failed to record digital signature.');
    }
  };

  const handleUpdateLeaseRevision = async (
    leaseId: string,
    updates: { monthlyRent?: number; deposit?: number; revisionNotes?: string }
  ) => {
    try {
      await propertyService.updateLeaseRevision(leaseId, updates);
      showToast('New lease revision created in Pending Signature status!');
      await loadAllData();
    } catch (e) {
      console.error(e);
      alert('Failed to update lease revision.');
    }
  };

  // If user is not logged in, display the full-screen landing page with Google Auth button
  if (!currentUser) {
    return (
      <LandingPage onSecretVerificationTrigger={handleSecretVerification} />
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col md:flex-row antialiased font-sans">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-neutral-900 border border-lime-400/40 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-top duration-300">
          <CheckCircle2 className="w-5 h-5 text-lime-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Left Navigation Sidebar (Desktop) + Top Mobile Bar & Drawer (Mobile) */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenCreateProperty={() => {
          setEditingProperty(null);
          setPropertyModalOpen(true);
        }}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto min-h-screen">
        
        {/* Profile Page View */}
        {activeTab === 'profile' ? (
          <ProfilePage
            onBackToDashboard={() => setActiveTab(activeDashboard === 'admin' ? 'properties' : 'tenant-portal')}
            onSecretVerificationTrigger={handleSecretVerification}
          />
        ) : activeDashboard === 'tenant' ? (
          /* Tenant Dashboard View */
          <TenantDashboard
            properties={properties}
            rooms={rooms}
            garages={garages}
            leases={leases}
            propertyKeys={propertyKeys}
            onSignLease={handleSignLease}
          />
        ) : (
          /* Admin Dashboard Views */
          <div className="flex-1">
            
            {/* Tab 1: Properties & Units */}
            {activeTab === 'properties' && (
              <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
                
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-800">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
                      <Building2 className="w-6 h-6 text-lime-400" />
                      <span>Properties & Units</span>
                    </h1>
                    <p className="text-xs text-neutral-400 mt-1">
                      Manage commune houses, flats, room keys, and amenities across all locations
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={loadAllData}
                      disabled={loading}
                      className="p-2.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 rounded-xl text-xs transition-colors"
                      title="Refresh from Firestore"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-lime-400' : ''}`} />
                    </button>

                    <button
                      id="btn-add-property"
                      onClick={() => {
                        setEditingProperty(null);
                        setPropertyModalOpen(true);
                      }}
                      className="px-5 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold rounded-xl text-xs shadow-md shadow-lime-400/20 flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-neutral-950 stroke-[2.5]" />
                      <span>Add New Property</span>
                    </button>
                  </div>
                </div>

                {/* Empty State or Grid */}
                {properties.length === 0 ? (
                  <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-12 text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-neutral-800 border border-neutral-700 text-lime-400 flex items-center justify-center mx-auto">
                      <Building2 className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-lg font-bold text-white">No Properties Added Yet</h2>
                      <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                        Get started by clicking the button below to add your first commune or flat, define room numbers, and generate print-ready key tags.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setEditingProperty(null);
                        setPropertyModalOpen(true);
                      }}
                      className="px-6 py-3 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-extrabold text-xs rounded-xl shadow-md shadow-lime-400/20 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      <span>Add Your First Property</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {properties.map(property => (
                      <PropertyCard
                        key={property.id}
                        property={property}
                        rooms={rooms}
                        garages={garages}
                        onEdit={handleOpenEditProperty}
                        onDelete={handleDeleteProperty}
                        onViewRooms={handleViewRoomsForProperty}
                        onPrintKeyTags={handleOpenKeyTagsForProperty}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Rooms & Residents Directory */}
            {activeTab === 'rooms' && (
              <RoomsList
                rooms={rooms}
                properties={properties}
                garages={garages}
                propertyKeys={propertyKeys}
                selectedPropertyId={selectedPropertyFilter}
                onSelectPropertyFilter={setSelectedPropertyFilter}
                onAssignTenant={handleAssignTenant}
                onVacateRoom={handleVacateRoom}
                onEditRoomPrice={handleEditRoomPrice}
                onPrintKeyTags={handleOpenKeyTagsForProperty}
                onAssignKeysToRoom={handleAssignKeysToRoom}
                onCreateKey={handleCreateKey}
                onSaveRoom={handleSaveRoom}
                onDeleteRoom={handleDeleteRoom}
              />
            )}

            {/* Tab 3: Keys Registry & Print Center */}
            {activeTab === 'keytags' && (
              <KeyTagPrintView
                properties={properties}
                rooms={rooms}
                garages={garages}
                propertyKeys={propertyKeys}
                leases={leases}
                selectedProperty={selectedKeyTagProperty}
                onCreateKey={handleCreateKey}
                onDeleteKey={handleDeleteKey}
                onUpdateKeyQuantity={handleUpdateKeyQuantity}
                onAssignKeysToRoom={handleAssignKeysToRoom}
              />
            )}

            {/* Tab 4: Lease Agreements Registry */}
            {activeTab === 'leases' && (
              <LeasesList 
                leases={leases} 
                properties={properties}
                rooms={rooms}
                garages={garages}
                propertyKeys={propertyKeys}
                onDeleteLease={handleDeleteLease}
                onUpdateRevision={handleUpdateLeaseRevision}
                onPublishDraft={handlePublishLeaseDraft}
                onSaveDirectLease={handleSaveDirectLease}
              />
            )}
          </div>
        )}
      </div>

      {/* Property Form Modal (Creation & Editing) */}
      {propertyModalOpen && (
        <PropertyFormModal
          isOpen={propertyModalOpen}
          onClose={() => {
            setPropertyModalOpen(false);
            setEditingProperty(null);
          }}
          onSave={handleSaveProperty}
          existingProperty={editingProperty}
          existingRooms={editingProperty ? rooms.filter(r => r.propertyId === editingProperty.id) : []}
          existingGarages={editingProperty ? garages.filter(g => g.propertyId === editingProperty.id) : []}
        />
      )}

      {/* Tenant Assignment Modal */}
      <TenantAssignmentModal
        isOpen={assignModalOpen}
        onClose={() => {
          setAssignModalOpen(false);
          setAssigningRoom(null);
          setAssigningProperty(null);
        }}
        room={assigningRoom}
        property={assigningProperty}
        propertyKeys={propertyKeys}
        availableGarages={
          assigningProperty 
            ? garages.filter(g => g.propertyId === assigningProperty.id && g.status === 'available')
            : []
        }
        onConfirmAssignment={handleConfirmAssignment}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
