import React, { useEffect, useState, useMemo } from 'react';
import { getCampaigns, getCampaignDetails } from '../../lib/campaignApi';
import { Campaign, CampaignSubmission } from '../../types/campaign';
import { IconSearch, IconUsers, IconCheck, IconClose } from './AdminIcons';

export interface PickedContact {
  email: string;
  name: string;
  company: string;
  campaignId: string;
  campaignName: string;
  isStudent: boolean;
}

interface CampaignContactPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSelectedEmails?: string[];
  onApplyContacts: (emails: string[], summaryLabel: string, contacts?: PickedContact[]) => void;
  theme?: 'light' | 'dark';
}

const STUDENT_KEYWORDS = /\b(student|undergraduate|postgraduate|intern|internship|nysc|corps member|university|polytechnic|college of|fresh graduate|trainee)\b/i;

export function detectIsStudent(sub: CampaignSubmission): boolean {
  if (
    sub.isStudent === true ||
    sub.formData?.is_student === true ||
    sub.formData?.is_student === 'true' ||
    sub.formData?.isStudent === true ||
    sub.formData?.isStudent === 'true'
  ) {
    return true;
  }
  const email = (sub.visitorEmail || '').toLowerCase();
  if (email.endsWith('.edu') || email.includes('.edu.')) return true;

  const combined = [
    sub.visitorCompany || '',
    String(sub.formData?.role || sub.formData?.job_title || sub.formData?.position || sub.formData?.designation || ''),
    String(sub.formData?.category || sub.formData?.attendee_type || sub.formData?.organization || ''),
  ].join(' ');

  return STUDENT_KEYWORDS.test(combined);
}

