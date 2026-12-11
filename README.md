# RetainPDF（同济 AGI 版）

本仓库是 [RetainPDF](https://github.com/wxyhgk/retain-pdf) 的个人修改版：用同济 AGI 的 OpenAI Responses 接口翻译 PDF 论文，并在阅读页和图书馆做了一些改进。

> 非官方仓库，上游功能和文档以 [wxyhgk/retain-pdf](https://github.com/wxyhgk/retain-pdf) 为准。

<p align="center">
  <img src="resources/brand/readme-gallery/overview.svg" alt="RetainPDF 功能全景：扫描件翻译、多栏版式保留、行内公式保留、跨栏跨页续接、双语对照阅读、Agent 全书翻译、自定义术语表、译文可编辑、出版社级翻译、一键重排、译文版本对比、PDF 与 Markdown 对照、全平台支持、开源自部署" width="1000" />
</p>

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

## 产品界面

### 图书馆

在一个书架中管理论文、图书和扫描文档，集中查看翻译状态、合集与收藏。

<p align="center">
  <img src="resources/brand/readme-gallery/product/library.png" alt="RetainPDF 图书馆主页" width="1000" />
</p>

### 原文与译文对照阅读

原 PDF 与译文 PDF 同页并排展示，便于核对公式、图表、引用和版面位置。

<p align="center">
  <img src="resources/brand/readme-gallery/product/side-by-side-reader.png" alt="RetainPDF 原文与译文对照阅读" width="1000" />
</p>

### Markdown 阅读

PDF 与 Markdown 同屏阅读，保留公式和图片。

<p align="center">
  <img src="resources/brand/readme-gallery/product/markdown-reader.png" alt="RetainPDF Markdown 阅读" width="1000" />
</p>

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
