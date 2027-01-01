import { site } from './site.js'

const gtm = 'https://www.googletagmanager.com'
const scripts = `${gtm} https://www.googleadservices.com https://www.google.com`
const ads = 'https://googleads.g.doubleclick.net'
// https://www.google.com/supported_domains（www.google.com 已在 scripts 中）
// 再营销请求可能跳转到地区站点。CSP 不支持 www.google.*，需逐个列出。
const regions = `ad ae com.af com.ag al am co.ao com.ar as at com.au az ba com.bd be bf bg com.bh bi bj
com.bn com.bo com.br bs bt co.bw by com.bz ca cd cf cg ch ci co.ck cl cm cn com.co co.cr
com.cu cv com.cy cz de dj dk dm com.do dz com.ec ee com.eg es com.et fi com.fj fm fr ga ge
gg com.gh com.gi gl gm gr com.gt gy com.hk hn hr ht hu co.id ie co.il im co.in iq is it je
com.jm jo co.jp co.ke com.kh ki kg co.kr com.kw kz la com.lb li lk co.ls lt lu lv com.ly
co.ma md me mg mk ml com.mm mn com.mt mu mv mw com.mx com.my co.mz com.na com.ng com.ni ne
nl no com.np nr nu co.nz com.om com.pa com.pe com.pg com.ph com.pk pl pn com.pr ps pt
com.py com.qa ro ru rw com.sa com.sb sc se com.sg sh si sk com.sl sn so sm sr st com.sv td
tg co.th com.tj tl tm tn to com.tr tt com.tw co.tz com.ua co.ug co.uk com.uy co.uz com.vc
co.ve co.vi com.vn vu ws rs co.za co.zm co.zw cat`.split(/\s+/).map(suffix => `https://www.google.${suffix}`).join(' ')
const pixels = `${scripts} ${ads} https://pagead2.googlesyndication.com ${regions}`
// https://developers.google.com/tag-platform/security/guides/csp
// 保留 Google Ads 官方来源，额外允许实际被拦截的 /pagead/ 脚本。
const elements = `'self' ${scripts}`

// 静态页面和 Worker 共用同一份允许加载容器的页面清单。
export const gtmPages = site.gtmId
  ? ['/index.html', '/chatgpt-plus/index.html', '/chatgpt-pro/index.html']
  : []

export function gtmPolicy(policy) {
  if (!site.gtmId) return policy
  return policy
    .replace("script-src 'self'", `script-src ${elements}; script-src-elem ${elements} ${ads}/pagead/`)
    .replace("img-src 'self'", `img-src 'self' ${pixels}`)
    .replace("connect-src 'none'", `connect-src ${pixels} https://ad.doubleclick.net`)
    .replace("frame-src 'none'", `frame-src ${gtm}`)
}

export function addConsent(html, path) {
  if (!site.gtmId) return html
  const tracked = gtmPages.includes(path)
  const prefix = path === '/404.html' ? '/' : '../'.repeat(path.split('/').length - 2)
  if (tracked) {
    html = html.replace(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/, (_, policy) =>
      `<meta http-equiv="Content-Security-Policy" content="${gtmPolicy(policy)}">`)
  }
  const settings = '<button type="button" id="cookie-settings" aria-controls="cookie-panel" hidden>Cookie 设置</button>'
  const panel = `<section id="cookie-panel" aria-label="Cookie 设置" hidden>
    <p>是否允许 Google 在首页、Plus 和 Pro 产品页使用 Cookie 和页面互动数据衡量广告效果？拒绝不影响使用。<br><a href="${prefix}privacy/">隐私政策</a> · <a href="https://business.safety.google/privacy/" target="_blank" rel="noopener noreferrer">Google 数据使用说明</a></p>
    <p id="cookie-status" role="status" hidden></p>
    <div><button type="button" id="cookie-reject">拒绝</button>
    <button type="button" id="cookie-accept">允许</button></div>
  </section>`
  html = html.includes('class="info-links"')
    ? html.replace('<div class="info-links">', '<div class="info-links">' + settings)
    : html.replace('</main>', settings + '</main>')
  return html.replace('</head>', `<link rel="stylesheet" href="${prefix}consent.css">
    <script defer src="${prefix}consent.js"${tracked ? ` data-gtm="${site.gtmId}"` : ''}></script></head>`)
    .replace('</body>', panel + '</body>')
}
