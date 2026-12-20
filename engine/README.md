# Pikafish 2026-09-06

本目录包含 [Pikafish 官方发布包](https://github.com/official-pikafish/Pikafish/releases/tag/Pikafish-2026-09-06)中的 macOS 通用程序与配套神经网络。应用通过 UCI 标准输入输出调用独立引擎进程，两者均可离线使用。

* `pikafish` 来自 `Pikafish-MacOS-universal`，包含 arm64 和 x86_64 两种架构。原文件仅改名并添加执行权限。引擎作者见 [AUTHORS](AUTHORS)，GNU GPL v3 全文见 [Copying.txt](Copying.txt)。
* [配套源代码及构建脚本](source/Pikafish-2026-09-06.tar.gz)来自[同一发行标签](https://github.com/official-pikafish/Pikafish/tree/Pikafish-2026-09-06)，提交 `4c17cee`。解包后可在 `src` 下执行 `make help` 查看编译选项。
* **网络权重 `pikafish.nnue` 另有使用条件。仅限合法使用，未经许可不得商用。** 请阅读官方随包提供的 [NNUE-License.md](NNUE-License.md)。

## 完整性

上游压缩包 `Pikafish.2026-09-06.7z` 的 SHA-256 与 [GitHub 发布元数据](https://api.github.com/repos/official-pikafish/Pikafish/releases/tags/Pikafish-2026-09-06) 一致。下表记录原文件的 SHA-256。应用内副本重新签名会改变可执行文件的摘要。

| 文件 | SHA-256 |
| --- | --- |
| 上游 7z 压缩包 | `41952bbfe2520faceb5902c69e6ab4845cc999841d2b49a95cc1be7867a25e5b` |
| pikafish | `3a11f9034ef723bb4068e4cf88a79a12d99507474ba118fa916ec2cecd4f4abe` |
| pikafish.nnue | `7d13d73569a9b571ba0eb20cf1596247bc2a42738967e61afef6482b231e900e` |
| source/Pikafish-2026-09-06.tar.gz | `5befd4715f84e775520f5374febc4ccd301b31705ec754d9dc8e82118a5cbc8b` |

## 离线验证

在本目录中运行 `./pikafish`，依次输入下列命令。看到 `uciok` 再设置选项，看到 `readyok` 再发送局面。每次搜索等到 `bestmove` 再发送下一局面。

```text
uci
setoption name Threads value 4
setoption name Hash value 128
ucinewgame
isready
position startpos
go movetime 2000
position startpos moves h2e2 h9g7 h0g2
go movetime 2000
position fen 4k4/R8/1R7/9/4P4/9/9/9/9/4K4 w - - 0 1
go depth 9
position startpos
go perft 4
quit
```

前两次搜索应显示加载了 `pikafish.nnue` 并各返回一个着法。多线程搜索结果可能随运行而异。第三局是红方一步杀，实测得到 `score mate 1` 与 `bestmove b7b9`。最后一项枚举初始局面四个半回合的合法走法，实测 `Nodes searched: 3290240`。

用 FEN 传入自定义局面时，马和象分别使用 `N` 和 `B`，红走用 `w`，黑走用 `b`。此版本收到无效的局面或着法可能报出 `info string CRITICAL ERROR` 并退出。
