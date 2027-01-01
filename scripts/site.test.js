import { expect, test } from 'bun:test'
import worker from '../dist/server/index.js'
import { site } from './site.js'
import { assets } from './assets.js'

const serve = (path, method = 'GET') =>
  worker.fetch(new Request(new URL(path, 'https://example.org'), { method }))

test('构建产物逐文件匹配源码，所有页面的静态引用可访问', async () => {
  const files = await assets()
  for (const [path, [, file]] of files) {
    const response = serve(path.replace(/index\.html$/, ''))
    expect(response.status).toBe(200)
    expect(await response.bytes()).toEqual(await file.bytes())
    if (!path.endsWith('.html')) continue
    const html = await file.text()
    expect(html).not.toMatch(/\{\{\w+\}\}/)
    for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = new URL(link, 'https://example.org' + path.replace(/index\.html$/, ''))
      if (url.origin === 'https://example.org') expect(serve(url.pathname).status).toBe(200)
    }
    expect(response.headers.get('X-Frame-Options')).toBe('DENY')
    expect(response.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'")
  }
})

test('全站提供 Cookie 设置，仅首页和两个自营产品页允许经同意动态加载 GTM', async () => {
  const response = serve('/')
  const home = await response.text()
  const products = ['/chatgpt-plus/', '/chatgpt-pro/']
  if (!site.gtmId) {
    for (const path of products) {
      const product = serve(path)
      expect(await product.text()).not.toMatch(/data-gtm=|googletagmanager.com|cookie-panel/)
      expect(product.headers.get('Content-Security-Policy')).toBe(response.headers.get('Content-Security-Policy'))
    }
    expect(home).not.toContain('googletagmanager.com')
    expect(home).not.toContain('window.dataLayer')
    expect(response.headers.get('Content-Security-Policy')).toBe(serve('/blog/').headers.get('Content-Security-Policy'))
    return
  }
  expect(home).not.toContain('googletagmanager.com/gtm.js')
  expect(home.split('data-gtm="' + site.gtmId + '"')).toHaveLength(2)
  expect(home).toContain('id="cookie-settings"')
  expect(home).toContain('href="https://business.safety.google/privacy/" target="_blank" rel="noopener noreferrer">Google 数据使用说明</a>')
  expect(home).toContain('id="cookie-reject">拒绝</button>')
  expect(home).toContain('id="cookie-accept">允许</button>')
  const meta = home.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1]
  const rules = new Map(meta.split('; ').map(rule => {
    const [name, ...sources] = rule.split(' ')
    return [name, sources]
  }))
  expect(rules.get('script-src')).toEqual(rules.get('script-src-elem').slice(0, -1))
  expect(rules.get('script-src-elem')).toEqual([
    "'self'", 'https://www.googletagmanager.com',
    'https://www.googleadservices.com', 'https://www.google.com',
    'https://googleads.g.doubleclick.net/pagead/',
  ])
  for (const directive of ['img-src', 'connect-src']) {
    const google = rules.get(directive).filter(source => source.startsWith('https://www.google.'))
    expect(new Set(google).size).toBe(187)
    for (const suffix of ['com', 'com.hk', 'com.tw', 'com.sg', 'co.jp', 'co.uk', 'de']) {
      expect(google).toContain(`https://www.google.${suffix}`)
    }
    expect(rules.get(directive)).toContain('https://googleads.g.doubleclick.net')
  }
  expect(rules.get('connect-src')).toContain('https://ad.doubleclick.net')
  expect(rules.get('frame-src')).toEqual(['https://www.googletagmanager.com'])
  expect(response.headers.get('Content-Security-Policy')).toBe(meta + "; frame-ancestors 'none'")
  for (const path of (await assets()).keys()) {
    if (!path.endsWith('.html') || path === '/index.html') continue
    const other = serve(path.endsWith('/index.html') ? path.slice(0,-10) : path)
    const html = await other.text()
    expect(html).toContain('id="cookie-settings"')
    expect(html).toContain('id="cookie-panel"')
    if (products.includes(path.replace(/index\.html$/, ''))) {
      expect(html).toContain('href="' + site.shopUrl + '"')
      expect(html.split('data-gtm="' + site.gtmId + '"')).toHaveLength(2)
      expect(html).not.toContain('googletagmanager.com/gtm.js')
      expect(html).toContain('http-equiv="Content-Security-Policy" content="' + meta + '"')
      expect(other.headers.get('Content-Security-Policy')).toBe(response.headers.get('Content-Security-Policy'))
      continue
    }
    expect(html).not.toMatch(/googletagmanager.com|data-gtm=/)
    expect(other.headers.get('Content-Security-Policy')).toContain("script-src 'self';")
    expect(other.headers.get('Content-Security-Policy')).not.toContain('doubleclick.net')
  }
})

