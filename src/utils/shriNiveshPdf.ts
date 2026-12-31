import { jsPDF } from 'jspdf';
import autoTable, { type Styles } from 'jspdf-autotable';
import { SITE_CONFIG } from '@/config/site';
import { formatDisplayDate } from './date';

export type ShriNiveshPdfSection =
  | {
      type: 'summary';
      title: string;
      items: { label: string; value: string }[];
    }
  | {
      type: 'table';
      title: string;
      headers: string[];
      rows: (string | number)[][];
      columnStyles?: Record<number, Partial<Styles>>;
    }
  | {
      type: 'text';
      title?: string;
      body: string;
    }
  | {
      type: 'image';
      title: string;
      dataUrl: string;
      aspectRatio: number;
    };

export interface ShriNiveshPdfOptions {
  fileName: string;
  reportTitle: string;
  reportSubtitle?: string;
  eyebrow?: string;
  generatedDateIso?: string;
  sections: ShriNiveshPdfSection[];
  notes?: string[];
}

const FOREST: [number, number, number] = [25, 61, 53]; // #193d35
const FOREST_SOFT: [number, number, number] = [35, 79, 69]; // #234f45
const CREAM: [number, number, number] = [247, 241, 232]; // #f7f1e8
const CREAM_SUBTLE: [number, number, number] = [250, 247, 242]; // #faf7f2
const GOLD: [number, number, number] = [217, 154, 85]; // #d99a55
const INK: [number, number, number] = [38, 53, 46]; // #26352e
const MUTED: [number, number, number] = [92, 91, 83]; // #5c5b53
const BORDER_WARM: [number, number, number] = [232, 224, 212]; // #e8e0d4
const SAGE_LIGHT: [number, number, number] = [207, 224, 217]; // #cfe0d9
const WHITE: [number, number, number] = [255, 255, 255];

let cachedLogoDataUrl: string | null | undefined;

export function sanitizePdfText(value: string | number): string {
  return String(value)
    .replace(/₹/g, 'Rs. ')
    .replace(/→/g, '->')
    .replace(/×/g, 'x')
    .replace(/σ/g, 'sigma')
    .replace(/²/g, '^2')
    .replace(/√/g, 'sqrt ')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/–|—/g, '-')
    .replace(/•/g, '-');
}

async function loadBrandLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) {
    return cachedLogoDataUrl;
  }
  try {
    const response = await fetch('/assets/aistudio/SHRINIVESH_38d10f4f.png');
    if (!response.ok) {
      cachedLogoDataUrl = null;
      return null;
    }
    const blob = await response.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    cachedLogoDataUrl = null;
    return null;
  }
}

function drawPageFrame(doc: jsPDF): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const frameInset = 14;

  // Website cream background
  doc.setFillColor(...CREAM);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Deep green outer margin border
  doc.setDrawColor(...FOREST);
  doc.setLineWidth(1.5);
  doc.rect(
    frameInset,
    frameInset,
    pageWidth - frameInset * 2,
    pageHeight - frameInset * 2,
    'S'
  );

  // Subtle gold inner accent border
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.rect(
    frameInset + 3,
    frameInset + 3,
    pageWidth - (frameInset + 3) * 2,
    pageHeight - (frameInset + 3) * 2,
    'S'
  );
}

function drawBrandHeader(
  doc: jsPDF,
  logoDataUrl: string | null,
  options: ShriNiveshPdfOptions,
  dateLabel: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const frameInset = 17;
  const headerX = frameInset;
  const headerY = frameInset;
  const headerW = pageWidth - frameInset * 2;
  const headerH = 82;

  // Deep green header banner
  doc.setFillColor(...FOREST);
  doc.rect(headerX, headerY, headerW, headerH, 'F');

  // Gold bottom accent strip
  doc.setFillColor(...GOLD);
  doc.rect(headerX, headerY + headerH - 3, headerW, 3, 'F');

  const contentLeft = headerX + 16;
  let textStartX = contentLeft;

  if (logoDataUrl) {
    try {
      doc.setFillColor(...WHITE);
      doc.roundedRect(contentLeft, headerY + 13, 36, 36, 5, 5, 'F');
      doc.addImage(logoDataUrl, 'PNG', contentLeft + 2, headerY + 15, 32, 32);
      textStartX = contentLeft + 46;
    } catch {
      textStartX = contentLeft;
    }
  }

  // Brand name & small lines about ShriNivesh
  doc.setTextColor(...CREAM);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('ShriNivesh', textStartX, headerY + 26);

  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text(
    sanitizePdfText(`${SITE_CONFIG.distributorRole} (${SITE_CONFIG.arn})`),
    textStartX,
    headerY + 38
  );

  doc.setTextColor(...SAGE_LIGHT);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    sanitizePdfText(`${SITE_CONFIG.email} · ${SITE_CONFIG.phone} · www.shrinivesh.com`),
    textStartX,
    headerY + 49
  );

  // Right-aligned date & eyebrow
  const rightX = headerX + headerW - 16;
  if (options.eyebrow) {
    doc.setTextColor(...GOLD);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.text(sanitizePdfText(options.eyebrow.toUpperCase()), rightX, headerY + 25, {
      align: 'right',
    });
  }
  doc.setTextColor(...SAGE_LIGHT);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(sanitizePdfText(`Generated: ${dateLabel}`), rightX, headerY + 38, {
    align: 'right',
  });

  // Report title bar inside header
  doc.setDrawColor(...FOREST_SOFT);
  doc.setLineWidth(0.75);
  doc.line(contentLeft, headerY + 57, rightX, headerY + 57);

  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(sanitizePdfText(options.reportTitle), contentLeft, headerY + 71);

  if (options.reportSubtitle) {
    doc.setTextColor(...SAGE_LIGHT);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const maxSubW = headerW - 220;
    const sub = doc.splitTextToSize(sanitizePdfText(options.reportSubtitle), maxSubW)[0] ?? '';
    doc.text(sub, rightX, headerY + 71, { align: 'right' });
  }

  return headerY + headerH + 18;
}

function drawFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 32;

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    doc.setDrawColor(...BORDER_WARM);
    doc.setLineWidth(0.75);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(
      sanitizePdfText(
        `ShriNivesh (${SITE_CONFIG.arn}) · Educational research & analytics only · Mutual fund investments are subject to market risks.`
      ),
      marginX,
      pageHeight - 25
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...FOREST);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, pageHeight - 25, {
      align: 'right',
    });
  }
}

export async function generateShriNiveshPdf(options: ShriNiveshPdfOptions): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 32;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 52;

  const logoDataUrl = await loadBrandLogoDataUrl();
  const isoDate = options.generatedDateIso ?? new Date().toISOString().slice(0, 10);
  const dateLabel = formatDisplayDate(isoDate);

  const paintedPages = new Set<number>();
  const ensurePagePainted = (pageNum: number) => {
    if (!paintedPages.has(pageNum)) {
      drawPageFrame(doc);
      paintedPages.add(pageNum);
    }
  };

  ensurePagePainted(1);
  let y = drawBrandHeader(doc, logoDataUrl, options, dateLabel);

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      const nextPage = doc.getNumberOfPages();
      ensurePagePainted(nextPage);
      y = 34;
    }
  };

  for (const section of options.sections) {
    if (section.type === 'summary') {
      if (section.items.length === 0) continue;
      ensureSpace(64);

      doc.setTextColor(...FOREST);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(sanitizePdfText(section.title), marginX, y);
      y += 8;

      const rows: string[][] = [];
      for (let i = 0; i < section.items.length; i += 2) {
        const left = section.items[i];
        const right = section.items[i + 1];
        rows.push([
          sanitizePdfText(left.label),
          sanitizePdfText(left.value),
          right ? sanitizePdfText(right.label) : '',
          right ? sanitizePdfText(right.value) : '',
        ]);
      }

      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX, top: 34, bottom: 52 },
        head: [['Metric', 'Value', 'Metric', 'Value']],
        body: rows,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: 5,
          lineColor: BORDER_WARM,
          lineWidth: 0.5,
        },
        headStyles: {
          fillColor: FOREST,
          textColor: CREAM,
          fontStyle: 'bold',
          fontSize: 8.5,
        },
        bodyStyles: {
          fillColor: WHITE,
          textColor: INK,
        },
        alternateRowStyles: {
          fillColor: CREAM_SUBTLE,
        },
        columnStyles: {
          0: { fontStyle: 'bold', textColor: MUTED, cellWidth: contentWidth * 0.25 },
          1: { fontStyle: 'bold', textColor: INK, cellWidth: contentWidth * 0.25 },
          2: { fontStyle: 'bold', textColor: MUTED, cellWidth: contentWidth * 0.25 },
          3: { fontStyle: 'bold', textColor: INK, cellWidth: contentWidth * 0.25 },
        },
        willDrawPage: (data) => {
          ensurePagePainted(data.pageNumber);
        },
      });

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
    } else if (section.type === 'table') {
      if (section.rows.length === 0) continue;
      ensureSpace(64);

      doc.setTextColor(...FOREST);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(sanitizePdfText(section.title), marginX, y);
      y += 8;

      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX, top: 34, bottom: 52 },
        head: [section.headers.map((h) => sanitizePdfText(h))],
        body: section.rows.map((r) => r.map((cell) => sanitizePdfText(cell))),
        theme: 'striped',
        styles: {
          font: 'helvetica',
          fontSize: 8,
          cellPadding: 4.5,
          lineColor: BORDER_WARM,
          lineWidth: 0.4,
        },
        headStyles: {
          fillColor: FOREST,
          textColor: CREAM,
          fontStyle: 'bold',
          fontSize: 8.2,
        },
        bodyStyles: {
          fillColor: WHITE,
          textColor: INK,
        },
        alternateRowStyles: {
          fillColor: CREAM_SUBTLE,
        },
        columnStyles: section.columnStyles,
        willDrawPage: (data) => {
          ensurePagePainted(data.pageNumber);
        },
      });

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
    } else if (section.type === 'text') {
      ensureSpace(44);
      if (section.title) {
        doc.setTextColor(...FOREST);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.text(sanitizePdfText(section.title), marginX, y);
        y += 12;
      }
      doc.setTextColor(...MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const lines = doc.splitTextToSize(sanitizePdfText(section.body), contentWidth);
      for (const line of lines) {
        ensureSpace(12);
        doc.text(line, marginX, y);
        y += 11;
      }
      y += 8;
    } else if (section.type === 'image') {
      const maxImgW = contentWidth - 12;
      const maxImgH = 210;
      const ratio = section.aspectRatio > 0 ? section.aspectRatio : 2;
      let imgW = maxImgW;
      let imgH = imgW / ratio;
      if (imgH > maxImgH) {
        imgH = maxImgH;
        imgW = imgH * ratio;
      }

      ensureSpace(imgH + 34);

      doc.setTextColor(...FOREST);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(sanitizePdfText(section.title), marginX, y);
      y += 8;

      const imgX = marginX + (contentWidth - imgW) / 2;
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BORDER_WARM);
      doc.setLineWidth(0.75);
      doc.roundedRect(marginX, y, contentWidth, imgH + 12, 4, 4, 'FD');

      try {
        doc.addImage(section.dataUrl, 'PNG', imgX, y + 6, imgW, imgH);
      } catch {
        // Ignore image draw failure gracefully
      }
      y += imgH + 24;
    }
  }

  // Standard Methodology & Disclosures block
  const allNotes = [
    ...(options.notes ?? []),
    `Prepared by ${SITE_CONFIG.name} (${SITE_CONFIG.distributorRole}, ${SITE_CONFIG.arn}).`,
    SITE_CONFIG.riskDisclaimer,
  ];

  const noteLines = allNotes.flatMap((n) =>
    doc.splitTextToSize(sanitizePdfText(`- ${n}`), contentWidth - 16)
  );
  const boxHeight = 26 + noteLines.length * 10.5;
  ensureSpace(boxHeight);

  doc.setFillColor(...CREAM_SUBTLE);
  doc.setDrawColor(...BORDER_WARM);
  doc.setLineWidth(0.75);
  doc.roundedRect(marginX, y, contentWidth, boxHeight, 6, 6, 'FD');

  doc.setTextColor(...FOREST);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Disclosures & Notes', marginX + 10, y + 15);

  doc.setTextColor(...MUTED);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  let noteY = y + 27;
  for (const line of noteLines) {
    doc.text(line, marginX + 10, noteY);
    noteY += 10.5;
  }

  drawFooters(doc);

  const safeName = options.fileName.endsWith('.pdf')
    ? options.fileName
    : `${options.fileName}.pdf`;
  doc.save(safeName);
}

