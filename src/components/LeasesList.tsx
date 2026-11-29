import React, { useState } from 'react';
import { 
  FileText, 
  UserCheck, 
  DoorOpen, 
  Car, 
  Calendar, 
  Printer, 
  CheckCircle2, 
  Eye, 
  X, 
  Building2, 
  ShieldCheck, 
  Trash2, 
  KeyRound, 
  Search, 
  Filter, 
  Edit3, 
  Clock, 
  FileSignature, 
  AlertCircle,
  FileCheck,
  History,
  Tag,
  Plus,
  Send,
  Layers
} from 'lucide-react';
import { LeaseAgreement, LeaseType, LeaseStatus, Property, Room, GarageBay, PropertyKey, LeaseKeyItem } from '../types';
import { useAuth } from '../context/AuthContext';
import { LeaseFormModal } from './LeaseFormModal';
import { LeaseTemplateModal } from './LeaseTemplateModal';

interface LeasesListProps {
  leases: LeaseAgreement[];
  properties?: Property[];
  rooms?: Room[];
  garages?: GarageBay[];
  propertyKeys?: PropertyKey[];
  onDeleteLease?: (leaseId: string) => Promise<void>;
  onUpdateRevision?: (
    leaseId: string,
    updates: { monthlyRent?: number; deposit?: number; revisionNotes?: string }
  ) => Promise<void>;
  onPublishDraft?: (leaseId: string) => Promise<void>;
  onSaveDirectLease?: (params: {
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

export const LeasesList: React.FC<LeasesListProps> = ({ 
  leases, 
  properties = [],
  rooms = [],
  garages = [],
  propertyKeys = [],
  onDeleteLease,
  onUpdateRevision,
  onPublishDraft,
  onSaveDirectLease
}) => {
  const { isAdmin } = useAuth();
  
  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LeaseStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | LeaseType>('all');

  // Modal states
  const [selectedLeaseForPreview, setSelectedLeaseForPreview] = useState<LeaseAgreement | null>(null);
  const [revisionModalLease, setRevisionModalLease] = useState<LeaseAgreement | null>(null);
  const [newRent, setNewRent] = useState<number>(0);
  const [revisionNotes, setRevisionNotes] = useState<string>('');
  const [savingRevision, setSavingRevision] = useState(false);

  // Direct Creation / Draft Editing Modal
  const [leaseFormModalOpen, setLeaseFormModalOpen] = useState(false);
  const [editingDraftLease, setEditingDraftLease] = useState<LeaseAgreement | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  // Filtered leases
  const filteredLeases = leases.filter(lease => {
    if (statusFilter !== 'all' && lease.status !== statusFilter) return false;
    if (typeFilter !== 'all' && lease.leaseType !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTenant = lease.tenantName.toLowerCase().includes(q) || lease.tenantEmail.toLowerCase().includes(q);
      const matchProperty = lease.propertyName.toLowerCase().includes(q);
      const matchRoom = lease.roomCode?.toLowerCase().includes(q) || lease.unitTitle.toLowerCase().includes(q);
      const matchVersion = lease.version?.toLowerCase().includes(q);
      return matchTenant || matchProperty || matchRoom || matchVersion;
    }
    return true;
  });

  const handleOpenRevision = (lease: LeaseAgreement) => {
    setRevisionModalLease(lease);
    setNewRent(lease.monthlyRent);
    setRevisionNotes(`Updated monthly rental rate to R${lease.monthlyRent}`);
  };

  const handleSaveRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionModalLease || !onUpdateRevision) return;

    setSavingRevision(true);
    try {
      await onUpdateRevision(revisionModalLease.id, {
        monthlyRent: Number(newRent),
        deposit: Number(newRent),
        revisionNotes: revisionNotes.trim() || 'Rental rate revision',
      });
      setRevisionModalLease(null);
    } catch (e) {
      console.error(e);
      alert('Failed to update lease revision.');
    } finally {
      setSavingRevision(false);
    }
  };

  const handlePublishClick = async (leaseId: string) => {
    if (!onPublishDraft) return;
    if (!window.confirm('Publish this unsigned lease agreement? It will become officially available for the tenant to digitally review and sign.')) {
      return;
    }

    setPublishingId(leaseId);
    try {
      await onPublishDraft(leaseId);
      if (selectedLeaseForPreview?.id === leaseId) {
        setSelectedLeaseForPreview(prev => prev ? { ...prev, status: 'pending_signature', reviewedByAdmin: true } : null);
      }
    } catch (e) {
      console.error(e);
      alert('Error publishing lease draft.');
    } finally {
      setPublishingId(null);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingDraftLease(null);
    setLeaseFormModalOpen(true);
  };

  const handleOpenEditDraftModal = (lease: LeaseAgreement) => {
    setEditingDraftLease(lease);
    setLeaseFormModalOpen(true);
    if (selectedLeaseForPreview) {
      setSelectedLeaseForPreview(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6">
      
      {/* Header */}
      <div className="bg-neutral-900 rounded-3xl p-6 border border-neutral-800 shadow-xl flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-lime-400" />
            <span>Lease Agreements Registry</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Official residential contracts, admin review workflow, digital signatures, and versioned schedules
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300">
              Active: <strong className="text-emerald-400">{leases.filter(l => l.status === 'active').length}</strong>
            </span>
            <span className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300">
              Awaiting Signatures: <strong className="text-amber-400">{leases.filter(l => l.status === 'pending_signature').length}</strong>
            </span>
            <span className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300">
              Admin Drafts: <strong className="text-violet-400">{leases.filter(l => l.status === 'draft').length}</strong>
            </span>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTemplateModalOpen(true)}
                className="px-3.5 py-2.5 bg-neutral-950 hover:bg-neutral-800 text-neutral-200 border border-neutral-800 font-bold rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer"
                title="Manage master versioned templates used for automatic assignment contracts"
              >
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Master Templates</span>
              </button>

              {onSaveDirectLease && (
                <button
                  onClick={handleOpenCreateModal}
                  className="px-4 py-2.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-black rounded-xl text-xs flex items-center gap-2 shadow-md shadow-lime-400/20 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>Create Lease Agreement</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-900 p-3 rounded-2xl border border-neutral-800">
        
        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery ?? ''}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by tenant, email, unit, or version (e.g. v1.0.0)..."
            className="w-full pl-9 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-lime-400"
          />
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          {/* Status Filter */}
          <select
            value={statusFilter ?? 'all'}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300 font-semibold focus:outline-none focus:border-lime-400"
          >
            <option value="all">All Statuses ({leases.length})</option>
            <option value="draft">Draft (Under Admin Review) ({leases.filter(l => l.status === 'draft').length})</option>
            <option value="pending_signature">Pending Signature ({leases.filter(l => l.status === 'pending_signature').length})</option>
            <option value="active">Active &amp; Signed ({leases.filter(l => l.status === 'active').length})</option>
            <option value="terminated">Terminated ({leases.filter(l => l.status === 'terminated').length})</option>
          </select>

          {/* Type Filter */}
          <select
            value={typeFilter ?? 'all'}
            onChange={e => setTypeFilter(e.target.value as any)}
            className="px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-300 font-semibold focus:outline-none focus:border-lime-400"
          >
            <option value="all">All Lease Types</option>
            <option value="room">Standard Rooms (Commune)</option>
            <option value="bachelor">Bachelor Units (Commune)</option>
            <option value="flat">Standalone Flats</option>
          </select>
        </div>
      </div>

      {/* Leases Grid */}
      {filteredLeases.length === 0 ? (
        <div className="bg-neutral-900 rounded-3xl p-12 text-center border border-neutral-800 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-neutral-800 text-lime-400 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-white">No Lease Agreements Found</h2>
          <p className="text-xs text-neutral-400 max-w-md mx-auto leading-relaxed">
            {leases.length === 0 
              ? 'You can create a new lease agreement directly using the button above, or assign a room in the Rooms Directory to create an unsigned lease agreement.'
              : 'No leases match your current search or status filter.'}
          </p>
          {leases.length === 0 && isAdmin && (
            <div className="pt-2">
              <button
                onClick={handleOpenCreateModal}
                className="px-4 py-2 bg-lime-400 text-neutral-950 font-bold rounded-xl text-xs hover:bg-lime-300 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Create First Lease Agreement</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLeases.map(lease => {
            const isSigned = lease.status === 'active';
            const isPending = lease.status === 'pending_signature';
            const isDraft = lease.status === 'draft';

            return (
              <div
                key={lease.id}
                className="bg-neutral-900 rounded-3xl border border-neutral-800 hover:border-lime-500/30 p-5 shadow-xl flex flex-col justify-between space-y-4 transition-all"
              >
                <div>
                  {/* Top Bar: Agreement ref, version & status */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <span className="text-[10px] font-mono text-lime-400 font-bold bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800">
                          REF #{lease.id.slice(-6).toUpperCase()}
                        </span>
                        <span className="text-[10px] font-mono font-bold bg-neutral-800 text-lime-300 px-1.5 py-0.5 rounded border border-neutral-700">
                          v{lease.version || '1.0.0'}
                        </span>
                        <span className="text-[10px] uppercase font-bold text-neutral-400 bg-neutral-950 px-1.5 py-0.5 rounded border border-neutral-800">
                          {lease.leaseType}
                        </span>
                        {lease.revisions && lease.revisions.length > 0 && (
                          <span className="text-[9px] text-neutral-400 flex items-center gap-1 bg-neutral-950 px-1.5 py-0.5 rounded">
                            <History className="w-2.5 h-2.5 text-neutral-500" />
                            <span>{lease.revisions.length} rev</span>
                          </span>
                        )}
                      </div>
                      
                      <h3 className="text-base font-black text-white">
                        {lease.tenantName}
                      </h3>
                      <p className="text-xs text-neutral-400 truncate max-w-xs">
                        {lease.tenantEmail} &bull; {lease.propertyName}
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${
                        isSigned
                          ? 'bg-emerald-400/15 text-emerald-400 border-emerald-400/30'
                          : isPending
                          ? 'bg-amber-400/15 text-amber-400 border-amber-400/30'
                          : isDraft
                          ? 'bg-violet-400/15 text-violet-300 border-violet-400/30'
                          : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                      }`}
                    >
                      {isSigned 
                        ? 'Signed & Active' 
                        : isPending 
                        ? 'Pending Signature' 
                        : isDraft 
                        ? 'Draft (Under Review)' 
                        : lease.status}
                    </span>
                  </div>

                  {/* Details Box */}
                  <div className="p-3.5 bg-neutral-950 rounded-2xl border border-neutral-800 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-neutral-400 flex items-center gap-1.5">
                        <DoorOpen className="w-3.5 h-3.5 text-lime-400" />
                        Unit / Room:
                      </span>
                      <span className="font-mono font-bold text-lime-400">
                        {lease.roomCode || lease.unitTitle}
                      </span>
                    </div>

                    {lease.garageCode && (
                      <div className="flex items-center justify-between">
                        <span className="text-neutral-400 flex items-center gap-1.5">
                          <Car className="w-3.5 h-3.5 text-neutral-400" />
                          Garage Bay:
                        </span>
                        <span className="font-mono font-bold text-amber-400">
                          {lease.garageCode}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-neutral-400">Monthly Rent:</span>
                      <span className="font-bold text-white text-sm">
                        R{lease.monthlyRent.toLocaleString()} / mo
                      </span>
                    </div>

                    {/* Key Schedule Summary */}
                    <div className="pt-1.5 border-t border-neutral-900">
                      <span className="text-neutral-400 font-semibold text-[11px] block mb-1">
                        Keys in Custody ({(lease.keysIncluded || []).length}):
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(lease.keysIncluded || []).map((k, i) => (
                          <span
                            key={i}
                            className="px-1.5 py-0.5 rounded bg-neutral-900 text-neutral-300 font-mono text-[10px] border border-neutral-800"
                            title={k.name}
                          >
                            #{k.keyNumber || k.code}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Dates & Signature / Draft Status */}
                    <div className="flex items-center justify-between pt-1.5 border-t border-neutral-900 text-[11px] text-neutral-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-neutral-500" />
                        <span>{lease.startDate} &rarr; {lease.endDate}</span>
                      </span>

                      {isSigned ? (
                        <span className="text-emerald-400 flex items-center gap-1 font-semibold text-[10px]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Signed {lease.signedDate}</span>
                        </span>
                      ) : isDraft ? (
                        <span className="text-violet-400 flex items-center gap-1 font-semibold text-[10px]">
                          <Clock className="w-3 h-3" />
                          <span>In Admin Review</span>
                        </span>
                      ) : (
                        <span className="text-amber-400 flex items-center gap-1 font-semibold text-[10px]">
                          <AlertCircle className="w-3 h-3" />
                          <span>Unsigned</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2 border-t border-neutral-800 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSelectedLeaseForPreview(lease)}
                      className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-750 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-lime-400" />
                      <span>View Contract</span>
                    </button>

                    {/* If Draft, provide direct 1-click Publish button */}
                    {isAdmin && isDraft && onPublishDraft && (
                      <button
                        onClick={() => handlePublishClick(lease.id)}
                        disabled={publishingId === lease.id}
                        className="px-3 py-2 bg-lime-400/20 hover:bg-lime-400/30 text-lime-400 border border-lime-400/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Publish Draft for Tenant Signature"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{publishingId === lease.id ? 'Publishing...' : 'Publish'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* If Draft, admin can edit all terms */}
                    {isAdmin && isDraft && (
                      <button
                        onClick={() => handleOpenEditDraftModal(lease)}
                        className="px-3 py-2 bg-neutral-950 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        title="Edit Draft Terms"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    )}

                    {/* If active or pending, admin can create a formal revision */}
                    {isAdmin && !isDraft && onUpdateRevision && (
                      <button
                        onClick={() => handleOpenRevision(lease)}
                        className="px-3 py-2 bg-neutral-950 hover:bg-neutral-800 text-lime-400 border border-neutral-800 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        title="Create Contract Revision"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Revise</span>
                      </button>
                    )}

                    {isAdmin && onDeleteLease && (
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete lease agreement record for ${lease.tenantName}?`)) {
                            onDeleteLease(lease.id);
                          }
                        }}
                        className="p-2 text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
                        title="Delete Lease Record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Contract Full Inspector Modal with Snapshot & Revisions */}
      {selectedLeaseForPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/85 backdrop-blur-md overflow-y-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl space-y-5 my-6 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-6 h-6 text-lime-400" />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">
                      Residential Tenancy Agreement Contract
                    </h3>
                    <span className="text-[10px] font-mono font-bold bg-neutral-800 text-lime-400 px-2 py-0.5 rounded border border-neutral-700">
                      v{selectedLeaseForPreview.version || '1.0.0'}
                    </span>
                  </div>
                  <span className="text-xs text-neutral-400">
                    Ref: #{selectedLeaseForPreview.id.slice(-8).toUpperCase()} &bull; {selectedLeaseForPreview.leaseType.toUpperCase()}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setSelectedLeaseForPreview(null)}
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Status Specific Banner */}
            {selectedLeaseForPreview.status === 'active' && selectedLeaseForPreview.snapshot ? (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-start gap-3">
                <FileCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-bold text-emerald-400 block">
                    Certified Immutable Snapshot on File
                  </span>
                  <p className="text-neutral-300 mt-0.5 leading-relaxed">
                    Signed by <strong>{selectedLeaseForPreview.snapshot.signedByName}</strong>
                    {selectedLeaseForPreview.snapshot.signedByIdNumber && ` (ID: ${selectedLeaseForPreview.snapshot.signedByIdNumber})`} on{' '}
                    <strong>{selectedLeaseForPreview.snapshot.signedDate}</strong>. All contractual values and key schedules are frozen.
                  </p>
                </div>
              </div>
            ) : selectedLeaseForPreview.status === 'draft' ? (
              <div className="p-4 bg-violet-500/10 border border-violet-500/30 rounded-2xl flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-3 text-xs">
                  <Clock className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-violet-300 block">
                      Admin Draft Document (Under Review)
                    </span>
                    <p className="text-neutral-300 mt-0.5 leading-relaxed">
                      This unsigned lease agreement (v{selectedLeaseForPreview.version}) is currently under review by admin. It is not yet published to the tenant.
                    </p>
                  </div>
                </div>

                {isAdmin && onPublishDraft && (
                  <button
                    onClick={() => handlePublishClick(selectedLeaseForPreview.id)}
                    disabled={publishingId === selectedLeaseForPreview.id}
                    className="px-4 py-2 bg-lime-400 hover:bg-lime-300 text-neutral-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{publishingId === selectedLeaseForPreview.id ? 'Publishing...' : 'Approve & Publish for Tenant'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-bold text-amber-400 block">
                    Unsigned Document &bull; Published Awaiting Resident Signature
                  </span>
                  <p className="text-neutral-300 mt-0.5 leading-relaxed">
                    This lease agreement document (v{selectedLeaseForPreview.version}) has been approved and issued. The resident can review and apply their digital signature via their Resident Portal.
                  </p>
                </div>
              </div>
            )}

            {/* Document Contract Content */}
            <div className="bg-neutral-950 p-6 rounded-2xl border border-neutral-800 text-xs text-neutral-300 space-y-4 font-sans leading-relaxed">
              <div className="text-center pb-3 border-b border-neutral-800">
                <h4 className="text-sm font-black text-white">BILO PROPERTIES (PTY) LTD</h4>
                <p className="text-[11px] text-neutral-400">Residential Tenancy Agreement &bull; Republic of South Africa</p>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <span className="px-2 py-0.5 bg-neutral-900 rounded font-mono font-bold text-[10px] text-lime-400 border border-neutral-800">
                    Contract Version: v{selectedLeaseForPreview.version || '1.0.0'}
                  </span>
                  <span className="px-2 py-0.5 bg-neutral-900 rounded font-bold text-[10px] text-neutral-400 border border-neutral-800 uppercase">
                    Status: {selectedLeaseForPreview.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="text-neutral-500 block">Landlord</span>
                  <span className="font-bold text-white">Bilo Properties</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Resident / Tenant</span>
                  <span className="font-bold text-white">{selectedLeaseForPreview.tenantName}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Property &amp; Address</span>
                  <span className="font-bold text-neutral-200">{selectedLeaseForPreview.propertyName}</span>
                  {selectedLeaseForPreview.propertyAddress && (
                    <span className="text-[10px] text-neutral-400 block">{selectedLeaseForPreview.propertyAddress}</span>
                  )}
                </div>
                <div>
                  <span className="text-neutral-500 block">Assigned Unit Tag</span>
                  <span className="font-mono font-bold text-lime-400">{selectedLeaseForPreview.roomCode || selectedLeaseForPreview.unitTitle}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Monthly Rental</span>
                  <span className="font-bold text-white">R{selectedLeaseForPreview.monthlyRent.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Deposit</span>
                  <span className="font-bold text-white">R{selectedLeaseForPreview.deposit.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">Start Date</span>
                  <span className="font-bold text-neutral-200">{selectedLeaseForPreview.startDate}</span>
                </div>
                <div>
                  <span className="text-neutral-500 block">End Date</span>
                  <span className="font-bold text-neutral-200">{selectedLeaseForPreview.endDate}</span>
                </div>
              </div>

              {/* Key Tag Schedule */}
              <div className="pt-3 border-t border-neutral-800 space-y-2">
                <span className="font-bold text-white block text-xs">Official Key Tags &amp; Keys Issued:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(selectedLeaseForPreview.keysIncluded || []).map((k, i) => (
                    <div key={i} className="p-2 bg-neutral-900 rounded-xl border border-neutral-800 flex items-center justify-between text-[11px]">
                      <span>{k.name}</span>
                      <span className="font-mono font-bold text-lime-400">#{k.keyNumber || k.code}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Special Conditions */}
              {selectedLeaseForPreview.specialConditions && (
                <div className="pt-3 border-t border-neutral-800 space-y-1">
                  <span className="font-bold text-white block text-xs">Special Conditions:</span>
                  <p className="p-2.5 bg-neutral-900 rounded-xl text-neutral-300 italic text-[11px]">
                    &ldquo;{selectedLeaseForPreview.specialConditions}&rdquo;
                  </p>
                </div>
              )}

              {/* Standard Legal Clauses */}
              <div className="pt-3 border-t border-neutral-800 space-y-1.5 text-[11px] text-neutral-400">
                <p>1. <strong>Key Tags:</strong> The tenant acknowledges receipt of official key tag(s) and accepts responsibility for safeguarding property access.</p>
                <p>2. <strong>Rental Payment:</strong> Rent is payable strictly in advance on or before the 1st of each calendar month.</p>
                <p>3. <strong>Common Areas:</strong> Communal kitchen, bathrooms, and parking must be maintained respectfully.</p>
              </div>

              {/* Signature status / audit box */}
              <div className="pt-4 border-t border-neutral-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                  <span className="text-neutral-500 block text-[10px] uppercase font-bold">Admin Preparation</span>
                  <span className="font-bold text-white block mt-0.5">
                    {selectedLeaseForPreview.reviewedByAdmin ? 'Reviewed & Approved by Admin' : 'Created by Admin'}
                  </span>
                  {selectedLeaseForPreview.reviewedDate && (
                    <span className="text-[10px] text-neutral-400 block">Date: {selectedLeaseForPreview.reviewedDate}</span>
                  )}
                </div>

                <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800">
                  <span className="text-neutral-500 block text-[10px] uppercase font-bold">Tenant Digital Signature</span>
                  {selectedLeaseForPreview.status === 'active' ? (
                    <div>
                      <span className="font-bold text-emerald-400 block mt-0.5">
                        {selectedLeaseForPreview.signatureName}
                      </span>
                      <span className="text-[10px] text-neutral-400 block">
                        Signed: {selectedLeaseForPreview.signedDate}
                      </span>
                    </div>
                  ) : (
                    <span className="font-mono text-amber-400 font-bold block mt-0.5">
                      [ UNSIGNED - AWAITING RESIDENT ]
                    </span>
                  )}
                </div>
              </div>

              {/* Revision History if any */}
              {selectedLeaseForPreview.revisions && selectedLeaseForPreview.revisions.length > 0 && (
                <div className="pt-3 border-t border-neutral-800 space-y-2">
                  <span className="font-bold text-white block text-xs">Stored Version History ({selectedLeaseForPreview.revisions.length}):</span>
                  <div className="space-y-1.5">
                    {selectedLeaseForPreview.revisions.map((rev, idx) => (
                      <div key={idx} className="p-2.5 bg-neutral-900 rounded-xl text-[10px] flex items-center justify-between text-neutral-400 border border-neutral-850">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-lime-400">v{rev.version}</span>
                          <span>&bull;</span>
                          <span className="text-neutral-300">{rev.changeReason || 'Revision'}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-white">R{rev.monthlyRent}</span>
                          <span className="text-neutral-500">{rev.createdAt?.split('T')[0]}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-750 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-lime-400" />
                <span>Print Agreement</span>
              </button>

              <div className="flex items-center gap-2">
                {isAdmin && selectedLeaseForPreview.status === 'draft' && (
                  <button
                    onClick={() => handleOpenEditDraftModal(selectedLeaseForPreview)}
                    className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold rounded-xl text-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Draft</span>
                  </button>
                )}

                <button
                  onClick={() => setSelectedLeaseForPreview(null)}
                  className="px-5 py-2.5 bg-lime-400 text-neutral-950 font-bold rounded-xl text-xs hover:bg-lime-300 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Revision Modal for Admin */}
      {revisionModalLease && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-md shadow-2xl p-6 space-y-4 my-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-lime-400" />
                <h3 className="text-base font-bold text-white">
                  Create Lease Revision (v{revisionModalLease.version})
                </h3>
              </div>
              <button
                onClick={() => setRevisionModalLease(null)}
                className="text-neutral-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-neutral-400">
              Updating terms or monthly rent creates a versioned revision (e.g. v1.0.1), archives the prior version in stored history, and returns the status to <strong>Pending Signature</strong> for tenant review.
            </p>

            <form onSubmit={handleSaveRevision} className="space-y-3 text-xs">
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">
                  New Monthly Rental (ZAR) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 font-bold">R</span>
                  <input
                    type="number"
                    required
                    value={Number.isNaN(newRent) ? '' : (newRent ?? '')}
                    onChange={e => setNewRent(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                    className="w-full pl-7 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-lime-400 font-bold text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-300 font-semibold mb-1">
                  Revision Reason / Notes *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annual rental adjustment or terms change"
                  value={revisionNotes ?? ''}
                  onChange={e => setRevisionNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs"
                />
              </div>

              <div className="pt-3 border-t border-neutral-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRevisionModalLease(null)}
                  className="px-4 py-2 bg-neutral-800 text-neutral-300 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRevision}
                  className="px-5 py-2 bg-lime-400 text-neutral-950 font-bold rounded-xl hover:bg-lime-300 cursor-pointer"
                >
                  {savingRevision ? 'Saving...' : 'Issue Revision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lease Creation / Draft Editing Modal */}
      {leaseFormModalOpen && (
        <LeaseFormModal
          isOpen={leaseFormModalOpen}
          onClose={() => {
            setLeaseFormModalOpen(false);
            setEditingDraftLease(null);
          }}
          properties={properties}
          rooms={rooms}
          garages={garages}
          propertyKeys={propertyKeys}
          existingLease={editingDraftLease}
          onSaveLease={async params => {
            if (onSaveDirectLease) {
              await onSaveDirectLease(params);
            }
          }}
        />
      )}

      {/* Lease Template Management Modal */}
      <LeaseTemplateModal
        isOpen={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
      />
    </div>
  );
};
