---
title: Rowan 0.1.0
description: 'The first public release of Rowan, a fast, quiet PostgreSQL client for Windows 10 and 11.'
date: 2026-12-17
tags: ['Windows', 'PostgreSQL']
---

The first public release of Rowan, a fast, quiet PostgreSQL client for Windows 10 and 11. Rowan is free and open source under the MIT or Apache 2.0 license.

## Added

- **Connections:** Saved connections with groups, tags and status colors; SSL with every libpq mode and certificate files; SSH tunnels with host-key verification; passwords in Windows Credential Manager; import from a `postgresql://` URL; export and import of connection files.
- **Workspace:** Tabs, split panes and multiple windows; one workspace per database with a database stack; a left sidebar for items, saved queries and history; a right sidebar for row detail; a console that logs every statement Rowan sends.
- **Data grid:** Smooth paging through tables with millions of rows; multi-column sort; a full filter bar, quick filters and a column filter; pinned columns; foreign-key navigation; Quick Look for JSON, XML, long text and binary values; copy as CSV, JSON, Markdown or SQL.
- **Editing:** Inline cell edits, row inserts, duplicates and deletes, all staged in a change set and committed together in one transaction with parameterized statements; undo and redo; a preview of the exact SQL before it runs.
- **Structure:** Edit columns, keys, indexes, triggers, views, materialized views, functions and schemas; every change is staged and committed like data edits.
- **SQL editor:** Context-aware autocomplete (tables, columns, aliases, CTEs, foreign-key joins, snippets); run the current statement or the whole script; streaming results with Load more; multiple result tabs; query parameters; beautify and uglify; multiple carets; find and replace; Vim key bindings; saved queries in folders and `.sql` files.
- **Safety:** Safe Mode levels per connection; read-only connections; confirmation for UPDATE and DELETE without WHERE; a default statement timeout; an optional passcode lock.
- **Tools:** Process list, user management, search across a database, ER diagram, backup and restore through bundled `pg_dump` and `pg_restore`, CSV, JSON and SQL dump import, export to CSV, JSON, SQL and Excel, background jobs, and a Metrics Board.
- **Look and feel:** A single unified title bar, light and dark themes that follow Windows, accent colors, two densities, a translucent Mica sidebar on Windows 11, and a full keyboard-first keymap that can be rebound.

## Install

1. Download `Rowan-0.1.0-windows-x86_64.zip` below.
2. Unzip it into any folder you like. Rowan doesn't need an installer.
3. Open the folder and run `rowan.exe`.

The first time you run it, Windows may show **Windows protected your PC**, because Rowan isn't signed. Choose **More info**, then **Run anyway**. Windows remembers your choice for that copy of Rowan.

## Downloads

- Windows (64-bit Windows 10 or 11): [Rowan-0.1.0-windows-x86_64.zip](https://github.com/jeffreyfrederick/rowan/releases/download/v0.1.0/Rowan-0.1.0-windows-x86_64.zip) ([SHA-256](https://github.com/jeffreyfrederick/rowan/releases/download/v0.1.0/Rowan-0.1.0-windows-x86_64.zip.sha256))
