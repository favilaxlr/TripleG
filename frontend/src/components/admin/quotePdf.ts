import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import {
  formatCents,
  formatQuantity,
  lineTotalCents,
  quoteTotalCents,
  type QuoteLine,
} from "./quoteList";

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;

const HEADER_GREEN = rgb(198 / 255, 225 / 255, 122 / 255);
const ROW_ALT = rgb(0.937, 0.937, 0.937);
const INK = rgb(0.12, 0.16, 0.2);
const MUTED = rgb(0.29, 0.34, 0.39);
const RULE = rgb(0.84, 0.84, 0.84);
const PRIMARY = rgb(11 / 255, 59 / 255, 36 / 255);
const WHITE = rgb(1, 1, 1);

const COLS = [
  { label: "Description", width: 312, align: "left" as const },
  { label: "QTY", width: 48, align: "center" as const },
  { label: "Rate", width: 84, align: "right" as const },
  { label: "Amount", width: 96, align: "right" as const },
];

export type QuotePdfInput = {
  lines: QuoteLine[];
  quoteNumber: string;
  clientName: string;
  address: string;
  phone: string;
  date: string;
  signerName: string;
  signaturePng: Uint8Array | null;
  logoPng: Uint8Array | null;
};

type Cursor = { page: PDFPage; y: number };

export function quotePdfFileName(quoteNumber: string, clientName: string): string {
  const raw = (quoteNumber.trim() || clientName.trim() || "TripleG").slice(0, 40);
  const safe = raw.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-") || "TripleG";
  return `Cotizacion-${safe}.pdf`;
}

