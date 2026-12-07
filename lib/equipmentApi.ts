/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Equipment Catalog & Temporary Share Links API Client
 */

import { compressImageForUpload } from '../utils/imageCompressor';
import { uploadMediaFile } from './supabase';

export interface EquipmentItem {
  id: string;
  serial_number: string;
  name: string;
  category: string;
  description: string;
  image_url: string;
  image_size_kb?: number | null;
  status: 'published' | 'draft';
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface EquipmentShareLink {
  id: string;
  token: string;
  label: string;
  expires_at: string;
  is_revoked: boolean;
  is_expired?: boolean;
  view_count: number;
  created_by?: string;
  created_at: string;
  url?: string;
}

export const EQUIPMENT_CATEGORIES = [
  'Geosolutions & Survey',
  'Marine & Metocean',
  'Geotechnical & Drilling',
  '3D Laser Scanning & Digital',
  'Pipeline & Construction',
  'Industrial & Water Treatment',
  'Safety & Field Support',
];

const PROD_ORIGIN = 'https://polarisigl.com';

function getEquipmentApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'polarisigl.com' || host === 'www.polarisigl.com') {
      return '/api/equipment.php';
    }
  }
  return `${PROD_ORIGIN}/api/equipment.php`;
}

export function buildEquipmentItemUrl(serialNumber: string): string {
  return `${PROD_ORIGIN}/equipment-catalog?item=${encodeURIComponent(serialNumber)}`;
}

export function buildEquipmentShareUrl(token: string): string {
  return `${PROD_ORIGIN}/equipment-catalog?token=${encodeURIComponent(token)}`;
}

export function buildEquipmentQrImageUrl(serialNumber: string, size = 240): string {
  const targetUrl = buildEquipmentItemUrl(serialNumber);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&ecc=M&color=0f172a&bgcolor=ffffff&data=${encodeURIComponent(targetUrl)}`;
}

/**
 * Aggressively optimizes equipment photos to WebP (max 1200px, quality 0.76)
 * to minimize Hostinger storage usage while keeping crisp visual clarity.
 */
export async function optimizeAndUploadEquipmentImage(file: File): Promise<{
  url: string;
  originalKb: number;
  optimizedKb: number;
  savedPercent: number;
  error: string | null;
}> {
  const originalKb = Math.max(1, Math.round(file.size / 1024));
  let optimizedFile = file;

  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml' && file.type !== 'image/gif') {
    try {
      optimizedFile = await compressImageForUpload(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.76,
        mimeType: 'image/webp',
      });
    } catch (err) {
      console.warn('Equipment image compression notice:', err);
    }
  }

  const optimizedKb = Math.max(1, Math.round(optimizedFile.size / 1024));
  const savedPercent = originalKb > optimizedKb
    ? Math.round(((originalKb - optimizedKb) / originalKb) * 100)
    : 0;

  const res = await uploadMediaFile(optimizedFile, 'media');
  if (res.error || !res.url) {
    return { url: '', originalKb, optimizedKb, savedPercent, error: res.error || 'Upload failed' };
  }

  return {
    url: res.url,
    originalKb,
    optimizedKb,
    savedPercent,
    error: null,
  };
}

export async function fetchAdminEquipmentCatalog(): Promise<{
  items: EquipmentItem[];
  shareLinks: EquipmentShareLink[];
}> {
  const res = await fetch(`${getEquipmentApiUrl()}?action=list&_t=${Date.now()}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to load equipment catalog.');
  }
  return {
    items: Array.isArray(data.items) ? data.items : [],
    shareLinks: Array.isArray(data.shareLinks) ? data.shareLinks : [],
  };
}

export async function saveEquipmentItem(item: Partial<EquipmentItem>): Promise<EquipmentItem> {
  const res = await fetch(getEquipmentApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ action: 'save_item', item }),
  });
  const data = await res.json();
  if (!res.ok || !data?.success || !data?.item) {
    throw new Error(data?.error || 'Failed to save equipment item.');
  }
  return data.item as EquipmentItem;
}

export async function deleteEquipmentItem(id: string): Promise<void> {
  const res = await fetch(getEquipmentApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ action: 'delete_item', id }),
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to delete equipment item.');
  }
}

export async function createEquipmentShareLink(params: {
  label: string;
  expiresInHours?: number;
  expiresAt?: string;
  createdBy?: string;
}): Promise<EquipmentShareLink> {
  const res = await fetch(getEquipmentApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ action: 'create_share_link', ...params }),
  });
  const data = await res.json();
  if (!res.ok || !data?.success || !data?.shareLink) {
    throw new Error(data?.error || 'Failed to create temporary share link.');
  }
  return data.shareLink as EquipmentShareLink;
}

export async function revokeEquipmentShareLink(id: string): Promise<void> {
  const res = await fetch(getEquipmentApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ action: 'revoke_share_link', id }),
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to revoke share link.');
  }
}

export async function fetchPublicEquipmentCatalog(token: string): Promise<{
  success: boolean;
  items?: EquipmentItem[];
  link?: { label: string; expires_at: string; view_count: number };
  reason?: string;
  error?: string;
}> {
  const res = await fetch(`${getEquipmentApiUrl()}?action=public_catalog&token=${encodeURIComponent(token)}&_t=${Date.now()}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({ success: false, error: 'Unable to load catalog.' }));
  return data;
}

export async function fetchPublicEquipmentBySerial(serial: string): Promise<{
  success: boolean;
  item?: EquipmentItem;
  error?: string;
}> {
  const res = await fetch(`${getEquipmentApiUrl()}?action=get_item&serial=${encodeURIComponent(serial)}&_t=${Date.now()}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({ success: false, error: 'Unable to load equipment item.' }));
  return data;
}
