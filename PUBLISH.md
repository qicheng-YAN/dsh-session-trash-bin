# 发布到 DSH 插件市场 — 操作手册

> 包名：**`dsh-session-trash-bin`**。`dsh-session-trash` 这个 npm 名已被社区另一位作者占用（`qingyu321`，BSD-3-Clause，2026-08 发布），因此本包改用 `-bin` 后缀，归属与实现均独立。

DSH 插件市场（`dsh-m`）有**两个目录**，收录方式不同：

| 目录 | 数据来源 | 怎么进 |
| --- | --- | --- |
| 社区目录（6000+ 条） | npm 包 `dsh-plugin-catalog` 的 `plugins.json`（由 `awesome-dsh-plugin` 的 GitHub Actions 每日构建生成，条目带 `source.type = "npm"`） | **把包发布到 npm（公开）**，下一轮构建自动收录 |
| 精选目录（人工策展） | `iasiv5/dsh-m` 仓库里的 `registry.json` | 向该仓库提 PR，往 `plugins` 数组加一条 |

本包已按公开 npm 包的要求整理好（无 `private`、有 `license` / `keywords` / `engines` / `publishConfig.access=public`，`npm pack --dry-run` 验证过 tarball）。剩下的是需要账号的两步。

## 第 1 步：发布到 npm（进社区目录）

本机当前**未登录 npm**（`npm whoami` → `ENEEDAUTH`，也没有 `~/.npmrc`），所以需要先认证。任选一种：

```powershell
# A. 交互登录（会打开浏览器，或要求输入一次性密码）
npm login

# B. 用网页生成的只读/发布 token（在 npmjs.com → Access Tokens 创建 Classic Token，权限 Publish）
"//registry.npmjs.org/:_authToken=npm_xxxxxxxx" | Out-File -Encoding ascii "$env:USERPROFILE\.npmrc"
```

然后发布：

```powershell
cd D:\deepseekHarness\Dsh_Project\plugins\dsh-session-trash-bin
npm publish            # publishConfig 已声明 registry + access=public
npm view dsh-session-trash-bin version
```

发布前自检：`npm pack --dry-run`，应只打出
`index.js`、`client.js`、`cordis.patch.yml`、`icon.svg`、`locale/*.json`、`docs/*.png`、`README.md`、`LICENSE`、`CHANGELOG.md`
（实测 package 198 kB / unpacked 243 kB）。

发布后社区目录按每日节奏更新；当天验证可直接查上游清单：

```powershell
curl.exe -s https://unpkg.com/dsh-plugin-catalog@latest/index.json | Select-String 'dsh-session-trash-bin'
```

## 第 2 步：进精选目录（可选，需要 GitHub）

向 [iasiv5/dsh-m](https://github.com/iasiv5/dsh-m) 提 PR，在 `registry.json` 的 `plugins` 数组里加一条：

```json
{
  "id": "dsh-session-trash-bin",
  "name": "会话回收站",
  "description": "删除会话先进回收站：按工作区分组、可恢复或彻底删除，保留 15 天后自动清理，支持一键清空。",
  "category": "session",
  "tags": ["会话", "回收站", "删除"],
  "source": "npm",
  "npm": "dsh-session-trash-bin",
  "github": "<你的 GitHub 用户名>/dsh-session-trash-bin",
  "screenshots": ["docs/trash-grouped.png", "docs/confirm-empty.png", "docs/trash-empty.png"],
  "icon": "https://cdn.jsdelivr.net/npm/dsh-session-trash-bin@1/icon.svg"
}
```

`screenshots` 与 `icon` 的规约见 dsh-m 仓库的 `docs/registry-copy-guide.md`；`github` 字段需要同时有公开仓库（截图走 `raw.githubusercontent.com` 的 `docs/` 路径，或按该指南使用 jsDelivr）。

## 发布完成后

- 本地 profile 里已装的是 `link:` 安装（指向 `plugins/dsh-session-trash-bin`）。别人用 npm 版本时，市场卡片会显示「已安装 / 可升级」，两者互不冲突。
- 升级本插件：改 `package.json` 的 `version`、更新 `CHANGELOG.md`，再 `npm publish`。
