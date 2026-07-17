import { PDFDocument, PageSizes, StandardFonts, rgb } from "pdf-lib";
import { extractText, getDocumentProxy } from "unpdf";

/**
 * Stage 6 of the pipeline: the PDF carrier.
 *
 * Page 1 is an innocuous-looking front page. Every page after it carries the
 * cover text -- the "back side" of the document. The split is load-bearing:
 * extraction reads pages 2..N and ignores page 1, so the front matter can say
 * anything without corrupting the payload.
 *
 * Page 1 is always exactly one page for that reason. The cover text may spill
 * across as many pages as it needs.
 */

const MARGIN = 60;
const BODY_SIZE = 11;
const LINE_HEIGHT = 16;
const [PAGE_WIDTH, PAGE_HEIGHT] = PageSizes.A4;
const MAX_TEXT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const FRONT_PAGE_TITLE = "Quarterly Circulation Notice";
const FRONT_PAGE_BODY = [
  "This notice summarises routine circulation figures for the current quarter.",
  "Departmental totals are unchanged from the previous reporting period, and no",
  "action is required from recipients. Supporting notes are reproduced overleaf",
  "for archival completeness.",
];

type Font = Awaited<ReturnType<PDFDocument["embedFont"]>>;

function wrapToLines(text: string, font: Font, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = "";

  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }

  if (current) lines.push(current);
  return lines;
}

export async function buildPdf(coverText: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const body = await doc.embedFont(StandardFonts.Helvetica);
  const heading = await doc.embedFont(StandardFonts.HelveticaBold);

  // --- Page 1: front matter, never read back ---
  const front = doc.addPage(PageSizes.A4);
  front.drawText(FRONT_PAGE_TITLE, {
    x: MARGIN,
    y: PAGE_HEIGHT - MARGIN - 18,
    size: 18,
    font: heading,
    color: rgb(0.1, 0.1, 0.1),
  });

  FRONT_PAGE_BODY.forEach((line, i) => {
    front.drawText(line, {
      x: MARGIN,
      y: PAGE_HEIGHT - MARGIN - 60 - i * LINE_HEIGHT,
      size: BODY_SIZE,
      font: body,
      color: rgb(0.2, 0.2, 0.2),
    });
  });

  // --- Pages 2..N: the cover text carrying the payload ---
  const lines = wrapToLines(coverText, body, BODY_SIZE, MAX_TEXT_WIDTH);
  const linesPerPage = Math.floor((PAGE_HEIGHT - MARGIN * 2) / LINE_HEIGHT);

  for (let start = 0; start < lines.length; start += linesPerPage) {
    const page = doc.addPage(PageSizes.A4);
    lines.slice(start, start + linesPerPage).forEach((line, i) => {
      page.drawText(line, {
        x: MARGIN,
        y: PAGE_HEIGHT - MARGIN - i * LINE_HEIGHT,
        size: BODY_SIZE,
        font: body,
        color: rgb(0.2, 0.2, 0.2),
      });
    });
  }

  return doc.save();
}

/** Reads back every page except the front page. */
export async function extractCoverText(pdfBytes: Uint8Array): Promise<string> {
  const proxy = await getDocumentProxy(new Uint8Array(pdfBytes));
  const { text } = await extractText(proxy, { mergePages: false });

  if (text.length < 2) {
    throw new Error(
      `This PDF has ${text.length} page(s). A stego PDF from this tool has a front page plus at least one cover page.`,
    );
  }

  return text.slice(1).join(" ");
}
