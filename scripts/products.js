// 自营档位使用人民币售价。产品指南使用官方美元月费，地区定价留空并链接官方来源。
export const products=[
 {name:'ChatGPT',forSale:true,period:'30 天',logo:'chatgpt-favicon',default:0,tiers:[
  ['Plus','日常问答、写作与多模态创作',138,['进阶推理与文件分析','图像生成与编辑','Codex 编程辅助']],
  ['Pro 100','高强度研究、推理与软件开发',680,['专业推理模式','更高深度研究额度','更高 Codex 使用额度']]
 ]},
 {name:'Claude',pricing:'https://claude.com/pricing',tiers:[
  ['Pro','长文分析、内容写作与编程',20,['长文档阅读与总结','Claude Code 编程','项目知识空间']],
  ['Max','面向频繁使用和复杂开发任务',100,['较高使用额度（Pro 5倍）','Claude Code 高强度使用','新功能优先访问']],
  ['Ultra','适合重度研究与专业开发',200,['每周额度为 Pro 10倍','已验证账户无五小时限制','新模型与功能优先体验']]
 ]},
 {name:'Gemini',pricing:'https://one.google.com/about/google-ai-plans/',tiers:[
  ['Google AI Pro','深度研究与 Google 办公创作',null,['Gemini 深度研究','Gmail 与 Docs AI 助手','5 TB 云存储']],
  ['Google AI Ultra','更高额度的多模态创作与研究',null,['更高 Gemini 使用额度','Google Flow 视频创作','高级 Google AI 工具']]
 ]},
 {name:'Grok',pricing:'https://grok.com/help/account-and-billing/pricing',tiers:[
  ['Premium','实时资讯、社交热点及智能问答',30,['实时网页与 X 信息检索','支持 Grok Bot 与 Grok Build','Plus 档的 4倍额度']],
  ['Super','适合高频问答与编程代理任务',100,['Plus 档的 15倍额度','Grok Build 编程代理','支持 Grok Bot']],
  ['Ultra','高强度 AI 研究与自动化开发',200,['Plus 档的 50倍额度','高额度 Grok Build','支持 Grok Bot']]
 ]}
]

// 同一品牌的多个档位可以共用一份选购指南。
export const guides = [
  {
    slug:'chatgpt-plus', brand:'ChatGPT', tier:'Plus', name:'ChatGPT Plus',
    intro:'从日常写作、阅读附件和编程辅助出发，了解 ChatGPT Plus 的 30 天套餐参考价、开通步骤和续费前需要确认的事项。',
    question:'免费版够用时，什么时候值得开通 Plus？',
    advice:'先记录一周中因额度或功能限制中断的任务。例如每周只润色一封邮件，可以先继续使用免费版。如果每天都要整理附件、对照表格并修改文稿，再考虑按月开通。续费前回顾上个月实际完成了多少次任务。',
    check:'已有订阅时，先核对当前账号、到期时间和原支付渠道的自动续费状态，再决定是否下单。',
    related:['chatgpt-plus-guonei-chongzhi-2026-wanzheng-zhinan','chatgpt-plus-yige-yue-duoshao-qian-2026','chatgpt-plus-he-mianfeiban-qubie-2026'],
  },
  {
    slug:'chatgpt-pro', brand:'ChatGPT', tier:'Pro 100', name:'ChatGPT Pro 100',
    intro:'对比 ChatGPT Pro 100 与 Plus 的 30 天套餐价格和使用场景，为高频研究、复杂推理和持续编程任务选择合适的档位。',
    question:'怎样判断 Pro 100 的额外预算是否值得？',
    advice:'把上个月因额度中断的研究或开发任务列出来，估算等待和切换工具花费的时间。若主要瓶颈是资料不完整或需求反复，优先补全资料或拆解任务。若经常在同一天多次达到额度，再核对 Pro 100 对应工具的限制。',
    check:'确认订单中的套餐为 Pro 100，并核对工具额度。若正在使用 Plus，先向店铺确认升级方式及剩余订阅如何处理。',
    related:['gpt-pro-he-plus-qubie','chatgpt-plus-search-deep-research-qubie','chatgpt-plus-yanjiu-ziliao'],
  },
  {
    slug:'claude-pro', brand:'Claude', name:'Claude',
    intro:'比较 Claude Pro、Max 和 Ultra 的官方月费与功能，按长文档阅读、写作和 Claude Code 使用频率选择套餐。',
    question:'阅读长文档和连续编程怎么选？',
    advice:'用一份常见的项目文档试做摘要、核对原文并修改结论，记录整轮任务的用量。偶尔审阅文档可以先评估 Pro。连续使用 Claude Code 时，重点看任务高峰期能否完成一次修改和测试，再决定是否提高档位。',
    check:'使用 Claude Code 前，先确认登录方式及 API 计费范围。会员用量和开发平台的费用需要分开核对。',
    related:['ai-huiyuan-jiage-kanfa','gpt-plus-bangong-gongzuoliu'],
  },
  {
    slug:'gemini', brand:'Gemini', name:'Gemini 会员',
    intro:'比较 Google AI Pro 和 Ultra 的功能与地区定价，了解使用 Gemini 处理邮件、文档、研究资料和视频创作前要确认的条件。',
    question:'怎样按 Google 办公场景选档？',
    advice:'先用常用账号检查 Gmail 和 Docs 里的可用入口。主要任务是整理邮件、起草文档时，先评估 Pro。需要批量制作视频时，按每月成片数、每条试做次数估算用量，再对照 Ultra 的当前创作额度。',
    check:'确认自己的 Google 账号类型、所在地区和所需功能是否符合开通条件。使用单位账号时先询问管理员。',
    related:['ai-huiyuan-jiage-kanfa','chatgpt-plus-ai-huanjue-shishi-hecha'],
  },
  {
    slug:'grok', brand:'Grok', name:'Grok 会员',
    intro:'查看 Grok 各档官方月费与用途，按热点检索、连续问答和编程代理任务的实际频率选择会员。',
    question:'追踪资讯和运行编程任务如何分配预算？',
    advice:'追踪热点时，先选一个主题，记录每天检索和回查原始出处的次数。用于开发时，单独记录一次任务需要的代理运行次数。按最繁忙一天的实际需求比较档位，避免只按偶发的高峰长期付费。',
    check:'核对 Grok 和 X 的登录账号及可用工具，两者的订阅权益可能不同。',
    related:['ai-huiyuan-jiage-kanfa','chatgpt-plus-ai-huanjue-shishi-hecha'],
  },
]
