import React, { useState, useEffect } from 'react';
import { 
  X, 
  FileText, 
  Sparkles, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  AlertCircle,
  Copy,
  Edit3,
  Check,
  ShieldCheck,
  Tag,
  ArrowLeft,
  Layers,
  BookOpen
} from 'lucide-react';
import { LeaseTemplate, LeaseType } from '../types';
import { propertyService } from '../services/propertyService';

interface LeaseTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTemplatesUpdated?: () => void;
}

export const LeaseTemplateModal: React.FC<LeaseTemplateModalProps> = ({
  isOpen,
  onClose,
  onTemplatesUpdated,
}) => {
  const [templates, setTemplates] = useState<LeaseTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'editor'>('list');
  const [editingTemplate, setEditingTemplate] = useState<LeaseTemplate | null>(null);

  // Form states for template editor
  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [leaseType, setLeaseType] = useState<LeaseType | 'all'>('room');
  const [durationMonths, setDurationMonths] = useState<number>(12);
  const [depositMultiplier, setDepositMultiplier] = useState<number>(1);
  const [specialConditions, setSpecialConditions] = useState('');
  const [standardClauses, setStandardClauses] = useState<string[]>([]);
  const [newClauseInput, setNewClauseInput] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const data = await propertyService.getLeaseTemplates();
      setTemplates(data);
    } catch (e) {
      console.error('Failed to load templates:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadTemplates();
      setViewMode('list');
      setEditingTemplate(null);
    }
  }, [isOpen]);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleOpenCreateNew = () => {
    setEditingTemplate(null);
    setTitle('Standard Residential Lease Template');
    setVersion('1.0.0');
    setLeaseType('room');
    setDurationMonths(12);
    setDepositMultiplier(1);
    setSpecialConditions('Rental includes municipal water. Electricity is billed via prepaid sub-meter. Common areas, shared kitchen, and shared bathrooms must remain clean and unobstructed. No loud noise between 22:00 and 07:00.');
    setStandardClauses([
      'Monthly rental is payable strictly in advance on or before the 1st day of each calendar month.',
      'Deposit equals one month rental, held in trust and refundable at termination subject to joint exit inspection.',
      'Communal amenities (kitchen, bathrooms, yard) are shared cooperatively among all residents.',
      'Subletting or unauthorized transfer of key tags is strictly prohibited.',
      'Tenant is responsible for replacement fees in the event of lost physical door keys or security gate remotes.'
    ]);
    setIsDefault(false);
    setViewMode('editor');
  };

  const handleOpenEdit = (t: LeaseTemplate) => {
    setEditingTemplate(t);
    setTitle(t.title);
    setVersion(t.version);
    setLeaseType(t.leaseType);
    setDurationMonths(t.durationMonths || 12);
    setDepositMultiplier(t.depositMultiplier ?? 1);
    setSpecialConditions(t.specialConditions || '');
    setStandardClauses(t.standardClauses || []);
    setIsDefault(t.isDefault || false);
    setViewMode('editor');
  };

  const handleDuplicateVersion = (t: LeaseTemplate) => {
    // Generate next semantic version
    const versionParts = t.version.split('.');
    let nextVersion = '1.1.0';
    if (versionParts.length === 3) {
      const minor = parseInt(versionParts[1], 10);
      nextVersion = `${versionParts[0]}.${minor + 1}.0`;
    }

    setEditingTemplate(null);
    setTitle(`${t.title} (v${nextVersion})`);
    setVersion(nextVersion);
    setLeaseType(t.leaseType);
    setDurationMonths(t.durationMonths || 12);
    setDepositMultiplier(t.depositMultiplier ?? 1);
    setSpecialConditions(t.specialConditions || '');
    setStandardClauses([...(t.standardClauses || [])]);
    setIsDefault(false);
    setViewMode('editor');
  };

  const handleDeleteTemplate = async (templateId: string, templateTitle: string) => {
    if (!window.confirm(`Are you sure you want to delete template "${templateTitle}"?`)) {
      return;
    }

    try {
      await propertyService.deleteLeaseTemplate(templateId);
      showToast(`Deleted template "${templateTitle}".`);
      await loadTemplates();
      if (onTemplatesUpdated) onTemplatesUpdated();
    } catch (e) {
      console.error(e);
      alert('Failed to delete template.');
    }
  };

  const handleAddClause = () => {
    if (newClauseInput.trim()) {
      setStandardClauses([...standardClauses, newClauseInput.trim()]);
      setNewClauseInput('');
    }
  };

  const handleRemoveClause = (index: number) => {
    setStandardClauses(standardClauses.filter((_, i) => i !== index));
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !version.trim()) {
      alert('Please provide a title and version tag.');
      return;
    }

    setSaving(true);
    try {
      await propertyService.saveLeaseTemplate(
        {
          title: title.trim(),
          version: version.trim(),
          leaseType,
          durationMonths: Number(durationMonths) || 12,
          depositMultiplier: Number(depositMultiplier) || 1,
          specialConditions: specialConditions.trim(),
          standardClauses: standardClauses.length > 0 ? standardClauses : [
            'Rent is due on or before the 1st of each calendar month.',
            'Security deposit is refundable upon termination subject to inspection.'
          ],
          isDefault,
        },
        editingTemplate?.id
      );

      showToast(`Saved template "${title.trim()}" (v${version.trim()})`);
      await loadTemplates();
      if (onTemplatesUpdated) onTemplatesUpdated();
      setViewMode('list');
    } catch (err) {
      console.error(err);
      alert('Failed to save lease template.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/85 backdrop-blur-md overflow-y-auto">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden my-6 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200 text-neutral-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
                  Master Lease Agreement Templates
                </h2>
                <span className="px-2 py-0.5 bg-neutral-800 text-cyan-400 rounded-full text-[10px] font-mono font-bold">
                  {templates.length} templates
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Pre-approved contracts. Room rental rates, deposits, and key tag numbers auto-populate from unit records upon assignment.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {viewMode === 'editor' ? (
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to List</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenCreateNew}
                className="px-3.5 py-1.5 bg-lime-400 hover:bg-lime-300 text-neutral-950 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-lime-400/20 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>New Template</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Toast alert */}
        {notification && (
          <div className="bg-lime-400/15 border-b border-lime-400/30 px-6 py-2.5 flex items-center gap-2 text-lime-400 text-xs font-semibold animate-in fade-in">
            <Check className="w-4 h-4" />
            <span>{notification}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {viewMode === 'list' ? (
            /* ========================================================================= */
            /* TEMPLATE LIST VIEW */
            /* ========================================================================= */
            <div className="space-y-4">
              <div className="bg-neutral-950/60 p-4 rounded-2xl border border-neutral-800/80 flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-lime-400 mt-0.5 shrink-0" />
                <p className="text-xs text-neutral-300 leading-relaxed">
                  <strong className="text-white">Architectural Contract Pipeline:</strong> Instead of manually typing rental amounts, deposits, and key numbers for every lease, the system merges these master template clauses with the room or bachelor unit document. An unsigned draft is prepared for admin review and digital tenant signing.
                </p>
              </div>

              {loading ? (
                <div className="text-center py-12 text-neutral-500 text-xs">
                  Loading contract templates...
                </div>
              ) : templates.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-neutral-800 rounded-2xl p-6">
                  <FileText className="w-10 h-10 text-neutral-600 mx-auto mb-2" />
                  <p className="text-sm font-bold text-neutral-300">No templates found</p>
                  <p className="text-xs text-neutral-500 mt-1 mb-4">
                    Create your first versioned template to attach during unit assignments.
                  </p>
                  <button
                    onClick={handleOpenCreateNew}
                    className="px-4 py-2 bg-lime-400 text-neutral-950 rounded-xl text-xs font-bold"
                  >
                    + Create Master Template
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {templates.map(tpl => {
                    const isRoom = tpl.leaseType === 'room';
                    const isBachelor = tpl.leaseType === 'bachelor';
                    const isFlat = tpl.leaseType === 'flat';

                    return (
                      <div
                        key={tpl.id}
                        className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 flex flex-col justify-between hover:border-neutral-700 transition-all group"
                      >
                        <div>
                          {/* Card Top Badges */}
                          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-neutral-900 border border-neutral-800 text-lime-400">
                              v{tpl.version}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {tpl.isDefault && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                  Default
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                                  isRoom
                                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                    : isBachelor
                                    ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                                    : isFlat
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-neutral-800 text-neutral-300'
                                }`}
                              >
                                {tpl.leaseType}
                              </span>
                            </div>
                          </div>

                          <h3 className="text-sm font-bold text-white group-hover:text-lime-400 transition-colors">
                            {tpl.title}
                          </h3>

                          {/* Quick details */}
                          <div className="grid grid-cols-2 gap-2 mt-3 text-[11px] text-neutral-400">
                            <div className="bg-neutral-900/60 p-2 rounded-xl border border-neutral-800/60">
                              <span className="block text-[10px] text-neutral-500 font-semibold">Standard Term</span>
                              <span className="text-white font-bold">{tpl.durationMonths || 12} Months</span>
                            </div>
                            <div className="bg-neutral-900/60 p-2 rounded-xl border border-neutral-800/60">
                              <span className="block text-[10px] text-neutral-500 font-semibold">Deposit Formula</span>
                              <span className="text-white font-bold">{tpl.depositMultiplier ?? 1}x Monthly Rent</span>
                            </div>
                          </div>

                          {/* Special conditions excerpt */}
                          {tpl.specialConditions && (
                            <p className="text-[11px] text-neutral-400 mt-2.5 line-clamp-2 italic bg-neutral-900/30 p-2 rounded-xl border border-neutral-900">
                              "{tpl.specialConditions}"
                            </p>
                          )}

                          {/* Clauses count */}
                          <div className="flex items-center gap-1.5 mt-2.5 text-[11px] text-neutral-400">
                            <ShieldCheck className="w-3.5 h-3.5 text-lime-400" />
                            <span>{tpl.standardClauses?.length || 0} standard legal covenants</span>
                          </div>
                        </div>

                        {/* Card Actions */}
                        <div className="pt-4 mt-4 border-t border-neutral-800/80 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(tpl)}
                              className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 rounded-xl text-[11px] font-semibold flex items-center gap-1 border border-neutral-800 cursor-pointer"
                              title="Edit Template Terms"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateVersion(tpl)}
                              className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 rounded-xl text-[11px] font-semibold flex items-center gap-1 border border-neutral-800 cursor-pointer"
                              title="Bump Version and Duplicate"
                            >
                              <Copy className="w-3.5 h-3.5 text-amber-400" />
                              <span>New Version</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tpl.id, tpl.title)}
                            className="p-1.5 text-neutral-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 cursor-pointer"
                            title="Delete Template"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* ========================================================================= */
            /* TEMPLATE EDITOR VIEW */
            /* ========================================================================= */
            <form onSubmit={handleSaveSubmit} className="space-y-4 text-xs">
              <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider text-cyan-400">
                    {editingTemplate ? `Editing: ${editingTemplate.title}` : 'Drafting New Contract Template'}
                  </h4>
                  <p className="text-[11px] text-neutral-400">
                    Values for room rent, deposit, and key tag codes are inserted from the room record when assigned.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer text-[11px] text-neutral-300">
                    <input
                      type="checkbox"
                      checked={isDefault}
                      onChange={e => setIsDefault(e.target.checked)}
                      className="rounded accent-lime-400 w-3.5 h-3.5"
                    />
                    <span>Set as Default for {leaseType}</span>
                  </label>
                </div>
              </div>

              {/* Row 1: Title & Version */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-neutral-300 font-semibold mb-1">Template Title *</label>
                  <input
                    type="text"
                    required
                    value={title ?? ''}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Standard Commune Room Lease Template"
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:border-lime-400 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Version Number *</label>
                  <input
                    type="text"
                    required
                    value={version ?? ''}
                    onChange={e => setVersion(e.target.value)}
                    placeholder="1.0.0"
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl font-mono text-lime-400 text-xs font-bold focus:border-lime-400 outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Target Unit Type & Duration & Deposit Multiplier */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Unit Classification *</label>
                  <select
                    value={leaseType ?? 'room'}
                    onChange={e => setLeaseType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:border-lime-400 outline-none"
                  >
                    <option value="room">Communal Room (Commune)</option>
                    <option value="bachelor">Bachelor Unit (Self-Contained)</option>
                    <option value="flat">Residential Flat (Whole Unit)</option>
                    <option value="all">Universal (All Classifications)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Default Duration (Months)</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={Number.isNaN(durationMonths) ? '' : (durationMonths ?? '')}
                    onChange={e => setDurationMonths(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs font-bold focus:border-lime-400 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-neutral-300 font-semibold mb-1">Deposit Multiplier (x Rent)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="3"
                    value={Number.isNaN(depositMultiplier) ? '' : (depositMultiplier ?? '')}
                    onChange={e => setDepositMultiplier(e.target.value === '' ? ('' as any) : Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs font-bold focus:border-lime-400 outline-none"
                  />
                </div>
              </div>

              {/* Special Conditions */}
              <div>
                <label className="block text-neutral-300 font-semibold mb-1">
                  Default Special Conditions & House Rules
                </label>
                <textarea
                  rows={3}
                  value={specialConditions ?? ''}
                  onChange={e => setSpecialConditions(e.target.value)}
                  placeholder="e.g. Water included. Electricity via prepaid sub-meter. Quiet hours between 22:00 and 07:00."
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:border-lime-400 outline-none"
                />
              </div>

              {/* Standard Clauses List */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-neutral-300 font-semibold">Standard Clauses ({standardClauses.length})</label>
                  <span className="text-[11px] text-neutral-500">Official covenants in the contract</span>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {standardClauses.map((clause, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-2 p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-[11px]"
                    >
                      <div className="flex items-start gap-2">
                        <span className="font-mono text-lime-400 font-bold shrink-0">{idx + 1}.</span>
                        <span className="text-neutral-300">{clause}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveClause(idx)}
                        className="p-1 text-neutral-500 hover:text-rose-400 shrink-0 cursor-pointer"
                        title="Remove clause"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add new clause */}
                <div className="flex items-center gap-2 mt-2">
                  <input
                    type="text"
                    value={newClauseInput ?? ''}
                    onChange={e => setNewClauseInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddClause();
                      }
                    }}
                    placeholder="Add a new standard clause and click Add..."
                    className="flex-1 px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-xl text-white text-xs focus:border-lime-400 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddClause}
                    className="px-3 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Editor Bottom Buttons */}
              <div className="pt-4 border-t border-neutral-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="px-4 py-2 bg-neutral-800 text-neutral-300 rounded-xl font-semibold hover:bg-neutral-700 cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 bg-lime-400 text-neutral-950 font-bold rounded-xl hover:bg-lime-300 flex items-center gap-2 shadow-md shadow-lime-400/20 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : editingTemplate ? 'Update Master Template' : 'Save as Master Template'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
