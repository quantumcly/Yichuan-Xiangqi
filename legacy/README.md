# 弈川 1.0 发布档案

此目录用来还原首版的两个下载包。Apple 芯片版适用于装有 macOS 13 或更新系统的 M 系列 Mac。该版只有本机临时签名，未经过 Apple 公证。离线网页版可以在桌面浏览器里直接使用。Windows 和 Intel Mac 请使用新版桌面包。

在项目根目录用 Python 3.8 或更新版本执行以下命令，无需联网或安装第三方库。

```sh
python3 legacy/rebuild.py
```

输出位于 `dist/release/`。以下是首次分享时的压缩包 SHA-256 值。

| 文件 | SHA-256 |
| --- | --- |
| Yichuan-Mac-AppleSilicon-1.0.zip | `787648efd70b434b55362936138963d39815667534d3dc2ebfa02edc7085cd18` |
| Yichuan-Web-1.0.zip | `323c151fd9ffa02d56aca4b30acfd8e64fb20ed93cdde4d9400c6352d14c47a5` |

脚本使用 [manifest.json](manifest.json) 核对 24 个归档条目的名称、顺序、文件权限和内容散列。任一条目不一致会中止生成。不同 zlib 版本可能产生不同的压缩数据，此时请按对应发布页的校验文件核对下载包。

## 文件来源

- `1.0/web/` 和说明文件取自初版压缩包。图片、棋规、图标、网页桥接代码和引擎数据等不变的文件直接复用仓库中的副本。脚本只读取列出的文件。
- `1.0/Yichuan.arm64.z` 压缩存放初版应用主程序，`Info.plist` 和 `CodeResources` 保留初版元数据。重建时不运行归档中的可执行文件。
- `1.0/pikafish.delta.z` 存放初版打包后引擎与官方原件的差异，其余字节从 `engine/pikafish` 读取。初版 Mac 包保留完整的 [Pikafish 许可](../engine/Copying.txt)、作者名单、对应源码和[权重使用条款](../engine/NNUE-License.md)。网络权重仅限合法使用，未经许可不得商用。
