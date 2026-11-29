# Rector Report Viewer

Inspect PHP Rector JSON dry-run reports locally with zero network calls. Works 100% offline in Cursor, Windsurf, VSCodium, Trae, and VS Code.

Running Rector in JSON output mode across a PHP, Laravel, or Symfony repository writes a dense payload of escaped unified diffs, applied Rector classes, and processing errors. Reading raw JSON slows down upgrade reviews. This viewer parses Rector JSON in pure JavaScript and ranks PHP version upgrades, high-churn files, and processing errors right in your editor. Your PHP paths and diffs never leave your machine.

![Rector Report Viewer showing applied Rector rules, diff churn, PHP upgrade hotspots, rule families, and audit findings](https://github.com/theluckystrike/zovo-rector-report-viewer/raw/HEAD/images/screenshot.png)

## What it opens

- Rector JSON reports saved as `rector.json`, `rector-report.json`, or `*.rector.json`.
- Any Rector `.json` output via right-click Open in Rector Report Viewer.

## The free part

- Summary bar shows total changed PHP files, critical upgrade or error items, high-impact refactors, total applied Rector rules, added and removed lines, and unique rule families.
- Files table ranks every changed PHP file and processing error with severity badges (`CRIT`, `HIGH`, `WARN`, `INFO`), rule count, line churn, primary rule family, and file path.
- Hotspots view isolates critical errors, PHP version upgrade rules, and high-churn files so risky edits sit at the top.
- Rule Families view groups changes by Rector namespace (Php83, Php82, Php81, TypeDeclaration, DeadCode, CodeQuality) with file counts and line churn.
- Findings view flags processing errors, breaking PHP upgrade rules, high-churn refactors, multi-rule hotspots, and type declaration changes.

## The Pro tools, with 1 free try

Pro adds audit, diff, and export actions inside the viewer toolbar and Command Palette. Generate a Markdown refactoring audit for one report or a whole folder, compare two Rector dry-run builds in Markdown to spot new rule impacts and resolved files, or export Markdown and CSV change inventories locally. Your first try of each Pro tool is free. One Zovo Pro key covers all 400+ offline extensions, $19 Personal or $59 Team of 5 (11.80 per seat) with a PDF receipt for company expense budgets (`https://license.zovo.one/buy`).

Open VSX / PayPal & Cards (29 USD one-time via GitHub Sponsors): https://github.com/sponsors/theluckystrike?frequency=one-time&amount=29

## Why not open rector.json as raw text

A Rector JSON file escapes every newline and quote inside unified diff strings and buries processing errors at the end of the file. Opening it here puts high-risk PHP upgrade diffs, rule families, and failing files in front of you right away.

## More tools by Zovo

See full docs and install options at [vscode.zovo.one/extensions/zovo-rector-report-viewer/](https://vscode.zovo.one/extensions/zovo-rector-report-viewer/), browse Open VSX builds at [vscode.zovo.one/open-vsx/](https://vscode.zovo.one/open-vsx/), check team licensing at [vscode.zovo.one/enterprise/](https://vscode.zovo.one/enterprise/), or view [Zovo Pro](https://vscode.zovo.one/pro/).

## Related Offline Zovo Tools

- [Composer Audit Viewer](https://open-vsx.org/extension/zovo/zovo-composer-audit-viewer)
- [Composer Dependency Tree Viewer](https://open-vsx.org/extension/zovo/zovo-composer-deptree-viewer)
- [Laravel Composer Viewer](https://open-vsx.org/extension/zovo/zovo-laravel-composer-viewer)
