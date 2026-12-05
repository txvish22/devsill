# Threat model

Devsill processes text from users and workspaces, files selected in the editor, HTTP responses and extension metadata. Trust boundaries include the workspace, HTML/regex/database inputs, the extension host, local executables, the clipboard, and user-selected HTTP services.

- Executing a file or npm command requires Workspace Trust plus a modal approval showing the executable and working directory. Trust does not sandbox project code. Use a normal VS Code development profile for projects you trust.
- Git uses read-only commands with a bounded child process. It suppresses pagers, text conversion, external diffs, fsmonitor, configured filters and submodule status traversal in the inspection commands. The Source Control command opens VS Code’s own interface.
- Tool webviews use a nonce-based CSP and only extension media paths. Text and HTTP responses are assigned as DOM text. Static HTML is allowlist-sanitized and rendered in a sandboxed frame with a second deny-by-default CSP.
- The HTTP client sends only on explicit actions, blocks automatic redirects and credential-bearing HTTP requests, and returns a capped response. Saved endpoint paths may contain sensitive identifiers and require confirmation. Stored Bearer tokens are origin-matched, HTTPS-only, and opt-in per request. Custom headers and bodies are entered deliberately and may still contain secrets.
- Workspace scans bound file count, skip symbolic links and detect paths that resolve outside the workspace. Paths can still change concurrently on the local machine. File hashing uses a bounded descriptor and checks size and modification time before publishing a result.
- SQLite is read-only, uses allowlisted ordinary tables, quoted names, bound offsets, disabled extension loading, trusted schema off and a worker deadline. SQLite may interact with existing WAL/shared-memory state. Copy a database and its relevant sidecars together for a snapshot that other software may be writing.
- Data and regex execution use separate workers, explicit operation limits and timeouts. A worker isolates responsiveness, while JavaScript workers still run under the extension process’s OS permissions.
- Redaction is a best-effort pattern matcher. JWT inspection displays decoded fields with an unverified-signature notice. An untitled editor or system clipboard can be read or retained by other applications and extensions.
- The extension generates no telemetry. The local Devsill output channel records command IDs and timings. Script stdout/stderr exists in its own output channel and can contain whatever the user’s script writes.

The controls and tests here are a self-review. A third-party security audit and extended cross-platform interactive testing remain pending.
