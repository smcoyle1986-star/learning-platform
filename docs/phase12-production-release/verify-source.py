#!/usr/bin/env python3
"""Verify the approved release source, without writing to any service."""
import hashlib
import json
from pathlib import Path

base = Path('/Users/Sean/.codex/worktrees/classendo-production-candidate/learning-platform')
manifest = base / 'docs/phase12-production-release/source-manifest.json'
expected_manifest = '422103cf6d04ec1be5f0ee3eb5991bc68ed74c98572155afae6c4b7732a48fb1'
if hashlib.sha256(manifest.read_bytes()).hexdigest() != expected_manifest:
    raise SystemExit('Source manifest hash mismatch; stopping.')
entries = json.loads(manifest.read_text())['files']
for entry in entries:
    path = base / entry['file']
    digest = hashlib.sha1()
    try:
        with path.open('rb') as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b''):
                digest.update(block)
        if digest.hexdigest() != entry['sha'] or path.stat().st_size != entry['size']:
            raise ValueError('content mismatch')
    except (OSError, ValueError):
        raise SystemExit(f'Release source changed or missing: {entry["file"]}')
print(f'All {len(entries)} release files match the recorded manifest.')
