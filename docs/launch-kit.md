# Devsill launch drafts

These drafts describe the 0.1.0 preview. Confirm the live installation and release links before posting.

## DEV Community article

**I built a toolbox so I could do more without leaving VS Code**

Hi, I’m Tavish. I keep doing the same small jobs while coding. I format a JSON response, open a file diff, check a Git commit, then switch tabs to test a regex. I wanted to search for those actions in one place, so I built Devsill.

You can open the sidebar, type what you want to do, and favorite the tools you use a lot. The workbench includes JSON, CSV, regex, hashes and other offline tools. I also added a local SQLite inspector and an HTTP client so you can stay in the editor while you work with real project data. If you use InvisiScan, there’s an optional launcher for a few of its commands.

I built the basic utilities to work right after installation. Some actions still need a local program, like Git or your language runtime. That’s shown where it matters. The SQLite view is read-only, and the HTML preview focuses on page structure.

The project is open source and the preview is available as a VSIX. If you try it, tell me which small task you’d want within reach of the Command Palette.

[GitHub](https://github.com/txvish22/devsill)

## Technical introduction

**How Devsill keeps a VS Code toolkit modular**

Devsill declares its actions in a central registry. The Activity Bar and the Command Palette read the same action catalogue, while the extension host loads each feature when invoked. Tools that benefit from the editor’s existing providers, like formatting and Test Explorer, use VS Code’s commands.

Parsing, regular expressions and SQLite reads have a separate worker and a time limit. Webviews use a restrictive Content Security Policy and send typed payloads to the host, which validates inputs before running them. The HTTP client uses manual redirects and bounded responses. Optional tokens live in SecretStorage and are scoped to the destination’s HTTPS origin.

The installation package contains everything needed for the core utilities. Specialized runtimes remain optional. A public research catalogue records which projects informed design choices and where additional integrations would need separate review.

[Architecture](https://github.com/txvish22/devsill/blob/main/docs/architecture.md)

## GitHub release announcement

**Devsill 0.1.0 preview**

The first preview includes a searchable sidebar, offline workbench, editor transforms, local Git inspection, HTTP client, read-only SQLite views, static HTML preview, workspace tools, and extension discovery. Install the attached VSIX through the Extensions panel and open Devsill in the Activity Bar. See the feature matrix for prerequisites and planned features.

## Reddit announcement

I built Devsill, an open-source VS Code extension for the tiny developer jobs I keep doing in other tabs. You can search for tools like JSON formatting, regex testing, checksums, file comparison, a read-only SQLite inspector, and an HTTP client. I’d like feedback on which actions are worth keeping in a shared toolkit.

[Source and install instructions](https://github.com/txvish22/devsill)

## LinkedIn-style announcement

I built Devsill, an open-source VS Code toolkit that combines search, offline data utilities, editor actions and local development tools in one extension. Working on it gave me hands-on practice shipping an installable VSIX, designing for Workspace Trust, and testing with a fresh VS Code profile. The preview and feature matrix are available on GitHub.

[Devsill](https://github.com/txvish22/devsill)

## Short descriptions

- Devsill puts JSON, regex, Git, HTTP, SQLite and everyday developer tools into one searchable VS Code sidebar.
- I made a VS Code extension that lets me do the small dev tasks I’d normally switch tabs for.

An ordinary extension pack installs a list of separate extensions. Devsill bundles its own workbench and shares one action registry, sidebar, and favorites list, with optional access to specialized providers.

## Demo sequence

Search “format JSON” in the sidebar, open the workbench, format a synthetic response, favorite the tool, then open the file overview and show Git history for a sample repo. For a second clip, query a local sample API and inspect a synthetic SQLite fixture. Capture only sample content and use the native editor zoom setting for legibility.
