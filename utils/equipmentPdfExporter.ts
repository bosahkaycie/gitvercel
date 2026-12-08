/**
 * Polaris Integrated & GeoSolutions Limited (PIGL)
 * Client-Ready Equipment Catalog PDF Generator
 *
 * Dynamically loads jsPDF so it adds zero weight to the public website bundle.
 * Renders a clean, executive A4 PDF with exact 4:5 equipment photos, serial badges,
 * specifications, and scannable QR codes — ready to email or share directly with clients.
 */

import QRCode from 'qrcode';
import { EquipmentItem, buildEquipmentItemUrl } from '../lib/equipmentApi';

export interface PdfExportOptions {
  title?: string;
  subtitle?: string;
  onProgress?: (current: number, total: number, stage: string) => void;
}

interface LoadedImageData {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Loads any remote or same-origin image (including WebP) and converts it to a
 * high-clarity JPEG data URL via an offscreen canvas so jsPDF embeds it reliably.
 */
async function loadImageAsJpeg(url: string): Promise<LoadedImageData | null> {
  if (!url) return null;
  try {
    let blobUrl = '';
    let imgSrc = url;

    // Fetch as blob first when possible to avoid canvas tainting on CORS-enabled URLs
    try {
      const resp = await fetch(url, { mode: 'cors' });
      if (resp.ok) {
        const blob = await resp.blob();
        blobUrl = URL.createObjectURL(blob);
        imgSrc = blobUrl;
      }
    } catch {
      // Fall back to direct Image load with crossOrigin
    }

    const loaded = await new Promise<LoadedImageData | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const maxDim = 1000;
          let w = img.naturalWidth || img.width || 800;
          let h = img.naturalHeight || img.height || 1000;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h / w) * maxDim);
              w = maxDim;
            } else {
              w = Math.round((w / h) * maxDim);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          resolve({ dataUrl, width: w, height: h });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = imgSrc;
    });

    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
    return loaded;
  } catch {
    return null;
  }
}

/**
 * Computes aspect-preserving fit dimensions inside a bounding box (object-contain)
 * so every equipment image is shown 100% in full with zero distortion or cropping.
 */
function fitInsideBox(
  imgW: number,
  imgH: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const ratio = Math.min(boxW / imgW, boxH / imgH);
  const drawW = imgW * ratio;
  const drawH = imgH * ratio;
  const drawX = boxX + (boxW - drawW) / 2;
  const drawY = boxY + (boxH - drawH) / 2;
  return { x: drawX, y: drawY, w: drawW, h: drawH };
}