test('首页、博客和静态资源路由', async () => {
  expect(serve('/').status).toBe(200)
  expect(serve('/blog').headers.get('Location')).toBe('/blog/')
  expect(serve('/blog/').status).toBe(200)
  expect(serve('/blog/chatgpt-plus-memory-yinsi-guanli').headers.get('Location')).toBe('/blog/chatgpt-plus-memory-yinsi-guanli.html')
  expect(serve('/app.js?v=23').status).toBe(200)
  expect(await serve('/', 'HEAD').text()).toBe('')
})

test('不公开仓库、脚本、配置或备份，拒绝写请求', () => {
  for (const path of ['/.git/config', '/.openai/hosting.json', '/_headers', '/scripts/dev.js', '/site.config.js', '/themes/' + site.theme + '.css', '/package.json', '/backups/']) {
    expect(serve(path).status).toBe(404)
  }
  expect(serve('/', 'POST').status).toBe(405)
})

test('站点地图与所有页面的规范地址、摘要、结构化数据一致', async () => {
  const origin = site.domain
  const cover = new URL(site.shareImage, origin)
  const response = serve(cover.pathname)
  expect(response.headers.get('Content-Type')).toBe('image/png')
  const png = Buffer.from(await response.arrayBuffer())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  const xml = serve('/sitemap.xml')
  expect(xml.headers.get('Content-Type')).toContain('application/xml')
  const urls = [...(await xml.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1])
  expect(await serve('/robots.txt').text()).toContain('Sitemap: ' + origin + '/sitemap.xml')
  const titles = new Set()
  const summaries = new Set()
  const paths = [...(await assets()).keys()].filter(p => p.endsWith('.html') && p !== '/404.html')
  expect(urls.sort()).toEqual(paths.map(p => origin + p.replace(/index\.html$/, '')).sort())
  for (const url of urls) {
    const path = new URL(url).pathname
    const html = await serve(path).text()
    expect(html.match(/<link rel="canonical"[^>]*>/g)).toEqual([`<link rel="canonical" href="${url}">`])
    expect(html).toContain(`<meta property="og:url" content="${url}">`)
    const title = html.match(/<title>(.+?)<\/title>/)[1]
    const summary = html.match(/<meta name="description" content="([^"]+)">/)[1]
    titles.add(title)
    summaries.add(summary)
    const [page, crumbs] = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])['@graph']
    expect(page.url).toBe(url)
    expect(page.image).toBe(cover.href)
    expect(html).toContain(`<meta property="og:image" content="${cover.href}">`)
    expect(html).toContain(`<meta name="twitter:image" content="${cover.href}">`)
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(Bun.escapeHTML(page.name)).toBe(title)
    expect(page.publisher.name).toBe(site.name)
    expect(Bun.escapeHTML(page.description)).toBe(summary)
    if (path !== '/') expect(crumbs.itemListElement.at(-1).item).toBe(url)
    if (path.endsWith('.html')) {
      expect(page['@type']).toBe('BlogPosting')
      expect(page.datePublished).toMatch(/^\d{4}-\d\d-\d\d$/)
      expect(page.dateModified).toMatch(/^\d{4}-\d\d-\d\d$/)
      expect(page.dateModified >= page.datePublished).toBe(true)
      expect(await serve('/sitemap.xml').text()).toContain(`<loc>${url}</loc><lastmod>${page.dateModified}</lastmod>`)
    }
  }
  expect(titles.size).toBe(paths.length)
  expect(summaries.size).toBe(paths.length)
})

