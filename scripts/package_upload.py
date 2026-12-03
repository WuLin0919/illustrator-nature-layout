"""Build an upload ZIP using a strict public-file allowlist (standard library only)."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
FILES = [
    '.gitignore', '.gitattributes', 'README.md', 'LICENSE', 'SKILL.md',
    'agents/openai.yaml',
    'scripts/Invoke-IllustratorLayout.ps1', 'scripts/assemble.jsx', 'scripts/package_upload.py',
    'references/automation.md', 'references/nature-rules.md', 'references/layout-workflow.md',
    'examples/panel-a.svg', 'examples/panel-b.svg', 'examples/layout-a4.json',
    'tests/Test-LayoutValidation.ps1',
]


def main():
    manifest = []
    for relative in FILES:
        source = ROOT / relative
        if source.is_symlink() or not source.is_file():
            raise RuntimeError(f'Missing file or unexpected symlink: {relative}')
        data = source.read_bytes()
        manifest.append({'file': relative, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
    output = ROOT / 'dist'
    output.mkdir(exist_ok=True)
    archive = output / 'illustrator-nature-layout-upload.zip'
    with ZipFile(archive, 'w', ZIP_DEFLATED) as bundle:
        for item in manifest:
            bundle.write(ROOT / item['file'], item['file'])
    with ZipFile(archive) as bundle:
        assert set(bundle.namelist()) == set(FILES)
        assert bundle.testzip() is None
    (output / 'upload-manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    print(f'Packaged {len(manifest)} public files: {archive.name} ({archive.stat().st_size} bytes)')


if __name__ == '__main__':
    main()
