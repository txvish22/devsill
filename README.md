# Devsill

Devsill puts everyday developer tools in one searchable VS Code sidebar. Install the extension, open the Devsill Activity Bar icon, or run **Devsill: Search tools** from the Command Palette. Pin frequent actions and return to recently opened ones.

## Install Devsill

1. In VS Code 1.100 or later, install [Devsill from the Marketplace](https://marketplace.visualstudio.com/items?itemName=txvish.devsill) (extension ID `txvish.devsill`).
2. Open **Devsill** in the Activity Bar or run **Devsill: Search tools** from the Command Palette.
3. Search for **JSON**, **UUID**, **Git history**, or **HTTP client**.

Try the [interactive project website](https://txvish22.github.io/devsill/). For a local preview, open `website/index.html` in a browser or serve the `website` directory using a static server.

Core utilities run offline with VS Code’s included extension host. **Devsill: Format document** bundles Ruff for Python and Prettier for JavaScript, TypeScript, JSX, TSX, JSON, JSONC, HTML, Vue, CSS, SCSS, Less, Markdown, YAML, and GraphQL. These use bundled formatter settings and need no companion extension or project dependency. Python formatting uses Ruff defaults.

Git inspection and running files or npm scripts are optional and use locally installed tools. Import organization and symbol navigation use the language providers available in VS Code. SQLite inspection uses the SQLite module shipped by compatible VS Code desktop builds.

## What's included

| Area | Tools |
| --- | --- |
| Data | JSON formatting, validation and paths, dependency lists for package.json, CSV conversion, YAML/TOML/XML utilities, regex and replacement preview, text diff, hashes, Base64, timestamps, UUIDs, random passwords, colors, JWT inspection, and more |
| Editor | Selection and line transformations, workspace task comments, diagnostics, bookmarks, formatting and import actions |
| API | Explicit HTTP requests, bounded text and JSON responses, cancellation, named endpoint shortcuts, HTTPS Bearer tokens via SecretStorage |
| SQLite | Read-only local table listing, column metadata and paginated rows |
| Git and Run | Read-only Git inspection, native Source Control, and explicitly confirmed file or npm script execution in trusted workspaces |
| Workspace | File overview, file comparison, checksums, CI configuration discovery |
| Web and docs | Sandboxed static HTML structure preview, starter files, Markdown TOC and native Markdown preview |
| Security and AI | Local redaction preview, an optional InvisiScan command launcher, and offline prompt templates with optional local masking |
| Discovery | Search the curated extension catalogue, see installed extensions, and review recommendations based on workspace files |
| Testing | Shortcuts to VS Code’s Test Explorer and Run and Debug |

Use **Devsill: Find extensions for this workspace** for optional recommendations. The catalogue also shows upstream repositories and declared licenses. Use **Devsill: Show upstream extension credits** to read the credits in the editor.

Use **Devsill: Launch optional extension features** to access ten companion actions, including the Git Graph viewer, Rainbow CSV linting, Draw.io diagrams, and the Microsoft Hex Editor. Each action uses its corresponding extension and requires a trusted workspace.

Use **Devsill: Browse newly added GitHub extensions** to explore the additions to this release. Search by name, publisher, feature or category, then choose **Find in VS Code Extensions** to review and install a companion. Each addition has a source link and publisher credit.

The static HTML preview renders structure using browser default styles. The SQLite panel uses generated read-only queries and opens JSON output in the editor. Redaction is pattern-based. Review results before sharing.

Source and documentation are available at the [GitHub repository](https://github.com/txvish22/devsill). See the [feature matrix](https://github.com/txvish22/devsill/blob/main/docs/features.md) for scope and caveats.

## Development

Use Node.js 22 or later. Run `npm ci`, `npm test` and `npm run package`. `npm run test:host` runs a desktop VS Code smoke suite with a fresh test profile. A display or virtual display is required on Linux. See [contributing](https://github.com/txvish22/devsill/blob/main/CONTRIBUTING.md).

MIT License. Bundled libraries retain their own terms.
