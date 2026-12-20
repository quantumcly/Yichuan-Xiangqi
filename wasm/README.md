# 弈川网页引擎

`pikafish-worker.js` 由 Pikafish 2026-09-06（`4c17cee`）编译而成，内嵌 WebAssembly。它在独立的 Web Worker 内单线程搜索，适合直接用浏览器打开本地 HTML。浏览器需要支持 WebAssembly SIMD、Blob Worker 和可增长的 WebAssembly 内存，无需 SharedArrayBuffer、跨源隔离或本地服务器。初始 WASM 内存为 160 MiB，解压权重和网页自身另需内存。

## 从源码重建

在装有 Bash、tar、patch、SHA-256 工具及 [Emscripten SDK](https://emscripten.org/docs/getting_started/downloads.html) 的 macOS 或 Linux 环境中，先激活 SDK 4.0.23。在项目根目录运行以下命令。

```sh
em++ --version
./wasm/build.sh
```

脚本核对[上游源码包](../engine/source/Pikafish-2026-09-06.tar.gz)的 SHA-256，在临时目录展开并应用 [single-thread.patch](single-thread.patch)，编译后追加 [worker.js](worker.js)，生成 `wasm/pikafish-worker.js`。原始归档、桌面引擎和网络权重保持原样。构建不下载源码或权重。上游归档、权重摘要见[引擎说明](../engine/README.md)。

2026-12-20 的修改把原有线程任务和 NUMA 初始化改为同步执行，将引擎限制为单线程，并把命令行输入循环改为每次处理一条 UCI 消息。搜索、着法生成、神经网络和胜和负模型沿用上游实现。桌面引擎可多线程搜索，同一时间限制下，两者的深度和选着可能不同。

## 页面与 Worker 通信

打包时保留生成文件的原始字节。Emscripten 单文件模式可能在 JS 字符串里使用二进制字符，建议用 Base64 嵌入 HTML，再解码成 Uint8Array。不要把未经转义的源码直接插入 HTML。Worker 只读页面传入的 [pikafish.nnue](../engine/pikafish.nnue)，无需网络请求。如果页面使用 CSP，需要允许 `worker-src blob:` 和 `script-src 'wasm-unsafe-eval'`。

以下示例中 `workerBytes` 是 Worker 的 Uint8Array，`nnue` 是配套权重的 ArrayBuffer。转移后，原页面失去对该缓冲区的访问。

```js
const url = URL.createObjectURL(new Blob([workerBytes], {type: 'text/javascript'}));
const worker = new Worker(url);
worker.onmessage = ({data}) => {
  if (data?.type === 'ready') {
    URL.revokeObjectURL(url);
    worker.postMessage('position startpos');
    worker.postMessage('go movetime 400');
  } else if (data?.type === 'error') {
    console.error(data.message);
  } else {
    console.log(data);
  }
};
worker.postMessage({type: 'init', nnue}, [nnue]);
```

初始化后默认已启用 `UCI_ShowWDL`。每条命令是单行字符串，输出按原始 UCI 行返回。可发送 `uci`、`isready`、`ucinewgame`、`position startpos` 或 `position fen …`（均可追加 `moves …`）、`go movetime 400`、`go depth 9`、`go perft 4`。限定选项和参数范围见 [worker.js](worker.js)。发送前应校验局面和着法，非法输入可能导致引擎退出。

每次搜索等到 `bestmove` 再发下一局面。由于 Worker 在搜索期间同步执行，不能中途接收 `stop`。过期的结果可以忽略，立即停止须调用 `worker.terminate()` 并在下次使用时重新初始化。

`wdl W D L` 是当前行棋方视角的胜、和、负千分数，总和为 1000。若固定以红方为视角，黑走时交换 W、L。例：黑走时 `wdl 13 926 61` 表示模型估计红胜 6.1%、和棋 92.6%、黑胜 1.3%。`pv` 是引擎预测的后续着法。带 `upperbound` 或 `lowerbound` 的分数只表示界限，绘图宜优先使用最近完整一层的结果。

上游 `src/uci.cpp` 的 `win_rate_params`、`win_rate_model` 和 `UCIEngine::wdl` 依据局面剩余子力和引擎内部评分计算三项估计。源码注明模型拟合长时限引擎对局统计。短时搜索可能漏算，数值也未针对具体玩家或人类职业棋手校准。胜率显示 100% 可能来自取整，判断引擎是否报杀应看 `score mate`。

## 复测

开发机已安装 Node.js、Playwright 及 Chromium 时，在项目根目录运行 `node wasm/smoke.cjs`。如使用独立安装的 Chromium，可通过环境变量 `CHROMIUM` 指定可执行文件。脚本离线打开临时 `file://` 页面，检查没有 SharedArrayBuffer，实际载入权重并校验每条完整搜索结果的 WDL 与 PV。

2026-12-20 在 Apple Silicon 上用 Emscripten 4.0.23 重建，Chromium 148.0.7778.96 无头模式实测如下。限时搜索的深度和选着取决于设备与负载。

| 测试 | 结果 |
| --- | --- |
| 开局、开局走完 h2e2 h9g7 h0g2，各限时 400 毫秒 | 两局均返回至少一条完整深度 16 的 WDL、PV 和最终 bestmove |
| 红方一步杀 | b7b9，mate 1，1000 / 0 / 0 |
| 黑方一步杀 | b2b0，mate 1，1000 / 0 / 0 |
| 黑方一步被杀 | mate -1，0 / 0 / 1000 |
| 初始局面 perft 4 | 3,290,240 节点 |

## 发布与许可

[Pikafish 作者](../engine/AUTHORS)保留原有署名。引擎及本目录适配代码采用 [GNU GPL v3 或更高版本](../engine/Copying.txt)，不提供担保。发布编译产物时请一并提供对应版本的上游源码、补丁、构建脚本、Worker 源码和许可文件。工具链及第三方代码的许可见 [Emscripten-LICENSE.txt](Emscripten-LICENSE.txt) 和 [ThirdPartyNotices.txt](ThirdPartyNotices.txt)。

**网络权重适用单独的 [NNUE 许可](../engine/NNUE-License.md)。仅限合法使用，未经许可不得商用。**
