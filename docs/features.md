# Feature matrix

| Area | Implemented in 0.4.0 | Remaining |
| --- | --- | --- |
| Foundation | Activity Bar sidebar, category and keyword search, favorites, recents, centralized routes, on-demand module loading, local timing logs and bounded workers | Per-tool activation policies, full performance telemetry substitute, broader configuration |
| Offline workbench | JSON format, minify, validation and pointer index; package.json dependency list; YAML and TOML; XML; CSV conversions; URL/Base64/HTML; UUID/password; SHA-256/512; Unicode/hex/binary/base conversion; timestamp; JWT decode; regex match and replace preview; text stats, text compare, line endings, lorem, CSS colors and gradient and Markdown tables | Interactive JSON tree, SQL formatting, richer replace preview and unit conversion |
| Editor | Native formatting, symbol navigation and organize imports; selected/document transforms, file and workspace comment jump, a diagnostic picker, and bookmarks | Inline diagnostics, snippet manager, advanced refactors, complexity analysis, code screenshots |
| Run | Runtime lookup on PATH, confirmed current-file and npm script execution, bounded output and stop | C/C++ build profiles, selected-code execution, saved profiles, test-runner adapters, robust process-group parity |
| Git | Status, history, branches, stashes, tags, contributors and read-only diffs; native Source Control shortcut | Integrated commit graph, branch/snapshot actions, multi-repo selection inside a workspace folder, GitHub data |
| API | Seven methods, raw headers and query-string URL, JSON/text responses, timing, cancel, safe endpoint shortcuts, HTTPS Bearer SecretStorage | Full request collections/history, query builder, cURL, HTTP file import/export, structured GraphQL and WebSocket support, assertions, response comparison |
| Database | Bounded read-only SQLite listing and paged table output, JSON export through the editor | SQL editor, relations, filter/sort UI, PostgreSQL and MySQL |
| Web | Opt-in sandboxed HTML structure preview with live updates and fixed widths, HTML and robots.txt starters, color and gradient tools | Local server, CSS/JS rendering, metadata and accessibility analysis, framework snippets |
| Workspace | Capped local file/extension/size overview, file comparison, CI config discovery, settings, EditorConfig starter | Full ignore semantics including custom gitignore rules, duplicate detection, rename previews, workspace templates and notes |
| Security | Local redaction preview, safe-copy action on preview, file integrity hashes, optional commands from installed InvisiScan | Native workspace findings, configurable rules, dependency advisories and inventory, richer reports |
| Testing/debug | Native Test Explorer and Run and Debug entry points | Framework discovery, results/history, custom coverage and debugger visualization |
| Documentation | README starter, Markdown ATX heading TOC, Markdown preview, table generation | Diagrams, link checks, API docs, changelog generation and PDF |
| DevOps | Discover selected CI, Docker and Terraform files | Cloud connectors, workflow status and dedicated validators |
| AI | Offline prompt variable expansion, optional local masking | Model providers, token estimation, context packaging and template storage |
| Discovery | Offline catalogue, project signals, hide/restore recommendations, installed-extension lookup, direct links, in-editor listings, a release-specific GitHub catalogue, extension ID copy, ten optional command integrations and publisher credits | Live registries, overlap analysis and more first-class extension integrations |
| Creative | Untitled scratchpad and limited focus via native editor behavior | Theme customization, timers, icon preview and session stats |
| Release | Repository, local installation package and deployment/publishing workflows | Marketplace approval and per-repository trusted publishing configuration, cross-platform interactive validation, portfolio changes |

Automated checks cover the parser and worker paths, webview initialization and message handling, extension activation and command registration, a native editor output path and package structure. See [verification](verification.md) for exactly which checks ran. The rows describe available implementation and optional prerequisites.
