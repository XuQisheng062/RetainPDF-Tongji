# RetainPDF（同济 AGI 版）

本仓库是 [RetainPDF](https://github.com/wxyhgk/retain-pdf) 的个人修改版：用同济 AGI 的 OpenAI Responses 接口翻译 PDF 论文，并在阅读页和图书馆做了一些改进。

> 非官方仓库，上游功能和文档以 [wxyhgk/retain-pdf](https://github.com/wxyhgk/retain-pdf) 为准。

## 用自己的同济 API

仓库不包含任何 API Key。打开软件后，在「设置 → 翻译 → 自定义接口」填自己的：

- Base URL：`https://agi.tongji.edu.cn/v1`
- 模型：`DeepSeek-V4.1-Flash`
- 协议：`openai_responses`
- API Key：你自己的 key

如果开着系统代理时提示 403「当前网络环境不支持」，让 `agi.tongji.edu.cn` 直连（`NO_PROXY`）再试。

## 相对上游的改动

- 阅读页：选中文字高亮（原文、译文、图注、引用都能高亮）、高亮模式、四色切换、全局 `Ctrl+Z` / `Ctrl+Y` 撤销重做、评注（米黄色高亮 + 页边标记）。
- 取消阅读页的「提问」扩展。
- 图书馆：可以隐藏合集（只影响「全部书库」）；排序新增「翻译完成」和「首字母」。
- 使用说明同步更新，见 [frontend/web/guide](frontend/web/guide/README.md)。

## 开发和构建

```bash
git clone https://github.com/XuQisheng062/RetainPDF-Tongji-API.git
cd RetainPDF-Tongji-API
```

环境、目录和构建步骤见 [CONTRIBUTING.md](CONTRIBUTING.md)、[项目文档](docs/README.md)；桌面包见 [frontend/desktop](frontend/desktop)。

## 数据与密钥

仓库不包含 API Key、论文 PDF、书库数据库和任务产物。运行时的配置和数据在本机：

- `~/.retainpdf/`：翻译接口配置和凭据
- `%APPDATA%\retain-pdf-desktop\`：桌面版用户数据和书库

## License

MIT，见 [LICENSE](LICENSE)。上游作者见 git 历史。