test('首页仅展示 ChatGPT 的两档 30 天套餐，所有产品指南仍可访问', async () => {
  const { products, guides } = await import('./products.js')
  const home = await serve('/').text()
  expect(home).not.toMatch(/服务原型|会员充值反馈/i)
  expect(home).toContain('<p>Plus 与 Pro 100 月付套餐</p>')
  expect(home).toContain('并非 OpenAI、Anthropic、Google 或 xAI 的官方网站或授权合作方')
  expect(home).toContain('一次性购买，有效期 30 天，到期不自动续费')
  expect(home.match(/<small>\/ 30 天<\/small>/g)).toHaveLength(2)
  expect(home).toContain('aria-label="Pro 100"')
  expect(await serve('/chatgpt-pro/').text()).toContain('<h3>ChatGPT Pro 100</h3><strong>¥680 / 30 天</strong>')
  const regionNotice = '购买前请确认你的账号及所在地区符合 OpenAI 的服务使用条件。'
  const deliveryNotice = '付款后获取卡密，通过第三方兑换平台为本人账号开通会员。'
  const plans = home.split('id="plans"')[1].split('</section>')[0]
  expect(plans).toContain(regionNotice)
  expect(plans).toContain(deliveryNotice)
  const cards = home.split('id="products">')[1].split('<p class="plan-note">')[0]
  expect([...cards.matchAll(/<h3>(.*?)<\/h3>/g)].map(m => m[1])).toEqual(['ChatGPT'])
  expect([...cards.matchAll(/<strong>(\d+)<\/strong>/g)].map(m => Number(m[1]))).toEqual([138, 680])
  for (const {slug, brand, tier} of guides) {
    const visible = brand === 'ChatGPT'
    expect(cards.includes(`href="${slug}/"`)).toBe(visible)
    expect(serve('/' + slug + '?a=1').headers.get('Location')).toBe('/' + slug + '/?a=1')
    const html = await serve('/' + slug + '/').text()
    expect(html.includes(regionNotice)).toBe(visible)
    expect(html.includes(deliveryNotice)).toBe(visible)
    if (visible) expect(html).toContain('前往自营店铺')
    else {
      const {pricing} = products.find(p => p.name === brand)
      expect(html).toContain('不销售该产品')
      expect(html).toContain('href="' + pricing + '"')
      expect(html).not.toContain(site.shopUrl)
      expect(html).not.toMatch(/¥|前往自营店铺|如何开通或续费|充值服务/)
      expect(await serve('/about/').text()).toContain('href="/' + slug + '/"')
    }
    for (const [plan,,price] of products.find(p => p.name === brand).tiers) {
      if (tier && tier !== plan) continue
      if (visible) {
        expect(html).toContain(`<h3>${brand} ${plan}</h3><strong>¥${price} / 30 天</strong>`)
        expect(cards).toContain(`<strong>${price}</strong>`)
      } else {
        expect(html).toContain(`<th scope="row">${plan}</th><td>${price == null ? '按地区定价' : '$' + price}</td>`)
      }
    }
  }
})

test('别名永久跳转并保留参数，未知页面显示 404 且不进入索引', async () => {
  for (const [from,to] of [['/index.html','/'],['/blog/claude/index.html','/blog/claude/'],['/blog/claude','/blog/claude/']]) {
    const response = serve(from+'?from=test')
    expect(response.status).toBe(308)
    expect(response.headers.get('Location')).toBe(to+'?from=test')
  }
  const missing = serve('/blog/missing/page')
  expect(missing.status).toBe(404)
  expect(await missing.text()).toContain('content="noindex"')
  expect(await serve('/missing','HEAD').text()).toBe('')
  expect(await serve('/sitemap.xml').text()).not.toContain('/404.html')
})

