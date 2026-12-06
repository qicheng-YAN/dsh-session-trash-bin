# 发布方式（不只 npm）

仓库地址：`git@github.com:qicheng-YAN/dsh-session-trash-bin.git`（公开、默认分支 `main`、当前为空仓库）。
本地已初始化 git（分支 `main`，tag `v1.0.0`，工作树干净）并配置好远程 `origin` 与专用 SSH key。

DSH 插件市场（`dsh-m`）有**两个目录**：

| 目录 | 数据来源 | 收录方式 |
| --- | --- | --- |
| 精选目录（36 条，人工策展） | `iasiv5/dsh-m` 仓库的 `registry.json`，条目 `source` 支持 `npm` **或 `github`** | 提 PR；一次性人工审核 |
| 社区目录（6000+ 条） | npm 包 `dsh-plugin-catalog`（每日从 npm 构建） | 只能通过公开的 npm 包收录 |

所以**不发 npm 也能进市场**：走精选目录的 `github` 源即可。

## 第 1 步：把代码推到 GitHub

本机已生成专用 SSH key：`~/.ssh/dsh_plugin_deploy`（无口令），并在 `~/.ssh/config` 里为 `github.com` 指定了它。

把下面这把**公钥**加到 GitHub（Settings → SSH and GPG keys → New SSH key）：

```
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAILJIuTQfAlNRXae+W2ThQ42PLijpGBIQlUorPDvMc5tZ dsh-session-trash-bin
```

加好后执行（或让 Agent 执行）：

```powershell
cd D:\deepseekHarness\Dsh_Project\plugins\dsh-session-trash-bin
git push -u origin main --tags
```

## 第 2 步：给 `iasiv5/dsh-m` 提 PR

编辑该仓库的 `registry.json`，在 `plugins` 数组里加入下面这条（位置随意，建议按 category 归到 `session` 附近）：

```json
{
  "id": "dsh-session-trash-bin",
  "name": "会话回收站",
  "description": "删除会话先进回收站：按工作区分组、可恢复或彻底删除，保留 15 天后自动清理，支持一键清空。",
  "category": "session",
  "tags": ["会话", "回收站", "删除"],
  "source": "github",
  "github": "qicheng-YAN/dsh-session-trash-bin",
  "screenshots": ["docs/trash-grouped.png", "docs/confirm-empty.png", "docs/trash-empty.png"],
  "homepage": "https://github.com/qicheng-YAN/dsh-session-trash-bin"
}
```

约定（已核对 `dsh-m` 实现）：

- `github` 源安装时解析默认分支 HEAD 并**锁定 40 位 commit SHA**（`github:owner/repo#<sha>`），升级靠新 commit；
- `screenshots` 写仓库内相对路径，详情页通过 `raw.githubusercontent.com/<repo>/HEAD/<path>` 读取；
- `icon` 可省略；`homepage` 指向 GitHub 仓库。

### PR 标题

```
feat(registry): add dsh-session-trash-bin (会话回收站, github source)
```

### PR 正文

```markdown
### 插件

**会话回收站 / dsh-session-trash-bin** — 为 Web GUI 补上「删除会话 → 回收站」：

- 会话「⋯」菜单新增「删除会话」，删除时先归档再移走日志目录（不是简单隐藏）；
- 侧栏「回收站」入口 + 主区域回收站页，按工作区分组、组按最近删除时间倒序；
- 每条会话一行、带边框，右侧「恢复 / 彻底删除」两个图标；
- 保留 15 天（`retentionDays` 可配），到期自动彻底删除；右上「清空回收站」在页面正中弹窗确认（确认左、取消右）；
- 长列表独立滚动，标题与工作区小标题吸顶。

### 类型

- [x] 插件（plugin / bundle）
- 目录：精选（curated registry）

### 清单

- [x] 源码仓库公开：https://github.com/qicheng-YAN/dsh-session-trash-bin
- [x] README 含安装、配置、数据位置与限制说明
- [x] 截图 3 张（docs/）
- [x] LICENSE（MIT）
- [x] 在 DSH 0.2.2-rc.5 上本地实测：删除、恢复、单条彻底删除、清空、30→15 天清扫、分组排序

### 备注

`source` 使用 `github` 源（未发布到 npm）；安装 spec 会被锁定到 commit SHA。
```

## 别人怎么装

市场里一键安装，等效于：

```
install_bundle("github:qicheng-YAN/dsh-session-trash-bin#<sha>")
```

## 备选：tarball 分发（不进市场）

已生成 `dsh-session-trash-bin-1.0.0.tgz`（194 KB）。同事装：

```
install_bundle("D:\\path\\to\\dsh-session-trash-bin-1.0.0.tgz")
```

也可把 tgz 传到 GitHub Releases，用 HTTPS 链接安装（`plugin_manager` 支持 tarball URL 这种 spec）。

## 备选：npm（社区目录唯一入口）

本机 `www.npmjs.com` 被 403 拦截（WAF），只能走 registry API：

```powershell
npm adduser --auth-type=legacy   # 注册（账号不存在则创建）
npm login  --auth-type=legacy    # 已注册时
npm publish
```

注册后邮箱验证链接指向 `www.npmjs.com`，本机打不开 → 用手机流量点验证。社区目录每日构建，次日可搜。

## 路线对比

| | 能在市场里搜到 | 需要账号 | 更新方式 |
| --- | --- | --- | --- |
| GitHub + 精选 PR | 是（精选目录） | GitHub（已有） | push 新 commit |
| tarball | 否 | 无 | 重新发包 |
| npm | 是（社区 + 精选） | npm | `npm publish` 新版本 |

## 版本纪律

发布新版本：改 `package.json` 的 `version` → 更新 `CHANGELOG.md` → `git tag vX.Y.Z && git push --tags`；github 源无需改 registry 条目（安装时按 HEAD 重新锁 SHA），npm 源需再 `npm publish`。
