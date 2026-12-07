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
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [selectedItem]);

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
                <img
                  src={selectedItem.image_url}
                  alt={selectedItem.name}
                  className="w-full rounded-xl object-cover border border-slate-200 shadow-xs"
                />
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
                    <img src={qrDataUrl} alt="Asset QR" className="w-16 h-16 rounded border border-slate-200 p-1" />
                    <div className="text-xs text-slate-500">
                      Registered asset of <strong className="text-slate-800">Polaris Integrated &amp; GeoSolutions Ltd</strong>.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Full Temporary Shared Equipment Catalog View
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Executive Hero Banner */}
      <section className="bg-slate-950 text-white py-14 sm:py-16 border-b border-slate-800">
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
                <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/85 text-emerald-300 font-mono text-[11px] font-bold tracking-wider">
                    {item.serial_number}
                  </span>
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
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-700">
                    <span>View Specifications &amp; QR</span>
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
                <img
                  src={selectedItem.image_url}
                  alt={selectedItem.name}
                  className="w-full rounded-xl object-cover max-h-80 border border-slate-200"
                />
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
                    className="w-40 h-40 mx-auto rounded-lg border border-slate-200 bg-white p-1.5"
                  />
                )}
                <div className="font-mono text-xs font-bold tracking-wider text-slate-900">
                  {selectedItem.serial_number}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Scan this QR code to open this specific equipment specification directly.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EquipmentCatalog;
