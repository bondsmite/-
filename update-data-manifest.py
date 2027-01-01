"""Run after changing/adding game assets and before uploading (Python 3)."""
from pathlib import Path
import base64,hashlib,json
root=Path(__file__).resolve().parent
files=[]
code_files={}
code_suffixes={".html",".js",".css",".json",".webmanifest",".svg"}
for path in sorted(root.rglob('*')):
    rel=path.relative_to(root).as_posix()
    if not path.is_file() or not (rel in ['index.html','online-mode.html','online-mode-4.html','manifest.webmanifest'] or rel.startswith(('effects1/','effects2/','effects3/','effects4/','pwa/'))):continue
    if path.suffix.lower() not in ['.html','.js','.css','.json','.webmanifest','.png','.jpg','.jpeg','.webp','.gif','.svg','.ico','.mp3','.mp4','.m4a','.wav','.ogg','.webm','.woff','.woff2','.ttf']:continue
    data=path.read_bytes();files.append(dict(path=rel,size=len(data),sha256=hashlib.sha256(data).hexdigest()))
    if path.suffix.lower() in code_suffixes:code_files[rel]=base64.b64encode(data).decode('ascii')
revision=hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()
# One revision-named backup contains the exact bytes of every textual asset.
# It is deliberately not part of the ordinary asset list (no recursive hash).
bundle_dir=root/'data-release'
bundle_dir.mkdir(exist_ok=True)
bundle_rel=f'data-release/code-{revision}.json'
bundle=json.dumps(dict(schema=1,revision=revision,files=code_files),separators=(',',':'),ensure_ascii=True).encode('utf-8')
(root/bundle_rel).write_bytes(bundle)
manifest=dict(schema=1,revision=revision,files=files,codeBundle=dict(path=bundle_rel,size=len(bundle),sha256=hashlib.sha256(bundle).hexdigest()))
(root/'data-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Verified code backup: {len(code_files)} files, {len(bundle)} bytes')
print(f'{len(files)} files, {sum(f["size"] for f in files)/1048576:.1f} MB, revision {revision[:12]}')
