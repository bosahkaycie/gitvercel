import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  EquipmentItem,
  EquipmentShareLink,
  EQUIPMENT_CATEGORIES,
  fetchAdminEquipmentCatalog,
  saveEquipmentItem,
  deleteEquipmentItem,
  createEquipmentShareLink,
  revokeEquipmentShareLink,
  optimizeAndUploadEquipmentImage,
  buildEquipmentItemUrl,
  buildEquipmentShareUrl,
} from '../../lib/equipmentApi';
import {
  IconPlus,
  IconSearch,
  IconShare,
  IconCopy,
  IconEdit,
  IconTrash,
  IconClose,
  IconCheck,
  IconUpload,
  IconDownload,
  IconExternal,
  IconEye,
} from '../../components/admin/AdminIcons';
import { exportEquipmentCatalogPdf } from '../../utils/equipmentPdfExporter';

interface AdminEquipmentProps {
  adminEmail?: string;
  canDelete?: boolean;
  theme?: 'light' | 'dark';
}

const VALIDITY_PRESETS = [
  { label: '24 Hours', hours: 24 },
  { label: '3 Days', hours: 72 },
  { label: '7 Days', hours: 168 },
  { label: '14 Days', hours: 336 },
  { label: '30 Days', hours: 720 },
  { label: 'Custom Date', hours: 0 },
];

