# Verification

Verified locally on Linux with Node.js 24.22.3 and the official VS Code 1.104.3 CLI.

| Check | Result |
| --- | --- |
| TypeScript and JavaScript production build | Passed |
| Node tests | 17 passing, including conversion errors, regex worker, SQLite read-only behavior, HTTP request/response limits, static preview sanitization and sidebar/workbench messaging |
| Shipping dependency audit | `npm audit --omit=dev` reported zero known advisories at build time |
| VSIX | Bundled host, worker, media, notices and CycloneDX inventory verified with the package checker |
| Clean VSIX installation | Official VS Code 1.104.3 CLI installed and listed txvish.devsill@0.1.0 successfully in empty editor and extensions directories |
| Windows, macOS and Linux | All three CI jobs passed type checking, tests, audit, VSIX packaging and asset integrity |
| Live website | GitHub Pages successfully deployed from the site branch. JSON formatting was verified in the deployed browser demo. All five demo operations passed a local DOM smoke test. |
| Desktop extension-host smoke | GitHub’s Linux desktop smoke job passed in separate fresh trusted and Restricted Mode profiles. It checked command registration, toolbar/sidebar availability, generated HTML, static preview, workbench opening and the Restricted Mode Run command path. |

The packaged worker formatted a 128,891-byte JSON input over 12 separate worker launches. It took 53.7 ms median and 80.4 ms at p95, including worker startup, under local Node.js. These measurements do not cover VS Code startup or production use. Reproduce the worker measurement with `npm run build && node scripts/benchmark.cjs`.

HTTP automated cases mock Fetch to validate the request, response, redirect behavior, and token handling. Live service interoperability, full interactive workflow coverage, and independent security review remain pending.

A pair of extension-host samples on the [Linux CI runner](https://github.com/txvish22/devsill/actions/runs/47509269363) measured **3.42 and 3.76 ms** inside the activation function. The full activation requests took **39.84 and 89.78 ms**. Extension-host process RSS changed by **3.38 and 11.33 MiB** respectively. These process-level samples include concurrent editor activity and should not be read as extension-only memory usage.

[Workbench and sidebar screenshot](images/devsill-workbench.png), captured in the Linux VS Code desktop smoke run.