export const CampaignContactPickerModal: React.FC<CampaignContactPickerModalProps> = ({
  isOpen,
  onClose,
  initialSelectedEmails = [],
  onApplyContacts,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(false);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [allContacts, setAllContacts] = useState<PickedContact[]>([]);
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [excludeStudents, setExcludeStudents] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(
    () => new Set(initialSelectedEmails.map((e) => e.trim().toLowerCase()))
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedEmails(new Set(initialSelectedEmails.map((e) => e.trim().toLowerCase())));

    let cancelled = false;
    const loadAllCampaignContacts = async () => {
      setLoading(true);
      try {
        const list = await getCampaigns();
        if (cancelled) return;
        setCampaigns(list);

        const detailsList = await Promise.all(
          list.map((c) => getCampaignDetails(c.id).catch(() => null))
        );
        if (cancelled) return;

        const gathered: PickedContact[] = [];
        detailsList.forEach((detail, idx) => {
          const camp = detail?.campaign || list[idx];
          const subs = detail?.submissions || [];
          subs.forEach((sub) => {
            const email = (sub.visitorEmail || '').trim().toLowerCase();
            if (!email || !email.includes('@')) return;
            gathered.push({
              email,
              name: (sub.visitorName || '').trim(),
              company: (sub.visitorCompany || '').trim(),
              campaignId: camp.id,
              campaignName: camp.title || camp.name || 'Campaign',
              isStudent: detectIsStudent(sub),
            });
          });
        });

        setAllContacts(gathered);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadAllCampaignContacts();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Deduplicate contacts within the current campaign filter
  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const seen = new Set<string>();
    const result: PickedContact[] = [];

    for (const c of allContacts) {
      if (campaignFilter !== 'all' && c.campaignId !== campaignFilter) continue;
      if (excludeStudents && c.isStudent) continue;
      if (q) {
        const hay = `${c.name} ${c.email} ${c.company} ${c.campaignName}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      if (seen.has(c.email)) continue;
      seen.add(c.email);
      result.push(c);
    }
    return result;
  }, [allContacts, campaignFilter, excludeStudents, searchQuery]);

  const studentCountInScope = useMemo(() => {
    const seen = new Set<string>();
    for (const c of allContacts) {
      if (campaignFilter !== 'all' && c.campaignId !== campaignFilter) continue;
      if (c.isStudent) seen.add(c.email);
    }
    return seen.size;
  }, [allContacts, campaignFilter]);

  const toggleEmail = (email: string) => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      filteredContacts.forEach((c) => next.add(c.email));
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedEmails(new Set());
  };

  const handleApply = () => {
    const finalList = Array.from(selectedEmails);
    const contactMap = new Map<string, PickedContact>();
    for (const c of allContacts) {
      if (!selectedEmails.has(c.email)) continue;
      const existing = contactMap.get(c.email);
      if (!existing || (!existing.name && c.name) || (!existing.company && c.company)) {
        contactMap.set(c.email, {
          ...c,
          name: c.name || existing?.name || '',
          company: c.company || existing?.company || '',
        });
      }
    }
    const pickedContacts: PickedContact[] = finalList.map(
      (email) =>
        contactMap.get(email) || {
          email,
          name: '',
          company: '',
          campaignId: '',
          campaignName: 'Campaign',
          isStudent: false,
        }
    );

    const campName =
      campaignFilter === 'all'
        ? 'All Campaigns'
        : campaigns.find((c) => c.id === campaignFilter)?.title || 'Selected Campaign';
    const label = `${finalList.length} contact${finalList.length === 1 ? '' : 's'} (${campName}${
      excludeStudents ? ', students excluded' : ''
    })`;
    onApplyContacts(finalList, label, pickedContacts);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-100 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <IconUsers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold">Select Contacts from Campaigns</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose recipients from one campaign or across all campaigns, with optional student exclusion.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Filters Toolbar */}
        <div className={`p-4 border-b space-y-3 ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            {/* Campaign Selector */}
            <div className="sm:col-span-5">
              <select
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer ${
                  isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-800'
                }`}
              >
                <option value="all">All Campaigns ({campaigns.length})</option>
                {campaigns.map((c) => {
                  const count = new Set(
                    allContacts.filter((x) => x.campaignId === c.id).map((x) => x.email)
                  ).size;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.title || c.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Search */}
            <div className="sm:col-span-7 relative">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contact name, email, or company..."
                className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-1 focus:ring-emerald-600 ${
                  isDark
                    ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                }`}
              />
            </div>
          </div>

          {/* Exclude Students Toggle + Bulk Selection Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={excludeStudents}
                onChange={(e) => setExcludeStudents(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <span>Exclude Students</span>
              {studentCountInScope > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  {studentCountInScope} student{studentCountInScope === 1 ? '' : 's'} {excludeStudents ? 'hidden' : 'included'}
                </span>
              )}
            </label>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                disabled={filteredContacts.length === 0}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold hover:bg-emerald-100 cursor-pointer disabled:opacity-40"
              >
                Select All Filtered ({filteredContacts.length})
              </button>
              {selectedEmails.size > 0 && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold cursor-pointer"
                >
                  Clear ({selectedEmails.size})
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Contact List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 min-h-[240px]">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Loading contacts across all campaigns...
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              No contacts match your current campaign and filter selection.
            </div>
          ) : (
            filteredContacts.map((c) => {
              const checked = selectedEmails.has(c.email);
              return (
                <label
                  key={`${c.campaignId}-${c.email}`}
                  className={`px-5 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    checked
                      ? isDark
                        ? 'bg-emerald-950/30'
                        : 'bg-emerald-50/50'
                      : isDark
                      ? 'hover:bg-slate-800/40'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEmail(c.email)}
                      className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold truncate">{c.name || c.email.split('@')[0]}</span>
                        {c.isStudent && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            Student
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {c.email}
                        {c.company ? ` • ${c.company}` : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0 max-w-[160px] truncate ${
                      isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    {c.campaignName}
                  </span>
                </label>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div
          className={`px-5 py-3.5 border-t flex items-center justify-between gap-3 ${
            isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-100 bg-slate-50'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            <strong className={isDark ? 'text-white' : 'text-slate-900'}>{selectedEmails.size}</strong> unique recipient
            {selectedEmails.size === 1 ? '' : 's'} selected
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={selectedEmails.size === 0}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <IconCheck className="w-3.5 h-3.5" />
              <span>Use {selectedEmails.size} Contact{selectedEmails.size === 1 ? '' : 's'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CampaignContactPickerModal;
