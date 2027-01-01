;(() => {
  const container = document.currentScript.dataset.gtm
  const key = 'cookie-consent-history'
  const version = 'v3'
  const lifetime = 180 * 86400000
  const panel = document.getElementById('cookie-panel')
  const settings = document.getElementById('cookie-settings')
  const status = document.getElementById('cookie-status')
  const reject = document.getElementById('cookie-reject')
  const accept = document.getElementById('cookie-accept')
  let started = false

  // 直接记录当前页面的提示和选项，避免文案更新后仍复用旧授权。
  const message = panel.querySelector('p').textContent.trim()
  const choices = [reject.textContent.trim(), accept.textContent.trim()]

  function readHistory() {
    // 旧版只保存了布尔值和时间，不能据此还原用户当时看到的内容。
    if (localStorage.getItem('cookie-choice:v1') !== null) localStorage.removeItem('cookie-choice:v1')
    const raw = localStorage.getItem(key)
    if (!raw) return []
    let records
    try { records = JSON.parse(raw) } catch { return [] }
    if (!Array.isArray(records)) return []
    const now = Date.now()
    const recent = records.filter(r => Number.isFinite(r?.timestamp) &&
      r.timestamp <= now && now - r.timestamp < lifetime)
    if (recent.length !== records.length) {
      if (recent.length) localStorage.setItem(key, JSON.stringify(recent))
      else localStorage.removeItem(key)
    }
    return recent
  }

  function currentChoice(records) {
    const last = records.at(-1)
    if (last?.version !== version || last.message !== message ||
        JSON.stringify(last.choices) !== JSON.stringify(choices)) return
    if (last.decision === 'denied' || last.decision === 'withdrawn') return false
    if (last.decision === 'granted') return true
  }

  function readChoice() {
    try { return currentChoice(readHistory()) } catch {
      // 浏览器禁用本地存储时保持关闭。
      return undefined
    }
  }

  function permissions(allow) {
    const value = allow ? 'granted' : 'denied'
    return {
      ad_storage: value, ad_user_data: value,
      ad_personalization: 'denied', analytics_storage: 'denied',
    }
  }

  function apply(allow) {
    if (!container || started === allow) return
    if (!allow) {
      window.gtag('consent', 'update', permissions(false))
      // 已执行的容器无法通过删除 script 停止，重新载入后回到无标签状态。
      location.reload()
      return
    }
    started = true
    window.dataLayer = window.dataLayer || []
    window.gtag = function () { window.dataLayer.push(arguments) }
    window.gtag('consent', 'default', permissions(false))
    window.gtag('consent', 'update', permissions(true))
    window.gtag('js', new Date())
    window.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'})
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + container
    document.head.append(script)
  }

  function sync() {
    const choice = readChoice()
    panel.hidden = choice !== undefined
    status.hidden = true
    apply(choice === true)
  }

  function choose(allow) {
    try {
      const records = readHistory()
      const decision = allow ? 'granted' : currentChoice(records) ? 'withdrawn' : 'denied'
      records.push({
        version, decision, timestamp: Date.now(), message, choices,
        notice: status.hidden ? '' : status.textContent,
        purposes: ['ad_measurement'], permissions: permissions(allow),
      })
      localStorage.setItem(key, JSON.stringify(records))
    } catch {
      // 写入失败时不启用衡量，撤回时尽力清除原有授权。
      if (!allow) {
        try { localStorage.removeItem(key) } catch {}
      }
      if (allow) {
        status.textContent = started ? '浏览器无法保存新选择。' : '浏览器无法保存选择，广告衡量保持关闭。'
        status.hidden = false
        return
      }
    }
    panel.hidden = true
    settings.focus({preventScroll:true})
    apply(allow)
  }

  settings.hidden = false
  settings.onclick = () => {
    const choice = readChoice()
    status.textContent = choice ? '当前已允许广告衡量，可选择拒绝以撤回同意。' : '当前未允许广告衡量。'
    status.hidden = false
    panel.hidden = false
    reject.focus({preventScroll:true})
  }
  reject.onclick = () => choose(false)
  accept.onclick = () => choose(true)
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync()
  })
  window.addEventListener('pageshow', event => { if (event.persisted) sync() })
  sync()
})()
