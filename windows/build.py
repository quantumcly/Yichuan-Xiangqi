#!/usr/bin/env python3
"""Compile the .NET Framework 4.8 x64 desktop client from any .NET 8+ host."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
WINDOWS, WEB, ENGINE = ROOT / 'windows', ROOT / 'web', ROOT / 'engine'
PACKAGES = {
    'roslyn': ('microsoft.net.compilers.toolset', '4.12.0',
               'fe24ef31a6ffcb7c49383d2fd362763dee291ad9b9d98cc0c19ef80203b99ebc'),
    'net48': ('microsoft.netframework.referenceassemblies.net48', '1.0.3',
              '8a7e348538e7eb91351696911689f49e3d4f63f8bab517432bbe159b8b1104a2'),
    'webview2': ('microsoft.web.webview2', '1.0.4402.50',
                 'ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b')
}


def dependencies(cache, working):
    cache.mkdir(exist_ok=True, parents=True)
    for name, (package, version, digest) in PACKAGES.items():
        file = cache / (name + '.nupkg')
        if not file.exists():
            url = f'https://api.nuget.org/v3-flatcontainer/{package}/{version}/{package}.{version}.nupkg'
            print('Downloading', url)
            with urllib.request.urlopen(url, timeout=150) as src:
                payload = src.read()
            if hashlib.sha256(payload).hexdigest() != digest:
                raise ValueError('Unexpected package digest: ' + name)
            file.write_bytes(payload)
        if hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            raise ValueError('Unexpected cached digest: ' + name)
        with zipfile.ZipFile(file) as z:
            z.extractall(working / name)


def assets(working):
    files = ['index.html', 'style.css', 'river.png', 'rivals.png', 'ai.js',
             'rules.js', 'score.js', 'board.js', 'trend.js', 'app.js']
    target = working / 'web'
    target.mkdir()
    for f in files:
        source = WEB / f
        if f.endswith('.png'):
            shutil.copyfile(source, target / f)
            continue
        value = source.read_text(encoding='utf-8')
        if f == 'index.html':
            if value.count('src="app.js"') != 1:
                raise ValueError('Update Windows boot script for new web entrypoint')
            value = value.replace('src="app.js"', 'src="desktop.js"')
        (target / f).write_bytes(value.encode('utf-8'))
    bridge = (ROOT / 'native/bridge.js').read_text(encoding='utf-8')
    old = 'window.webkit.messageHandlers.yichuan'
    if bridge.count(old) != 1:
        raise ValueError('Update Windows transport for new native bridge')
    bridge = bridge.replace(old, 'window.chrome.webview')
    boot = (WINDOWS / 'desktop.js').read_text(encoding='utf-8').replace('/* BRIDGE */ null', bridge)
    (target / 'desktop.js').write_bytes(boot.encode('utf-8'))
    return [f'-resource:web/{name},web.{name}' for name in files + ['desktop.js']]


def build(working, dotnet):
    app = working / 'Yichuan'
    app.mkdir()
    ref = 'net48/build/.NETFramework/v4.8/'
    bindings = 'webview2/lib/net462/'
    managed = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll']
    framework = ['mscorlib', 'System', 'System.Core', 'System.Drawing', 'System.Windows.Forms',
                 'System.Xml', 'System.Runtime.Serialization', 'System.Web.Extensions']
    for file in ['App.cs', 'Engine.cs', 'Yichuan.manifest', 'Yichuan.ico']:
        shutil.copyfile(WINDOWS / file, working / file)
    cmd = [dotnet, 'roslyn/tasks/netcore/bincore/csc.dll',
           '-noconfig', '-nostdlib+', '-target:winexe', '-platform:x64', '-deterministic+',
           '-codepage:65001', '-optimize+', '-debug-', '-out:Yichuan/Yichuan.exe',
           '-win32manifest:Yichuan.manifest', '-win32icon:Yichuan.ico', '-nowarn:0649']
    cmd.extend('-r:' + ref + n + '.dll' for n in framework)
    cmd.extend('-r:' + bindings + n for n in managed)
    cmd.extend(assets(working))
    cmd.extend(['App.cs', 'Engine.cs'])
    subprocess.run(cmd, cwd=working, check=True)
    for file in managed:
        shutil.copyfile(working / bindings / file, app / file)
    shutil.copyfile(working / 'webview2/runtimes/win-x64/native/WebView2Loader.dll', app / 'WebView2Loader.dll')
    for name in ['LICENSE.txt', 'NOTICE.txt']:
        shutil.copyfile(working / 'webview2' / name, app / ('WebView2-' + name))
    shutil.copyfile(WINDOWS / 'Yichuan.exe.config', app / 'Yichuan.exe.config')
    readme = (WINDOWS / '使用说明.txt').read_text(encoding='utf-8').replace('\n', '\r\n')
    (app / '使用说明.txt').write_bytes(readme.encode('utf-8-sig'))
    engine = app / 'engine'
    engine.mkdir()
    for file in ['windows/pikafish.exe', 'windows/README.md', 'pikafish.nnue', 'AUTHORS', 'Copying.txt', 'NNUE-License.md']:
        shutil.copyfile(ENGINE / file, engine / Path(file).name)
    (engine / 'source').mkdir()
    source = 'source/Pikafish-2026-09-06.tar.gz'
    shutil.copyfile(ENGINE / source, engine / source)
    return app


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path.home() / '.cache/yichuan-nuget')
    parser.add_argument('--out', type=Path, default=ROOT / 'dist/windows')
    args = parser.parse_args()
    dotnet = shutil.which('dotnet')
    if not dotnet:
        raise SystemExit('Install the .NET 8 runtime or newer and make dotnet available on PATH')
    with tempfile.TemporaryDirectory(prefix='yichuan-build-') as temp:
        working = Path(temp)
        dependencies(args.cache, working)
        app = build(working, dotnet)
        final = args.out / 'Yichuan'
        final.mkdir(exist_ok=True, parents=True)
        # No stale files from other builds can enter the package unnoticed.
        for old in final.rglob('*'):
            if old.is_symlink() or (old.is_file() and not (app / old.relative_to(final)).is_file()):
                raise ValueError('Choose a clean output directory. Extra file: ' + str(old))
        shutil.copytree(app, final, dirs_exist_ok=True)
        print('Built', final / 'Yichuan.exe')


if __name__ == '__main__':
    main()
