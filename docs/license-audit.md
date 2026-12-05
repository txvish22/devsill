# Bundled license audit

Devsill is MIT-licensed. The table covers code identified in the emitted extension and worker bundles. The npm CycloneDX inventory also covers the production dependency graph, including dependencies that are not emitted by the bundler.

| Packaged code | Version | Declared SPDX license |
| --- | --- | --- |
| @astral-sh/ruff-wasm-nodejs | 0.17.6 | MIT |
| @nodable/entities | 3.1.0 | MIT |
| anynum | 1.0.1 | MIT |
| dayjs | 1.11.23 | MIT |
| dom-serializer | 3.2.0 | MIT |
| domelementtype | 3.0.0 | BSD-2-Clause |
| domhandler | 6.0.1 | BSD-2-Clause |
| domutils | 4.1.2 | BSD-2-Clause |
| entities | 9.0.0 | BSD-2-Clause |
| escape-string-regexp | 4.0.0 | MIT |
| fast-xml-builder | 1.3.2 | MIT |
| fast-xml-parser | 5.12.1 | MIT |
| htmlparser2 | 12.0.0 | MIT |
| entities | 8.1.0 | BSD-2-Clause |
| is-plain-object | 5.1.0 | MIT |
| is-unsafe | 2.0.3 | MIT |
| launder | 1.7.2 | MIT |
| nanoid | 3.3.20 | MIT |
| parse-srcset | 1.0.2 | MIT |
| path-expression-matcher | 1.6.2 | MIT |
| picocolors | 1.1.1 | ISC |
| postcss | 8.5.34 | MIT |
| prettier | 3.10.2 | MIT |
| sanitize-html | 2.18.2 | MIT |
| smol-toml | 1.9.1 | BSD-3-Clause |
| source-map-js | 1.3.0 | BSD-3-Clause |
| strnum | 2.5.1 | MIT |
| xml-naming | 0.3.1 | MIT |
| yaml | 2.9.1 | ISC |

Version and declaration come from the locked installed package. The formatters, parsers and their transitive dependencies are unmodified. Copies of installed license and notice texts are included in the VSIX. Upstream extension repositories are research and optional integrations only. Development-only build and test tools are outside the VSIX.

See [third-party notices](../THIRD_PARTY_NOTICES.md) and [CycloneDX SBOM](sbom.json). Run `npm run build && node scripts/notices.mjs` to refresh the notices, then `npm run sbom --silent > docs/sbom.json` to refresh the production inventory.