export function pngBytesFromDataUrl(dataUrl: string): Uint8Array | null {
  const base64 = dataUrl.split(",")[1];
  if (!base64) return null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function buildQuotePdf(input: QuotePdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(
    `Cotizacion ${input.quoteNumber.trim() || input.clientName.trim() || "Triple G"}`.trim()
  );
  pdf.setAuthor("Triple G Landscaping & Irrigation");

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const quoteFont = await pdf.embedFont(StandardFonts.TimesRoman);

  const logo = await embedOptional(pdf, input.logoPng);
  const signature = await embedOptional(pdf, input.signaturePng);

  const cursor: Cursor = { page: pdf.addPage([PAGE_W, PAGE_H]), y: PAGE_H - MARGIN };
  cursor.y = drawLetterhead(cursor.page, input, logo, regular, bold, quoteFont);

  const rows = tableRows(input.lines);
  drawTable(pdf, cursor, rows, bold, regular);
  drawTotals(pdf, cursor, quoteTotalCents(input.lines), regular, bold, italic);
  drawPayment(pdf, cursor, bold, italic);
  drawSignature(pdf, cursor, input, signature, regular, bold);

  return pdf.save();
}

function tableRows(lines: QuoteLine[]): string[][] {
  const filled = lines.map((line) => [
    line.name,
    formatQuantity(line),
    formatCents(line.priceCents),
    formatCents(lineTotalCents(line)),
  ]);
  const blanks = Math.max(0, 10 - filled.length);
  for (let index = 0; index < blanks; index += 1) filled.push(["", "", "", ""]);
  return filled;
}

async function embedOptional(
  pdf: PDFDocument,
  bytes: Uint8Array | null
): Promise<PDFImage | null> {
  if (!bytes || bytes.length === 0) return null;
  try {
    return await pdf.embedPng(bytes);
  } catch {
    return null;
  }
}

function drawLetterhead(
  page: PDFPage,
  input: QuotePdfInput,
  logo: PDFImage | null,
  regular: PDFFont,
  bold: PDFFont,
  quoteFont: PDFFont
): number {
  const top = PAGE_H - 36;
  let leftBottom = top;

  if (logo) {
    const scale = Math.min(108 / logo.width, 72 / logo.height);
    const width = logo.width * scale;
    const height = logo.height * scale;
    page.drawImage(logo, { x: MARGIN, y: top - height, width, height });
    leftBottom = top - height - 10;
  }

  page.drawText("Triple G Landscaping & Irrigation", {
    x: MARGIN,
    y: leftBottom - 11,
    size: 11,
    font: bold,
    color: INK,
  });

  const contactsLeft = [
    "Eduardo Garcia",
    "LI: 30163",
    "972-821-9731",
    "garcialandev@gmail.com",
  ];
  const contactsRight = ["Marco Garcia", "IT: 9239", "972-781-8213"];
  const contactTop = leftBottom - 28;
  contactsLeft.forEach((line, index) => {
    page.drawText(line, {
      x: MARGIN,
      y: contactTop - index * 12,
      size: 9,
      font: regular,
      color: INK,
    });
  });
  contactsRight.forEach((line, index) => {
    page.drawText(line, {
      x: MARGIN + 168,
      y: contactTop - index * 12,
      size: 9,
      font: regular,
      color: INK,
    });
  });

  const quote = "QUOTE";
  const quoteSize = 28;
  page.drawText(quote, {
    x: PAGE_W - MARGIN - quoteFont.widthOfTextAtSize(quote, quoteSize),
    y: top - 26,
    size: quoteSize,
    font: quoteFont,
    color: rgb(0.35, 0.39, 0.44),
  });

  const fields: Array<[string, string]> = [
    ["N.", input.quoteNumber],
    ["Name:", input.clientName],
    ["Address:", input.address],
    ["Date:", input.date],
    ["Phone#:", input.phone],
  ];
  let fieldY = top - 50;
  for (const [label, value] of fields) {
    drawField(page, label, value, fieldY, regular);
    fieldY -= 16;
  }

  return Math.min(contactTop - 12 * contactsLeft.length, fieldY) - 6;
}

function drawField(
  page: PDFPage,
  label: string,
  value: string,
  y: number,
  font: PDFFont
) {
  const x = 338;
  page.drawText(label, { x, y, size: 10, font, color: INK });
  const lineX = x + 58;
  const lineEnd = PAGE_W - MARGIN;
  page.drawLine({
    start: { x: lineX, y: y - 2 },
    end: { x: lineEnd, y: y - 2 },
    thickness: 0.6,
    color: RULE,
  });
  const shown = fitText(value, font, 10, lineEnd - lineX - 6);
  if (!shown) return;
  const width = font.widthOfTextAtSize(shown, 10);
  page.drawText(shown, {
    x: lineEnd - width - 2,
    y: y + 1,
    size: 10,
    font,
    color: INK,
  });
}

function drawTable(
  pdf: PDFDocument,
  cursor: Cursor,
  rows: string[][],
  bold: PDFFont,
  regular: PDFFont
) {
  const drawHeader = () => {
    ensure(cursor, pdf, 20);
    let x = MARGIN;
    const height = 18;
    for (const column of COLS) {
      cursor.page.drawRectangle({
        x,
        y: cursor.y - height,
        width: column.width,
        height,
        color: HEADER_GREEN,
        borderColor: RULE,
        borderWidth: 0.4,
      });
      drawCellText(
        cursor.page,
        column.label,
        x,
        cursor.y - height,
        column.width,
        height,
        bold,
        9,
        column.align
      );
      x += column.width;
    }
    cursor.y -= height;
  };

  drawHeader();
  rows.forEach((row, index) => {
    if (cursor.y - 16 < MARGIN + 28) {
      cursor.page = pdf.addPage([PAGE_W, PAGE_H]);
      cursor.y = PAGE_H - MARGIN;
      drawHeader();
    }
    let x = MARGIN;
    const height = 16;
    row.forEach((value, columnIndex) => {
      const column = COLS[columnIndex];
      cursor.page.drawRectangle({
        x,
        y: cursor.y - height,
        width: column.width,
        height,
        color: index % 2 === 1 ? ROW_ALT : WHITE,
        borderColor: RULE,
        borderWidth: 0.4,
      });
      drawCellText(
        cursor.page,
        value,
        x,
        cursor.y - height,
        column.width,
        height,
        regular,
        9,
        column.align
      );
      x += column.width;
    });
    cursor.y -= height;
  });
}

function drawTotals(
  pdf: PDFDocument,
  cursor: Cursor,
  subtotal: number,
  regular: PDFFont,
  bold: PDFFont,
  italic: PDFFont
) {
  ensure(cursor, pdf, 62);
  cursor.y -= 16;
  cursor.page.drawText("Thank you for your preference!", {
    x: MARGIN,
    y: cursor.y - 4,
    size: 10,
    font: italic,
    color: MUTED,
  });

  const rows: Array<[string, string, boolean]> = [
    ["Subtotal", formatCents(subtotal), false],
    ["Tax", "", false],
    ["Grand Total", formatCents(subtotal), true],
  ];
  let y = cursor.y;
  for (const [label, amount, strong] of rows) {
    const font = strong ? bold : regular;
    const amountText = amount;
    const amountWidth = font.widthOfTextAtSize(amountText, 10);
    const amountX = PAGE_W - MARGIN - amountWidth;
    const labelWidth = font.widthOfTextAtSize(label, 10);
    cursor.page.drawText(label, {
      x: amountX - 18 - labelWidth,
      y,
      size: 10,
      font,
      color: INK,
    });
    if (amountText) {
      cursor.page.drawText(amountText, {
        x: amountX,
        y,
        size: 10,
        font,
        color: INK,
      });
    }
    y -= 14;
  }
  cursor.y = y - 8;
}

function drawPayment(
  pdf: PDFDocument,
  cursor: Cursor,
  bold: PDFFont,
  italic: PDFFont
) {
  ensure(cursor, pdf, 58);
  cursor.page.drawText("Payment Structure", {
    x: MARGIN,
    y: cursor.y,
    size: 11,
    font: bold,
    color: INK,
  });
  cursor.y -= 16;
  const lines = [
    "1. Initial deposit of 40% before project.",
    "2. Final payment of 60% when project is completed.",
  ];
  for (const line of lines) {
    cursor.page.drawText(line, {
      x: MARGIN + 12,
      y: cursor.y,
      size: 10,
      font: italic,
      color: INK,
    });
    cursor.y -= 13;
  }
  cursor.y -= 6;
}

function drawSignature(
  pdf: PDFDocument,
  cursor: Cursor,
  input: QuotePdfInput,
  signature: PDFImage | null,
  regular: PDFFont,
  bold: PDFFont
) {
  const agreement =
    "Al firmar, el cliente confirma que está de acuerdo con los servicios, el total y la forma de pago de esta cotización.";
  const agreementLines = wrapText(agreement, regular, 9, CONTENT_W);
  const imageHeight = signature ? 58 : 28;
  const blockHeight = 18 + agreementLines.length * 12 + 10 + imageHeight + 36;
  ensure(cursor, pdf, blockHeight);

  cursor.page.drawLine({
    start: { x: MARGIN, y: cursor.y },
    end: { x: PAGE_W - MARGIN, y: cursor.y },
    thickness: 0.6,
    color: RULE,
  });
  cursor.y -= 18;
  cursor.page.drawText("Firma del cliente", {
    x: MARGIN,
    y: cursor.y,
    size: 11,
    font: bold,
    color: PRIMARY,
  });
  cursor.y -= 14;
  for (const line of agreementLines) {
    cursor.page.drawText(line, {
      x: MARGIN,
      y: cursor.y,
      size: 9,
      font: regular,
      color: INK,
    });
    cursor.y -= 12;
  }

  cursor.y -= 4;
  if (signature) {
    const scale = Math.min(240 / signature.width, 56 / signature.height);
    const width = signature.width * scale;
    const height = signature.height * scale;
    cursor.page.drawImage(signature, {
      x: MARGIN,
      y: cursor.y - height,
      width,
      height,
    });
    cursor.y -= height + 8;
    cursor.page.drawText("El cliente firmó y está de acuerdo con esta cotización.", {
      x: MARGIN,
      y: cursor.y,
      size: 9,
      font: bold,
      color: PRIMARY,
    });
    cursor.y -= 16;
  } else {
    cursor.page.drawLine({
      start: { x: MARGIN, y: cursor.y - 18 },
      end: { x: MARGIN + 240, y: cursor.y - 18 },
      thickness: 0.7,
      color: INK,
    });
    cursor.y -= 32;
  }

  const signer = input.signerName.trim() || input.clientName.trim();
  cursor.page.drawText(`Nombre: ${fitText(signer, regular, 10, 280)}`, {
    x: MARGIN,
    y: cursor.y,
    size: 10,
    font: regular,
    color: INK,
  });
  const dateLabel = `Fecha: ${pdfText(input.date)}`;
  cursor.page.drawText(dateLabel, {
    x: PAGE_W - MARGIN - regular.widthOfTextAtSize(dateLabel, 10),
    y: cursor.y,
    size: 10,
    font: regular,
    color: INK,
  });
}

function drawCellText(
  page: PDFPage,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  font: PDFFont,
  size: number,
  align: "left" | "center" | "right"
) {
  const text = fitText(value, font, size, width - 8);
  if (!text) return;
  const textWidth = font.widthOfTextAtSize(text, size);
  let textX = x + 4;
  if (align === "right") textX = x + width - textWidth - 4;
  if (align === "center") textX = x + (width - textWidth) / 2;
  page.drawText(text, {
    x: textX,
    y: y + (height - size) / 2,
    size,
    font,
    color: INK,
  });
}

function ensure(cursor: Cursor, pdf: PDFDocument, height: number) {
  if (cursor.y - height >= MARGIN) return;
  cursor.page = pdf.addPage([PAGE_W, PAGE_H]);
  cursor.y = PAGE_H - MARGIN;
}

function pdfText(value: string): string {
  return Array.from(value)
    .map((char) => {
      const code = char.codePointAt(0) ?? 0;
      if (code === 9 || code === 10 || code === 13) return " ";
      if (code >= 32 && code <= 126) return char;
      if (code >= 160 && code <= 255) return char;
      return "";
    })
    .join("");
}

function fitText(value: string, font: PDFFont, size: number, maxWidth: number): string {
  const clean = pdfText(value).trim();
  if (!clean || font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;
  let end = clean.length;
  while (end > 0 && font.widthOfTextAtSize(`${clean.slice(0, end)}...`, size) > maxWidth) {
    end -= 1;
  }
  return end > 0 ? `${clean.slice(0, end)}...` : "";
}

function wrapText(value: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = pdfText(value).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}
