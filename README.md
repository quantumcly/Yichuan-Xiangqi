# 弈川 · 中国象棋

一款离线象棋软件。可以和电脑下棋，为每一手写评注，退回某一步试走不同变化，或摆出残局继续实战。点「胜率图」就能沿着曲线复盘。

[下载弈川 1.1.0](https://github.com/quantumcly/Yichuan-Xiangqi/releases/tag/v1.1.0) · [校验文件](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/SHA256SUMS.txt)

![弈川胜率图，顺炮直车对横车第六手](docs/trend.png)

## 选一个版本

第一次用，推荐**网页专业版**。解压后直接用电脑浏览器打开，可断网运行。想让引擎用多核搜索，选桌面版。

| 下载 ZIP | 适用设备 | 完整解压后怎么打开 |
| --- | --- | --- |
| [网页专业版](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-Web-Pro-1.1.0.zip) | 支持 WebAssembly SIMD 和 Web Worker 的新版桌面浏览器 | 双击 `弈川.html`。内置单线程皮卡鱼，支持专业档和实时胜率图 |
| [Windows x64](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-Windows-x64-1.1.0.zip) | Windows 11 或 Windows 10 22H2，64 位 | 在 `Yichuan` 文件夹双击 `Yichuan.exe`，请保留 DLL 和 engine 目录。需要 .NET Framework 4.8 和 [WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/) |
| [Mac 通用版](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-macOS-Universal-1.1.0.zip) | macOS 13 以上（含 13），Apple 芯片或支持 SSE4.1 和 POPCNT 的 Intel Mac | 把 `弈川.app` 拖入「应用程序」，双击打开 |
| [网页轻量版](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/Yichuan-Web-1.1.0.zip) | 希望下载小文件或设备内存有限 | 打开 `弈川.html`。可查看示例和导入的胜率数据，使用轻量对弈引擎 |

各包都附有使用说明。详细操作见 [Windows](windows/使用说明.txt)、[Mac](docs/mac.txt) 和[网页版](docs/web.txt)。标有 1.0 的两个包留作[历史存档](legacy/README.md)。GitHub 的 Source code 供开发者构建使用。

## 下棋和复盘

- **人机对弈**　点「新对局」，选执红、执黑或随机。点击棋子和落点，或直接拖动。「专业」档调用 Pikafish，每步可设 2 至 60 秒。实际棋力随设备和思考时间变化，尚未通过职业棋手对局定级。
- **看胜率图**　从「棋谱库」打开「顺炮直车对横车」，点右侧「胜率图」。鼠标悬停可看红胜、和棋、黑胜三项估计，点击曲线跳到那一手。按左右键逐手查看，空格播放或暂停。实战时也可随时打开胜率图。
- **试走变化**　在「自由打谱」中退回任意一步，改走一着。点「变化」切回原谱。用「评注」记下想法，用「分析」查看推荐着法和后续变化。
- **摆残局**　选「自由打谱 → 新建棋谱 → 摆设局面」，摆好棋子，设置先走方。点「开始打谱」，再点「实战」就能从当前局面挑战电脑。
- **存谱和分享**　点「保存棋谱」存入本机。用「导出 → 弈川 JSON」备份全部变化、评注和已分析的胜率。朋友用「自由打谱 → 导入」打开。PGN 和中文 TXT 适合分享一条主线。移动网页文件或清除浏览器数据可能导致旧记录无法读取，请提前导出。

![弈川对弈界面](docs/game.png)

### 如何读胜率

图上的三项来自 [Pikafish 的胜和负模型](https://github.com/official-pikafish/Pikafish/blob/Pikafish-2026-09-06/src/uci.cpp#L535-L597)，统一换算到红方视角。图中第六手的红胜 15.8%、和棋 83.7%、黑胜 0.5% 描述引擎对该局面的估计。它们不能预测特定棋手的实战成绩。示例棋谱预先搜索至 17 层，已经判定的终局按实际结果显示。

桌面版和网页专业版优先计算当前局面，再依次补齐空白处。点「暂停」可省电。想增加分析用时，在设置中调整「胜率图每个局面用时」，再点「重算」。搜索深度、用时与线程数都会影响结果。复杂的长捉、长将争议仍需按比赛规则人工裁定。

## 发给朋友

直接分享[发布页](https://github.com/quantumcly/Yichuan-Xiangqi/releases/latest)。下载包不包含个人棋谱。分享自己导出的棋谱前，请检查棋手姓名和评注。

Windows 程序尚无发行者数字签名。Mac 应用使用临时签名，未经 Apple 公证。系统可能提示无法验证开发者。请保留系统安全防护，来源有疑问时停止运行。参见 [Apple 的说明](https://support.apple.com/zh-cn/102445)。

在下载目录运行以下命令，将下载包的 SHA-256 与该版本的 [SHA256SUMS.txt](https://github.com/quantumcly/Yichuan-Xiangqi/releases/download/v1.1.0/SHA256SUMS.txt) 逐项对照。校验值一致说明文件与发布件一致，无法单独证明软件安全。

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
