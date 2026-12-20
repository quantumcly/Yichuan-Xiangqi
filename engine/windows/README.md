# Pikafish 2026-09-06 · Windows x64

弈川通过 UCI 协议调用独立的 `pikafish.exe`。直接使用时，请启动弈川主程序 `Yichuan.exe`，保留解压后的文件夹结构。

## 引擎和依赖

- `pikafish.exe` 是 [Pikafish 官方发行包](https://github.com/official-pikafish/Pikafish/releases/tag/Pikafish-2026-09-06) 中的 `Pikafish-Windows-x86-64-universal.exe`，只改了文件名。该版本用 x86-64（SSE2）作为基线，运行时自动选取适合处理器的代码，包含 SSE4.1、AVX2 和 AVX-512 等实现。详见[对应源码中的分派逻辑](https://github.com/official-pikafish/Pikafish/blob/Pikafish-2026-09-06/src/universal/entry_x86.cpp)。
- 引擎的 PE 导入表列出 KERNEL32、SHELL32 及 [Universal CRT](https://learn.microsoft.com/en-us/cpp/windows/universal-crt-deployment?view=msvc-170)。Windows 10 和 11 已包含这些系统组件。弈川界面的系统要求见应用说明。
- 打包时将同一发行包的 `pikafish.nnue` 和 `pikafish.exe` 放在同一个目录。请保留配套网络，其他版本的网络可能不兼容。

## 许可与来源

引擎使用 [GNU GPL v3](https://github.com/official-pikafish/Pikafish/blob/Pikafish-2026-09-06/Copying.txt)。应用包内的 `AUTHORS`、`Copying.txt` 及 `source/Pikafish-2026-09-06.tar.gz` 分别提供作者信息、许可和[对应源码](https://github.com/official-pikafish/Pikafish/tree/Pikafish-2026-09-06)（提交 `4c17cee`）。

**配套神经网络另有使用条款，仅限合法使用，未经许可不得商用。** 请阅读随包的 `NNUE-License.md` 和[官方网络条款](https://github.com/official-pikafish/Networks#nnue-license)。

## SHA-256 校验值

| 文件 | SHA-256 |
| --- | --- |
| [官方发行包](https://api.github.com/repos/official-pikafish/Pikafish/releases/tags/Pikafish-2026-09-06) | `41952bbfe2520faceb5902c69e6ab4845cc999841d2b49a95cc1be7867a25e5b` |
| pikafish.exe | `0d57d64c212e78f96cba9e5e4f140d8872f8faa42ea631a27ab6c5db08509da3` |
| pikafish.nnue | `7d13d73569a9b571ba0eb20cf1596247bc2a42738967e61afef6482b231e900e` |
| source/Pikafish-2026-09-06.tar.gz | `5befd4715f84e775520f5374febc4ccd301b31705ec754d9dc8e82118a5cbc8b` |

可在解压后引擎所在目录用 PowerShell 核对文件。

```powershell
Get-FileHash -Algorithm SHA256 .\pikafish.exe, .\pikafish.nnue | Format-List
```
