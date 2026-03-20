/**
 * app.js
 * ─────────────────────────────────────────────────────────────
 * Smart Resume Analyzer — main application logic
 *
 * Responsibilities:
 *   1. Upload zone UI (click + drag & drop)
 *   2. Character counter for job description
 *   3. "Analyze" button handler
 *   4. Keyword extraction + matching (analyzeResume)
 *   5. Results rendering (score ring, tags, suggestions, alerts)
 * ─────────────────────────────────────────────────────────────
 */

'use strict';

/* ══════════════════════════════════════
   STOP WORDS
   Common English words that carry no
   signal value for keyword matching.
══════════════════════════════════════ */
const STOP_WORDS = new Set([
  'a','an','the','and','or','but','nor','so','yet','both','either','neither',
  'in','on','at','to','for','of','with','by','from','up','about','into',
  'through','during','before','after','above','below','between','out','off',
  'over','under','again','then','once','here','there','when','where','why',
  'how','all','each','every','both','few','more','most','other','some','such',
  'no','not','only','same','than','too','very','just','because','as','until',
  'while','although','though','since','unless','whether','if','even',
  'is','are','was','were','be','been','being','have','has','had','do','does',
  'did','will','would','could','should','may','might','shall','can','need',
  'it','its','this','that','these','those','i','we','you','he','she','they',
  'me','us','him','her','them','my','our','your','his','their','mine','ours',
  'who','which','what','whose','whom','any','own','few','s','t','re','ve','ll',
  // Filler words often found in JDs
  'work','working','experience','years','year','role','position','candidate',
  'company','team','teams','new','high','large','key','must','required',
  'including','related','ability','strong','good','well','also','various',
  'etc','use','using','using','ability','understanding','knowledge','skills',
  'skill','responsible','responsibilities','looking','seeking','join',
  'opportunity','opportunities','environment','will','able','please',
  'apply','qualified','equal','employer','employment','based','across',
  'within','along','get','make','per','their','www','com','job','benefits',
]);

/* ══════════════════════════════════════
   DOM REFS
══════════════════════════════════════ */
const uploadZone     = document.getElementById('uploadZone');
const resumeInput    = document.getElementById('resumeInput');
const uploadFilename = document.getElementById('uploadFilename');
const jobDescription = document.getElementById('jobDescription');
const charCount      = document.getElementById('charCount');
const analyzeBtn     = document.getElementById('analyzeBtn');
const loadingWrap    = document.getElementById('loadingWrap');
const loadingBar     = document.getElementById('loadingBar');
const loadingText    = document.getElementById('loadingText');
const resultsSection = document.getElementById('results');

// Results sub-elements
const ringFill       = document.getElementById('ringFill');
const scoreValue     = document.getElementById('scoreValue');
const scoreBadge     = document.getElementById('scoreBadge');
const scoreDesc      = document.getElementById('scoreDesc');
const alertBanner    = document.getElementById('alertBanner');
const suggestionsBlock = document.getElementById('suggestionsBlock');
const suggestionsList  = document.getElementById('suggestionsList');
const matchedTags    = document.getElementById('matchedTags');
const missingTags    = document.getElementById('missingTags');
const matchedCount   = document.getElementById('matchedCount');
const missingCount   = document.getElementById('missingCount');

/* ══════════════════════════════════════
   UPLOAD ZONE — click + drag & drop
══════════════════════════════════════ */
uploadZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadZone.classList.add('drag-over');
});

uploadZone.addEventListener('dragleave', () => {
  uploadZone.classList.remove('drag-over');
});

uploadZone.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file && file.type === 'application/pdf') {
    // Assign to the real file input so the rest of the code can read it
    const dt = new DataTransfer();
    dt.items.add(file);
    resumeInput.files = dt.files;
    _setFileName(file.name);
  } else {
    _showBanner('alert-warn', '⚠️ Please drop a PDF file.');
  }
});

resumeInput.addEventListener('change', () => {
  const file = resumeInput.files[0];
  if (file) _setFileName(file.name);
});

function _setFileName(name) {
  uploadZone.classList.add('has-file');
  uploadFilename.textContent = '✓ ' + name;
  uploadFilename.style.display = 'block';
}

/* ══════════════════════════════════════
   CHARACTER COUNTER
══════════════════════════════════════ */
jobDescription.addEventListener('input', () => {
  const len = jobDescription.value.length;
  charCount.textContent = len.toLocaleString() + ' character' + (len !== 1 ? 's' : '');
});

/* ══════════════════════════════════════
   KEYWORD EXTRACTION
══════════════════════════════════════ */

/**
 * Tokenises a string, lowercases, strips punctuation, removes stop-words,
 * and returns a deduplicated array of meaningful keywords.
 *
 * @param   {string}   text
 * @returns {string[]}
 */
