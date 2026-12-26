import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface PdfExtractionResult {
  text: string;
  totalPages: number;
  truncated: boolean;
}

export async function extractPdfText(
  file: File,
  maxPages = 20,
): Promise<PdfExtractionResult> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
  }).promise;

  const totalPages = pdf.numPages;
  const limit = Math.min(totalPages, maxPages);
  let fullText = '';

  for (let i = 1; i <= limit; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item: any) => item.str).join(' ');
    fullText += pageText + ' ';
  }

  return {
    text: fullText.replace(/\s+/g, ' ').trim(),
    totalPages,
    truncated: totalPages > maxPages,
  };
}
