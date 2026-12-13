# 发布与市场收录

## 现状

- 代码仓库（公开）：https://github.com/qicheng-YAN/dsh-session-trash-bin —— 分支 `main`，tag `v1.0.0`、`v1.1.0`（2026-12-13，工作区折叠到 4 条 + 展开箭头）
- 本机已配好 `origin`（SSH）与专用 key `~/.ssh/dsh_plugin_deploy`
- **已实测可安装**：`git ls-remote` 解析到 40 位 SHA → `pnpm add github:qicheng-YAN/dsh-session-trash-bin#<sha>` 13 秒装完 15 个文件（与市场安装路径相同）
- 仓库根已有 `screenshots.json`（市场详情页图库）、`docs/icon-180.png`（180×180 店面图标）

## 收录通道：认准社区目录

DSH 插件市场（dsh-m）有两个分区，**第三方插件只有一个正规入口**：

| 分区 | 数据来源 | 第三方能否投稿 |
| --- | --- | --- |
| 社区目录（6000+） | 开源目录仓库 `awesome-dsh-plugin/awesome-dsh-plugin` → npm 包 `dsh-plugin-catalog`（每日构建）→ dsh-m 默认加载 | ✅ 提 PR |
| 精选目录（36 条） | `iasiv5/dsh-m` 的 `registry.json`，维护者人工策展 | ❌ 官方明确写着「增加第三方插件条目的 PR 会被礼貌关闭」 |

所以**不要**去 iasiv5/dsh-m 提 registry PR —— 那是维护者主动策展的信任面。正确做法是投稿 awesome-dsh-plugin。

## 投稿前必须满足（CI 会拦）

1. `package.json` 声明 `dsh.bundle` 并在仓库根放 `cordis.patch.yml` —— ✅ 已满足；
2. **仓库创建满 1 天** —— ⏳ 仓库建于 2026-12-06，**2026-12-07 之后才能通过 CI**；
3. 仓库加 `dsh-plugin` topic（Settings → Topics）；
4. 描述必须属实、单行、以句号结尾；不得含营销词。

## 投稿步骤

1. fork `awesome-dsh-plugin/awesome-dsh-plugin`；
2. 新增文件 `data/plugins/qicheng-YAN__dsh-session-trash-bin.yml`（内容见下，与 `_market-pr/` 里的同名文件一致）；
3. 提 PR，标题与正文见下；
4. 合并后随每日构建进入 `dsh-plugin-catalog`，市场社区分区即可搜到。

### 条目内容

```yaml
url: https://github.com/qicheng-YAN/dsh-session-trash-bin
name: qicheng-YAN/dsh-session-trash-bin
category: session
description:
  en: "Session recycle bin. Deleting a session from its ⋯ menu moves it into a bin grouped by workspace, where it can be restored or purged; entries expire after 15 days."
  zh: 会话回收站：删除会话时移入回收站，按工作区分组，可恢复或彻底删除，保留 15 天后自动清理。
icon: https://raw.githubusercontent.com/qicheng-YAN/dsh-session-trash-bin/main/docs/icon-180.png
```

`category` 可选值里 `session` 正对，无需纠结（分类选偏了维护者会直接改）。

### PR 标题

```
feat(catalog): add qicheng-YAN/dsh-session-trash-bin (session)
```

### PR 正文

```markdown
### Plugin

**Session recycle bin** — adds a real delete flow to the DSH Web GUI:

- "Delete session" row in the session ⋯ menu: archives the session, then moves its log
  directory out of `<DSH_HOME>/sessions` into a trash store, so it really leaves the disk
  view instead of being hidden;
- a `回收站 / Recycle bin` entry in the sidebar plus a main-panel page grouped by workspace,
  newest deletion first: each workspace is one bordered frame that shows its four newest
  sessions and folds the rest behind a chevron, with restore and permanent-delete icons per row;
- retention 15 days (`retentionDays` configurable), swept on open and hourly;
- "Empty bin" asks for confirmation in a centered dialog.

### Type

- [x] Plugin (bundle) — `dsh.bundle` + `cordis.patch.yml` in the repo root
- [x] Repository is public: https://github.com/qicheng-YAN/dsh-session-trash-bin
- [x] `screenshots.json` at repo root (3 images), `docs/icon-180.png` as storefront icon
- [x] LICENSE (MIT), README with install/config/data-location/limits
- [x] Tested on DSH 0.2.2-rc.5 (Web): delete, restore, single purge, empty-all, retention sweep, grouping order
```

## 别人怎么装

```text
install_bundle("github:qicheng-YAN/dsh-session-trash-bin#<40-hex-sha>")
```

或本地 tarball：`install_bundle("D:\\path\\dsh-session-trash-bin-1.0.0.tgz")`。

## 备选：npm（可选，只为拿到下载量与更稳的安装线路）

npm 名 `dsh-session-trash` 已被他人占用，本包用 `dsh-session-trash-bin`（已确认可用）。本机 `www.npmjs.com` 被 WAF 拦（403），但 `registry.npmjs.org` 可达，只能走 legacy 认证：

```powershell
npm adduser --auth-type=legacy   # 注册（账号不存在则创建）
npm login  --auth-type=legacy    # 已注册时
npm publish
```

注册后的验证邮件链接指向 `www.npmjs.com`，本机打不开 → 用手机流量点开验证。社区目录不要求 npm，发布只是锦上添花。

## 已知网络限制（本机）

- `raw.githubusercontent.com` 与 `cdn.jsdelivr.net` 在本机被阻断（TCP 超时）→ 市场**详情页截图**在本机看不出来；dsh-m 0.9.77 起有 jsDelivr 镜像兜底，但两条腿都在墙外；
- `github.com`、`api.github.com`、`registry.npmjs.org`、`registry.npmmirror.com` 正常 → 社区目录清单（npmmirror 线路）与安装都不受影响。

## 版本纪律

发新版本：改 `package.json` 的 `version` → 更新 `CHANGELOG.md` → `git tag vX.Y.Z && git push --tags`。社区目录按默认分支 HEAD 抓取，条目无需改动；npm 源则需再 `npm publish`。
