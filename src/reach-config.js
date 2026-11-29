'use strict';
module.exports = {
  prefix: 'zovoRector',
  sku: 'zovo-pro',
  triesKey: 'zovoRector.proTrial',
  slot: '#protools',
  tools: [
    { id: 'auditRector', title: 'Audit Rector refactoring report', command: 'zovoRector.auditRector' },
    { id: 'diffRector', title: 'Compare two Rector reports', command: 'zovoRector.diffRector' },
    { id: 'exportRectorInventory', title: 'Export Rector change inventory', command: 'zovoRector.exportRectorInventory' },
  ],
};