function extractKeywords(text) {
  const tokens = text
    .toLowerCase()
    // Normalise common separators
    .replace(/[\/\-_|•·]/g, ' ')
    // Keep alphanumeric + '+' (e.g. C++) and '#' (e.g. C#)
    .replace(/[^a-z0-9\s\+#\.]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !STOP_WORDS.has(w));

  // Deduplicate preserving first-seen order
  return [...new Set(tokens)];
}

/* ══════════════════════════════════════
   ANALYSIS ENGINE
══════════════════════════════════════ */

/**
 * Compares resume text against a job description.
 *
 * @param   {string} resumeText    - Plain text extracted from the PDF
 * @param   {string} jobDesc       - Raw job description pasted by the user
 * @returns {{ score: number, matched: string[], missing: string[] }}
 */
function analyzeResume(resumeText, jobDesc) {
  const jdKeywords  = extractKeywords(jobDesc);
  const resumeLower = resumeText.toLowerCase();

  // A keyword counts as matched if it appears anywhere in the resume text
  const matched = jdKeywords.filter(kw => resumeLower.includes(kw));
  const missing = jdKeywords.filter(kw => !resumeLower.includes(kw));

  const score = jdKeywords.length > 0
    ? Math.round((matched.length / jdKeywords.length) * 100)
    : 0;

  console.log(`[app] JD keywords: ${jdKeywords.length} | Matched: ${matched.length} | Score: ${score}%`);

  return { score, matched, missing };
}

/* ══════════════════════════════════════
   ANALYZE BUTTON HANDLER
══════════════════════════════════════ */
analyzeBtn.addEventListener('click', async () => {
  const file = resumeInput.files[0];
  const jd   = jobDescription.value.trim();

  // ── Validation ──
  if (!file) { _showBanner('alert-warn', '⚠️ Please upload a PDF resume first.'); return; }
  if (!jd)   { _showBanner('alert-warn', '⚠️ Please paste a job description.'); return; }

  // ── UI: start loading ──
  analyzeBtn.disabled = true;
  resultsSection.classList.remove('visible');
  alertBanner.innerHTML = '';
  loadingWrap.classList.add('active');
  _setLoadingProgress(0, 'Starting…');

  // Wire up pdf-parser progress → loading bar
  window.onProgressCallback = (pct, msg) => _setLoadingProgress(pct, msg);

  try {
    // ── Step 1: extract PDF text ──
    const resumeText = await extractTextFromPDF(file);

    // ── Step 2: run analysis ──
    _setLoadingProgress(100, 'Analyzing…');
    const { score, matched, missing } = analyzeResume(resumeText, jd);

    // ── Step 3: render results ──
    await _sleep(300); // brief pause so user sees 100%
    loadingWrap.classList.remove('active');
    _renderResults(score, matched, missing);

  } catch (err) {
    loadingWrap.classList.remove('active');
    console.error('[app] Error:', err);
    _showBanner('alert-warn', `❌ ${err.message || 'An unexpected error occurred. Check the console for details.'}`);
  } finally {
    analyzeBtn.disabled = false;
    window.onProgressCallback = null;
  }
});

/* ══════════════════════════════════════
   RENDER RESULTS
══════════════════════════════════════ */

/**
 * Populates and reveals the results section.
 *
 * @param {number}   score   - 0–100
 * @param {string[]} matched - Matched keywords
 * @param {string[]} missing - Missing keywords
 */
function _renderResults(score, matched, missing) {
  _renderScoreRing(score);
  _renderKeywordTags(matched, missing);
  _renderSuggestions(score, missing);

  resultsSection.classList.add('visible');
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ── Score ring ── */
function _renderScoreRing(score) {
  // Circumference of the ring: 2π × r = 2π × 52 ≈ 327
  const CIRCUMFERENCE = 327;
  const offset = CIRCUMFERENCE - (score / 100) * CIRCUMFERENCE;

  // Animate count-up
  let current = 0;
  const step  = Math.max(1, Math.floor(score / 50));
  const timer = setInterval(() => {
    current = Math.min(current + step, score);
    scoreValue.textContent = current;
    if (current >= score) clearInterval(timer);
  }, 25);

  // Animate SVG ring (needs a tick delay to trigger CSS transition)
  setTimeout(() => {
    ringFill.style.strokeDashoffset = offset;
  }, 80);

  // Badge + description
  if (score >= 80) {
    scoreBadge.textContent   = '🏆 Excellent Match';
    scoreBadge.className     = 'score-badge badge-great';
    scoreDesc.textContent    = 'Your resume is well-optimised for this role. Focus on quantifying your achievements.';
    ringFill.style.stroke    = '#f59e0b';
  } else if (score >= 50) {
    scoreBadge.textContent   = '⚡ Moderate Match';
    scoreBadge.className     = 'score-badge badge-average';
    scoreDesc.textContent    = 'A decent fit. Adding the missing keywords could push your score above 80%.';
    ringFill.style.stroke    = '#fbbf24';
  } else {
    scoreBadge.textContent   = '⚠️ Needs Improvement';
    scoreBadge.className     = 'score-badge badge-poor';
    scoreDesc.textContent    = 'Your resume needs significant tailoring. Review the missing keywords below.';
    ringFill.style.stroke    = '#ef4444';
  }
}

/* ── Keyword tags ── */
function _renderKeywordTags(matched, missing) {
  matchedTags.innerHTML = '';
  missingTags.innerHTML = '';
  matchedCount.textContent = matched.length;
  missingCount.textContent = missing.length;

  if (matched.length === 0) {
    matchedTags.innerHTML = '<span style="font-size:13px;color:#999">No keywords matched.</span>';
  } else {
    matched.forEach((kw, i) => {
      matchedTags.appendChild(_makeTag(kw, 'green', i));
    });
  }

  if (missing.length === 0) {
    missingTags.innerHTML = '<span style="font-size:13px;color:var(--green)">🎉 All JD keywords found in your resume!</span>';
  } else {
    missing.forEach((kw, i) => {
      missingTags.appendChild(_makeTag(kw, 'red', i));
    });
  }
}

/* ── Suggestions ── */
function _renderSuggestions(score, missing) {
  suggestionsList.innerHTML = '';
  alertBanner.className = 'alert-banner';
  alertBanner.innerHTML = '';

  // Top-level alert banner
  if (score >= 80) {
    alertBanner.className = 'alert-banner alert-good';
    alertBanner.textContent = '✅ Great fit! Your resume aligns well with this job description.';
  } else if (score < 50) {
    alertBanner.className = 'alert-banner alert-warn';
    alertBanner.textContent = '⚠️ Score below 50%. Your resume may be filtered out by ATS bots before a human sees it.';
  }

  // Build suggestion items
  const suggestions = _buildSuggestions(score, missing);
  if (suggestions.length === 0) {
    suggestionsBlock.style.display = 'none';
    return;
  }

  suggestions.forEach((s, i) => {
    const li = document.createElement('li');
    li.className = 'suggestion-item';
    li.style.animationDelay = (i * 0.07) + 's';
    li.innerHTML = `<span class="s-icon">${s.icon}</span><span>${s.text}</span>`;
    suggestionsList.appendChild(li);
  });

  suggestionsBlock.style.display = 'block';
}

/**
 * Generates contextual suggestion objects.
 * @param   {number}   score
 * @param   {string[]} missing
 * @returns {{ icon: string, text: string }[]}
 */
function _buildSuggestions(score, missing) {
  const list = [];

  // Keyword-specific suggestions (top 6 missing)
  missing.slice(0, 6).forEach(kw => {
    list.push({
      icon: '➕',
      text: `Add <strong>"${kw}"</strong> to your resume — it appears in the job description but is missing from your PDF.`,
    });
  });

  if (missing.length > 6) {
    list.push({
      icon: '📋',
      text: `There are <strong>${missing.length - 6} more missing keywords</strong> — see the full list in the Missing Keywords panel above.`,
    });
  }

  // Generic tips based on score band
  if (score < 50) {
    list.push({
      icon: '🔁',
      text: 'Rewrite your summary and bullet points to <strong>mirror the language</strong> used in the job description.',
    });
    list.push({
      icon: '📁',
      text: 'Add a dedicated <strong>Skills or Technologies</strong> section listing every relevant tool, language, and framework.',
    });
    list.push({
      icon: '📄',
      text: 'Ensure your PDF was saved as a <strong>text-based PDF</strong> (not a scanned image) so ATS bots can read it.',
    });
  } else if (score < 80) {
    list.push({
      icon: '📝',
      text: 'Expand your bullet points to include more <strong>action verbs and outcomes</strong> that match the JD language.',
    });
    list.push({
      icon: '🔗',
      text: 'Verify that <strong>acronyms are spelled out</strong> at least once (e.g. "Machine Learning (ML)") to improve matching.',
    });
  } else {
    list.push({
      icon: '🎯',
      text: 'Your score is strong! Elevate your resume further by <strong>quantifying your achievements</strong> with numbers and percentages.',
    });
    list.push({
      icon: '🌟',
      text: 'Consider adding a concise <strong>professional summary</strong> at the top that echoes the job title and key requirements.',
    });
  }

  return list;
}

/* ══════════════════════════════════════
   HELPERS
══════════════════════════════════════ */

/**
 * Creates a coloured keyword tag element.
 * @param   {string}  word
 * @param   {'green'|'red'} colour
 * @param   {number}  index - for staggered animation delay
 * @returns {HTMLSpanElement}
 */
function _makeTag(word, colour, index) {
  const span = document.createElement('span');
  span.className = `tag tag-${colour}`;
  span.textContent = word;
  span.style.animationDelay = (index * 0.035) + 's';
  return span;
}

/**
 * Updates the loading bar width and message.
 * @param {number} pct
 * @param {string} msg
 */
function _setLoadingProgress(pct, msg) {
  loadingBar.style.width = pct + '%';
  loadingText.textContent = msg;
}

/**
 * Shows a transient alert banner.
 * @param {string} cls  - CSS class: 'alert-warn' or 'alert-good'
 * @param {string} html - Inner HTML message
 */
function _showBanner(cls, html) {
  alertBanner.className = `alert-banner ${cls}`;
  alertBanner.innerHTML = html;
  // If results aren't visible yet, scroll to banner
  alertBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/**
 * Simple promisified setTimeout.
 * @param   {number} ms
 * @returns {Promise<void>}
 */
function _sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
