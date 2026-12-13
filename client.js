/**
 * Browser half of dsh-session-trash-bin.
 *
 * Registers three surfaces:
 *  - a `删除会话` row in the Session "..." menu (`sidebar.workspaces.session.menu.item`),
 *  - a `回收站` entry in the sidebar rail (`sidebar.panellist`, whose id also selects the panel),
 *  - the recycle-bin page itself (`main`, keyed).
 *
 * Every operation goes through the Host route `POST api/session.trash`; the page groups
 * entries by Workspace, newest deletion first, and offers restore / permanent delete per
 * row plus an "empty the bin" confirmation dialog.
 */

window.__ModuleLoader__.load({
  id: 'dsh-session-trash-bin',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'sessionTrash'
    const PANEL_ID = 'session-trash'
    const ROUTE = 'api/session.trash'
    const DAY = 86_400_000

    const LOCALE = {
      zh: {
        panel: '回收站',
        title: '回收站',
        subtitle: '删除的会话会保留 {days} 天，到期后自动彻底删除。',
        empty: '回收站是空的',
        emptyHint: '在会话右侧的“…”菜单里选择“删除会话”，会话就会出现在这里。',
        deletedAt: '删除于',
        expiresIn: '剩余',
        days: '天',
        restore: '恢复',
        restoreHint: '恢复到原工作区',
        deleteForever: '彻底删除',
        deleteForeverHint: '永久删除，无法恢复',
        emptyBin: '清空回收站',
        confirmTitle: '确认删除全部会话？',
        confirmBody: '回收站中的 {count} 个会话将被永久删除，且无法恢复。',
        confirm: '确认',
        cancel: '取消',
        deleteSession: '删除会话',
        moved: '已移入回收站',
        restored: '已恢复会话',
        purged: '已彻底删除',
        emptied: '回收站已清空',
        failed: '操作失败',
        ungrouped: '未分组工作区',
        untitled: '未命名会话',
        count: '{count} 个会话',
        more: '展开其余 {count} 个',
        less: '收起',
        loading: '正在读取回收站…'
      },
      en: {
        panel: 'Recycle bin',
        title: 'Recycle bin',
        subtitle: 'Deleted sessions stay here for {days} days, then are removed automatically.',
        empty: 'The recycle bin is empty',
        emptyHint: 'Choose “Delete session” from a session’s “…” menu and it will show up here.',
        deletedAt: 'Deleted',
        expiresIn: 'Expires in',
        days: 'd',
        restore: 'Restore',
        restoreHint: 'Restore to its workspace',
        deleteForever: 'Delete permanently',
        deleteForeverHint: 'Delete forever, cannot be undone',
        emptyBin: 'Empty recycle bin',
        confirmTitle: 'Delete all sessions?',
        confirmBody: 'All {count} sessions in the recycle bin will be permanently deleted and cannot be recovered.',
        confirm: 'Confirm',
        cancel: 'Cancel',
        deleteSession: 'Delete session',
        moved: 'Moved to the recycle bin',
        restored: 'Session restored',
        purged: 'Deleted permanently',
        emptied: 'Recycle bin emptied',
        failed: 'Operation failed',
        ungrouped: 'Ungrouped workspace',
        untitled: 'Untitled session',
        count: '{count} sessions',
        more: 'Show {count} more',
        less: 'Collapse',
        loading: 'Reading the recycle bin…'
      }
    }

    const CSS = `
.dsh-trash-page{display:flex;flex:1 1 auto;flex-direction:column;box-sizing:border-box;height:100%;min-height:0;overflow:hidden;padding:20px 24px 0;font-family:var(--dsw-font-family,system-ui,-apple-system,"Segoe UI",sans-serif);font-size:var(--dsw-font-s-14-font-size,14px);line-height:20px;color:var(--dsw-alias-label-primary,#1f2329)}
.dsh-trash-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:20px}
.dsh-trash-heading{display:flex;flex-direction:column;gap:6px}
.dsh-trash-title{font-size:var(--dsw-font-m-18-font-size,16px);font-weight:600;line-height:26px;color:var(--dsw-alias-label-primary,#1f2329)}
.dsh-trash-subtitle{font-size:var(--dsw-font-xs-13-font-size,13px);color:var(--dsw-alias-label-tertiary,#86909c)}
.dsh-trash-emptybin{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2,#e5e6eb);border-radius:var(--dsw-radius-sm,6px);background:transparent;font:inherit;font-size:var(--dsw-font-xs-13-font-size,13px);color:var(--dsw-alias-label-secondary,#4e5969);cursor:pointer}
.dsh-trash-emptybin:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04));color:var(--dsw-alias-state-error-primary,#f43146);border-color:var(--dsw-alias-state-error-primary,#f43146)}
.dsh-trash-emptybin:disabled{opacity:.45;cursor:default}
.dsh-trash-body{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:0 0 40px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2,#c9cdd4) transparent}
.dsh-trash-body::-webkit-scrollbar{width:10px;height:10px}
.dsh-trash-body::-webkit-scrollbar-track{background:transparent}
.dsh-trash-body::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2,#c9cdd4);border-radius:8px;border:3px solid transparent;background-clip:content-box}
.dsh-trash-body::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-border-l4,#c9cdd4);background-clip:content-box}
.dsh-trash-groups{display:flex;flex-direction:column;gap:18px}
.dsh-trash-group{display:flex;flex-direction:column;gap:10px;padding:10px 12px 12px;border:1px solid var(--dsw-alias-border-l2,#e5e6eb);border-radius:var(--dsw-radius-lg,10px);background:var(--dsw-alias-bg-base,#fff)}
.dsh-trash-grouphead{display:flex;align-items:baseline;gap:8px;min-width:0;padding:0 2px}
.dsh-trash-groupname{font-size:var(--dsw-font-xs-13-font-size,13px);font-weight:600;color:var(--dsw-alias-label-primary,#1f2329);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-trash-grouppath{font-size:var(--dsw-font-xxs-12-font-size,12px);color:var(--dsw-alias-label-tertiary,#86909c);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:rtl;text-align:left}
.dsh-trash-groupcount{font-size:var(--dsw-font-xxs-12-font-size,12px);color:var(--dsw-alias-label-tertiary,#86909c);white-space:nowrap}
.dsh-trash-rows{display:flex;flex-direction:column;gap:8px}
.dsh-trash-more{display:flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 10px;border:1px dashed var(--dsw-alias-border-l2,#e5e6eb);border-radius:var(--dsw-radius-sm,6px);background:transparent;font:inherit;font-size:var(--dsw-font-xxs-12-font-size,12px);color:var(--dsw-alias-label-tertiary,#86909c);cursor:pointer}
.dsh-trash-more:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.03));border-color:var(--dsw-alias-border-l4,#c9cdd4);color:var(--dsw-alias-label-secondary,#4e5969)}
.dsh-trash-more__chevron{display:inline-flex;transition:transform .16s ease}
.dsh-trash-more--open .dsh-trash-more__chevron{transform:rotate(180deg)}
.dsh-trash-row{display:flex;align-items:center;gap:12px;padding:10px 12px 10px 14px;border:1px solid var(--dsw-alias-border-l2,#e5e6eb);border-radius:var(--dsw-radius-lg,10px);background:var(--dsw-alias-bg-secondary,rgba(0,0,0,.02))}
.dsh-trash-row:hover{border-color:var(--dsw-alias-border-l4,#c9cdd4);background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.03))}
.dsh-trash-rowmain{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.dsh-trash-rowtitle{font-size:var(--dsw-font-s-14-font-size,14px);color:var(--dsw-alias-label-primary,#1f2329);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-trash-rowmeta{font-size:var(--dsw-font-xxs-12-font-size,12px);color:var(--dsw-alias-label-tertiary,#86909c);display:flex;gap:8px;flex-wrap:wrap}
.dsh-trash-rowactions{display:flex;align-items:center;gap:4px;flex:none}
.dsh-trash-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary,#4e5969);cursor:pointer}
.dsh-trash-iconbtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-primary,#1f2329)}
.dsh-trash-iconbtn--danger:hover{color:var(--dsw-alias-state-error-primary,#f43146);background:var(--dsw-alias-interactive-bg-hover-danger,rgba(244,49,70,.1))}
.dsh-trash-menuitem{display:flex;align-items:center;gap:6px;width:100%;min-height:34px;padding:6px 8px;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary,#1f2329);font-family:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}
@media (hover:hover){.dsh-trash-menuitem:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04))}}
.dsh-trash-menuitem:focus-visible{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04));outline:none}
.dsh-trash-menuitem:disabled{opacity:.4;cursor:default}
.dsh-trash-menuitem__icon{display:inline-flex;flex:none;align-items:center;justify-content:center;width:14px;height:14px;color:var(--dsw-alias-menu-icon,currentColor)}
.dsh-trash-menuitem__icon svg{flex:none}
.dsh-trash-menuitem__label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsh-trash-menuitem--danger{color:var(--dsw-alias-state-error-primary,#f43146);font-size:13.5px;line-height:21px}
.dsh-trash-menuitem--danger .dsh-trash-menuitem__icon{color:var(--dsw-alias-state-error-primary,#f43146)}
@media (hover:hover){.dsh-trash-menuitem--danger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-danger,rgba(244,49,70,.1))}}
.dsh-trash-menuitem--danger:focus-visible{background:var(--dsw-alias-interactive-bg-hover-danger,rgba(244,49,70,.1))}
.dsh-trash-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:72px 16px;text-align:center;color:var(--dsw-alias-label-tertiary,#86909c)}
.dsh-trash-emptytitle{font-size:var(--dsw-font-s-14-font-size,14px);color:var(--dsw-alias-label-secondary,#4e5969)}
.dsh-trash-emptyhint{font-size:var(--dsw-font-xxs-12-font-size,12px);max-width:380px}
.dsh-trash-backdrop{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.35))}
.dsh-trash-dialog{box-sizing:border-box;width:380px;max-width:calc(100vw - 48px);padding:20px;border-radius:var(--dsw-radius-panel,12px);background:var(--dsw-alias-bg-base,#fff);box-shadow:var(--dsw-shadow-lv3,0 8px 28px rgba(0,0,0,.2));font-family:var(--dsw-font-family,system-ui,sans-serif);color:var(--dsw-alias-label-primary,#1f2329)}
.dsh-trash-dialogtitle{font-size:var(--dsw-font-base-16-font-size,16px);font-weight:600;line-height:24px;margin-bottom:10px}
.dsh-trash-dialogbody{font-size:var(--dsw-font-s-14-font-size,14px);line-height:22px;color:var(--dsw-alias-label-secondary,#4e5969)}
.dsh-trash-dialogactions{display:flex;justify-content:flex-end;gap:8px;margin-top:20px}
.dsh-trash-btn{height:32px;padding:0 16px;border-radius:var(--dsw-radius-sm,6px);font:inherit;font-size:var(--dsw-font-s-14-font-size,14px);cursor:pointer}
.dsh-trash-btn--ghost{border:1px solid var(--dsw-alias-border-l2,#e5e6eb);background:transparent;color:var(--dsw-alias-label-secondary,#4e5969)}
.dsh-trash-btn--ghost:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04))}
.dsh-trash-btn--danger{border:1px solid transparent;background:var(--dsw-alias-state-error-primary,#f43146);color:#fff}
.dsh-trash-btn--danger:hover{opacity:.9}
.dsh-trash-toast{position:fixed;left:50%;bottom:48px;transform:translateX(-50%);z-index:2147483001;max-width:420px;padding:9px 16px;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-overlay,#1f2329);color:#fff;font-family:var(--dsw-font-family,system-ui,sans-serif);font-size:var(--dsw-font-xs-13-font-size,13px);box-shadow:var(--dsw-shadow-lv2,0 4px 16px rgba(0,0,0,.18))}
.dsh-trash-toast--error{background:var(--dsw-alias-state-error-primary,#f43146)}
`

    /**
     * Read a translated string with `{name}` substitution.
     * @param t - bound locale lookup.
     * @param key - dictionary key.
     * @param values - substitution values.
     * @returns the resolved text.
     */
    function text(t, key, values) {
      let result = typeof t === 'function' ? t(key) : key
      if (typeof result !== 'string' || result === key) {
        result = LOCALE.en[key] !== undefined ? LOCALE.en[key] : (LOCALE.zh[key] !== undefined ? LOCALE.zh[key] : key)
      }
      if (values !== undefined) {
        for (const name of Object.keys(values)) result = result.split(`{${name}}`).join(String(values[name]))
      }
      return result
    }

    /** @param error - any rejection. @returns a display message. */
    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    /** @returns a tiny observable store shared by the menu row, the page and the toast. */
    function createStore() {
      let snapshot = { status: 'idle', entries: [], retentionDays: 15, error: '', notice: null }
      const listeners = new Set()
      let noticeTimer = 0
      const emit = () => { for (const listener of Array.from(listeners)) listener() }
      const set = (patch) => { snapshot = Object.assign({}, snapshot, patch); emit() }
      const request = async (op, extra) => {
        const response = await fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(Object.assign({ op }, extra)),
        })
        let data = null
        try { data = await response.json() } catch { data = null }
        if (!response.ok || data === null || data.ok !== true) {
          throw new Error(data && data.error ? data.error : `HTTP ${response.status}`)
        }
        set({
          entries: Array.isArray(data.entries) ? data.entries : [],
          retentionDays: typeof data.retentionDays === 'number' ? data.retentionDays : 15,
        })
        return data
      }
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        async load() {
          set({ status: 'loading' })
          try {
            await request('list')
            set({ status: 'ready', error: '' })
          } catch (error) {
            set({ status: 'ready', error: messageOf(error) })
          }
        },
        notify(notice) {
          set({ notice })
          if (noticeTimer !== 0) clearTimeout(noticeTimer)
          noticeTimer = setTimeout(() => { set({ notice: null }) }, 4000)
        },
        async run(op, extra) {
          try {
            await request(op, extra)
            return true
          } catch (error) {
            set({ error: messageOf(error) })
            return false
          }
        },
      }
    }

    /** @returns a subscription hook over the shared store. */
    function useStore(store) {
      const [snapshot, setSnapshot] = React.useState(store.getSnapshot())
      React.useEffect(() => store.subscribe(() => setSnapshot(store.getSnapshot())), [store])
      return snapshot
    }

    /** @param props - icon size. @returns the trash glyph. */
    function TrashIcon({ size }) {
      const edge = size || 16
      return h('svg', {
        viewBox: '0 0 16 16', width: edge, height: edge, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.3,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M2.5 4.5h11' }),
      h('path', { d: 'M6 4.5V3h4v1.5' }),
      h('path', { d: 'M4 4.5l.7 8.2a1 1 0 0 0 1 .8h4.6a1 1 0 0 0 1-.8l.7-8.2' }),
      h('path', { d: 'M6.6 7.2v3.6M9.4 7.2v3.6' }))
    }

    /** @param props - icon size. @returns the restore (undo arrow) glyph. */
    function RestoreIcon({ size }) {
      const edge = size || 16
      return h('svg', {
        viewBox: '0 0 16 16', width: edge, height: edge, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.3,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M3.2 7.6a4.8 4.8 0 1 1 1.4 4.5' }),
      h('path', { d: 'M3 3.6v4h4' }))
    }

    /** @param props - icon size. @returns the chevron glyph used by the group expander. */
    function ChevronIcon({ size }) {
      const edge = size || 16
      return h('svg', {
        viewBox: '0 0 16 16', width: edge, height: edge, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.4,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M4 6.2 8 10l4-3.8' }))
    }

    /**
     * Sidebar rail icon; the sidebar owns the button, label and selected state.
     * @param props - requested edge and whether the panel is selected.
     * @returns the glyph.
     */
    function TrashPanelIcon({ size }) {
      return h(TrashIcon, { size: size || 18 })
    }

    /**
     * The `删除会话` row inside a Session's "..." menu.
     * @param props - row owner props plus the menu-open hook.
     * @returns the menu row.
     */
    function DeleteSessionMenuItem(props) {
      const store = props.store
      const t = props.t
      const menu = props.useMenuOpenState
      const [, setMenuOpen] = typeof menu === 'function' ? menu() : [false, () => {}]
      const pending = React.useRef(false)
      const onClick = React.useCallback(() => {
        setMenuOpen(false)
        if (pending.current) return
        pending.current = true
        store.run('delete', { sessionId: props.sessionId, title: props.displayTitle }).then((ok) => {
          pending.current = false
          store.notify({ tone: ok ? 'info' : 'error', text: text(t, ok ? 'moved' : 'failed') })
          void store.load()
        })
      }, [store, t, setMenuOpen, props.sessionId, props.displayTitle])
      return h('button', {
        type: 'button', role: 'menuitem', className: 'dsh-trash-menuitem dsh-trash-menuitem--danger', onClick,
      },
      // The glyph only inks ~74% of its 16px viewBox, while the menu's own
      // icons ink ~84% of theirs; render at 17 inside the 14px slot so the
      // trash can matches the neighbouring items instead of looking squat.
      h('span', { className: 'dsh-trash-menuitem__icon' }, h(TrashIcon, { size: 17 })),
      h('span', { className: 'dsh-trash-menuitem__label' }, text(t, 'deleteSession')))
    }

    /**
     * Confirmation dialog for emptying the whole bin, centered over the app.
     * @param props - open flag, count, labels and handlers.
     * @returns the dialog or null.
     */
    function EmptyBinDialog({ open, count, retentionDays, t, onCancel, onConfirm }) {
      React.useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => { if (event.key === 'Escape') onCancel() }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [open, onCancel])
      if (!open) return null
      return h('div', {
        className: 'dsh-trash-backdrop',
        onClick: (event) => { if (event.target === event.currentTarget) onCancel() },
      }, h('div', { className: 'dsh-trash-dialog', role: 'dialog', 'aria-modal': 'true' },
        h('div', { className: 'dsh-trash-dialogtitle' }, text(t, 'confirmTitle')),
        h('div', { className: 'dsh-trash-dialogbody' }, text(t, 'confirmBody', { count })),
        h('div', { className: 'dsh-trash-dialogactions' },
          h('button', { type: 'button', className: 'dsh-trash-btn dsh-trash-btn--danger', onClick: onConfirm }, text(t, 'confirm')),
          h('button', { type: 'button', className: 'dsh-trash-btn dsh-trash-btn--ghost', onClick: onCancel }, text(t, 'cancel')))))
    }

    /**
     * Group entries by their Workspace, newest deletion first.
     * @param entries - flat host entries.
     * @returns ordered groups.
     */
    function groupByWorkspace(entries) {
      const groups = new Map()
      for (const entry of entries) {
        const key = entry.workspaceId && entry.workspaceId.length > 0
          ? entry.workspaceId
          : `path:${entry.workspacePath || ''}`
        let group = groups.get(key)
        if (group === undefined) {
          group = {
            key,
            title: entry.workspaceTitle || entry.workspacePath || '',
            path: entry.workspacePath || '',
            entries: [],
            latest: 0,
          }
          groups.set(key, group)
        }
        group.entries.push(entry)
        if (entry.deletedAt > group.latest) group.latest = entry.deletedAt
      }
      const ordered = Array.from(groups.values())
      for (const group of ordered) group.entries.sort((left, right) => right.deletedAt - left.deletedAt)
      ordered.sort((left, right) => right.latest - left.latest)
      return ordered
    }

    /** @param stamp - epoch milliseconds. @returns `YYYY-MM-DD HH:mm`. */
    function formatStamp(stamp) {
      const value = new Date(stamp)
      const pad = (input) => String(input).padStart(2, '0')
      return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}`
    }

    /** @param props - one entry plus the page handlers. @returns a single session row. */
    function TrashRow({ entry, retentionDays, t, onRestore, onPurge }) {
      const remaining = Math.max(0, Math.ceil((entry.deletedAt + retentionDays * DAY - Date.now()) / DAY))
      const label = entry.title && entry.title !== entry.sessionId ? entry.title : text(t, 'untitled')
      return h('div', { className: 'dsh-trash-row' },
        h('div', { className: 'dsh-trash-rowmain' },
          h('div', { className: 'dsh-trash-rowtitle', title: entry.title }, label),
          h('div', { className: 'dsh-trash-rowmeta' },
            h('span', null, `${text(t, 'deletedAt')} ${formatStamp(entry.deletedAt)}`),
            h('span', null, `${text(t, 'expiresIn')} ${remaining} ${text(t, 'days')}`))),
        h('div', { className: 'dsh-trash-rowactions' },
          h('button', {
            type: 'button', className: 'dsh-trash-iconbtn', title: text(t, 'restoreHint'),
            'aria-label': text(t, 'restore'), onClick: () => onRestore(entry.sessionId),
          }, h(RestoreIcon, { size: 16 })),
          h('button', {
            type: 'button', className: 'dsh-trash-iconbtn dsh-trash-iconbtn--danger',
            title: text(t, 'deleteForeverHint'), 'aria-label': text(t, 'deleteForever'),
            onClick: () => onPurge(entry.sessionId),
          }, h(TrashIcon, { size: 16 }))))
    }

    /* One workspace keeps the panel short: the newest four deletions stay open,
       the rest wait behind the chevron under the frame. */
    const COLLAPSED_ROWS = 4

    /**
     * One workspace frame: header, at most `COLLAPSED_ROWS` rows, and the expander.
     * @param props - the group plus the page handlers.
     * @returns the frame.
     */
    function WorkspaceGroup({ group, retentionDays, t, onRestore, onPurge }) {
      const [open, setOpen] = React.useState(false)
      const hidden = group.entries.length - COLLAPSED_ROWS
      const visible = open ? group.entries : group.entries.slice(0, COLLAPSED_ROWS)
      return h('div', { className: 'dsh-trash-group' },
        h('div', { className: 'dsh-trash-grouphead' },
          h('span', { className: 'dsh-trash-groupname' }, group.title || text(t, 'ungrouped')),
          h('span', { className: 'dsh-trash-groupcount' }, text(t, 'count', { count: group.entries.length })),
          group.path.length > 0 ? h('span', { className: 'dsh-trash-grouppath', title: group.path }, group.path) : null),
        h('div', { className: 'dsh-trash-rows' }, visible.map((entry) => h(TrashRow, {
          key: entry.sessionId, entry, retentionDays, t, onRestore, onPurge,
        }))),
        hidden > 0 ? h('button', {
          type: 'button',
          className: open ? 'dsh-trash-more dsh-trash-more--open' : 'dsh-trash-more',
          'aria-expanded': open,
          title: text(t, open ? 'less' : 'more', { count: hidden }),
          onClick: () => setOpen(!open),
        },
        h('span', { className: 'dsh-trash-more__chevron' }, h(ChevronIcon, { size: 14 })),
        h('span', null, text(t, open ? 'less' : 'more', { count: hidden }))) : null)
    }

    /**
     * The recycle-bin page.
     * @param props - injected store and translator.
     * @returns the page.
     */
    function TrashPage(props) {
      const store = props.store
      const t = props.t
      const snapshot = useStore(store)
      const [confirming, setConfirming] = React.useState(false)
      React.useEffect(() => { void store.load() }, [store])
      const groups = React.useMemo(() => groupByWorkspace(snapshot.entries), [snapshot.entries])
      const total = snapshot.entries.length
      const onRestore = (sessionId) => {
        void store.run('restore', { sessionId }).then((ok) => {
          store.notify({ tone: ok ? 'info' : 'error', text: text(t, ok ? 'restored' : 'failed') })
        })
      }
      const onPurge = (sessionId) => {
        void store.run('purge', { sessionId }).then((ok) => {
          store.notify({ tone: ok ? 'info' : 'error', text: text(t, ok ? 'purged' : 'failed') })
        })
      }
      const onEmpty = () => {
        setConfirming(false)
        void store.run('empty').then((ok) => {
          store.notify({ tone: ok ? 'info' : 'error', text: text(t, ok ? 'emptied' : 'failed') })
        })
      }

      const header = h('div', { className: 'dsh-trash-header' },
        h('div', { className: 'dsh-trash-heading' },
          h('div', { className: 'dsh-trash-title' }, text(t, 'title')),
          h('div', { className: 'dsh-trash-subtitle' }, text(t, 'subtitle', { days: snapshot.retentionDays }))),
        h('button', {
          type: 'button', className: 'dsh-trash-emptybin', disabled: total === 0,
          title: text(t, 'emptyBin'), onClick: () => setConfirming(true),
        }, h(TrashIcon, { size: 15 }), h('span', null, text(t, 'emptyBin'))))

      let body
      if (groups.length === 0) {
        body = h('div', { className: 'dsh-trash-empty' },
          h(TrashIcon, { size: 32 }),
          h('div', { className: 'dsh-trash-emptytitle' }, text(t, 'empty')),
          h('div', { className: 'dsh-trash-emptyhint' }, text(t, 'emptyHint')))
      } else {
        body = h('div', { className: 'dsh-trash-groups' }, groups.map((group) =>
          h(WorkspaceGroup, {
            key: group.key, group, retentionDays: snapshot.retentionDays, t, onRestore, onPurge,
          })))
      }

      return h('div', { className: 'dsh-trash-page' },
        header,
        snapshot.error ? h('div', { className: 'dsh-trash-subtitle', style: { marginBottom: '12px' } }, snapshot.error) : null,
        h('div', { className: 'dsh-trash-body' }, body),
        h(EmptyBinDialog, {
          open: confirming, count: total, retentionDays: snapshot.retentionDays, t,
          onCancel: () => setConfirming(false), onConfirm: onEmpty,
        }))
    }

    /**
     * Floating notice for the results of menu and page actions.
     * @param props - injected store and translator.
     * @returns the toast or null.
     */
    function TrashToast(props) {
      const snapshot = useStore(props.store)
      if (snapshot.notice === null) return null
      return h('div', {
        className: snapshot.notice.tone === 'error' ? 'dsh-trash-toast dsh-trash-toast--error' : 'dsh-trash-toast',
        role: 'status',
      }, snapshot.notice.text)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        const store = createStore()
        ctx.effect(() => ctx.locale.register(NS, LOCALE), 'session-trash: dictionaries')

        const style = document.createElement('style')
        style.setAttribute('data-dsh-session-trash', '')
        style.textContent = CSS
        document.head.appendChild(style)
        ctx.effect(() => () => { style.remove() }, 'session-trash: styles')

        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item',
          id: 'session-trash.delete',
          order: 300,
          inject: () => ({ store, t }),
        }, DeleteSessionMenuItem))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 40,
          label: () => t('panel'),
          locale: NS,
        }, TrashPanelIcon))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ store, t }),
        }, TrashPage))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-trash.toast',
          inject: () => ({ store }),
        }, TrashToast))
      },
    }
  },
})
