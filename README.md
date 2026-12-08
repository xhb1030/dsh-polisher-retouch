# dsh-polisher-retouch

一键提示词润色 · One-click Prompt Polisher — DeepSeek Harness 插件 / plugin

把输入框里随手写的草稿，一键整理成模型一看就懂的结构化提示词模板。**纯本地规则引擎，零 token 消耗，绝不自动发送。**

Turn your messy input-box draft into a clean, structured prompt template in one click. **Pure local rule engine — zero token cost, never sends anything automatically.**

---

## 效果 / What it does

输入（草稿）：

```
你好，帮我写个python脚本批量重命名文件，我用的是win11，要求保留扩展名，不要覆盖同名文件，输出完整代码
```

点击「✨ 润色」后回填到输入框：

```
【任务】写个python脚本批量重命名文件
【环境与上下文】我用的是win11
【要求】
- 保留扩展名
- 不要覆盖同名文件
【输出】完整代码
```

English drafts are handled too:

```
hi can you please write a python script to rename files, i'm on windows 11, don't overwrite existing files, output complete code
```

→

```
[Task] write a python script to rename files
[Environment & context] i'm on windows 11
[Requirements]
- don't overwrite existing files
[Output] complete code
```

## 特性 / Features

- ✨ 输入框工具栏新增「润色」按钮，点击即整理并回填，**你确认后才发送**
- 🔁 6 秒内再点一次可**撤销**，恢复原文
- 🀄 自动识别中文 / 英文，套用对应语言模板
- 🧭 自动识别任务类型（翻译 / 写代码 / 写作 / 分析 / 提问），使用对应的分区标签（如【翻译任务】【分析任务】）
- ✂️ 自动剥离客套话前缀（你好 / 帮我 / please…），把"要求 / 不要 / 输出"等线索归入对应分区
- 🚫 不编造需求、不堆砌角色套话；已经足够清晰的草稿会提示"无需整理"，不做无谓改写
- 💰 全程本地正则与规则处理，不调用模型，**从源头减少 token 消耗**
- 🎨 样式跟随宿主主题（深色 / 浅色自动适配），界面文案中英双语

## 安装 / Install

本插件是**纯 JavaScript、零依赖、免构建**的 DSH bundle，下载即可用，无需 npm install。

### 方式一：下载 ZIP（最简单）

1. 在本仓库页面点击 **Code → Download ZIP**，解压到任意目录（如 `D:\plugins\dsh-polisher-retouch`）
2. 打开 DeepSeek Harness → 设置 → 插件管理 → **安装本地包**，选择解压后的目录
3. **刷新 Web GUI（Ctrl+R）**，对话输入框工具行出现「✨ 润色」按钮即安装成功

### 方式二：git clone

```bash
git clone https://github.com/xhb1030/dsh-polisher-retouch.git
```

然后在 DSH 插件管理中安装克隆下来的目录（同方式一第 2、3 步）。

> 提示：插件以源码链接方式安装，升级时重新下载覆盖原目录、刷新界面即可。

### Install (English)

No build step, no dependencies. Download the ZIP (Code → Download ZIP), unzip anywhere, then in DeepSeek Harness: Settings → Plugin Manager → Install local bundle → pick the unzipped folder. Reload the Web GUI (Ctrl+R) — a **✨ Polish** button appears in the composer tool row.

## 使用 / Usage

1. 在对话输入框写草稿（越随意越好）
2. 点击工具行左侧的 **✨ 润色**
3. 草稿被替换为结构化模板 —— 检查后自行发送
4. 不满意？6 秒内再点一次按钮即可撤销

## 原理 / How it works

无模型调用。引擎按以下步骤处理草稿：

1. **分句**：按行与中英标点切分
2. **去噪**：剥离"你好 / 帮我 / please / can you"等前缀
3. **分类**：按线索词把每个分句归入 任务 / 环境上下文 / 要求约束 / 输出格式
4. **组装**：套用按任务类型（翻译、代码、写作、分析、提问）选择的分区模板

已是结构化文本（含【】分区）或本身足够简洁的草稿不会被改写。

## 开发 / Development

```
dsh-polisher-retouch/
├── package.json        # DSH bundle 清单（dsh.client 注入 conversation UI）
├── cordis.patch.yml    # cordis loader 补丁
├── index.js            # 宿主侧入口（空 apply）
├── client.js           # Web 客户端：润色引擎 + 工具栏按钮
├── locale/             # 插件市场条目本地化（zh / en）
├── docs/               # DETAIL.md + preview.svg
└── test-engine.mjs     # 润色引擎冒烟测试（node test-engine.mjs）
```

运行引擎测试：

```bash
node test-engine.mjs
```

## License

[MIT](./LICENSE)
