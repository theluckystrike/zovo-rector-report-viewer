'use strict';
// Zovo Pro config for Rector Report Viewer.
module.exports = {
  "gumroad_pro": "",
  "gumroad_pro_url": "",
  "gumroad_team": "",
  "pro_extensions": 22,
  "card_buy_url": "https://license.zovo.one/buy/zovo-pro",
  "listing": "rector",
  "pro_info": {
    "triesKey": "zovoRector.proTrial",
    "tools": [
      {
        "id": "auditRector",
        "title": "Audit Rector refactoring report",
        "line": "Generates a Markdown refactoring audit covering processing errors, PHP upgrade rules, high-churn files, and rule families for one report or a folder."
      },
      {
        "id": "diffRector",
        "title": "Compare two Rector reports",
        "line": "Compares two Rector JSON reports in Markdown to isolate new file diffs, resolved files, and rule count changes."
      },
      {
        "id": "exportRectorInventory",
        "title": "Export Rector change inventory",
        "line": "Writes Markdown and CSV inventories of changed PHP files, applied Rector rules, line churn, and processing errors locally."
      }
    ]
  }
};