export async function exportEquipmentCatalogPdf(
  items: EquipmentItem[],
  options: PdfExportOptions = {}
): Promise<string> {
  if (!items.length) {
    throw new Error('No equipment items available to export.');
  }

  const { onProgress } = options;
  onProgress?.(0, items.length, 'Initializing PDF engine...');

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 14;
  const contentW = pageW - marginX * 2; // 182mm

  // Color Palette (Matches PIGL Website Slate-950 + Emerald-600)
  const SLATE_950: [number, number, number] = [15, 23, 42];
  const SLATE_700: [number, number, number] = [51, 65, 85];
  const SLATE_500: [number, number, number] = [100, 116, 139];
  const SLATE_200: [number, number, number] = [226, 232, 240];
  const SLATE_50: [number, number, number] = [248, 250, 252];
  const EMERALD_700: [number, number, number] = [4, 120, 87];
  const EMERALD_400: [number, number, number] = [52, 211, 153];
  const EMERALD_50: [number, number, number] = [236, 253, 245];
  const WHITE: [number, number, number] = [255, 255, 255];

  const todayFormatted = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const fileDateStamp = new Date().toISOString().slice(0, 10);

  // Pre-load all equipment images and generate QR codes with progress updates
  const prepared: Array<{
    item: EquipmentItem;
    img: LoadedImageData | null;
    qr: string;
  }> = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    onProgress?.(i + 1, items.length, `Preparing ${item.name}...`);
    const [img, qr] = await Promise.all([
      loadImageAsJpeg(item.image_url),
      QRCode.toDataURL(buildEquipmentItemUrl(item.serial_number), {
        width: 240,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      }).catch(() => ''),
    ]);
    prepared.push({ item, img, qr });
  }

  onProgress?.(items.length, items.length, 'Formatting PDF pages...');

  // Helper: Executive Cover Header on Page 1
  const drawPageOneHeader = () => {
    doc.setFillColor(...SLATE_950);
    doc.rect(0, 0, pageW, 42, 'F');

    // Emerald accent stripe
    doc.setFillColor(...EMERALD_700);
    doc.rect(0, 42, pageW, 1.6, 'F');

    // Eyebrow
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...EMERALD_400);
    doc.text('POLARIS INTEGRATED & GEOSOLUTIONS LIMITED', marginX, 13);

    // Main Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.setTextColor(...WHITE);
    doc.text(options.title || 'Technical Equipment Catalog', marginX, 23);

    // Subtitle
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(
      options.subtitle ||
        'Verified fleet of survey, geotechnical, marine, 3D reality capture, and industrial engineering assets.',
      marginX,
      30
    );

    // Contact strip
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'Port Harcourt, Nigeria   |   hello@polarisigl.com   |   https://polarisigl.com',
      marginX,
      37
    );

    // Right metadata pill
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(pageW - marginX - 48, 10, 48, 22, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...EMERALD_400);
    doc.text('CATALOG SUMMARY', pageW - marginX - 44, 15.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...WHITE);
    doc.text(`${items.length} Equipment ${items.length === 1 ? 'Unit' : 'Units'}`, pageW - marginX - 44, 21.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(203, 213, 225);
    doc.text(`Issued: ${todayFormatted}`, pageW - marginX - 44, 27.5);
  };

  // Helper: Running Header on Pages 2+
  const drawContinuationHeader = () => {
    doc.setFillColor(...SLATE_950);
    doc.rect(0, 0, pageW, 14, 'F');
    doc.setFillColor(...EMERALD_700);
    doc.rect(0, 14, pageW, 1, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...WHITE);
    doc.text('POLARIS INTEGRATED & GEOSOLUTIONS LTD  —  EQUIPMENT CATALOG', marginX, 9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...EMERALD_400);
    doc.text(todayFormatted, pageW - marginX, 9, { align: 'right' });
  };

  // Helper: Draw a single full-width equipment card with exact 4:5 photo on left & specs + QR on right
  const drawEquipmentCard = (
    entry: { item: EquipmentItem; img: LoadedImageData | null; qr: string },
    index: number,
    cardY: number,
    cardH: number
  ) => {
    const { item, img, qr } = entry;
    const pad = 5;

    // Card container
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, cardY, contentW, cardH, 3, 3, 'FD');

    // Left 4:5 Image Frame
    const imgBoxH = cardH - pad * 2;
    const imgBoxW = Math.min(78, Math.round(imgBoxH * 0.8)); // exact 4:5 ratio
    const imgBoxX = marginX + pad;
    const imgBoxY = cardY + pad;

    doc.setFillColor(...SLATE_50);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.roundedRect(imgBoxX, imgBoxY, imgBoxW, imgBoxH, 2, 2, 'FD');

    if (img) {
      const fit = fitInsideBox(img.width, img.height, imgBoxX + 1, imgBoxY + 1, imgBoxW - 2, imgBoxH - 2);
      doc.addImage(img.dataUrl, 'JPEG', fit.x, fit.y, fit.w, fit.h, undefined, 'FAST');
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_500);
      doc.text('Image unavailable', imgBoxX + imgBoxW / 2, imgBoxY + imgBoxH / 2, { align: 'center' });
    }

    // Item index pill on top-left of image
    doc.setFillColor(...SLATE_950);
    doc.roundedRect(imgBoxX + 2.5, imgBoxY + 2.5, 11, 5.5, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...EMERALD_400);
    doc.text(`#${String(index + 1).padStart(2, '0')}`, imgBoxX + 8, imgBoxY + 6.3, { align: 'center' });

    // Right Details Column
    const rightX = imgBoxX + imgBoxW + 7;
    const rightW = marginX + contentW - pad - rightX;
    let cursorY = cardY + pad + 4;

    // Category badge + Serial number badge
    const catLabel = (item.category || 'GENERAL EQUIPMENT').toUpperCase();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    const catW = Math.min(rightW - 38, doc.getTextWidth(catLabel) + 6);
    doc.setFillColor(...EMERALD_50);
    doc.roundedRect(rightX, cursorY - 3.6, catW, 5.5, 1.2, 1.2, 'F');
    doc.setTextColor(...EMERALD_700);
    doc.text(catLabel, rightX + 3, cursorY + 0.1);

    // Serial number badge on right
    const serialText = item.serial_number || 'PIGL-ASSET';
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    const serialW = doc.getTextWidth(serialText) + 6;
    doc.setFillColor(...SLATE_950);
    doc.roundedRect(marginX + contentW - pad - serialW, cursorY - 3.6, serialW, 5.5, 1.2, 1.2, 'F');
    doc.setTextColor(...EMERALD_400);
    doc.text(serialText, marginX + contentW - pad - serialW + 3, cursorY + 0.1);

    cursorY += 8.5;

    // Equipment Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...SLATE_950);
    const nameLines = doc.splitTextToSize(item.name || 'Unnamed Equipment', rightW);
    doc.text(nameLines.slice(0, 2), rightX, cursorY);
    cursorY += Math.min(2, nameLines.length) * 5.6 + 2;

    // Subtle divider line
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(rightX, cursorY, rightX + rightW, cursorY);
    cursorY += 5;

    // Specifications / Description
    const qrBlockH = 26;
    const maxDescBottomY = cardY + cardH - pad - qrBlockH - 2;
    const descText =
      (item.description || '').trim() ||
      'Verified technical field equipment maintained by Polaris Integrated & GeoSolutions Limited.';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...SLATE_700);
    const descLines = doc.splitTextToSize(descText, rightW);
    const lineH = 4.3;
    const maxLines = Math.max(2, Math.floor((maxDescBottomY - cursorY) / lineH));
    const clippedLines = descLines.slice(0, maxLines);
    if (descLines.length > maxLines && clippedLines.length > 0) {
      clippedLines[clippedLines.length - 1] =
        clippedLines[clippedLines.length - 1].replace(/\s+\S*$/, '') + '...';
    }
    doc.text(clippedLines, rightX, cursorY);

    // Bottom QR Verification Strip inside the right column
    const qrY = cardY + cardH - pad - 23;
    doc.setFillColor(...SLATE_50);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.roundedRect(rightX, qrY, rightW, 23, 2, 2, 'FD');

    if (qr) {
      doc.addImage(qr, 'PNG', rightX + 2, qrY + 1.5, 20, 20);
    }

    const qrTextX = rightX + 25;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_950);
    doc.text('Asset Verification QR Code', qrTextX, qrY + 7);

    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...EMERALD_700);
    doc.text(serialText, qrTextX, qrY + 12.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...SLATE_500);
    doc.text('Scan to verify specifications online at polarisigl.com', qrTextX, qrY + 17.5);
  };

  // Paginate: 2 spacious full-width cards per page
  const totalPages = Math.ceil(prepared.length / 2);

  for (let p = 0; p < totalPages; p++) {
    if (p > 0) doc.addPage();

    const isFirstPage = p === 0;
    if (isFirstPage) {
      drawPageOneHeader();
    } else {
      drawContinuationHeader();
    }

    const startY = isFirstPage ? 50 : 22;
    const footerReserve = 16;
    const gap = 8;
    const availableH = pageH - startY - footerReserve;
    const cardH = Math.floor((availableH - gap) / 2); // ~111mm on page 1, ~125mm on page 2+

    const firstIdx = p * 2;
    const secondIdx = firstIdx + 1;

    if (prepared[firstIdx]) {
      drawEquipmentCard(prepared[firstIdx], firstIdx, startY, cardH);
    }
    if (prepared[secondIdx]) {
      drawEquipmentCard(prepared[secondIdx], secondIdx, startY + cardH + gap, cardH);
    }

    // Page Footer
    const footerY = pageH - 8;
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerY - 4.5, pageW - marginX, footerY - 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_500);
    doc.text(
      'Polaris Integrated & GeoSolutions Limited (PIGL)  •  Confidential Equipment Catalog',
      marginX,
      footerY
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${p + 1} of ${totalPages}`, pageW - marginX, footerY, { align: 'right' });
  }

  const fileName = `PIGL-Equipment-Catalog-${fileDateStamp}.pdf`;
  doc.save(fileName);
  return fileName;
}
