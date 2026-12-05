# Publication

The repository and GitHub Pages site are separate from Visual Studio Marketplace publishing. The preview VSIX can also be installed directly.

Marketplace publishing uses the existing `txvish` publisher with a new trusted publishing registration for owner `txvish22`, repository `devsill` and workflow `publish-vscode-extension.yml`. The workflow uses GitHub OIDC and the VSCE flag used in the [InvisiScan workflow](https://github.com/txvish22/invisiscan/blob/main/.github/workflows/publish-vscode-extension.yml). The workflow is manual and requires the explicit input `publish-devsill`. Register the new repository before dispatching it after the owner approves first publication.

Before cutover, verify the CI artifact on the intended OS, check the exact package contents, reconcile feature claims with the matrix, review the screenshots, and confirm the marketplace identity is still available. Before a future version, update the manifest and lockfile together and add release notes.

The portfolio is a separate follow-up after the owner approves the design.

## Project website

[GitHub Pages](https://txvish22.github.io/devsill/) serves the root of the `gh-pages` branch. Edit the canonical website sources in `main:website/`, then copy the updated static files to the `gh-pages` branch, remove obsolete site files, keep `.nojekyll`, and commit and push normally. GitHub’s Pages branch workflow publishes the update. The optional Actions deployment workflow is manual and requires switching Pages settings to GitHub Actions first.
