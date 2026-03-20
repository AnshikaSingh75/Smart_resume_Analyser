/**
 * pdf-parser.js
 * ─────────────────────────────────────────────────────────────
 * Handles all PDF-related operations using pdf.js (CDN loaded).
 *
 * Exports (global):
 *   extractTextFromPDF(file) → Promise<string>
 *   onProgressCallback      → set to function(pct, msg) to receive updates
 * ─────────────────────────────────────────────────────────────
 */

// Point pdf.js to its worker (CDN)
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

/**
 * Optional progress callback — set this from app.js to receive
 * live progress updates while the PDF is being parsed.
 *
 * @type {function(percent: number, message: string): void | null}
 */
window.onProgressCallback = null;

/**
 * Fires the progress callback if one has been registered.
 * @param {number} pct     - 0–100
 * @param {string} message - Human-readable status message
 */
function _emitProgress(pct, message) {
  if (typeof window.onProgressCallback === 'function') {
    window.onProgressCallback(pct, message);
  }
}

/**
 * Reads a PDF File object and extracts all plain text from every page.
 *
 * @param   {File}            file  - A PDF file from an <input type="file"> element
 * @returns {Promise<string>}       - Concatenated plain text from all pages
 * @throws  {Error}                 - If the file cannot be read or is not a valid PDF
 */
async function extractTextFromPDF(file) {
  // ── Validate input ──
  if (!file) throw new Error('No file provided to extractTextFromPDF().');
  if (file.type !== 'application/pdf') {
    throw new Error(`Expected a PDF file but received: ${file.type || 'unknown type'}.`);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('File exceeds 10 MB limit. Please upload a smaller PDF.');
  }

  _emitProgress(5, 'Reading file…');

  // ── Convert file to ArrayBuffer ──
  const arrayBuffer = await _fileToArrayBuffer(file);

  _emitProgress(20, 'Loading PDF document…');

  // ── Load the PDF document ──
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  console.log(`[pdf-parser] Document loaded. Pages: ${totalPages}`);
  _emitProgress(30, `Parsing ${totalPages} page${totalPages > 1 ? 's' : ''}…`);

  // ── Extract text page by page ──
  const pageTexts = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page    = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Concatenate text items; preserve newlines from large y-position gaps
    let pageText = '';
    let lastY    = null;

    for (const item of content.items) {
      if (item.str === undefined) continue;

      // If y-position changed significantly, insert a newline
      if (lastY !== null && Math.abs(item.transform[5] - lastY) > 5) {
        pageText += '\n';
      }
      pageText += item.str + ' ';
      lastY = item.transform[5];
    }

    pageTexts.push(pageText.trim());

    // Update progress proportionally across the 30–95 range
    const pct = 30 + Math.round((pageNum / totalPages) * 65);
    _emitProgress(pct, `Page ${pageNum} of ${totalPages} extracted…`);
    console.log(`[pdf-parser] Page ${pageNum}/${totalPages} done.`);
  }

  const fullText = pageTexts.join('\n\n');

  _emitProgress(100, 'Extraction complete.');
  console.log('[pdf-parser] Full extracted text:\n', fullText);

  if (!fullText.trim()) {
    throw new Error(
      'No readable text found in this PDF. ' +
      'It may be a scanned image — please use a text-based PDF.'
    );
  }

  return fullText;
}

/**
 * Converts a File/Blob to an ArrayBuffer.
 * @param   {File|Blob} file
 * @returns {Promise<ArrayBuffer>}
 */
function _fileToArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('FileReader failed to read the file.'));
    reader.readAsArrayBuffer(file);
  });
}

// ── Expose globally so app.js can call it ──
window.extractTextFromPDF = extractTextFromPDF;
