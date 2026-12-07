import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  EquipmentItem,
  fetchPublicEquipmentCatalog,
  fetchPublicEquipmentBySerial,
  buildEquipmentItemUrl,
} from '../lib/equipmentApi';

const EquipmentCatalog: React.FC = () => {
  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const token = params.get('token') || '';
  const serialParam = params.get('item') || '';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [linkMeta, setLinkMeta] = useState<{ label?: string; expires_at: string } | null>(null);
  const [selectedItem, setSelectedItem] = useState<EquipmentItem | null>(null);
  const [singleItemMode, setSingleItemMode] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [lightboxItem, setLightboxItem] = useState<EquipmentItem | null>(null);

  // Filters for catalog mode
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      setErrorReason(null);

      try {
        if (token) {
          const res = await fetchPublicEquipmentCatalog(token);
          if (cancelled) return;
          if (!res.success) {
            setErrorMsg(res.error || 'This temporary catalog link is no longer valid.');
            setErrorReason(res.reason || 'invalid');
            return;
          }
          const loaded = res.items || [];
          setItems(loaded);
          if (res.link) setLinkMeta(res.link);
          if (serialParam) {
            const match = loaded.find(
              (i) => i.serial_number.toLowerCase() === serialParam.toLowerCase()
            );
            if (match) setSelectedItem(match);
          }
          return;
        }

        if (serialParam) {
          setSingleItemMode(true);
          const res = await fetchPublicEquipmentBySerial(serialParam);
          if (cancelled) return;
          if (!res.success || !res.item) {
            setErrorMsg(res.error || 'Equipment record could not be verified.');
            setErrorReason('not_found');
            return;
          }
          setSelectedItem(res.item);
          setItems([res.item]);
          return;
        }

        setErrorMsg('A valid temporary access link or equipment QR code is required to view the PIGL Equipment Catalog.');
        setErrorReason('missing_token');
      } catch {
        if (!cancelled) {
          setErrorMsg('Unable to connect to the PIGL Equipment Catalog right now. Please try again.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [token, serialParam]);

  useEffect(() => {
    if (!selectedItem) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(buildEquipmentItemUrl(selectedItem.serial_number), {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [selectedItem]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxItem) {
          setLightboxItem(null);
        } else if (selectedItem && !singleItemMode) {
          setSelectedItem(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem, selectedItem, singleItemMode]);

  const openLightbox = (item: EquipmentItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setLightboxItem(item);
  };

  const downloadQrPng = (item: EquipmentItem, dataUrl: string) => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${item.serial_number}-QR.png`;
    a.click();
  };

  const renderLightbox = () => {
    if (!lightboxItem) return null;
    return (
      <div
        onClick={() => setLightboxItem(null)}
        className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8 cursor-zoom-out"
      >
        <button
          type="button"
          onClick={() => setLightboxItem(null)}
          aria-label="Close enlarged image"
          className="fixed top-5 right-5 z-[61] w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xl font-light transition-colors cursor-pointer"
        >
          &times;
        </button>
        <img
          src={lightboxItem.image_url}
          alt={lightboxItem.name}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[90vh] max-w-[92vw] w-auto h-auto object-contain shadow-2xl cursor-default select-none"
        />
      </div>
    );
  };

  const categories = Array.from(new Set(items.map((i) => i.category).filter(Boolean)));
  const filteredItems = items.filter((item) => {
    const matchCat = categoryFilter === 'All' || item.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.serial_number.toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  // Loading state
  if (loading) {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4 py-20">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">Loading PIGL Equipment Catalog...</p>
        </div>
      </div>
    );
  }

  // Expired / Revoked / Invalid Link state
  if (errorMsg) {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center px-4 py-20">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto text-xl">
            {errorReason === 'expired' ? '⏱️' : '🔒'}
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {errorReason === 'expired'
              ? 'Temporary Link Expired'
              : errorReason === 'revoked'
              ? 'Access Link Revoked'
              : 'Restricted Equipment Catalog'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">{errorMsg}</p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <a
              href="/contact"
              className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Request New Link
            </a>
            <a
              href="/"
              className="px-5 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Return Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  // Single Equipment QR Verification View
  if (singleItemMode && selectedItem) {
    return (
      <div className="min-h-[75vh] bg-slate-50 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-950 px-6 py-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-400 font-bold">
                  Verified PIGL Equipment Asset
                </span>
                <h1 className="text-xl sm:text-2xl font-bold text-white mt-0.5">{selectedItem.name}</h1>
              </div>
              <span className="px-3 py-1.5 rounded-lg bg-emerald-950 border border-emerald-700/70 text-emerald-300 font-mono text-xs font-bold tracking-wider">
                {selectedItem.serial_number}
              </span>
            </div>

            <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-7">
                <div
                  onClick={() => openLightbox(selectedItem)}
                  className="relative group aspect-[4/5] max-w-md mx-auto rounded-xl bg-slate-100 border border-slate-200 cursor-zoom-in overflow-hidden"
                >
                  <img
                    src={selectedItem.image_url}
                    alt={selectedItem.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-slate-950/80 text-white text-[11px] font-bold opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
                    Enlarge
                  </span>
                </div>
              </div>
              <div className="md:col-span-5 space-y-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Division / Category</div>
                  <div className="text-sm font-bold text-emerald-800 mt-0.5">{selectedItem.category}</div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Serial Number</div>
                  <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">{selectedItem.serial_number}</div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Specifications &amp; Overview</div>
                  <p className="text-sm text-slate-600 leading-relaxed mt-1 whitespace-pre-line">
                    {selectedItem.description || 'Polaris Integrated & GeoSolutions technical field equipment.'}
                  </p>
                </div>
                {qrDataUrl && (
                  <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
                    <img
                      src={qrDataUrl}
                      alt="Asset QR"
                      className="w-20 h-20 rounded border border-slate-200 p-1 bg-white"
                    />
                    <div className="text-xs text-slate-500 space-y-1.5">
                      <div>
                        Registered asset of <strong className="text-slate-800">Polaris Integrated &amp; GeoSolutions Ltd</strong>.
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadQrPng(selectedItem, qrDataUrl)}
                        className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Download QR
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        {renderLightbox()}
      </div>
    );
  }

  // Full Temporary Shared Equipment Catalog View
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Executive Hero Banner */}
      <section className="bg-slate-950 text-white pt-24 sm:pt-28 pb-12 sm:pb-14 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-block text-xs font-mono font-bold uppercase tracking-widest text-emerald-400 mb-2">
                Polaris Integrated &amp; GeoSolutions Ltd
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
                {linkMeta?.label || 'Technical Equipment Catalog'}
              </h1>
              <p className="text-slate-300 text-sm sm:text-base mt-2 max-w-2xl">
                Verified fleet of survey, geotechnical, marine, 3D reality capture, and industrial engineering equipment available for deployment.
              </p>
            </div>
            {linkMeta?.expires_at && (
              <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 shrink-0">
                <span className="text-emerald-400 font-bold block">Temporary Access Link</span>
                Valid until{' '}
                {new Date(linkMeta.expires_at).toLocaleString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Search & Category Filter */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search equipment by name, serial number, or specification..."
              className="flex-1 sm:max-w-md px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
            >
              <option value="All">All Categories ({items.length})</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c} ({items.filter((i) => i.category === c).length})
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs font-semibold text-slate-500">
            Showing {filteredItems.length} of {items.length} equipment items
          </div>
        </div>

        {/* Equipment Grid */}
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            No equipment matches your search criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer flex flex-col group"
              >
                <div
                  onClick={(e) => openLightbox(item, e)}
                  title="Click to enlarge image"
                  className="relative aspect-[4/5] w-full bg-slate-100 overflow-hidden cursor-zoom-in"
                >
                  <img
                    src={item.image_url}
                    alt={item.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/85 text-emerald-300 font-mono text-[11px] font-bold tracking-wider shadow-xs">
                    {item.serial_number}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => openLightbox(item, e)}
                    aria-label={`Enlarge ${item.name}`}
                    className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 text-white text-[11px] font-bold inline-flex items-center gap-1.5 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-xs cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16zm0-11v6m-3-3h6" />
                    </svg>
                    <span>Enlarge</span>
                  </button>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    {item.category}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-1 group-hover:text-emerald-800 transition-colors">
                    {item.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-2 line-clamp-3 flex-1 leading-relaxed">
                    {item.description}
                  </p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-700 group-hover:text-emerald-800">
                    <span>View Specifications</span>
                    <span>&rarr;</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Equipment Item Detail Modal */}
      {selectedItem && (
        <div
          onClick={() => setSelectedItem(null)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-emerald-700">
                  {selectedItem.serial_number}
                </span>
                <h2 className="text-lg font-bold text-slate-900">{selectedItem.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-7 space-y-3">
                <div
                  onClick={() => openLightbox(selectedItem)}
                  title="Click to enlarge image"
                  className="relative group aspect-[4/5] max-w-sm mx-auto rounded-xl bg-slate-100 border border-slate-200 cursor-zoom-in overflow-hidden"
                >
                  <img
                    src={selectedItem.image_url}
                    alt={selectedItem.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-950/80 text-white text-[11px] font-bold opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                    Enlarge
                  </span>
                </div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  {selectedItem.category}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {selectedItem.description || 'No additional description provided.'}
                </p>
              </div>

              <div className="md:col-span-5 p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Equipment Asset QR
                </div>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`QR ${selectedItem.serial_number}`}
                    className="w-44 h-44 mx-auto rounded-lg border border-slate-200 bg-white p-1.5"
                  />
                )}
                <div className="font-mono text-xs font-bold tracking-wider text-slate-900">
                  {selectedItem.serial_number}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Scan this QR code to open this specific equipment specification directly.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => downloadQrPng(selectedItem, qrDataUrl)}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Download QR PNG
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Image & QR Lightbox */}
      {renderLightbox()}
    </div>
  );
};

export default EquipmentCatalog;
