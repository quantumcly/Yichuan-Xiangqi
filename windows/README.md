# Windows x64 便携版

从发布页下载 Windows x64 压缩包，完整解压后双击 `Yichuan.exe`。保留同目录 DLL、配置文件与 engine 文件夹。操作说明见[使用说明](使用说明.txt)。

适用于 Windows 11 x64 或 Windows 10 22H2 x64。运行需要 .NET Framework 4.8（或更新的 4.x 版本）及 [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。微软说明见 [WebView2 运行时分发](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution)。应用程序未做 Windows 发行者数字签名。

## 从源码构建

在仓库根目录运行。需要 Python 3.9+ 与 [.NET 8 或更新版本的运行时](https://dotnet.microsoft.com/download/dotnet)，确保能直接执行 `dotnet`。脚本支持在 Windows、macOS 或 Linux 主机上输出 Windows x64 PE。

```sh
python windows/build.py
```

首次运行从 NuGet 下载三个固定版本的包并按脚本内记录的 SHA-256 校验。默认缓存目录为 `~/.cache/yichuan-nuget`，可用 `--cache` 更改。使用已缓存的包可以断网构建。

| 构建依赖 | 版本 | 用途 |
| --- | --- | --- |
| [Microsoft.Net.Compilers.Toolset](https://www.nuget.org/packages/Microsoft.Net.Compilers.Toolset/4.12.0) | 4.12.0 | Roslyn 编译器 |
| [Microsoft.NETFramework.ReferenceAssemblies.net48](https://www.nuget.org/packages/Microsoft.NETFramework.ReferenceAssemblies.net48/1.0.3) | 1.0.3 | .NET Framework 4.8 引用程序集 |
| [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50) | 1.0.4402.50 | WinForms 控件、Core 程序集、x64 加载器 |

输出在 `dist/windows/Yichuan/`。包内的 `WebView2-LICENSE.txt` 和 `WebView2-NOTICE.txt` 直接取自 SDK。引擎版本、依赖、许可及对应源码见 [Windows 引擎说明](../engine/windows/README.md)。

## Windows 集成验收

解压后，在包含 `Yichuan.exe` 的可写目录中打开 PowerShell，运行以下命令。建议使用装有 WebView2 的常规 Windows 桌面会话。

```powershell
$p = Start-Process -FilePath .\Yichuan.exe -ArgumentList '--self-test' -PassThru -Wait
Get-Content .\Yichuan-self-test.log -Encoding UTF8
if ($p.ExitCode -ne 0) { throw "Yichuan self-test failed ($($p.ExitCode))" }
```

测试在新建的临时用户数据目录启动真实的 WebView2 窗口，核对 32 枚棋子和胜率图初始折叠状态，调用皮卡鱼解双车错并验证胜和负为 1000/0/0。取消一次搜索后，检查黑方合法应手及胜和负千分数，再走炮二平五，验证电脑应答、中文棋谱、已存棋谱的三点胜率图和点击跳转。测试结束后应用自动退出。成功时退出码为 0，日志末行以 `PASS` 开头。文件选择器与手工导入导出可在正常启动后另行检查。

## 本地数据与接口

- 用户棋谱保存在 `%LOCALAPPDATA%\Yichuan\state.json`。WebView2 的独立用户数据目录也放在 `%LOCALAPPDATA%\Yichuan` 下。
- 构建脚本把网页、图片及共用的 Native 协议编入 EXE。窗口中的 `https://yichuan.invalid/` 仅用作 WebView2 本地资源的来源标识。程序用程序集内资源响应白名单请求，阻止外部页面和弹窗。程序无需启动 HTTP 服务。系统的 WebView2 更新由微软运行时管理。
- 正常对弈只通过标准输入输出与固定路径的 `engine/pikafish.exe` 交换 UCI 指令。引擎按行棋方视角提供胜、和、负千分数。逐手分析会复用同一进程。取消时发送 `stop` 并等到本次 `bestmove` 后再搜下一局面，三秒内无响应则结束该进程。
