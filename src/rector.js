'use strict';
// Pure JavaScript offline parser and audit/diff/inventory builders for PHP Rector JSON reports.

const SEV_ORDER = { critical: 0, high: 1, moderate: 2, low: 3 };
const PHP_UPGRADE_RE = /^Php\d{2}/i;

function extractFamily(ruleFqcn) {
  const parts = String(ruleFqcn || '').split('\\').filter(Boolean);
  if (parts.length >= 2 && parts[0].toLowerCase() === 'rector') return parts[1];
  if (parts.length >= 2) return parts[0];
  return parts[0] || 'General';
}

function shortRuleName(ruleFqcn) {
  const parts = String(ruleFqcn || '').split('\\').filter(Boolean);
  return parts[parts.length - 1] || String(ruleFqcn || '');
}

function countDiffChurn(diffText) {
  let added = 0;
  let removed = 0;
  if (!diffText || typeof diffText !== 'string') return { added, removed, churn: 0 };
  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@')) continue;
    if (line.startsWith('+')) added += 1;
    else if (line.startsWith('-')) removed += 1;
  }
  return { added, removed, churn: added + removed };
}

function classifyDiff(rules, churn) {
  const families = [...new Set(rules.map(extractFamily))];
  const isPhpUpgrade = families.some((f) => PHP_UPGRADE_RE.test(f));
  const hasTypeDecl = families.some((f) => /TypeDeclaration|Strict/i.test(f));
  if (rules.length >= 4 || churn >= 24 || (isPhpUpgrade && rules.length >= 2)) {
    return { severity: 'critical', badge: 'CRIT', kind: 'hotspot', isPhpUpgrade, hasTypeDecl };
  }
  if (rules.length >= 2 || churn >= 10 || isPhpUpgrade || hasTypeDecl) {
    return { severity: 'high', badge: 'HIGH', kind: 'hotspot', isPhpUpgrade, hasTypeDecl };
  }
  if (rules.length === 1 || churn > 0) {
    return { severity: 'moderate', badge: 'WARN', kind: 'change', isPhpUpgrade, hasTypeDecl };
  }
  return { severity: 'low', badge: 'INFO', kind: 'change', isPhpUpgrade, hasTypeDecl };
}

