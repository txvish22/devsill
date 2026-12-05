"""Check the installable package's manifest and all required runtime assets."""
import json
import sys
from pathlib import Path
from zipfile import ZipFile

package = json.loads(Path('package.json').read_text(encoding='utf-8'))
artifact = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(f"{package['name']}-{package['version']}.vsix")
with ZipFile(artifact) as bundle:
    assert bundle.testzip() is None, 'Invalid ZIP checksum'
    manifest = json.loads(bundle.read('extension/package.json'))
    assert manifest['publisher'] == package['publisher']
    assert manifest['name'] == package['name']
    assert manifest['version'] == package['version']
    assert not manifest.get('extensionPack') and not manifest.get('extensionDependencies')
    required = ['extension.vsixmanifest', 'extension/dist/worker.js', 'extension/dist/extension.js',
                'extension/THIRD_PARTY_NOTICES.md', 'extension/docs/sbom.json', 'extension/dist/ruff_wasm_bg.wasm',
                'extension/media/view.css', 'extension/media/view.js', 'extension/media/extensions.json',
                'extension/media/devsill-icon.png', 'extension/media/activity.svg']
    assert all(asset in bundle.namelist() for asset in required), 'VSIX is missing a runtime asset'
    assert all('/node_modules/' not in path for path in bundle.namelist())
    json.loads(bundle.read('extension/docs/sbom.json'))
print(f'{artifact.name}: integrity and required runtime assets verified ({artifact.stat().st_size:,} bytes)')
