# 弈川 · 中国象棋

弈川是一款支持 Windows、macOS 和浏览器的离线中国象棋软件，提供人机对弈、棋谱管理、变化推演和残局练习。桌面版和网页专业版内置 Pikafish（皮卡鱼）引擎，可逐手分析局面并绘制胜率图。

[下载弈川 1.1.0](https://github.com/quantumcly/Yichuan-Xiangqi/releases/tag/v1.1.0) · [校验文件](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/SHA256SUMS.txt)

![弈川胜率图，顺炮直车对横车第六手](docs/trend.png)

## 下载与安装

桌面版支持多线程搜索。网页专业版使用单线程引擎，解压后可直接在浏览器中运行。网页轻量版体积较小，适合基础对弈和打谱。

| 版本 | 系统要求 | 解压后启动方式 |
| --- | --- | --- |
| [网页专业版](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-Web-Pro-1.1.0.zip) | 支持 WebAssembly SIMD 和 Web Worker 的新版桌面浏览器 | 在浏览器中打开 `弈川.html` |
| [Windows x64](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-Windows-x64-1.1.0.zip) | Windows 11 或 Windows 10 22H2，64 位 | 在 `Yichuan` 文件夹双击 `Yichuan.exe`，请保留 DLL 和 engine 目录。需要 .NET Framework 4.8 和 [WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/) |
| [Mac 通用版](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-macOS-Universal-1.1.0.zip) | macOS 13 及以上，Apple 芯片或支持 SSE4.1 和 POPCNT 的 Intel Mac | 把 `弈川.app` 拖入「应用程序」，双击打开 |
| [网页轻量版](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-Web-1.1.0.zip) | 新版桌面浏览器 | 在浏览器中打开 `弈川.html`。可查看示例或导入棋谱中已有的胜率图 |

各版本均附使用说明，详见 [Windows](windows/使用说明.txt)、[macOS](docs/mac.txt) 和[网页版](docs/web.txt)。旧版下载见[发布页](https://github.com/quantumcly/Yichuan-Xiangqi/releases/latest)，重建方法见 [1.0 版本归档](legacy/README.md)。

## 对弈与打谱

- **人机对弈**　在「新对局」中选择执子方和棋力。点击棋子再点击落点，或直接拖动棋子。「专业」档每步思考时间可设为 2 至 60 秒，实际棋力取决于设备性能和搜索时间。
- **棋谱回放**　在「棋谱库」中打开棋谱，按左右方向键逐手回看，按空格键播放或暂停。点击「胜率图」可查看局面走势，点击曲线可跳转到对应着法。
- **变化与评注**　在「自由打谱」中回到任意一步，改走一着即可保留新的变化。通过「变化」切换分支，用「评注」记录思路，点击「分析」查看引擎推荐着法。
- **残局练习**　在「自由打谱 → 新建棋谱 → 摆设局面」中摆放棋子并设置先走方。点击「开始打谱」后，选择「实战」即可从当前局面与电脑对弈。

![弈川对弈界面](docs/game.png)

## 棋谱管理

点击「保存棋谱」将对局存入本地棋谱库。通过「自由打谱 → 导入」可读取弈川 JSON、单线 PGN、中文着法、ICCS、WXF 和 FEN。

导出为弈川 JSON 可保留变化、评注和已计算的胜率数据。PGN 和中文 TXT 用于导出单条主线。网页版使用浏览器本地存储，移动网页文件或清除浏览器数据前，请先导出需要保留的棋谱。

## 胜率分析

胜率图按手数展示红胜、和棋和黑胜三项概率。鼠标悬停在曲线上可查看该局面的估计值和搜索深度。三个数值来自 [Pikafish 的胜和负模型](https://github.com/official-pikafish/Pikafish/blob/Pikafish-2026-09-06/src/uci.cpp#L535-L597)，始终按红方视角显示，与棋盘朝向无关。

桌面版和网页专业版优先分析当前局面，再补齐其余着法。可随时暂停计算，或在设置中调整「胜率图每个局面用时」后点击「重算」。内置示例棋谱已预先分析至 17 层。

引擎估计会随搜索深度和线程数变化。涉及复杂长捉、长将的局面，需结合比赛规则人工裁定。

## 发行签名与文件校验

Windows 版尚未进行发行者数字签名。macOS 版采用临时签名，未经 Apple 公证。首次启动时系统可能提示无法验证开发者，详见 [Apple 的说明](https://support.apple.com/zh-cn/102445)。

在下载目录运行以下命令，将下载包的 SHA-256 与该版本的 [SHA256SUMS.txt](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/SHA256SUMS.txt) 逐项对照。如校验值不一致，请勿运行。

Windows PowerShell

```powershell
Get-FileHash .\Yichuan-*.zip -Algorithm SHA256
```

macOS 终端

```sh
shasum -a 256 Yichuan-*.zip
```

## 构建与验证

在项目根目录运行所需平台的命令。打包输出在 `dist/release/`。

| 目标 | 命令 | 说明 |
| --- | --- | --- |
| 网页专业版 | `python3 tools/package.py web` | [网页引擎源码、补丁与重建方法](wasm/README.md) |
| 网页轻量版 | `python3 tools/package.py lite` | 也可以直接打开仓库中的 `web/index.html` |
| Windows x64 | `python windows/build.py` 后执行 `python tools/package.py windows` | [Windows 构建和自测](windows/README.md) |
| Mac 通用版 | `./build.sh` 后执行 `python3 tools/package.py mac` | [Mac 双架构说明](native/MAC_ENGINE.md) |

运行 `node --test tests/*.js` 检查棋规、棋谱和胜率换算。Mac 构建后可运行 `./native/tests/check.sh` 验证引擎。图形会话中执行 `./native/tests/web.sh native/tests/trend.js` 检查胜率计算、跳转和导出。

[Pikafish 2026-09-06](https://github.com/official-pikafish/Pikafish/releases/tag/Pikafish-2026-09-06) 引擎按 [GNU GPL v3](engine/Copying.txt) 发布，随包提供[对应源码](engine/source/Pikafish-2026-09-06.tar.gz)和作者信息。NNUE 权重另有[使用条款](engine/NNUE-License.md)，仅限合法使用，未经许可不得商用。