function parseRector(input, fileName = 'rector.json') {
  const raw = Buffer.isBuffer(input) ? input.toString('utf8') : String(input == null ? '' : input);
  if (!raw.trim()) throw new Error(`${fileName} is empty.`);
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new Error(`Invalid JSON in ${fileName}: ${e.message}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Unrecognized Rector JSON structure in ${fileName}.`);
  }
  const hasRectorKeys = 'file_diffs' in data || 'totals' in data || 'changed_files' in data || 'errors' in data;
  if (!hasRectorKeys) {
    throw new Error(`Unrecognized Rector JSON structure in ${fileName}: expected file_diffs, totals, or errors.`);
  }

  const fileDiffs = Array.isArray(data.file_diffs) ? data.file_diffs : [];
  const errors = Array.isArray(data.errors) ? data.errors : [];
  const changedFiles = Array.isArray(data.changed_files) ? data.changed_files : [];

  const rows = [];
  const familyMap = new Map();
  let totalAdded = 0;
  let totalRemoved = 0;
  let totalRuleApplications = 0;
  const seenFiles = new Set();

  for (const item of fileDiffs) {
    if (!item || typeof item !== 'object') continue;
    const file = String(item.file || 'unknown.php');
    seenFiles.add(file);
    const rules = Array.isArray(item.applied_rectors) ? item.applied_rectors.map(String) : [];
    const diffText = typeof item.diff === 'string' ? item.diff : '';
    const { added, removed, churn } = countDiffChurn(diffText);
    totalAdded += added;
    totalRemoved += removed;
    totalRuleApplications += rules.length;

    const families = [...new Set(rules.map(extractFamily))];
    const primaryFamily = families[0] || 'General';
    const cls = classifyDiff(rules, churn);

    for (const fam of (families.length ? families : ['General'])) {
      const cur = familyMap.get(fam) || { name: fam, count: 0, critical: 0, rules: 0, churn: 0 };
      cur.count += 1;
      if (cls.severity === 'critical' || cls.severity === 'high') cur.critical += 1;
      cur.rules += rules.filter((r) => extractFamily(r) === fam).length || 1;
      cur.churn += churn;
      familyMap.set(fam, cur);
    }

    rows.push({
      file,
      entryType: 'diff',
      badge: cls.badge,
      severity: cls.severity,
      kind: cls.kind,
      family: primaryFamily,
      families,
      ruleCount: rules.length,
      rules,
      shortRules: rules.map(shortRuleName),
      added,
      removed,
      churn,
      isPhpUpgrade: cls.isPhpUpgrade,
      hasTypeDecl: cls.hasTypeDecl,
      diff: diffText || '(No unified diff text provided)',
      summary: `${rules.length} rule(s), +${added}/-${removed} lines (${primaryFamily})`,
    });
  }

  for (const cf of changedFiles) {
    const file = String(cf || '');
    if (!file || seenFiles.has(file)) continue;
    seenFiles.add(file);
    rows.push({
      file,
      entryType: 'changed',
      badge: 'INFO',
      severity: 'low',
      kind: 'change',
      family: 'ChangedFile',
      families: ['ChangedFile'],
      ruleCount: 0,
      rules: [],
      shortRules: [],
      added: 0,
      removed: 0,
      churn: 0,
      isPhpUpgrade: false,
      hasTypeDecl: false,
      diff: '(Listed in changed_files without diff payload)',
      summary: 'Changed file without diff payload',
    });
  }

  for (const err of errors) {
    const file = typeof err === 'object' && err && err.file ? String(err.file) : '(global)';
    const msg = typeof err === 'string' ? err : String((err && err.message) || 'Rector processing error');
    const cur = familyMap.get('ProcessingError') || { name: 'ProcessingError', count: 0, critical: 0, rules: 0, churn: 0 };
    cur.count += 1;
    cur.critical += 1;
    familyMap.set('ProcessingError', cur);
    rows.push({
      file,
      entryType: 'error',
      badge: 'CRIT',
      severity: 'critical',
      kind: 'hotspot',
      family: 'ProcessingError',
      families: ['ProcessingError'],
      ruleCount: 0,
      rules: [],
      shortRules: [],
      added: 0,
      removed: 0,
      churn: 0,
      isPhpUpgrade: false,
      hasTypeDecl: false,
      diff: msg,
      summary: msg,
    });
  }

  rows.sort((a, b) => {
    const sd = (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9);
    if (sd !== 0) return sd;
    if (b.ruleCount !== a.ruleCount) return b.ruleCount - a.ruleCount;
    if (b.churn !== a.churn) return b.churn - a.churn;
    return a.file.localeCompare(b.file);
  });
  rows.forEach((r, idx) => { r.index = idx; });

  const hotspots = rows.filter((r) => r.kind === 'hotspot');
  const categories = [...familyMap.values()].sort((a, b) => b.critical - a.critical || b.count - a.count || a.name.localeCompare(b.name));

  const criticalCount = rows.filter((r) => r.severity === 'critical').length;
  const highCount = rows.filter((r) => r.severity === 'high').length;
  const moderateCount = rows.filter((r) => r.severity === 'moderate').length;
  const lowCount = rows.filter((r) => r.severity === 'low').length;
  const errorCount = errors.length;
  const phpUpgradeFiles = rows.filter((r) => r.isPhpUpgrade).length;
  const typeDeclFiles = rows.filter((r) => r.hasTypeDecl).length;
  const highChurnFiles = rows.filter((r) => r.churn >= 16).length;
  const multiRuleFiles = rows.filter((r) => r.ruleCount >= 3).length;

  const findings = [];
  if (errorCount > 0) {
    findings.push({
      code: 'RECTOR_PROCESSING_ERRORS',
      severity: 'error',
      message: `${errorCount} PHP file(s) failed Rector processing and need syntax or autoload fixes before applying upgrades.`,
    });
  }
  if (phpUpgradeFiles > 0) {
    findings.push({
      code: 'BREAKING_PHP_UPGRADE_RULES',
      severity: 'warning',
      message: `${phpUpgradeFiles} file(s) carry PHP version upgrade rules (Php80-Php84) that may change runtime signatures or readonly semantics.`,
    });
  }
  if (highChurnFiles > 0) {
    findings.push({
      code: 'HIGH_CHURN_REFACTORS',
      severity: 'warning',
      message: `${highChurnFiles} file(s) exceed 15 added/removed lines and should be reviewed with unit tests before merging.`,
    });
  }
  if (multiRuleFiles > 0) {
    findings.push({
      code: 'MULTI_RULE_HOTSPOTS',
      severity: 'warning',
      message: `${multiRuleFiles} file(s) trigger 3 or more distinct Rector rules in a single pass.`,
    });
  }
  if (typeDeclFiles > 0) {
    findings.push({
      code: 'TYPE_DECLARATION_CHANGES',
      severity: 'info',
      message: `${typeDeclFiles} file(s) include TypeDeclaration or Strict rules that tighten parameter or return types.`,
    });
  }

  const meta = {
    changedFiles: (data.totals && Number(data.totals.changed_files)) || fileDiffs.length || changedFiles.length,
    errorCount,
    criticalCount,
    highCount,
    moderateCount,
    lowCount,
    totalRuleApplications,
    totalAdded,
    totalRemoved,
    familyCount: categories.length,
  };

  return {
    meta,
    totalLines: raw.split(/\r?\n/).length,
    rows,
    hotspots,
    categories,
    findings,
    stats: {
      rowCount: rows.length,
      hotspotCount: hotspots.length,
      categoryCount: categories.length,
      findingErrors: findings.filter((f) => f.severity === 'error').length,
      findingWarnings: findings.filter((f) => f.severity === 'warning').length,
    },
  };
}

