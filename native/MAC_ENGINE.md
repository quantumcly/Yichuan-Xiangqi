# 弈川 1.1.0 的 macOS 引擎

macOS 13 或更高版本。主程序和引擎都含 arm64 与 x86_64 两个切片。Intel 引擎需要 SSE4.1 与 POPCNT，无需 AVX 或 AVX2。

引擎来自 Pikafish 2026-09-06，源码提交为 `4c17cee`。上游通用版本的 x86_64 切片在本机 Rosetta 测试下于初始化阶段触发 SIGILL。为避免启动失败，保留上游 arm64 切片，从随附的原版源码以 `ARCH=x86-64-sse41-popcnt` 编译 Intel 切片，再合并为通用程序。源码未修改。Intel 切片报告 `Pikafish dev-20260906-4c17cee`，版本字符串由上游构建系统根据源码日期与提交号生成。

随包保留了引擎版权、GPL v3 正文、对应源码及重建脚本。权重文件适用独立的 `NNUE-License.md`，仅限合法使用，未经许可不得商用。应用通过独立进程的 UCI 接口与引擎通信。

## 本地复现

在安装 Xcode Command Line Tools 的 Mac 上，从工程根目录执行 `./build.sh`，产物为 `dist/universal/弈川.app`。单独重建引擎时，在应用包的 `Contents/Resources/engine` 目录执行下列命令。请将输出写到应用包外的全新路径。

```sh
bash source/mac-engine.sh . "$HOME/Downloads/pikafish-universal"
```

请在有 `pikafish.nnue` 的目录运行 `pikafish bench`。本机对 arm64 原生和 x86_64 Rosetta 两切片的默认基准测试均得到 2,651,062 个节点。此测试未覆盖物理 Intel Mac。
