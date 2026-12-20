"""Restore the two 1.0 downloads using Python 3 and the shared repository assets."""
from pathlib import Path
import base64
import hashlib
import json
import re
import stat
import tempfile
import zipfile
import zlib

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OLD = HERE / '1.0'
DEST = ROOT / 'dist' / 'release'
MANIFEST = json.loads((HERE / 'manifest.json').read_text(encoding='utf-8'))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def original_engine():
    """Restore 1.0's packaged engine without running codesign or any binaries."""
    source = (ROOT / 'engine/pikafish').read_bytes()
    if digest(source) != '3a11f9034ef723bb4068e4cf88a79a12d99507474ba118fa916ec2cecd4f4abe':
        raise ValueError('Expected the official unmodified Pikafish 2026-09-06 macOS binary')
    data = zlib.decompress((OLD / 'pikafish.delta.z').read_bytes())
    # Two runs of identical bytes shared with the upstream file. All remaining
    # bytes are recorded verbatim in the order they appeared in the release.
    out, cursor = bytearray(), 0
    for output_offset, source_offset, count in (
        (20480, 8192, 5597408), (5689344, 5623808, 671024)
    ):
        stop = cursor + output_offset - len(out)
        out.extend(data[cursor:stop])
        out.extend(source[source_offset:source_offset + count])
        cursor = stop
    out.extend(data[cursor:])
    return bytes(out)


def web_file(name):
    base = OLD if name in {'app.js', 'score.js', 'style.css', 'index.html'} else ROOT
    return (base / 'web' / name).read_bytes()


def single_html():
    def b64(value):
        return base64.b64encode(value).decode('ascii')

    html = web_file('index.html').decode()
    css = web_file('style.css').decode()
    for name in ('river', 'rivals'):
        image = 'data:image/png;base64,' + b64(web_file(name + '.png'))
        css = css.replace(f'url({name}.png)', f'var(--{name}-bg)')
        css = f':root{{--{name}-bg:url({image})}}\n' + css
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
    scripts, hashes = [], []
    for name in re.findall(r'<script defer src="([a-z]+\.js)"></script>', html):
        js = web_file(name)
        hashes.append("'sha256-" + b64(hashlib.sha256(js).digest()) + "'")
        scripts.append('<script>' + js.decode() + '</script>')
        html = html.replace(f'<script defer src="{name}"></script>', '')
    html = html.replace('</body>', '\n'.join(scripts) + '\n</body>')
    html = html.replace("default-src 'self'", "default-src 'none'")
    html = html.replace("script-src 'self'", "script-src " + ' '.join(hashes))
    return html.replace("img-src 'self' data:", 'img-src data:').encode()


def mac_files():
    base = '弈川Mac版/弈川.app/Contents/'
    files = {
        'Info.plist': (OLD / 'Info.plist').read_bytes(),
        'MacOS/Yichuan': zlib.decompress((OLD / 'Yichuan.arm64.z').read_bytes()),
        '_CodeSignature/CodeResources': (OLD / 'CodeResources').read_bytes(),
        'Resources/bridge.js': (ROOT / 'native/bridge.js').read_bytes(),
        'Resources/AppIcon.icns': (ROOT / 'art/AppIcon.icns').read_bytes(),
        'Resources/engine/README.md': (OLD / 'engine.md').read_bytes(),
        'Resources/engine/pikafish': original_engine(),
    }
    for name in ('AUTHORS', 'Copying.txt', 'NNUE-License.md', 'pikafish.nnue',
                 'source/Pikafish-2026-09-06.tar.gz'):
        files['Resources/engine/' + name] = (ROOT / 'engine' / name).read_bytes()
    for name in ('index.html', 'style.css', 'app.js', 'board.js', 'score.js',
                 'rules.js', 'ai.js', 'river.png', 'rivals.png'):
        files['Resources/web/' + name] = web_file(name)
    entries = {base + k: v for k, v in files.items()}
    entries['弈川Mac版/使用说明.txt'] = (OLD / 'mac.txt').read_bytes()
    return entries


def package(tmp, filename, files):
    archive = tmp / filename
    expected = MANIFEST[filename]
    if files.keys() != expected['members'].keys():
        raise ValueError(f'File list mismatch in {filename}')
    with zipfile.ZipFile(archive, 'w') as z:
        for name, meta in expected['members'].items():
            item = zipfile.ZipInfo(name, (2026, 12, 20, 0, 0, 0))
            item.create_system = 3
            item.external_attr = (stat.S_IFREG | int(meta['mode'], 8)) << 16
            z.writestr(item, files[name], compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
    with zipfile.ZipFile(archive) as z:
        if z.namelist() != list(expected['members']):
            raise ValueError(f'ZIP directory mismatch in {filename}')
        for item in z.infolist():
            name = item.filename
            mode = item.external_attr >> 16
            meta = expected['members'][name]
            if not stat.S_ISREG(mode) or stat.S_IMODE(mode) != int(meta['mode'], 8):
                raise ValueError(f'Permission mismatch in {name}')
            if digest(z.read(item)) != meta['sha256']:
                raise ValueError(f'Content mismatch in {name}')
    checksum = digest(archive.read_bytes())
    status = 'byte-identical ZIP' if checksum == expected['sha256'] else 'identical members, different compression'
    print(f'{checksum}  {filename}  ({status})')
    return archive


if __name__ == '__main__':
    DEST.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DEST) as tmp:
        mac = package(Path(tmp), 'Yichuan-Mac-AppleSilicon-1.0.zip', mac_files())
        web = package(Path(tmp), 'Yichuan-Web-1.0.zip', {
            '弈川网页版/弈川.html': single_html(),
            '弈川网页版/使用说明.txt': (OLD / 'web.txt').read_bytes(),
        })
        for archive in (mac, web):
            archive.replace(DEST / archive.name)