test('分类、文章、发布日期、站内导航和参考资料完整', async () => {
  const { articles,topics } = await import('./articles.js')
  const blog = await serve('/blog/').text()
  const sitemap = await serve('/sitemap.xml').text()
  for (const slug of Object.keys(topics)) {
    expect(blog).toContain(`href="${slug}/"`)
    const html = await serve('/blog/'+slug+'/').text()
    expect(html.match(/class="card"/g).length).toBeGreaterThanOrEqual(2)
  }
  for (const post of articles) {
    const path = '/blog/'+post.id+'.html'
    const html = await serve(path).text()
    expect(html).toContain('官方参考资料')
    expect(html).toContain('"author":{"@type":"Organization"')
    expect(html).toContain('延伸阅读')
    expect(sitemap).toContain(path+'</loc><lastmod>'+(post.updated || post.date)+'</lastmod>')
  }
  const pending = ['/']
  const seen = new Set()
  while (pending.length) {
    const path = pending.pop()
    if (seen.has(path)) continue
    seen.add(path)
    const html = await serve(path).text()
    for (const [,href] of html.matchAll(/<a [^>]*href="([^"]+)"/g)) {
      const url = new URL(href,site.domain+path)
      if (url.origin === site.domain) pending.push(url.pathname)
    }
  }
  expect([...seen].sort()).toEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname).sort())
})

test('站内样式脚本带内容指纹，只有带指纹的资源长期缓存', async () => {
  for (const path of ['/','/blog/']) {
    const html = await serve(path).text()
    const urls = [...html.matchAll(/(?:href|src)="([^"]+\.(?:js|css))"/g)]
    expect(urls).toHaveLength(site.gtmId ? 4 : 2)
    for (const [,src] of urls) {
      const url = new URL(src,site.domain+path)
      const response = serve(url.pathname)
      const hash = Bun.hash(await response.text()).toString(16).padStart(16,'0')
      expect(src).toContain('-'+hash+'.')
      expect(response.headers.get('Cache-Control')).toContain('immutable')
    }
  }
  for (const path of ['/','/app.js','/sitemap.xml','/blog/']) {
    expect(serve(path).headers.get('Cache-Control')).toBe('no-cache')
  }
})

test('首页对话保留主题跳转，滚动区只显示时间和对话', async () => {
  const html = await serve('/').text()
  const section = html.split('<section id="scenarios"')[1].split('<section id="faq"')[0]
  expect(section).toContain('<strong>会员开通常见场景</strong>')
  expect(section).not.toContain('chat-toggle')
  expect(section.split('class="chat-logo" src="' + Bun.escapeHTML(site.logo) + '"')).toHaveLength(5)
  expect(section.split('<small>' + Bun.escapeHTML(site.name) + ' 客服</small>')).toHaveLength(5)
  for (const name of ['林先生','周女士','陈先生','许女士']) {
    expect(section).toContain('>'+name[0]+'</b><div><small>'+name+'</small>')
  }
  expect(section.match(/class="chat-line reply"/g)).toHaveLength(4)
  for (const key of ['plans','pay','code','order']) {
    expect(section).toContain(`href="#case-${key}"`)
    expect(section.split(`id="case-${key}"`)).toHaveLength(2)
  }
  const stream = section.split('<div id="chat-stream"')[1].split('<div class="chat-bottom">')[0]
  expect(stream.match(/<time>\d\d:\d\d<\/time>/g)).toHaveLength(4)
  expect(stream).not.toContain('<a ')
  expect(stream).not.toContain('<h3>')
  expect(section).toContain('href="contact/"')
  expect(html).not.toContain('"@type":"Review"')
})

