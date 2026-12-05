# Architecture

`src/extension.ts` registers VS Code commands from the action catalogue. The sidebar and Command Palette share the same catalogue and centralized routes. Features load on demand. Native editor, testing and source-control operations dispatch documented or built-in workbench commands.

`src/ui/` renders theme-aware webviews. Each webview can post a small, validated set of messages to its associated handler. Output crosses back as text. Worker threads handle bounded parsing, regular expressions and SQLite reads. A three-second deadline and Cancel button terminate the worker.

The host accesses files only through actions that need them. The Run and Git features use argument-based process APIs and gate access on Workspace Trust. The HTTP client uses the VS Code host’s Fetch API. It streams capped response bodies and uses SecretStorage for explicitly saved HTTPS Bearer tokens.

Global state stores favorites, recents and deliberately saved HTTP endpoint paths. Workspace state stores bookmarks and dismissed recommendations. Preview data and entered HTTP headers and bodies are scoped to the panel session. Copying or opening results places them in VS Code’s normal clipboard or editor workflow.

Build entry points live in `scripts/build.mjs`. Compilation creates a bundled extension host entry point and a separate worker. A small runtime catalogue is derived from research metadata at build time. Platform features use optional installed applications where applicable.