const AdminEquipment: React.FC<AdminEquipmentProps> = ({
  adminEmail = 'admin@polarisigl.com',
  canDelete = true,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';

  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [shareLinks, setShareLinks] = useState<EquipmentShareLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  // Add / Edit Equipment Modal
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentItem | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(EQUIPMENT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageSizeKb, setImageSizeKb] = useState<number | null>(null);
  const [optimizationNote, setOptimizationNote] = useState<string | null>(null);
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // QR & Detail Preview Modal
  const [previewItem, setPreviewItem] = useState<EquipmentItem | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Share Links Modal
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareLabel, setShareLabel] = useState('');
  const [validityHours, setValidityHours] = useState<number>(168); // 7 days default
  const [customExpiryDate, setCustomExpiryDate] = useState('');
  const [isCreatingLink, setIsCreatingLink] = useState(false);

  // PDF Catalog Export
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<string>('');

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadCatalog = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminEquipmentCatalog();
      setItems(data.items);
      setShareLinks(data.shareLinks);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load equipment catalog', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  // Generate crisp local QR PNG whenever previewItem changes
  useEffect(() => {
    if (!previewItem) {
      setQrDataUrl('');
      return;
    }
    const url = buildEquipmentItemUrl(previewItem.serial_number);
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(''));
  }, [previewItem]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setCategory(EQUIPMENT_CATEGORIES[0]);
    setDescription('');
    setImageUrl('');
    setImageSizeKb(null);
    setOptimizationNote(null);
    setStatus('published');
    setIsEditorOpen(true);
  };

  const openEditModal = (item: EquipmentItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category || EQUIPMENT_CATEGORIES[0]);
    setDescription(item.description || '');
    setImageUrl(item.image_url || '');
    setImageSizeKb(item.image_size_kb ?? null);
    setOptimizationNote(null);
    setStatus(item.status || 'published');
    setIsEditorOpen(true);
  };

  const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setOptimizationNote(null);
    try {
      const result = await optimizeAndUploadEquipmentImage(file);
      if (result.error || !result.url) {
        showToast(result.error || 'Image upload failed', 'error');
        return;
      }
      setImageUrl(result.url);
      setImageSizeKb(result.optimizedKb);
      setOptimizationNote(
        result.savedPercent > 0
          ? `Optimized to WebP: ${result.originalKb} KB → ${result.optimizedKb} KB (${result.savedPercent}% saved)`
          : `Uploaded cleanly (${result.optimizedKb} KB)`
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Please enter the equipment name.', 'error');
      return;
    }
    if (!imageUrl.trim()) {
      showToast('Please upload an equipment image first.', 'error');
      return;
    }
    setIsSaving(true);
    try {
      const saved = await saveEquipmentItem({
        id: editingItem?.id,
        name: name.trim(),
        category,
        description: description.trim(),
        image_url: imageUrl.trim(),
        image_size_kb: imageSizeKb,
        status,
        created_by: adminEmail,
      });
      setIsEditorOpen(false);
      await loadCatalog();
      showToast(
        editingItem
          ? `Updated "${saved.name}" (${saved.serial_number})`
          : `Published "${saved.name}" — Serial: ${saved.serial_number}`
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not save equipment', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (item: EquipmentItem) => {
    if (!canDelete) {
      showToast('Deleting equipment is restricted to Super Administrators.', 'error');
      return;
    }
    if (!window.confirm(`Permanently delete "${item.name}" (${item.serial_number})?`)) return;
    try {
      await deleteEquipmentItem(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      if (previewItem?.id === item.id) setPreviewItem(null);
      showToast(`Deleted "${item.name}"`, 'info');
    } catch (err: any) {
      showToast(err?.message || 'Delete failed', 'error');
    }
  };

  const handleCreateShareLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validityHours === 0 && !customExpiryDate) {
      showToast('Please pick an expiration date.', 'error');
      return;
    }
    setIsCreatingLink(true);
    try {
      const link = await createEquipmentShareLink({
        label: shareLabel.trim() || 'Equipment Catalog Preview',
        expiresInHours: validityHours > 0 ? validityHours : undefined,
        expiresAt: validityHours === 0 ? new Date(`${customExpiryDate}T23:59:59`).toISOString() : undefined,
        createdBy: adminEmail,
      });
      const fullUrl = buildEquipmentShareUrl(link.token);
      setShareLinks((prev) => [link, ...prev]);
      setShareLabel('');
      try {
        await navigator.clipboard.writeText(fullUrl);
        showToast('Temporary catalog link generated & copied to clipboard!');
      } catch {
        showToast('Temporary catalog link generated!');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to generate link', 'error');
    } finally {
      setIsCreatingLink(false);
    }
  };

  const handleRevokeLink = async (link: EquipmentShareLink) => {
    try {
      await revokeEquipmentShareLink(link.id);
      setShareLinks((prev) => prev.map((l) => (l.id === link.id ? { ...l, is_revoked: true } : l)));
      showToast('Temporary link revoked immediately.', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Could not revoke link', 'error');
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast(`${label} copied to clipboard`, 'info');
  };

  const downloadQrPng = (item: EquipmentItem) => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `${item.serial_number}_QR.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportPdf = async () => {
    const publishedItems = items.filter((i) => i.status === 'published');
    const targetItems = publishedItems.length > 0 ? publishedItems : items;
    if (targetItems.length === 0) {
      showToast('Add at least one equipment item before exporting PDF.', 'error');
      return;
    }

    setIsExportingPdf(true);
    setPdfProgress('Preparing PDF...');
    try {
      const fileName = await exportEquipmentCatalogPdf(targetItems, {
        title: 'Technical Equipment Catalog',
        onProgress: (current, total) => {
          setPdfProgress(current < total ? `Exporting (${current}/${total})...` : 'Building PDF...');
        },
      });
      showToast(`Downloaded ${fileName} (${targetItems.length} items)`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to generate equipment PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
      setPdfProgress('');
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQ =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.serial_number.toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q) ||
      (item.category || '').toLowerCase().includes(q);
    return matchesCat && matchesStatus && matchesQ;
  });

  const activeShareLinksCount = shareLinks.filter(
    (l) => !l.is_revoked && new Date(l.expires_at).getTime() > Date.now()
  ).length;

  return (
    <div className="space-y-5">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-60 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-950 border-rose-700 text-rose-100'
              : toast.type === 'info'
              ? 'bg-slate-900 border-slate-700 text-slate-100'
              : 'bg-emerald-950 border-emerald-700 text-emerald-100'
          }`}
        >
          <IconCheck className="w-4 h-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Equipment Catalog
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upload optimized equipment assets with auto-generated serial numbers, unique QR codes, and temporary shareable catalog links.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf || items.length === 0}
            title="Download the entire equipment catalog as a client-ready PDF document"
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              isDark
                ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
            }`}
          >
            <IconDownload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{isExportingPdf ? (pdfProgress || 'Generating PDF...') : 'Download PDF Catalog'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              isDark
                ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-emerald-300'
                : 'bg-white hover:bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <IconShare className="w-3.5 h-3.5" />
            <span>Share Catalog Link ({activeShareLinksCount})</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <IconPlus className="w-4 h-4" />
            <span>Add Equipment</span>
          </button>
        </div>
      </div>

      {/* Compact Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`px-4 py-3 rounded-xl border shadow-2xs ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'}`}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total Equipment</div>
          <div className="text-xl font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">{items.length}</div>
        </div>
        <div className={`px-4 py-3 rounded-xl border shadow-2xs ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'}`}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Published</div>
          <div className="text-xl font-bold mt-0.5 text-slate-800 dark:text-white">
            {items.filter((i) => i.status === 'published').length}
          </div>
        </div>
        <div className={`px-4 py-3 rounded-xl border shadow-2xs ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'}`}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Active Share Links</div>
          <div className="text-xl font-bold mt-0.5 text-slate-800 dark:text-white">{activeShareLinksCount}</div>
        </div>
        <div className={`px-4 py-3 rounded-xl border shadow-2xs ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'}`}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Catalog Views</div>
          <div className="text-xl font-bold mt-0.5 text-slate-800 dark:text-white">
            {shareLinks.reduce((sum, l) => sum + (l.view_count || 0), 0)}
          </div>
        </div>
      </div>

      {/* Unified Filter Bar */}
      <div className={`p-3 rounded-xl border shadow-2xs flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
      }`}>
        <div className="relative flex-1 sm:max-w-xs">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <IconSearch className="w-4 h-4" />
          </span>
          <input
            type="text"
            placeholder="Search equipment name or serial..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-3 py-2 text-xs sm:text-sm border rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
              isDark ? 'bg-slate-800/80 border-slate-700 text-white placeholder:text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
            }`}
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={`px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer ${
            isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <option value="All">All Categories</option>
          {EQUIPMENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className={`px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer ${
            isDark ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      {/* Equipment Grid */}
      {loading ? (
        <div className={`p-12 rounded-2xl border text-center text-sm text-slate-400 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          Loading equipment catalog...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className={`p-12 rounded-2xl border text-center space-y-3 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            {items.length === 0 ? 'No equipment added yet.' : 'No equipment matches your filters.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
            >
              Upload First Equipment Item
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border overflow-hidden flex flex-col transition-all hover:shadow-md ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
              }`}
            >
              {/* Image */}
              <div
                onClick={() => setPreviewItem(item)}
                className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-950 overflow-hidden cursor-pointer group"
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">No Image</div>
                )}
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950/85 backdrop-blur-xs text-emerald-300 font-mono text-[11px] font-bold tracking-wider">
                    {item.serial_number}
                  </span>
                </div>
                {item.status === 'draft' && (
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-amber-500/90 text-slate-950 text-[10px] font-bold uppercase">
                    Draft
                  </span>
                )}
              </div>

              {/* Body */}
              <div className="p-4 flex-1 flex flex-col">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {item.category || 'Equipment'}
                </div>
                <h3 className={`text-sm font-bold mt-0.5 line-clamp-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {item.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 flex-1 leading-relaxed">
                  {item.description || 'No description provided.'}
                </p>

                <div className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isDark
                        ? 'bg-emerald-950/60 hover:bg-emerald-900/60 border-emerald-800 text-emerald-300'
                        : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <IconEye className="w-3.5 h-3.5" />
                    <span>QR &amp; Details</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                      title="Edit equipment"
                    >
                      <IconEdit className="w-3.5 h-3.5" />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          isDark ? 'border-rose-900/60 text-rose-400 hover:bg-rose-950/60' : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                        }`}
                        title="Delete equipment (Super Admin)"
                      >
                        <IconTrash className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ADD / EDIT EQUIPMENT MODAL */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden my-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
              <div>
                <h2 className="text-base font-bold">
                  {editingItem ? 'Edit Equipment Item' : 'Upload New Equipment'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {editingItem
                    ? `Serial: ${editingItem.serial_number}`
                    : 'A unique serial number & QR code will be generated automatically from the name.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <IconClose className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEquipment} className="p-5 space-y-4">
              {/* Image Upload with High-Efficiency Optimization */}
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Equipment Image <span className="text-rose-500">*</span>
                  <span className="ml-1.5 font-normal text-slate-400">(auto-compressed to WebP)</span>
                </label>

                <div className={`border-2 border-dashed rounded-xl p-4 text-center transition-colors ${
                  isDark ? 'border-slate-700 bg-slate-950/40' : 'border-slate-200 bg-slate-50/70'
                }`}>
                  {imageUrl ? (
                    <div className="space-y-2.5">
                      <img
                        src={imageUrl}
                        alt="Equipment preview"
                        className="max-h-48 mx-auto rounded-lg object-contain border border-slate-200 dark:border-slate-800"
                      />
                      {optimizationNote && (
                        <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {optimizationNote}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        {isUploading ? 'Optimizing & uploading...' : 'Replace Image'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="w-full py-6 flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                    >
                      <IconUpload className="w-6 h-6" />
                      <span className="text-xs font-semibold">
                        {isUploading ? 'Optimizing to WebP & uploading...' : 'Click to upload equipment photo (JPG, PNG, WebP)'}
                      </span>
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageSelected}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Equipment Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Leica RTC360 3D Laser Scanner"
                    className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    {EQUIPMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description &amp; Technical Specifications</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter key capabilities, operating range, accuracy, or deployment specifications..."
                  className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={status === 'published'}
                    onChange={(e) => setStatus(e.target.checked ? 'published' : 'draft')}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Publish immediately to shared catalog</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditorOpen(false)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      isDark ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || isUploading}
                    className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? 'Publishing...' : editingItem ? 'Save Changes' : 'Publish Equipment'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR CODE & DETAIL MODAL */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden my-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
              <div>
                <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {previewItem.serial_number}
                </span>
                <h2 className="text-base font-bold">{previewItem.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <IconClose className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-7 space-y-3">
                <img
                  src={previewItem.image_url}
                  alt={previewItem.name}
                  className="w-full rounded-xl object-cover max-h-64 border border-slate-200 dark:border-slate-800"
                />
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {previewItem.category}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {previewItem.description || 'No description provided.'}
                </p>
              </div>

              <div className={`md:col-span-5 p-4 rounded-xl border text-center space-y-3 ${
                isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Asset QR Code
                </div>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`QR for ${previewItem.serial_number}`}
                    className="w-40 h-40 mx-auto rounded-lg border border-slate-200 bg-white p-1.5"
                  />
                )}
                <div className="font-mono text-xs font-bold tracking-wider text-slate-800 dark:text-emerald-300">
                  {previewItem.serial_number}
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => downloadQrPng(previewItem)}
                    className="w-full px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <IconDownload className="w-3.5 h-3.5" />
                    <span>Download QR PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(buildEquipmentItemUrl(previewItem.serial_number), 'Equipment QR link')}
                    className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <IconCopy className="w-3.5 h-3.5" />
                    <span>Copy Item Link</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TEMPORARY SHAREABLE LINK MANAGER MODAL */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden my-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
              <div>
                <h2 className="text-base font-bold">Temporary Catalog Share Links</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Generate time-limited preview links for clients, auditors, or bid teams. Links expire automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <IconClose className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Create Form */}
              <form onSubmit={handleCreateShareLink} className={`p-4 rounded-xl border space-y-3 ${
                isDark ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Recipient / Purpose Label</label>
                    <input
                      type="text"
                      value={shareLabel}
                      onChange={(e) => setShareLabel(e.target.value)}
                      placeholder="e.g. Shell Nigeria Technical Bid"
                      className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                        isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Link Validity</label>
                    <select
                      value={validityHours}
                      onChange={(e) => setValidityHours(Number(e.target.value))}
                      className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                        isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    >
                      {VALIDITY_PRESETS.map((p) => (
                        <option key={p.label} value={p.hours}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {validityHours === 0 && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Custom Expiration Date</label>
                    <input
                      type="date"
                      required
                      value={customExpiryDate}
                      onChange={(e) => setCustomExpiryDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className={`w-full px-3 py-2 rounded-lg border text-xs sm:text-sm ${
                        isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isCreatingLink}
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isCreatingLink ? 'Generating...' : 'Generate & Copy Temporary Link'}
                </button>
              </form>

              {/* Existing Links List */}
              <div className="space-y-2 max-h-72 overflow-y-auto">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Generated Links ({shareLinks.length})
                </div>
                {shareLinks.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No share links created yet.</p>
                ) : (
                  shareLinks.map((link) => {
                    const isExpired = new Date(link.expires_at).getTime() < Date.now();
                    const isActive = !link.is_revoked && !isExpired;
                    const fullUrl = buildEquipmentShareUrl(link.token);
                    return (
                      <div
                        key={link.id}
                        className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isDark ? 'bg-slate-950/40 border-slate-800' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold truncate">{link.label || 'Catalog Preview'}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : link.is_revoked
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {isActive ? 'Active' : link.is_revoked ? 'Revoked' : 'Expired'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Expires {new Date(link.expires_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} &bull; {link.view_count} views
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isActive && (
                            <>
                              <button
                                type="button"
                                onClick={() => copyText(fullUrl, 'Share link')}
                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                                  isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <IconCopy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </button>
                              <a
                                href={fullUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`p-1.5 rounded-lg border cursor-pointer ${
                                  isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                                title="Open preview in new tab"
                              >
                                <IconExternal className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleRevokeLink(link)}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-xs font-semibold cursor-pointer"
                              >
                                Revoke
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminEquipment;
