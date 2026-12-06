# 发布方式（不只 npm）

DSH 插件市场（`dsh-m`）有**两个目录**：

| 目录 | 数据来源 | 收录方式 |
| --- | --- | --- |
| 精选目录（36 条，人工策展） | `iasiv5/dsh-m` 仓库的 `registry.json`，条目 `source` 支持 `npm` **或 `github`** | 提 PR；一次性人工审核 |
| 社区目录（6000+ 条） | npm 包 `dsh-plugin-catalog`（每日从 npm 构建） | 只能通过公开的 npm 包收录 |

所以**不发 npm 也能进市场**，走精选目录的 github 源即可。当前仓库已经 `git init` 并完成首个提交（分支 `main`，commit `9a0fe50`），推上 GitHub 就能提 PR。

## 路线 A（推荐）：GitHub 仓库 + 精选目录

### A1. 推到 GitHub（你操作，一次性）

在 GitHub 新建**空**仓库 `dsh-session-trash-bin`，然后：

```powershell
cd D:\deepseekHarness\Dsh_Project\plugins\dsh-session-trash-bin
git remote add origin https://github.com/<你的用户名>/dsh-session-trash-bin.git
git push -u origin main
```

### A2. 给 `iasiv5/dsh-m` 提 PR

在其 `registry.json` 的 `plugins` 数组里加一条（把 `<你的用户名>` 换成实际值）：

```json
{
  "id": "dsh-session-trash-bin",
  "name": "会话回收站",
  "description": "删除会话先进回收站：按工作区分组、可恢复或彻底删除，保留 15 天后自动清理，支持一键清空。",
  "category": "session",
  "tags": ["会话", "回收站", "删除"],
  "source": "github",
  "github": "<你的用户名>/dsh-session-trash-bin",
  "screenshots": ["docs/trash-grouped.png", "docs/confirm-empty.png", "docs/trash-empty.png"],
  "homepage": "https://github.com/<你的用户名>/dsh-session-trash-bin"
}
```

约定（已核对 `dsh-m` 实现）：

- github 源安装时会解析默认分支 HEAD 并**锁定 40 位 commit SHA**（`github:owner/repo#<sha>`），升级靠新 commit；
- `screenshots` 写仓库内相对路径，详情页通过 `raw.githubusercontent.com/<repo>/HEAD/<path>` 读取；
- `icon` 可省略，或放仓库里的 `icon.svg` 用同样规则。

### A3. 别人怎么装

市场里搜到后一键安装，等效于：

```
install_bundle("github:<你的用户名>/dsh-session-trash-bin#<sha>")
```

## 路线 B：tarball 分发（不进市场，最省事）

已生成 `dsh-session-trash-bin-1.0.0.tgz`（194 KB，含 README、截图、license）。同事装：

```
install_bundle("D:\\path\\to\\dsh-session-trash-bin-1.0.0.tgz")
```

也可以把 tgz 传成 GitHub Releases 资产，用 HTTPS 链接安装（`plugin_manager` 支持 tarball URL 这一种 spec）。缺点是更新要手动换包。

## 路线 C：npm（进社区目录的唯一路径）

进 6000+ 条的社区目录必须公开 npm 包，且需要 npm 账号。本机 `www.npmjs.com` 被 403 拦截（WAF），只能：

```powershell
npm adduser --auth-type=legacy   # registry API 注册（账号不存在则创建）
npm login  --auth-type=legacy    # 已注册时
npm publish
```

注册后的邮箱验证链接指向 `www.npmjs.com`，本机打不开 → 用手机流量点验证。

## 三条路线对比

| | 能在市场里搜到 | 需要账号 | 更新方式 | 备注 |
| --- | --- | --- | --- | --- |
| A. GitHub + 精选 PR | 是（精选目录） | GitHub | push 新 commit + 更新条目 | 推荐；不动 npm |
| B. tarball | 否 | 无 | 重新发包 | 适合团队内部分发 |
| C. npm | 是（社区 + 可选精选） | npm | `npm publish` 新版本 | 社区目录唯一入口 |

## 版本纪律

发布新版本时：改 `package.json` 的 `version` → 更新 `CHANGELOG.md` → 打 git tag（`git tag v1.0.1 && git push --tags`）；走 npm 路线则再加一步 `npm publish`。
