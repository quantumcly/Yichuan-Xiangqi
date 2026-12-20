## 弈川 1.1.0

本版支持 Windows x64、Intel Mac 和 Apple 芯片 Mac，新增胜率图。想免安装挑战皮卡鱼，可选**网页版专业版**。四种版本均可离线下棋、存谱、打谱和摆残局。

### 选择一个 ZIP，完整解压后打开

| 版本 | 下载文件 | 打开方法 |
| --- | --- | --- |
| 网页版专业版 | `Yichuan-Web-Pro-1.1.0.zip` | 用支持 WebAssembly SIMD 与 Web Worker 的新版桌面浏览器打开 `弈川.html`。内置单线程 Pikafish，支持专业对战和逐手胜率分析 |
| 网页版轻量版 | `Yichuan-Web-1.1.0.zip` | 用浏览器打开 `弈川.html`。使用轻量引擎，可查看内置练习谱和导入的胜率数据 |
| Windows 11 或 Windows 10 22H2，x64 | `Yichuan-Windows-x64-1.1.0.zip` | 保留整个 `Yichuan` 文件夹，双击 `Yichuan.exe`。需要 .NET Framework 4.8 或更新的 4.x 版本及 [WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/) |
| macOS 13 及以上，Apple 芯片或支持 SSE4.1 和 POPCNT 的 Intel Mac | `Yichuan-macOS-Universal-1.1.0.zip` | 将 `弈川.app` 拖入「应用程序」后打开 |

### 用胜率图复盘

从「棋谱库」打开「中炮对屏风马」，点「胜率图」。悬停查看每手的红胜、和棋与黑胜估计，点击曲线跳到对应局面。终盘按实际结果显示。按左右键逐手回看，空格播放或暂停。

两个桌面版和网页版专业版支持「新对局 → 专业」。在「胜率图」中完成分析后，选「导出 → 弈川 JSON」保留变化、评注和胜率。其他版本可用「自由打谱 → 导入」打开。

Windows 版未做发行者数字签名。Mac 版只有本机临时签名，未经 Apple 公证。系统可能拦截启动，请核验来源并保留系统防护。两个 1.0 旧包仅供历史存档。
