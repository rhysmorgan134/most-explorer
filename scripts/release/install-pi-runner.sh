#!/usr/bin/env bash
# Register a separate service; never reconfigure the existing JLR-HU runner.
# Supply the short-lived repository registration token on stdin, not in a file.
set -euo pipefail
set +x
umask 077
[[ "$(uname -m)" == aarch64 ]] || { echo 'A 64-bit ARM Linux host is required'; exit 1; }
[[ "$(id -u)" != 0 ]] || { echo 'Run as the normal build user, not root'; exit 1; }
runner_dir="${HOME}/actions-runner-most-explorer"
mkdir -p "${runner_dir}"
cd "${runner_dir}"
if [[ -f .runner ]]; then
  python3 - <<'PY'
import json
from pathlib import Path
runner=json.loads(Path('.runner').read_text(encoding='utf-8-sig'))
if runner.get('gitHubUrl','').rstrip('/').lower()!='https://github.com/rhysmorgan134/most-explorer':
    raise SystemExit('Existing runner belongs to another repository; refusing to modify it')
print('Existing MOST Explorer runner configuration retained')
PY
else
  IFS= read -r registration_token
  [[ -n "${registration_token}" ]] || { echo 'Missing short-lived registration token on stdin'; exit 1; }
  trap 'unset registration_token' EXIT
  python3 - <<'PY'
import hashlib,json,tarfile,urllib.request
from pathlib import Path
request=urllib.request.Request('https://api.github.com/repos/actions/runner/releases/latest',headers={'User-Agent':'MOST-Explorer-runner-setup'})
with urllib.request.urlopen(request,timeout=45) as response: release=json.load(response)
asset=next(a for a in release['assets'] if a['name'].startswith('actions-runner-linux-arm64-') and a['name'].endswith('.tar.gz'))
digest=asset.get('digest','')
if not digest.startswith('sha256:') or len(digest)!=71: raise SystemExit('Official runner SHA-256 unavailable; refusing unchecked installation')
archive=Path('runner-download.tar.gz')
hash=hashlib.sha256()
with urllib.request.urlopen(asset['browser_download_url'],timeout=90) as response, archive.open('wb') as output:
    while chunk:=response.read(1024*1024): hash.update(chunk); output.write(chunk)
if 'sha256:'+hash.hexdigest()!=digest:
    archive.unlink(missing_ok=True); raise SystemExit('Runner SHA-256 mismatch')
print('Verified official GitHub runner',release['tag_name'],flush=True)
# The archive is from the verified official release. Reject path escapes before extraction.
with tarfile.open(archive) as bundle:
    root=Path.cwd().resolve()
    for entry in bundle.getmembers():
        target=(root/entry.name).resolve()
        if not target.is_relative_to(root): raise SystemExit('Unsafe archive path')
        if (entry.issym() or entry.islnk()) and not (target.parent/entry.linkname).resolve().is_relative_to(root): raise SystemExit('Unsafe archive link')
    bundle.extractall(root)
archive.unlink()
PY
  ./config.sh --unattended --url https://github.com/rhysmorgan134/most-explorer \
    --token "${registration_token}" --name most-explorer-pi-builder \
    --labels most-explorer-builder --work _work
  unset registration_token
fi
if [[ ! -f .service ]]; then sudo -n ./svc.sh install "$(id -un)"; fi
sudo -n ./svc.sh start
sudo -n ./svc.sh status