test('全站图标声明与实际 PNG、ICO 尺寸一致', async () => {
  if (site.favicon) {
    for (const [,[type,file]] of await assets()) {
      if (type.startsWith('text/html')) expect(await file.text()).toContain('rel="icon" href="/' + Bun.escapeHTML(site.favicon) + '"')
    }
    return
  }
  const icons = new Map([['/apple-touch-icon.png',180]])
  for (const n of [48,96,192]) icons.set(`/favicon-${n}x${n}.png`,n)
  for (const [path, size] of icons) {
    const response = serve(path)
    expect(response.headers.get('Content-Type')).toBe('image/png')
    const png = Buffer.from(await response.arrayBuffer())
    expect(png.readUInt32BE(16)).toBe(size)
    expect(png.readUInt32BE(20)).toBe(size)
  }
  const response = serve('/favicon.ico')
  expect(response.headers.get('Content-Type')).toBe('image/x-icon')
  const ico = Buffer.from(await response.arrayBuffer())
  expect(ico.readUInt16LE(2)).toBe(1)
  expect(ico.readUInt16LE(4)).toBe(3)
  for (const [i,n] of [16,32,48].entries()) {
    const offset = ico.readUInt32LE(6 + 16*i + 12)
    expect(ico.readUInt32BE(offset+16)).toBe(n)
    expect(ico.readUInt32BE(offset+20)).toBe(n)
  }
  for (const [path,[type,file]] of await assets()) {
    if (!type.startsWith('text/html')) continue
    const head = (await file.text()).split('</head>')[0]
    expect(head.match(/<link rel="icon"/g)).toHaveLength(4)
    expect(head).toContain('href="/favicon.ico"')
    for (const [url,n] of icons) {
      expect(head).toContain(`sizes="${n}x${n}" href="${url}"`)
    }
    expect(head).toContain('rel="apple-touch-icon"')
  }
})

test('首页、产品页和客服页使用同一套站点配置', async () => {
  const home = await serve('/').text()
  const contact = await serve('/contact/').text()
  const product = await serve('/chatgpt-plus/').text()
  for (const page of [home, product]) expect(page).toContain('href="' + Bun.escapeHTML(site.shopUrl) + '"')
  for (const page of [home, contact]) {
    expect(page).toContain(Bun.escapeHTML(site.supportHours))
    expect(page).toContain(Bun.escapeHTML(site.supportQr))
  }
  expect(home).toContain('href="' + Bun.escapeHTML(site.redeemUrl) + '"')
})

test('主题覆盖首页和博客的颜色变量，指纹样式包含选中的主色', async () => {
  const theme = await Bun.file('themes/' + site.theme + '.css').text()
  const primary = theme.match(/--primary:\s*([^;]+)/)[1]
  for (const path of ['/', '/blog/']) {
    const html = await serve(path).text()
    const href = html.match(/rel="stylesheet" href="([^"]+)"/)[1]
    const css = await serve(new URL(href,site.domain + path).pathname).text()
    expect(css).toContain('--primary:' + primary)
    for (const [,name] of css.matchAll(/var\((--[\w-]+)/g)) expect(css).toContain(name + ':')
  }
})

test('自营店铺的销售、交付及售后责任在各入口一致', async () => {
  for (const path of ['/', '/about/', '/terms/', '/privacy/', '/refund/', '/contact/', '/chatgpt-plus/', '/chatgpt-pro/']) {
    const html = await serve(path).text()
    expect(html).toContain('自营店铺')
    expect(html).not.toMatch(/纯展示型网站|未获得店铺订单数据|与本站无关|第三方店铺/)
  }
  expect(await serve('/about/').text()).toContain('href="../contact/">联系客服')
  for (const path of ['/', '/terms/', '/refund/']) {
    const html = await serve(path).text()
    expect(html).toContain('按封号时剩余的会员天数退费')
    expect(html).toContain('违规使用导致封号')
    expect(html).toContain('不予退费')
    expect(html).not.toContain('按情况协商退款')
  }
  expect(await serve('/privacy/').text()).toContain('通过店铺后台或客服沟通')
})
