# Extension research

The JSON catalogue aggregates the supplied seed list and additional entries. For each reachable repository, the generator checks the public repository page, the root package manifest, and the date of the default branch tip where accessible. Manifest IDs and declared licenses are evidence with a source, and are not confirmations that every Marketplace listing exists, every platform is supported, or every upstream dependency can be redistributed. Repository moves, monorepos and support-only repositories can leave fields empty. Unavailable rows are marked as such. The runtime catalogue drops seed-only entries and deduplicates listing IDs.

| Index | Purpose |
| --- | --- |
| [GitHub extension topic](https://github.com/topics/vscode-extension), [plural topic](https://github.com/topics/vscode-extensions), [VS Code topic](https://github.com/topics/visual-studio-code) | Topic-based discovery |
| [Awesome VS Code](https://github.com/viatsko/awesome-vscode), [Awesome Visual Studio Code Extensions](https://github.com/hl2guide/Awesome-Visual-Studio-Code-Extensions) | Feature categories and examples |
| [Marketplace data project](https://github.com/sujeito-operator/vscode-marketplace-data), [Visual Studio Marketplace](https://marketplace.visualstudio.com/vscode), [Open VSX](https://open-vsx.org/) | Registry context and extension identities |
| [VS Code Extension API](https://code.visualstudio.com/api) | Implementation contract and platform boundaries |

Design decisions include using native VS Code providers for formatting and refactors, independently building the offline workbench and HTTP client, and keeping specialist language tools optional. The only runtime bridge to InvisiScan calls command IDs declared in its published extension manifest. No upstream extension code or dependencies are bundled.

Read [research-catalogue.json](research-catalogue.json) for individual records and [research-seeds.txt](research-seeds.txt) for the supplied seed roster. Run `python3 scripts/research.py` to refresh or add `--incremental` to check new additions. Repositories without sufficient evidence stay in the research file. The extension serves entries with public repository or manifest evidence. Discovery remains a bounded, curated sample of public projects.

## 0.4 catalogue expansion

The [0.4 additions](github-extensions-0.4.json) are an append-only catalogue batch. Entries were sourced from public Open VSX metadata, matched to a public GitHub repository, and checked against the Visual Studio Marketplace listing for the same extension ID. The catalogue uses one entry per new repository and per Marketplace ID for this batch. The release test checks those keys against the previous catalogue and the packaged search index. The declared license comes from the registry metadata. Entries serve as optional, user-selected companion extensions.
