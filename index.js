/**
 * Host half of dsh-session-trash-bin.
 *
 * There is no session-deletion seam in DeepSeek Harness, so this plugin owns one:
 * a "delete" archives the Session through the Workspace registry (hidden from every
 * grouping surface) and then moves the Session's on-disk log directory out of the
 * persistence root into a trash store. Moving the files away is what makes the
 * Session disappear from every list/query surface, and moving them back is what
 * makes "restore" complete. Entries older than the retention window are removed on
 * every read and by a periodic sweep.
 *
 * The browser half talks to `POST /api/session.trash` through the Connection fetch
 * route registry (owner-only, cookie-authenticated, same origin as the Web GUI).
 */

import { promises as fs } from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

export const name = 'session-trash'

/** Connection carries the authenticated fetch-route registry this plugin answers on. */
export const inject = ['connection']

/** Absolute route path; the browser addresses the document-relative form. */
export const SESSION_TRASH_PATH = '/api/session.trash'

/** Browser-relative form of {@link SESSION_TRASH_PATH}. */
export const SESSION_TRASH_ROUTE = SESSION_TRASH_PATH.slice(1)

const DAY = 86_400_000
const SWEEP_INTERVAL = 3_600_000
const MANIFEST_VERSION = 1

/**
 * Apply the Host half.
 * @param ctx - Host context carrying Connection and the Session/Workspace services.
 * @param config - retention window in days (default 15).
 */
export function apply(ctx, config = {}) {
  const retentionDays = Number.isFinite(config.retentionDays) && config.retentionDays > 0
    ? Number(config.retentionDays)
    : 15
  const store = new TrashStore(ctx, retentionDays)

  ctx.effect(
    () => ctx.connection.fetch.register({
      path: SESSION_TRASH_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => handle(store, request),
    }),
    'session-trash: http route',
  )

  const timer = setInterval(() => {
    void store.sweep().catch(() => {})
  }, SWEEP_INTERVAL)
  if (typeof timer.unref === 'function') timer.unref()
  ctx.effect(() => () => { clearInterval(timer) }, 'session-trash: retention sweep timer')

  void store.sweep().catch(() => {})
}

/**
 * Answer one browser call.
 * @param store - the trash store.
 * @param request - authenticated Fetch request whose JSON body names the operation.
 * @returns a JSON response; never throws.
 */
async function handle(store, request) {
  if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405)
  let payload
  try {
    payload = await request.json()
  } catch {
    return json({ ok: false, error: 'invalid JSON body' }, 400)
  }
  const op = payload && typeof payload.op === 'string' ? payload.op : ''
  const sessionId = payload && typeof payload.sessionId === 'string' ? payload.sessionId : ''
  const title = payload && typeof payload.title === 'string' ? payload.title : ''
  try {
    if (op === 'list') return json(await store.list())
    if (op === 'delete') {
      if (sessionId.length === 0) return json({ ok: false, error: 'missing sessionId' }, 400)
      return json(await store.delete(sessionId, title))
    }
    if (op === 'restore') {
      if (sessionId.length === 0) return json({ ok: false, error: 'missing sessionId' }, 400)
      return json(await store.restore(sessionId))
    }
    if (op === 'purge') {
      if (sessionId.length === 0) return json({ ok: false, error: 'missing sessionId' }, 400)
      return json(await store.purge(sessionId))
    }
    if (op === 'empty') return json(await store.empty())
    return json({ ok: false, error: `unknown op ${JSON.stringify(op)}` }, 400)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return json({ ok: false, error: message }, 500)
  }
}

/**
 * Build one JSON response.
 * @param body - serializable payload.
 * @param status - HTTP status.
 * @returns the response.
 */
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Trash store: manifest, moved Session directories, and the retention sweep. */
class TrashStore {
  /**
   * @param ctx - Host context.
   * @param retentionDays - how long a deleted Session stays recoverable.
   */
  constructor(ctx, retentionDays) {
    this.ctx = ctx
    this.retentionDays = retentionDays
    this.queue = Promise.resolve()
  }

  /**
   * Serialize every mutating operation: two tabs must never rewrite the manifest at once.
   * @param task - operation body.
   * @returns the operation result.
   */
  serialized(task) {
    const run = this.queue.then(task, task)
    this.queue = run.then(() => undefined, () => undefined)
    return run
  }

  /** @returns the Session persistence root, derived from a stored Session location. */
  async persistenceRoot() {
    const persistence = this.ctx.get('sessionPersistence')
    if (persistence !== undefined) {
      try {
        const snapshots = await persistence.list()
        for (const snapshot of snapshots) {
          const location = snapshot && snapshot.location && snapshot.location.path
          if (typeof location === 'string' && location.length > 0) {
            return path.dirname(path.dirname(path.dirname(location)))
          }
        }
      } catch { /* fall through to the profile fallback */ }
    }
    const profile = process.env['DSH_PROFILE_DIR']
    if (typeof profile === 'string' && profile.length > 0) return profile
    return path.join(os.homedir(), '.dsh')
  }

