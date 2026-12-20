"""Pack a built desktop app or generate the self-contained browser edition."""
import argparse
import base64
import hashlib
from pathlib import Path
import re
import stat
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
VERSION = '1.1.0'
PLATFORMS = {
    'mac': ('macOS-Universal', ROOT / 'dist/universal/弈川.app'),
    'windows': ('Windows-x64', ROOT / 'dist/windows/Yichuan'),
    'web': ('Web-Pro', ROOT / 'web'),
    'lite': ('Web', ROOT / 'web'),
}
SCRIPTS = ('rules.js', 'ai.js', 'score.js', 'board.js', 'trend.js', 'app.js')
WEB_FILES = ('index.html', 'style.css', 'river.png', 'rivals.png') + SCRIPTS
ENGINE_FILES = (
    'AUTHORS', 'Copying.txt', 'NNUE-License.md', 'README.md', 'pikafish.nnue',
    'source/Pikafish-2026-09-06.tar.gz',
)
MAC_FILES = (
    'Info.plist', 'MacOS/Yichuan', '_CodeSignature/CodeResources',
    'Resources/AppIcon.icns', 'Resources/bridge.js',
    'Resources/engine/pikafish', 'Resources/engine/source/mac-engine.sh',
    'Resources/engine/source/MAC_ENGINE.md',
) + tuple('Resources/web/' + f for f in WEB_FILES) + tuple(
    'Resources/engine/' + f for f in ENGINE_FILES
)
WIN_FILES = (
    'Yichuan.exe', 'Yichuan.exe.config', '使用说明.txt',
    'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll',
    'WebView2Loader.dll', 'WebView2-LICENSE.txt', 'WebView2-NOTICE.txt',
    'engine/pikafish.exe',
) + tuple('engine/' + f for f in ENGINE_FILES)


def load(folder, name):
    """Only read known files from the selected build, never links or user data."""
    path = folder / name
    if folder.is_symlink() or path.resolve() != folder.resolve() / name:
        raise ValueError(f'Unexpected symbolic link: {path}')
    if not path.is_file():
        raise FileNotFoundError(f'Missing {path}. Build the current version first.')
    data = path.read_bytes()
    if not data:
        raise ValueError(f'Empty release file: {path}')
    return data


def b64(data):
    return base64.b64encode(data).decode('ascii')


def standalone(folder, pro):
    """Use the same scripts, in their original order, with a hash-based CSP."""
    def source(name):
        return load(folder, name).decode('utf-8').replace('\r\n', '\n').replace('\r', '\n')

    html = source('index.html')
    style = source('style.css')
    for name in ('river', 'rivals'):
        url = 'data:image/png;base64,' + b64(load(folder, name + '.png'))
        # Multi-megabyte custom properties exceed Chromium's substitution limit.
        # A shared image rule also avoids duplicating the landscape in the ZIP.
        selector = 'body::before,.match-cover::before' if name == 'river' else '.portrait'
        style = style.replace(f'url({name}.png)', 'none')
        style += f'\n{selector}{{background-image:url({url})}}'

    def replace_once(old, new):
        nonlocal html
        if html.count(old) != 1:
            raise ValueError(f'Unexpected HTML template, check {old}')
        html = html.replace(old, new)

    if '</style' in style.lower():
        raise ValueError('Unexpected closing style tag')
    replace_once('<link rel="stylesheet" href="style.css">', '<style>' + style + '</style>')
    if tuple(re.findall(r'<script defer src="([^"]+)"></script>', html)) != SCRIPTS:
        raise ValueError('Update SCRIPTS to match the browser entry point')
    blocks, hashes = [], []

    def add_script(data):
        hashes.append("'sha256-" + b64(hashlib.sha256(data).digest()) + "'")
        blocks.extend([b'<script>', data, b'</script>\n'])

    for name in SCRIPTS:
        if pro and name == 'app.js':
            worker = base64.b64encode(load(ROOT / 'wasm', 'pikafish-worker.js'))
            nnue = base64.b64encode(load(ROOT / 'engine', 'pikafish.nnue'))
            # Base64 keeps the binary payload safe to embed in one script and
            # lets file:// pages run offline without fetching local resources.
            add_script(b"window.YichuanEngine={worker:'%s',nnue:'%s'};" % (worker, nnue))
            del worker, nnue
            adapter = load(ROOT / 'wasm', 'adapter.js').replace(b'\r\n', b'\n').replace(b'\r', b'\n')
            if b'</script' in adapter.lower():
                raise ValueError('Unexpected closing script tag in the adapter')
            add_script(adapter)
        script = source(name)
        if '</script' in script.lower():
            raise ValueError(f'Unexpected closing script tag in {name}')
        add_script(script.encode())
        replace_once(f'<script defer src="{name}"></script>', '')
    if pro:
        hashes.append("'wasm-unsafe-eval'")
        replace_once("connect-src 'none'", "worker-src blob:; connect-src 'none'")
    replace_once("default-src 'self'", "default-src 'none'")
    replace_once("script-src 'self'", "script-src " + ' '.join(hashes))
    replace_once("img-src 'self' data:", 'img-src data:')
    if html.count('</body>') != 1:
        raise ValueError('Expected one closing body tag')
    before, after = html.split('</body>')
    return b''.join([before.encode(), *blocks, b'</body>', after.encode()])


