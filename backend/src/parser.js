// Tire text parser with:
// - Warehouse headings (Warehouse 1, WH2, Depo 2)
// - Size normalization/autocorrect
// - Brand autocorrect (fuzzy match against known brand list)

function levenshtein(a, b) {
  const s = String(a || '').toLowerCase();
  const t = String(b || '').toLowerCase();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const v0 = new Array(t.length + 1).fill(0);
  const v1 = new Array(t.length + 1).fill(0);

  for (let i = 0; i < v0.length; i++) v0[i] = i;

  for (let i = 0; i < s.length; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < t.length; j++) {
      const cost = s[i] === t[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    for (let j = 0; j < v0.length; j++) v0[j] = v1[j];
  }
  return v1[t.length];
}

function similarity(a, b) {
  // normalize lightly so common punctuation/spaces don't kill matching
  const s = String(a || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const t = String(b || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const maxLen = Math.max(s.length, t.length) || 1;
  return 1 - levenshtein(s, t) / maxLen;
}

function normalizeSizeToken(tokenish) {
  // Accept common formats and autocorrect:
  // 225/45R17, 225 45 17, 225/45/17, 205/55 R16, 225/45r017
  const raw = String(tokenish || '').trim();
  if (!raw) return null;

  // Try to extract width/aspect/rim from a full line tokenish
  const cleaned = raw
    .replace(/[,;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Patterns we accept:
  // - 225/45R17, 225/45 R17, 225 45 R17, 225 45 17
  // - 22545R17 (missing separators)
  // - 225/45ZR17 (speed letter between)
  // - tolerate extra zeros in rim (R017)
  const m = cleaned.match(/(\d{3})\s*[/\s-]?\s*(\d{2})\s*(?:[A-Za-z]{0,2})?\s*(?:r|R)?\s*0?(\d{2})\b/);
  if (!m) return null;
  const width = m[1];
  const aspect = m[2];
  const rim = m[3];
  return `${width}/${aspect}R${rim}`;
}

function findSizeInLine(line) {
  // Scan the whole line for a size-like pattern.
  const m = line.match(/(\d{3})\s*[/\s-]?\s*(\d{2})\s*(?:[A-Za-z]{0,2})?\s*(?:r|R)?\s*0?(\d{2})\b/);
  if (!m) return null;
  return {
    raw: m[0],
    start: m.index,
    end: (m.index || 0) + m[0].length,
    norm: `${m[1]}/${m[2]}R${m[3]}`,
  };
}

function parseWarehouseHeading(line) {
  const txt = line.trim();
  // Warehouse 1, WH2, Depo 2, Warehouse: 1
  const m = txt.match(/^(?:warehouse|wh|depo)\s*[:#-]?\s*(\d{1,3})\b/i);
  if (!m) return null;
  return `Warehouse ${m[1]}`;
}

function parseTireText(raw, options) {
  const {
    knownBrands = [],
    defaultWarehouse = 'Warehouse 1',
  } = options || {};

  const warnings = [];
  const corrections = [];
  const rows = [];

  let currentWarehouse = defaultWarehouse;

  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;

    const wh = parseWarehouseHeading(line);
    if (wh) {
      currentWarehouse = wh;
      return;
    }

    // Quantity: last integer at end
    const qtyMatch = line.match(/(\d+)\s*$/);
    if (!qtyMatch) {
      warnings.push({ line: lineNo, message: 'Quantity missing at end of line.', input: line });
      return;
    }
    const quantity = Number(qtyMatch[1]);

    const withoutQty = line.slice(0, qtyMatch.index).trim();

    const sizeInfo = findSizeInLine(withoutQty);
    if (!sizeInfo) {
      warnings.push({ line: lineNo, message: 'Tire size not recognized.', input: line });
      return;
    }

    const beforeSize = withoutQty.slice(0, sizeInfo.start).trim();
    const afterSize = withoutQty.slice(sizeInfo.end).trim();

    let brand = beforeSize || 'Unknown';
    let size = sizeInfo.norm;
    const extra_info = afterSize || '';

    // Size autocorrect log if it changed visually
    const normFromToken = normalizeSizeToken(sizeInfo.raw);
    if (normFromToken && normFromToken !== sizeInfo.raw.replace(/\s+/g, '').toUpperCase()) {
      corrections.push({
        line: lineNo,
        field: 'size',
        from: sizeInfo.raw,
        to: normFromToken,
      });
    }

    // Brand autocorrect (fuzzy)
    if (knownBrands.length) {
      const best = knownBrands
        .map((b) => ({ name: b, score: similarity(brand, b) }))
        .sort((a, b) => b.score - a.score)[0];

      if (best && best.score >= 0.9 && best.name.toLowerCase() !== brand.toLowerCase()) {
        corrections.push({ line: lineNo, field: 'brand', from: brand, to: best.name });
        brand = best.name;
      } else if (best && best.score >= 0.75 && best.name.toLowerCase() !== brand.toLowerCase()) {
        warnings.push({
          line: lineNo,
          message: `Possible brand typo. Did you mean "${best.name}"?`,
          input: line,
        });
      }
    }

    rows.push({
      brand,
      size,
      extra_info,
      quantity,
      warehouse: currentWarehouse,
      sourceLine: line,
    });
  });

  return { rows, warnings, corrections };
}

module.exports = { parseTireText };