  /** @returns the trash home: a sibling of the persistence root, never scanned as a Session. */
  async home() {
    return path.join(path.dirname(await this.persistenceRoot()), '.dsh-session-trash')
  }

  /** @returns the manifest path. */
  async manifestPath() {
    return path.join(await this.home(), 'trash.json')
  }

  /** @returns every live entry, oldest first. */
  async readEntries() {
    try {
      const raw = await fs.readFile(await this.manifestPath(), 'utf8')
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.entries)) return parsed.entries.filter(entry => entry && typeof entry.sessionId === 'string')
    } catch { /* a missing or corrupt manifest starts empty */ }
    return []
  }

  /**
   * Write the manifest atomically.
   * @param entries - entries to persist.
   */
  async writeEntries(entries) {
    const home = await this.home()
    await fs.mkdir(home, { recursive: true })
    const target = await this.manifestPath()
    const temporary = `${target}.${process.pid}.tmp`
    await fs.writeFile(temporary, JSON.stringify({ version: MANIFEST_VERSION, entries }, null, 2), 'utf8')
    await fs.rename(temporary, target)
  }

  /** @returns the trashed-file root. */
  async filesRoot() {
    return path.join(await this.home(), 'files')
  }

  /** @returns the derived projection cache a Session may still occupy. */
  async projectionCachePath(sessionId) {
    return path.join(path.dirname(await this.persistenceRoot()), 'storages', 'session_projcache', 'sessions', `${sessionId}.json`)
  }

  /**
   * Delete one entry's files for good: the moved log directory plus any derived projection cache,
   * then drop its archive flag so the registry carries no stale hidden id.
   * @param entry - entry whose files leave the disk.
   */
  async discardFiles(entry) {
    if (typeof entry.trashedDir === 'string' && entry.trashedDir.length > 0) {
      await fs.rm(entry.trashedDir, { recursive: true, force: true }).catch(() => {})
    }
    await fs.rm(await this.projectionCachePath(entry.sessionId), { force: true }).catch(() => {})
    await this.unarchive(entry.sessionId)
  }

  /**
   * Describe the store to the browser.
   * @returns entries newest first plus the retention window.
   */
  list() {
    return this.serialized(async () => {
      const entries = await this.sweepLocked()
      return { ok: true, retentionDays: this.retentionDays, entries: entries.slice().sort((left, right) => right.deletedAt - left.deletedAt) }
    })
  }

  /**
   * Move one Session into the trash.
   * @param sessionId - the Session to delete.
   * @param providedTitle - title the row already displays, preferred over the stored one.
   * @returns the resulting entry list.
   */
  delete(sessionId, providedTitle = '') {
    return this.serialized(async () => {
      const entries = await this.readEntries()
      if (entries.some(entry => entry.sessionId === sessionId)) {
        return { ok: true, retentionDays: this.retentionDays, entries: entries.slice().sort((left, right) => right.deletedAt - left.deletedAt) }
      }
      const workspace = this.workspaceOf(sessionId)
      const title = providedTitle.length > 0 ? providedTitle : await this.titleOf(sessionId)
      const originalDir = await this.sessionDirOf(sessionId)
      const archived = await this.archive(sessionId)

      let trashedDir
      if (originalDir !== undefined) {
        const destination = path.join(await this.filesRoot(), safeName(sessionId))
        try {
          await moveWithRetry(originalDir, destination)
          trashedDir = destination
        } catch (error) {
          if (archived) await this.unarchive(sessionId)
          throw new Error(`无法移动会话文件（可能仍在使用中）: ${error instanceof Error ? error.message : String(error)}`)
        }
      }

      entries.push({
        sessionId,
        title: title ?? sessionId,
        workspaceId: workspace?.id ?? '',
        workspaceTitle: workspace?.title ?? '',
        workspacePath: workspace?.path ?? '',
        deletedAt: Date.now(),
        originalDir: originalDir ?? '',
        trashedDir: trashedDir ?? '',
      })
      await this.writeEntries(entries)
      return { ok: true, retentionDays: this.retentionDays, entries: entries.slice().sort((left, right) => right.deletedAt - left.deletedAt) }
    })
  }

  /**
   * Put one trashed Session back.
   * @param sessionId - the Session to restore.
   * @returns the resulting entry list.
   */
  restore(sessionId) {
    return this.serialized(async () => {
      const entries = await this.readEntries()
      const entry = entries.find(candidate => candidate.sessionId === sessionId)
      if (entry === undefined) throw new Error('回收站中没有该会话')
      if (entry.originalDir.length > 0 && entry.trashedDir.length > 0) {
        const exists = await pathExists(entry.originalDir)
        if (!exists) {
          await fs.mkdir(path.dirname(entry.originalDir), { recursive: true })
          await moveWithRetry(entry.trashedDir, entry.originalDir)
        }
      } else if (entry.trashedDir.length > 0) {
        await fs.rm(entry.trashedDir, { recursive: true, force: true })
      }
      await this.unarchive(sessionId)
      const remaining = entries.filter(candidate => candidate.sessionId !== sessionId)
      await this.writeEntries(remaining)
      return { ok: true, retentionDays: this.retentionDays, entries: remaining.slice().sort((left, right) => right.deletedAt - left.deletedAt) }
    })
  }

  /**
   * Permanently remove one trashed Session.
   * @param sessionId - the Session to drop.
   * @returns the resulting entry list.
   */
  purge(sessionId) {
    return this.serialized(async () => {
      const entries = await this.readEntries()
      const entry = entries.find(candidate => candidate.sessionId === sessionId)
      if (entry === undefined) throw new Error('回收站中没有该会话')
      await this.discardFiles(entry)
      const remaining = entries.filter(candidate => candidate.sessionId !== sessionId)
      await this.writeEntries(remaining)
      return { ok: true, retentionDays: this.retentionDays, entries: remaining.slice().sort((left, right) => right.deletedAt - left.deletedAt) }
    })
  }

  /**
   * Permanently remove every trashed Session.
   * @returns an empty entry list.
   */
  empty() {
    return this.serialized(async () => {
      const entries = await this.readEntries()
      for (const entry of entries) {
        await this.discardFiles(entry)
      }
      await this.writeEntries([])
      const files = await this.filesRoot()
      await fs.rm(files, { recursive: true, force: true })
      return { ok: true, retentionDays: this.retentionDays, entries: [] }
    })
  }

  /** Drop expired entries; serialized for the periodic timer. */
  sweep() {
    return this.serialized(() => this.sweepLocked())
  }

  /**
   * Drop entries older than the retention window.
   * @returns the surviving entries.
   */
  async sweepLocked() {
    const entries = await this.readEntries()
    const deadline = Date.now() - this.retentionDays * DAY
    const expired = entries.filter(entry => typeof entry.deletedAt === 'number' && entry.deletedAt < deadline)
    if (expired.length === 0) return entries
    for (const entry of expired) {
      await this.discardFiles(entry)
    }
    const survivors = entries.filter(entry => !expired.includes(entry))
    await this.writeEntries(survivors)
    return survivors
  }

  /**
   * Resolve the Session's log directory.
   * @param sessionId - Session to locate.
   * @returns the directory holding its log, or undefined when never materialized.
   */
  async sessionDirOf(sessionId) {
    const persistence = this.ctx.get('sessionPersistence')
    if (persistence === undefined) return undefined
    try {
      const snapshot = await persistence.stat(sessionId)
      const location = snapshot && snapshot.location && snapshot.location.path
      if (typeof location !== 'string' || location.length === 0) return undefined
      return path.dirname(location)
    } catch {
      return undefined
    }
  }

  /**
   * Read the Session title before its files move.
   * @param sessionId - Session to read.
   * @returns the stored title, if any.
   */
  async titleOf(sessionId) {
    const query = this.ctx.get('sessionQuery')
    if (query === undefined) return undefined
    try {
      const title = await query.readTitle(sessionId)
      return typeof title === 'string' && title.length > 0 ? title : undefined
    } catch {
      return undefined
    }
  }

  /**
   * Find the Workspace that owns a Session, for the recycle bin's grouping level.
   * @param sessionId - Session to place.
   * @returns the owning Workspace, if any.
   */
  workspaceOf(sessionId) {
    const registry = this.ctx.get('workspaceRegistry')
    if (registry === undefined) return undefined
    try {
      for (const workspace of registry.list()) {
        if (Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId)) return workspace
      }
    } catch { /* grouping degrades to the ungrouped bucket */ }
    return undefined
  }

  /**
   * Hide the Session from every grouping surface.
   * @param sessionId - Session to archive.
   * @returns whether the archive call succeeded.
   */
  async archive(sessionId) {
    const registry = this.ctx.get('workspaceRegistry')
    if (registry === undefined) return false
    try {
      await registry.archiveSession(sessionId, { stopActivity: true })
      return true
    } catch {
      return false
    }
  }

  /**
   * Show the Session again.
   * @param sessionId - Session to unarchive.
   */
  async unarchive(sessionId) {
    const registry = this.ctx.get('workspaceRegistry')
    if (registry === undefined) return
    try {
      await registry.unarchiveSession(sessionId)
    } catch { /* an unknown Workspace simply leaves nothing to restore */ }
  }
}

/**
 * Rename a directory, retrying once so a Session that is closing can release its handle.
 * @param from - current directory.
 * @param to - destination directory.
 */
async function moveWithRetry(from, to) {
  try {
    await fs.mkdir(path.dirname(to), { recursive: true })
    await fs.rename(from, to)
  } catch (first) {
    await new Promise(resolve => setTimeout(resolve, 400))
    await fs.mkdir(path.dirname(to), { recursive: true })
    await fs.rename(from, to)
    void first
  }
}

/**
 * Check whether a path exists.
 * @param target - path to probe.
 * @returns whether it exists.
 */
async function pathExists(target) {
  try {
    await fs.stat(target)
    return true
  } catch {
    return false
  }
}

/**
 * Make a Session id safe as a directory name while staying recognizable.
 * @param sessionId - raw Session id.
 * @returns a filesystem-safe name.
 */
function safeName(sessionId) {
  return sessionId.replace(/[^A-Za-z0-9._-]/g, '_')
}