def members(platform, folder):
    if platform in ('web', 'lite'):
        base = '弈川网页版/'
        pro = platform == 'web'
        yield base + '弈川.html', standalone(folder, pro), 0o644
        yield base + '使用说明.txt', load(ROOT / 'docs', 'web.txt'), 0o644
        if pro:
            for name in ENGINE_FILES:
                if name != 'pikafish.nnue':
                    yield base + 'engine/' + name, load(ROOT / 'engine', name), 0o644
            for name in ('worker.js', 'build.sh', 'single-thread.patch',
                         'Emscripten-LICENSE.txt', 'adapter.js', 'ThirdPartyNotices.txt',
                         'README.md'):
                yield base + 'wasm/' + name, load(ROOT / 'wasm', name), 0o755 if name == 'build.sh' else 0o644
    elif platform == 'mac':
        if (folder / 'Contents').is_symlink():
            raise ValueError('Expected a regular macOS bundle')
        for name in sorted(MAC_FILES):
            data = load(folder / 'Contents', name)
            executable = name in ('MacOS/Yichuan', 'Resources/engine/pikafish',
                                  'Resources/engine/source/mac-engine.sh')
            yield '弈川Mac版/弈川.app/Contents/' + name, data, 0o755 if executable else 0o644
        yield '弈川Mac版/使用说明.txt', load(ROOT / 'docs', 'mac.txt'), 0o644
    else:
        for name in sorted(WIN_FILES):
            data = load(folder, name)
            if name == 'Yichuan.exe' and b'web.trend.js' not in data:
                raise ValueError('Rebuild Yichuan.exe with the current web assets')
            yield 'Yichuan/' + name, data, 0o755 if name.endswith('.exe') else 0o644


def package(platform, folder, out):
    filename = f'Yichuan-{PLATFORMS[platform][0]}-{VERSION}.zip'
    out.mkdir(parents=True, exist_ok=True)
    expected = {}
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        path = Path(tmp) / filename
        with zipfile.ZipFile(path, 'w') as archive:
            for name, data, mode in members(platform, folder):
                if any(marker in data for marker in (b'/Use' + b'rs/', b'Nut' + b'store Files/', b'BEGIN PRIVATE KEY')):
                    raise ValueError(f'Possible private data in {name}')
                item = zipfile.ZipInfo(name, (2026, 12, 20, 0, 0, 0))
                item.create_system = 3
                item.external_attr = (stat.S_IFREG | mode) << 16
                archive.writestr(item, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
                expected[name] = (item.external_attr, hashlib.sha256(data).digest())
        with zipfile.ZipFile(path) as archive:
            if archive.namelist() != list(expected):
                raise ValueError('Unexpected ZIP file list')
            for item in archive.infolist():
                digest = hashlib.sha256(archive.read(item)).digest()
                if expected[item.filename] != (item.external_attr, digest):
                    raise ValueError(f'ZIP verification failed for {item.filename}')
        checksum = hashlib.sha256(path.read_bytes()).hexdigest()
        path.replace(out / filename)
    print(f'{checksum}  {filename}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('platform', choices=PLATFORMS)
    parser.add_argument('--input', type=Path, help='Override the app bundle, Yichuan or web directory')
    parser.add_argument('--out', type=Path, default=ROOT / 'dist/release')
    args = parser.parse_args()
    package(args.platform, args.input or PLATFORMS[args.platform][1], args.out)


if __name__ == '__main__':
    main()
