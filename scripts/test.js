'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  parseRector,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryMarkdown,
  buildInventoryCsv,
} = require('../src/rector');
const { RectorViewModel } = require('../src/view');

const SAMPLE1 = path.join(__dirname, '..', 'samples', 'billing_php83.rector.json');
const SAMPLE2 = path.join(__dirname, '..', 'samples', 'billing_php83_v2.rector.json');

test('parses Rector JSON dry-run sample cleanly', () => {
  const parsed = parseRector(fs.readFileSync(SAMPLE1), 'billing_php83.rector.json');
  assert.equal(parsed.meta.changedFiles, 5);
  assert.equal(parsed.meta.errorCount, 1);
  assert.equal(parsed.rows.length, 6);
  assert.equal(parsed.meta.totalRuleApplications, 11);
  assert.ok(parsed.meta.criticalCount >= 3);
});

test('ranks high-rule PHP upgrade diffs and processing errors first', () => {
  const parsed = parseRector(fs.readFileSync(SAMPLE1), 'billing_php83.rector.json');
  const top = parsed.rows[0];
  assert.equal(top.file, 'app/Billing/SubscriptionCheckoutController.php');
  assert.equal(top.badge, 'CRIT');
  assert.equal(top.ruleCount, 4);
  assert.equal(top.isPhpUpgrade, true);
  const errRow = parsed.rows.find((r) => r.entryType === 'error');
  assert.ok(errRow);
  assert.equal(errRow.file, 'app/Legacy/VatRateCalculator.php');
  assert.equal(errRow.badge, 'CRIT');
});

test('detects processing errors, PHP upgrade rules, and multi-rule hotspots', () => {
  const parsed = parseRector(fs.readFileSync(SAMPLE1), 'billing_php83.rector.json');
  assert.ok(parsed.hotspots.length >= 4);
  assert.ok(parsed.findings.some((f) => f.code === 'RECTOR_PROCESSING_ERRORS'));
  assert.ok(parsed.findings.some((f) => f.code === 'BREAKING_PHP_UPGRADE_RULES'));
  assert.ok(parsed.findings.some((f) => f.code === 'MULTI_RULE_HOTSPOTS'));
  assert.ok(parsed.findings.some((f) => f.code === 'TYPE_DECLARATION_CHANGES'));
});

test('rejects empty or non-Rector JSON cleanly', () => {
  assert.throws(() => parseRector('', 'empty.json'), /empty/i);
  assert.throws(() => parseRector('{"hello":"world"}', 'other.json'), /Unrecognized Rector/i);
});

test('RectorViewModel filters by kind and text and returns detail', () => {
  const parsed = parseRector(fs.readFileSync(SAMPLE1), 'billing_php83.rector.json');
  const vm = new RectorViewModel(parsed, 'billing_php83.rector.json', 4096);
  assert.equal(vm.setFilter({ kind: 'error', text: '' }), 1);
  assert.equal(vm.setFilter({ kind: 'php-upgrade', text: 'invoice' }), 1);
  const first = vm.rows(0, 1)[0];
  assert.ok(first);
  assert.equal(vm.detail(first.index).file, 'app/Orders/InvoicePdfExporter.php');
});

test('builds Markdown refactoring audit report', () => {
  const parsed = parseRector(fs.readFileSync(SAMPLE1), 'billing_php83.rector.json');
  const md = buildAuditMarkdown([{ fileName: 'billing_php83.rector.json', parsed }]);
  assert.match(md, /Rector PHP Refactoring Audit/);
  assert.match(md, /SubscriptionCheckoutController\.php/);
  assert.match(md, /RECTOR_PROCESSING_ERRORS/);
});

test('builds Markdown diff between v1 and v2 Rector reports', () => {
  const p1 = parseRector(fs.readFileSync(SAMPLE1), 'billing_php83.rector.json');
  const p2 = parseRector(fs.readFileSync(SAMPLE2), 'billing_php83_v2.rector.json');
  const md = buildDiffMarkdown('billing_php83.rector.json', p1, 'billing_php83_v2.rector.json', p2);
  assert.match(md, /Rector Refactoring Report Diff/);
  assert.match(md, /WebhookSignatureVerifier\.php/);
  assert.match(md, /SubscriptionCheckoutController\.php/);
});

test('builds Markdown and CSV change inventories', () => {
  const parsed = parseRector(fs.readFileSync(SAMPLE1), 'billing_php83.rector.json');
  const md = buildInventoryMarkdown(parsed, 'billing_php83.rector.json');
  const csv = buildInventoryCsv(parsed);
  assert.match(md, /Rector Change Inventory/);
  assert.match(csv, /^badge,severity,entry_type,file,family,rule_count,added,removed,churn,applied_rectors/);
  assert.match(csv, /SubscriptionCheckoutController\.php/);
});