function buildAuditMarkdown(entries) {
  const lines = ['# Rector PHP Refactoring Audit', ''];
  let totalFiles = 0;
  let totalCrit = 0;
  let totalErrors = 0;
  let totalRules = 0;
  for (const e of entries) {
    totalFiles += e.parsed.meta.changedFiles;
    totalCrit += e.parsed.meta.criticalCount;
    totalErrors += e.parsed.meta.errorCount;
    totalRules += e.parsed.meta.totalRuleApplications;
  }
  lines.push(`- Reports analyzed: ${entries.length}`);
  lines.push(`- Changed PHP files: ${totalFiles}`);
  lines.push(`- Critical hotspots: ${totalCrit}`);
  lines.push(`- Processing errors: ${totalErrors}`);
  lines.push(`- Total applied rules: ${totalRules}`);
  lines.push('');

  for (const e of entries) {
    lines.push(`## ${e.fileName}`);
    lines.push('');
    if (e.parsed.findings.length) {
      lines.push('### Findings');
      lines.push('');
      for (const f of e.parsed.findings) {
        lines.push(`- [${f.severity.toUpperCase()}] ${f.code} ${f.message}`);
      }
      lines.push('');
    }
    if (e.parsed.hotspots.length) {
      lines.push('### Top Hotspots');
      lines.push('');
      lines.push('| Badge | File | Family | Rules | Churn |');
      lines.push('| --- | --- | --- | ---: | ---: |');
      for (const r of e.parsed.hotspots.slice(0, 20)) {
        lines.push(`| ${r.badge} | \`${r.file}\` | ${r.family} | ${r.ruleCount} | +${r.added}/-${r.removed} |`);
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}

function buildDiffMarkdown(leftName, p1, rightName, p2) {
  const map1 = new Map(p1.rows.map((r) => [`${r.entryType}:${r.file}`, r]));
  const map2 = new Map(p2.rows.map((r) => [`${r.entryType}:${r.file}`, r]));
  const added = [];
  const resolved = [];
  const changed = [];

  for (const [k, r2] of map2.entries()) {
    if (!map1.has(k)) added.push(r2);
    else {
      const r1 = map1.get(k);
      if (r1.ruleCount !== r2.ruleCount || r1.churn !== r2.churn || r1.badge !== r2.badge) {
        changed.push({ before: r1, after: r2 });
      }
    }
  }
  for (const [k, r1] of map1.entries()) {
    if (!map2.has(k)) resolved.push(r1);
  }

  const lines = [
    '# Rector Refactoring Report Diff',
    '',
    `- Baseline: \`${leftName}\` (${p1.rows.length} entries, ${p1.meta.criticalCount} critical, ${p1.meta.errorCount} errors)`,
    `- Target: \`${rightName}\` (${p2.rows.length} entries, ${p2.meta.criticalCount} critical, ${p2.meta.errorCount} errors)`,
    `- New entries: ${added.length}`,
    `- Resolved entries: ${resolved.length}`,
    `- Changed entries: ${changed.length}`,
    '',
  ];
  if (added.length) {
    lines.push('## New Refactors or Errors', '');
    for (const r of added) lines.push(`- [${r.badge}] \`${r.file}\` (${r.family}, ${r.ruleCount} rules, +${r.added}/-${r.removed})`);
    lines.push('');
  }
  if (resolved.length) {
    lines.push('## Resolved Files', '');
    for (const r of resolved) lines.push(`- [${r.badge}] \`${r.file}\` (${r.family})`);
    lines.push('');
  }
  if (changed.length) {
    lines.push('## Changed Rule Counts or Churn', '');
    for (const c of changed) {
      lines.push(`- \`${c.after.file}\`: rules ${c.before.ruleCount} -> ${c.after.ruleCount}, churn ${c.before.churn} -> ${c.after.churn}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function buildInventoryMarkdown(parsed, fileName) {
  const lines = [
    `# Rector Change Inventory (${fileName})`,
    '',
    '| Badge | Type | File | Family | Rules | Added | Removed |',
    '| --- | --- | --- | --- | ---: | ---: | ---: |',
  ];
  for (const r of parsed.rows) {
    lines.push(`| ${r.badge} | ${r.entryType} | \`${r.file}\` | ${r.family} | ${r.ruleCount} | ${r.added} | ${r.removed} |`);
  }
  lines.push('');
  return lines.join('\n');
}

function csvEsc(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildInventoryCsv(parsed) {
  const lines = ['badge,severity,entry_type,file,family,rule_count,added,removed,churn,applied_rectors'];
  for (const r of parsed.rows) {
    lines.push([
      r.badge,
      r.severity,
      r.entryType,
      r.file,
      r.family,
      r.ruleCount,
      r.added,
      r.removed,
      r.churn,
      r.shortRules.join('; '),
    ].map(csvEsc).join(','));
  }
  return `${lines.join('\n')}\n`;
}

module.exports = {
  parseRector,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryMarkdown,
  buildInventoryCsv,
};