export async function captureChartsFromElement(
  container: HTMLElement | null
): Promise<ShriNiveshPdfSection[]> {
  if (!container) return [];
  const svgs = Array.from(container.querySelectorAll<SVGSVGElement>('svg.recharts-surface'));
  const results: ShriNiveshPdfSection[] = [];

  for (let i = 0; i < svgs.length; i += 1) {
    const svg = svgs[i];
    const rect = svg.getBoundingClientRect();
    const width = Math.round(rect.width);
    const height = Math.round(rect.height);
    if (width < 80 || height < 50) continue;

    const card = svg.closest('section, article, div.rounded-xl, div.rounded-2xl');
    const headingEl = card?.querySelector('h2, h3');
    const title = headingEl?.textContent?.trim() || `Chart ${results.length + 1}`;

    try {
      const cloned = svg.cloneNode(true) as SVGSVGElement;
      cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      cloned.setAttribute('width', String(width));
      cloned.setAttribute('height', String(height));
      if (!cloned.getAttribute('viewBox')) {
        cloned.setAttribute('viewBox', `0 0 ${width} ${height}`);
      }

      const serialized = new XMLSerializer().serializeToString(cloned);
      const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const dataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const scale = 2;
          const canvas = document.createElement('canvas');
          canvas.width = width * scale;
          canvas.height = height * scale;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      });

      if (dataUrl) {
        results.push({
          type: 'image',
          title,
          dataUrl,
          aspectRatio: width / height,
        });
      }
    } catch {
      // Skip chart if serialization fails
    }
  }

  return results;
}
