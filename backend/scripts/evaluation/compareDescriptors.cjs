#!/usr/bin/env node
/*
 * Compare AudioSin's stored tempo/key estimates with the filename labels and
 * two external analysers (Tunebat, bpmfinder.net) for the evaluation samples.
 *
 * Usage (from backend/):
 *   node scripts/evaluation/compareDescriptors.cjs
 * Optional overrides if auto-detection picks the wrong columns:
 *   DESC_TABLE, NAME_TABLE, NAME_COL, TEMPO_COL, KEY_COL, MODE_COL,
 *   TEMPO_CONF_COL, KEY_CONF_COL, TEMPO_STATUS_COL, KEY_STATUS_COL, JOIN_COL
 *
 * Writes evaluation/results/external_comparison_per_item.csv and
 *        evaluation/results/external_comparison_summary.md
 */
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
// Note: if several assets share a file name, the most recently listed one is used.

const REF = path.join(__dirname, '../../evaluation/external_reference.csv');
const OUT = path.join(__dirname, '../../evaluation/results');
const TOL = 0.04;

// ---------- helpers ----------
const PC = { C: 0, 'B#': 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4, F: 5, 'E#': 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11 };

function parseKey(raw, modeRaw) {
  if (raw == null || raw === '') return null;
  let s = String(raw).trim().replace(/♭/g, 'b').replace(/♯/g, '#');
  const m = s.match(/^([A-Ga-g])([#b]?)\s*[:\-_ ]?\s*(major|minor|maj|min|m)?/i);
  if (!m) return null;
  const root = m[1].toUpperCase() + (m[2] || '');
  if (!(root in PC)) return null;
  let mode = (m[3] || modeRaw || '').toString().toLowerCase();
  if (mode === 'm' || mode.startsWith('min')) mode = 'minor';
  else if (mode.startsWith('maj')) mode = 'major';
  else mode = m[3] === 'm' ? 'minor' : (mode || null);
  return { pc: PC[root], mode };
}

// MIREX weighted key score
function mirex(est, ref) {
  if (!est || !ref || !ref.mode || !est.mode) return null;
  const d = (est.pc - ref.pc + 12) % 12;
  if (est.mode === ref.mode && d === 0) return 1.0;
  if (est.mode === ref.mode && (d === 7 || d === 5)) return 0.5;           // fifth
  if (ref.mode === 'major' && est.mode === 'minor' && d === 9) return 0.3; // relative
  if (ref.mode === 'minor' && est.mode === 'major' && d === 3) return 0.3;
  if (est.mode !== ref.mode && d === 0) return 0.2;                        // parallel
  return 0;
}

function tempoClass(est, ref) {
  if (!(est > 0) || !(ref > 0)) return 'missing';
  if (Math.abs(est - ref) <= TOL * ref) return 'strict';
  for (const r of [0.5, 2, 1 / 3, 3]) if (Math.abs(est - ref * r) <= TOL * ref * r) return 'octave';
  return 'wrong';
}

const norm = (s) => String(s || '').toLowerCase().replace(/\.(wav|aiff?|mp3|flac)$/i, '').replace(/[^a-z0-9]/g, '');
const pct = (a, b) => (b ? `${a}/${b} (${((100 * a) / b).toFixed(1)} %)` : 'n/a');
const isReliable = (status) => {
  if (status == null) return null;
  if (/^(available|reliable|ok|true|1|high)$/i.test(String(status))) return true;
  if (/^(unreliable|false|0|low)$/i.test(String(status))) return false;
  return null; // e.g. FAILED / MISSING / PENDING
};

function readCsv(f) {
  const [h, ...lines] = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cols = h.split(',');
  return lines.map((l) => {
    const v = []; let cur = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { v.push(cur); cur = ''; } else cur += ch; }
    v.push(cur);
    return Object.fromEntries(cols.map((c, i) => [c, v[i] ?? '']));
  });
}

// ---------- schema detection ----------
async function detect(prisma) {
  const cols = await prisma.$queryRawUnsafe(
    `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema()`);
  const by = {};
  for (const c of cols) (by[c.table_name] ||= []).push(c.column_name);
  const find = (t, re, not) => (by[t] || []).find((c) => re.test(c) && !(not && not.test(c)));

  const descTable = process.env.DESC_TABLE ||
    Object.keys(by).find((t) => find(t, /tempo|bpm/i) && find(t, /key/i, /id$|apikey|primary/i));
  if (!descTable) throw new Error('No table with tempo and key columns found; set DESC_TABLE.');
  const m = {
    descTable,
    tempo: process.env.TEMPO_COL || find(descTable, /^(tempo|bpm)$/i) || find(descTable, /tempo|bpm/i, /conf|status|reliab|backend|version|at$/i),
    key: process.env.KEY_COL || find(descTable, /^(key|musicalkey|keyname|estimatedkey)$/i) || find(descTable, /key/i, /id$|conf|status|reliab|scale|mode|strength/i),
    mode: process.env.MODE_COL || find(descTable, /^(mode|scale|keymode|keyscale)$/i),
    tempoConf: process.env.TEMPO_CONF_COL || find(descTable, /tempo.*conf|bpm.*conf/i),
    keyConf: process.env.KEY_CONF_COL || find(descTable, /key.*(conf|strength)/i),
    tempoStatus: process.env.TEMPO_STATUS_COL || find(descTable, /tempo.*(status|reliab)|bpm.*(status|reliab)/i),
    keyStatus: process.env.KEY_STATUS_COL || find(descTable, /key.*(status|reliab)/i),
  };
  const nameRe = /^(originalname|originalfilename|filename|name|title)$/i;
  m.name = process.env.NAME_COL || find(descTable, nameRe);
  if (m.name) { m.nameTable = descTable; }
  else {
    m.nameTable = process.env.NAME_TABLE || Object.keys(by).find((t) => t !== descTable && find(t, nameRe) && /asset|sample|audio/i.test(t));
    m.name = process.env.NAME_COL || find(m.nameTable, /^(originalname|originalfilename)$/i) || find(m.nameTable, nameRe);
    m.join = process.env.JOIN_COL || find(descTable, /asset.?id|sample.?id|audio.?id/i);
    if (!m.nameTable || !m.join) throw new Error('Cannot join descriptors to file names; set NAME_TABLE/NAME_COL/JOIN_COL.');
    const pk = await prisma.$queryRawUnsafe(
      `SELECT kcu.column_name FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu
           ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
        WHERE tc.table_schema = current_schema() AND tc.table_name = $1 AND tc.constraint_type = 'PRIMARY KEY'`, m.nameTable);
    m.pk = process.env.ASSET_PK || (pk[0] && pk[0].column_name) || 'id';
  }
  return m;
}

// ---------- main ----------
(async () => {
  const prisma = new PrismaClient();
  try {
    const m = await detect(prisma);
    console.log('Column mapping:', m);
    const q = (c) => (c ? `d."${c}"` : 'NULL');
    const sql = m.nameTable === m.descTable
      ? `SELECT d."${m.name}" AS name, ${q(m.tempo)} AS tempo, ${q(m.key)} AS key, ${q(m.mode)} AS mode,
           ${q(m.tempoConf)} AS tconf, ${q(m.keyConf)} AS kconf, ${q(m.tempoStatus)} AS tstat, ${q(m.keyStatus)} AS kstat
         FROM "${m.descTable}" d`
      : `SELECT a."${m.name}" AS name, ${q(m.tempo)} AS tempo, ${q(m.key)} AS key, ${q(m.mode)} AS mode,
           ${q(m.tempoConf)} AS tconf, ${q(m.keyConf)} AS kconf, ${q(m.tempoStatus)} AS tstat, ${q(m.keyStatus)} AS kstat
         FROM "${m.descTable}" d JOIN "${m.nameTable}" a ON a."${m.pk}" = d."${m.join}"`;
    const db = await prisma.$queryRawUnsafe(sql);
    const idx = new Map();
    for (const r of db) idx.set(norm(r.name), r);

    const ref = readCsv(REF);
    const items = [];
    const missing = [];
    for (const r of ref) {
      const a = idx.get(norm(r.file));
      if (!a) { missing.push(r.file); continue; }
      const label = Number(r.label_bpm);
      const sys = Number(a.tempo);
      const tb = Number(r.tunebat_bpm);
      const bf = r.bpmfinder_bpm ? Number(r.bpmfinder_bpm) : null;
      const sysKey = parseKey(a.key, a.mode);
      const tbKey = parseKey(r.tunebat_key);
      const bfKey = r.bpmfinder_key ? parseKey(r.bpmfinder_key) : null;
      const labelRoot = r.label_key_root ? PC[r.label_key_root] : null;
      // consensus reference: label root agrees with the external analyser (which supplies the mode)
      const consensus = labelRoot != null && tbKey && tbKey.pc === labelRoot ? tbKey : null;
      items.push({
        file: r.file,
        group: r.file.startsWith('BLBC') ? `BLBC ${label} BPM (guitar/keys)` : r.file.startsWith('Bass_') ? 'Bass 124 BPM' : 'GH 120 BPM (mixed loops)',
        label, sys, tb, bf,
        tReliable: isReliable(a.tstat, a.tconf), kReliable: isReliable(a.kstat, a.kconf),
        tconf: a.tconf, kconf: a.kconf,
        sysVsLabel: tempoClass(sys, label), tbVsLabel: tempoClass(tb, label), sysVsTb: tempoClass(sys, tb),
        sysKey, tbKey, bfKey, labelRoot, consensus,
        rootVsLabel: labelRoot != null && sysKey ? sysKey.pc === labelRoot : null,
        mirexVsTb: mirex(sysKey, tbKey),
        mirexVsConsensus: consensus ? mirex(sysKey, consensus) : null,
        tbRootVsLabel: labelRoot != null && tbKey ? tbKey.pc === labelRoot : null,
      });
    }

    // ---------- summary ----------
    const L = [];
    const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    const ks = (k) => (k ? `${names[k.pc]} ${k.mode || '?'}` : '');
    const count = (arr, f) => arr.filter(f).length;
    const tempoBlock = (title, arr) => {
      const n = arr.length;
      L.push(`| ${title} | ${n} | ${pct(count(arr, (x) => x.sysVsLabel === 'strict'), n)} | ${pct(count(arr, (x) => x.sysVsLabel !== 'wrong' && x.sysVsLabel !== 'missing'), n)} | ${pct(count(arr, (x) => x.tbVsLabel === 'strict'), n)} | ${pct(count(arr, (x) => x.tbVsLabel !== 'wrong' && x.tbVsLabel !== 'missing'), n)} | ${pct(count(arr, (x) => x.sysVsTb === 'strict'), n)} |`);
    };
    L.push('# Descriptor comparison with external analysers', '');
    L.push(`Generated ${new Date().toISOString()}. Items matched: ${items.length} of ${ref.length}.`);
    if (missing.length) L.push(`Not found in the database (${missing.length}): ${missing.join(', ')}`);
    const both = items.filter((x) => x.bf != null);
    const ident = count(both, (x) => x.bf === x.tb && ks(x.bfKey) === ks(x.tbKey));
    L.push('', `Tunebat and bpmfinder.net gave identical tempo and key for ${ident} of ${both.length} files analysed by both, so they are treated as one external reference (Tunebat, which covers all ${items.length}).`, '');

    L.push('## Tempo', '', `Reference: BPM in the file name. Strict = within ${TOL * 100} %; octave-tolerant also accepts ½×, 2×, ⅓× and 3×.`, '');
    L.push('| Group | n | AudioSin strict | AudioSin octave-tolerant | Tunebat strict | Tunebat octave-tolerant | AudioSin = Tunebat (strict) |', '|---|---|---|---|---|---|---|');
    tempoBlock('All', items);
    for (const g of [...new Set(items.map((x) => x.group))]) tempoBlock(g, items.filter((x) => x.group === g));
    const tr = items.filter((x) => x.tReliable === true);
    if (items.some((x) => x.tReliable != null)) {
      L.push('', `Marked reliable by AudioSin: ${pct(tr.length, items.length)}; strict accuracy among them: ${pct(count(tr, (x) => x.sysVsLabel === 'strict'), tr.length)}; among unreliable: ${pct(count(items.filter((x) => x.tReliable === false), (x) => x.sysVsLabel === 'strict'), count(items, (x) => x.tReliable === false))}.`);
    }

    L.push('', '## Key', '');
    const kl = items.filter((x) => x.labelRoot != null);
    const avg = (arr, f) => { const v = arr.map(f).filter((y) => y != null); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(3) + ` (n=${v.length})` : 'n/a'; };
    L.push('| Comparison | Result |', '|---|---|');
    L.push(`| Tonic matches file-name key (AudioSin) | ${pct(count(kl, (x) => x.rootVsLabel), kl.length)} |`);
    L.push(`| Tonic matches file-name key (Tunebat) | ${pct(count(kl, (x) => x.tbRootVsLabel), kl.length)} |`);
    L.push(`| Exact key agreement AudioSin vs Tunebat | ${pct(count(items, (x) => x.mirexVsTb === 1), count(items, (x) => x.mirexVsTb != null))} |`);
    L.push(`| MIREX weighted score AudioSin vs Tunebat | ${avg(items, (x) => x.mirexVsTb)} |`);
    const cs = items.filter((x) => x.consensus);
    L.push(`| Consensus subset (file-name tonic = Tunebat tonic) | ${cs.length} items |`);
    L.push(`| Exact key on consensus subset (AudioSin) | ${pct(count(cs, (x) => x.mirexVsConsensus === 1), cs.length)} |`);
    L.push(`| MIREX weighted score on consensus subset | ${avg(cs, (x) => x.mirexVsConsensus)} |`);
    if (items.some((x) => x.kReliable != null)) {
      const kr = items.filter((x) => x.kReliable === true), ku = items.filter((x) => x.kReliable === false);
      L.push(`| Exact vs Tunebat, AudioSin key marked reliable | ${pct(count(kr, (x) => x.mirexVsTb === 1), kr.length)} |`);
      L.push(`| Exact vs Tunebat, AudioSin key marked unreliable | ${pct(count(ku, (x) => x.mirexVsTb === 1), ku.length)} |`);
    }
    L.push('', '## Notes', '',
      '- File-name BPM is treated as the tempo reference. File-name keys give only a tonic (no mode), so key accuracy is reported against the consensus subset and as agreement with Tunebat.',
      '- Agreement with an external analyser is not accuracy: both are automatic estimates.',
      '- MIREX weights: exact 1.0, perfect fifth 0.5, relative major/minor 0.3, parallel major/minor 0.2.');

    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'external_comparison_summary.md'), L.join('\n') + '\n');
    const hdr = 'file,group,label_bpm,audiosin_bpm,tunebat_bpm,audiosin_vs_label,tunebat_vs_label,audiosin_tempo_reliable,label_key_root,audiosin_key,tunebat_key,mirex_vs_tunebat,consensus_key,mirex_vs_consensus,audiosin_key_reliable';
    const rows = items.map((x) => [x.file, x.group, x.label, x.sys, x.tb, x.sysVsLabel, x.tbVsLabel, x.tReliable, x.labelRoot != null ? names[x.labelRoot] : '', ks(x.sysKey), ks(x.tbKey), x.mirexVsTb, ks(x.consensus), x.mirexVsConsensus, x.kReliable].map((v) => `"${v ?? ''}"`).join(','));
    fs.writeFileSync(path.join(OUT, 'external_comparison_per_item.csv'), [hdr, ...rows].join('\n') + '\n');
    console.log(L.join('\n'));
  } finally {
    await prisma.$disconnect();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
