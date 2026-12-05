"""Generate a public-repository catalogue from a newline-delimited seed file."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parent.parent

def fetch(url):
    process = subprocess.run(
        ['curl', '-fsSL', '--max-time', '12', url],
        capture_output=True, text=True, encoding='utf-8', errors='replace',
    )
    return process.stdout if process.returncode == 0 else ''

FOCUS = {
    'Code editing and productivity': ('Formatting, navigation, comments, editing and workflow aids', 'Implement local text tools and delegate formatting and language actions to VS Code providers.'),
    'Git and version control': ('Git history, repository tools and hosting integrations', 'Build local read-only Git inspection and delegate existing SCM actions.'),
    'Web development': ('Browser preview, snippets and framework tooling', 'Implement an isolated static preview; recommend language or framework plugins where applicable.'),
    'API and databases': ('API requests and database inspection', 'Implement explicit HTTP requests; review driver licensing and read-only isolation before adopting database adapters.'),
    'Language support': ('Language intelligence, formatting or language-specific tooling', 'Recommend existing language providers and use native VS Code language commands.'),
    'Testing and debugging': ('Test discovery, coverage and debugger tooling', 'Delegate Test Explorer and Run and Debug; maintain specialized adapters as optional.'),
    'Documentation and diagrams': ('Markdown, diagrams, authoring and documentation', 'Implement Markdown helpers; recommend specialized renderers when needed.'),
    'Cloud and infrastructure': ('Infrastructure, cloud and configuration tooling', 'Discover local configuration; use optional connectors for services.'),
    'AI development': ('Prompt and model tooling', 'Implement offline prompt templates. Review permissions and privacy before optional model support.'),
    'Security and privacy': ('Defensive source inspection and privacy', 'Keep preview redaction local; expose installed standalone security tools without source copying.'),
    'Creative and miscellaneous': ('Editors, visuals or project-specific workflows', 'Recommend relevant integrations; keep optional features out of activation.'),
}
EXTRAS = {
    'Code editing and productivity': ['microsoft/vscode', 'streetsidesoftware/vscode-spell-checker', 'alefragnani/vscode-numbered-bookmarks'],
    'Git and version control': ['github/vscode-pull-request-github'],
    'Web development': ['microsoft/vscode-livepreview', 'cweijan/vscode-office'],
    'API and databases': ['rangav/vscode-thunder-client'],
    'Language support': ['rust-lang/rust-analyzer', 'microsoft/vscode-python', 'redhat-developer/vscode-yaml'],
    'Documentation and diagrams': ['yzhang-gh/vscode-markdown'],
    'Cloud and infrastructure': ['microsoft/vscode-kubernetes-tools', 'microsoft/vscode-containers'],
    'Creative and miscellaneous': ['ritwickdey/vscode-live-sass-compiler'],
}
DOCS = {
    'prettier/prettier-vscode': ('esbenp.prettier-vscode', 'Prettier formatter', 'Workspace configuration may load plugins; use VS Code providers.'),
    'microsoft/vscode-eslint': ('dbaeumer.vscode-eslint', 'ESLint diagnostics and fixes', 'Workspace ESLint and plugins may execute project code.'),
    'usernamehw/vscode-error-lens': ('usernamehw.errorlens', 'Inline diagnostics', 'Diagnostic text can contain source fragments.'),
    'Huachao/vscode-restclient': ('humao.rest-client', 'Send requests from HTTP files', 'Review destinations and credential substitution.'),
    'mtxr/vscode-sqltools': ('mtxr.sqltools', 'Database explorer', 'Requires the appropriate database driver and connection details.'),
    'ritwickdey/vscode-live-server': ('ritwickdey.LiveServer', 'Local development server', 'Limit file exposure and listening interfaces.'),
    'microsoft/vscode-livepreview': ('ms-vscode.live-server', 'Local HTML and web preview', 'Review server exposure and active content.'),
    'github/vscode-github-actions': ('GitHub.vscode-github-actions', 'Manage GitHub Actions', 'Remote data requires sign-in and user-approved scopes.'),
    'DavidAnson/vscode-markdownlint': ('DavidAnson.vscode-markdownlint', 'Lint Markdown', 'Review workspace rule configuration.'),
    'microsoft/vscode-jupyter': ('ms-toolsai.jupyter', 'Jupyter notebooks', 'Requires a compatible kernel for execution.'),
    'txvish22/invisiscan': ('txvish.invisiscan', 'Local secret detection and redaction', 'Keep findings masked and avoid clipboard shortcut conflicts.'),
}

MARKETPLACE = {
    'tailwindlabs/tailwindcss-intellisense': (
        'bradlc.vscode-tailwindcss', 'Tailwind CSS IntelliSense', 'Tailwind class completions and diagnostics',
    ),
    'sveltejs/language-tools': (
        'svelte.svelte-vscode', 'Svelte for VS Code', 'Svelte language intelligence',
    ),
    'rust-lang/rust-analyzer': (
        'rust-lang.rust-analyzer', 'rust-analyzer', 'Rust language service and Cargo integration',
    ),
    'golang/vscode-go': (
        'golang.go', 'Go', 'Go language tools, debugging and tests',
    ),
    'github/vscode-github-actions': (
        'github.vscode-github-actions', 'GitHub Actions', 'Workflow authoring, validation and GitHub Actions status',
    ),
    'microsoft/playwright-vscode': (
        'ms-playwright.playwright', 'Playwright Test for VS Code', 'Run and debug Playwright tests',
    ),
    'vuejs/language-tools': (
        'vue.volar', 'Vue (Official)', 'Vue language intelligence and TypeScript support',
    ),
    'withastro/language-tools': (
        'astro-build.astro-vscode', 'Astro', 'Astro language support and formatting',
    ),
    'PowerShell/vscode-powershell': (
        'ms-vscode.powershell', 'PowerShell', 'PowerShell editing, formatting and debugging',
    ),
    'microsoft/vscode-cpptools': (
        'ms-vscode.cpptools', 'C/C++', 'C and C++ language tools and debugging',
    ),
    'Dart-Code/Dart-Code': (
        'Dart-Code.dart-code', 'Dart', 'Dart IntelliSense, package and debugging tools',
    ),
    'hashicorp/vscode-hcl': (
        'hashicorp.hcl', 'HashiCorp HCL', 'HCL editing and syntax support',
    ),
    'tamasfe/taplo': (
        'tamasfe.even-better-toml', 'Even Better TOML', 'TOML formatting, validation and schema support',
    ),
    'microsoft/vscode-containers': (
        'ms-azuretools.vscode-containers', 'Container Tools', 'Manage containers and author Dockerfiles and Compose files',
    ),
}

def inspect(item):
    category, repo = item
    page = fetch('https://github.com/' + repo)
    manifest = fetch('https://raw.githubusercontent.com/' + repo + '/HEAD/package.json')
    try:
        package = json.loads(manifest)
    except ValueError:
        package = {}
    if not isinstance(package, dict):
        package = {}
    item_id = '.'.join((package['publisher'], package['name'])) if all(isinstance(package.get(k), str) for k in ['publisher', 'name']) else None
    item_meta = DOCS.get(repo, (None, None, None))
    listed = MARKETPLACE.get(repo)
    if item_id and not re.fullmatch(r'[a-z0-9_-]+\.[a-z0-9_-]+', item_id, re.IGNORECASE):
        item_id = None
    license_info = package.get('license')
    license_link = re.search(r'"licenseInfo":\{"name":"([^"]+)"', page)
    oid = re.search(r'"currentOid":"([0-9a-f]{40})"', page)
    tip_page = fetch('https://github.com/' + repo + '/commit/' + oid[1]) if oid else ''
    tip_date = re.search(r'"committedDate":"([^"]+)"', tip_page)
    pushed = re.search(r'"pushedAt":"([^"]+)"', page)
    description = re.search(r'<meta name="description" content="([^"]+)"', page)
    import html
    feature, feasibility = FOCUS[category]
    return {
        'name': listed[1] if listed else package.get('displayName') or repo.split('/')[-1],
        'repository': 'https://github.com/' + repo,
        'category': category,
        'marketplaceId': listed[0] if listed else item_id or item_meta[0],
        'functionality': listed[2] if listed else item_meta[1] or package.get('description') or (html.unescape(description.group(1)).split(' - ')[0] if description else feature),
        'declaredLicense': license_info or (license_link.group(1) if license_link else None),
        'dependencyLicenses': 'No upstream dependencies reused. Full transitive audit pending any adoption.',
        'latestMaintenanceActivity': tip_date[1] if tip_date else pushed[1] if pushed else None,
        'defaultBranchHead': oid[1] if oid else None,
        'editorCompatibility': package.get('engines', {}).get('vscode') if isinstance(package.get('engines'), dict) else None,
        'platformCompatibility': package.get('os') or None,
        'externalRequirementsAndSecurity': item_meta[2] or 'Review platform, runtime, data access and execution requirements before enabling.',
        'integration': feasibility,
        'evidence': 'Repository and root manifest' if page and package else 'Root manifest' if package else 'Repository page' if page else 'Marketplace listing' if listed else 'Seed only',
    }

def main():
    entries = {}
    category = ''
    for line in (ROOT / 'docs/research-seeds.txt').read_text().splitlines():
        if line.startswith('# '):
            category = line[2:]
        elif line:
            entries.setdefault(line.casefold(), (category, line))
    for category, repos in EXTRAS.items():
        for repo in repos:
            entries.setdefault(repo.casefold(), (category, repo))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--incremental', action='store_true', help='Only fetch newly added repositories.')
    args = parser.parse_args()
    output = ROOT / 'docs/research-catalogue.json'
    existing = {
        record['repository'].casefold(): record
        for record in json.loads(output.read_text())
    } if args.incremental and output.exists() else {}
    with ThreadPoolExecutor(max_workers=10) as pool:
        records = list(pool.map(
            lambda row: existing.get(('https://github.com/' + row[1]).casefold()) or inspect(row),
            entries.values(),
        ))
    output.write_text(json.dumps(records, indent=2, ensure_ascii=False) + '\n')
    from collections import Counter
    print(Counter(record['evidence'] for record in records))

if __name__ == '__main__':
    main()
