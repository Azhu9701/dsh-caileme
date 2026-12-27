window.__ModuleLoader__.load({
  id: 'dsh-caileme',
  factory(require) {
    const { createElement: h, useEffect, useRef, useState, useSyncExternalStore } = require('react');
    const panelId = 'caileme';
    // 侧栏入口角标：用 data 属性 + CSS 伪元素画数字，不往宿主 React 节点里插子节点。
    let sidebarCount = 0;
    let sidebarObserver = null;
    function sidebarStyle() {
      if (document.getElementById('cm-side-style')) return;
      const style = document.createElement('style');
      style.id = 'cm-side-style';
      style.textContent = '[data-cm-badge]{position:relative;}[data-cm-badge]::after{content:attr(data-cm-badge);position:absolute;top:5px;right:6px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#e5484d;color:#fff;font-size:10px;line-height:16px;text-align:center;font-weight:700;pointer-events:none;box-sizing:border-box;}';
      document.head.appendChild(style);
    }
    function paintSidebar() {
      if (!document.body) return;
      sidebarStyle();
      const holders = [...document.querySelectorAll('[data-cm-badge]')];
      if (!sidebarCount) { holders.forEach(el => el.removeAttribute('data-cm-badge')); return; }
      const target = [...document.querySelectorAll('button, a, [role="button"]')]
        .find(el => !el.closest('.caileme-panel') && /^(采了么|CaiLeMe)\s*$/.test((el.textContent || '').trim()));
      holders.forEach(el => { if (el !== target) el.removeAttribute('data-cm-badge'); });
      if (!target) return;
      target.setAttribute('data-cm-badge', String(sidebarCount));
      const zhUi = /^zh/i.test(document.documentElement.lang || window.navigator.language || '');
      target.title = zhUi ? `今日还有 ${sidebarCount} 家每日类没领` : `${sidebarCount} daily offers still open`;
    }
    function setSidebarBadge(count) {
      sidebarCount = Math.max(0, Number(count) || 0);
      paintSidebar();
      if (!sidebarObserver && typeof MutationObserver === 'function') {
        let timer = null;
        sidebarObserver = new MutationObserver(() => {
          if (timer) return;
          timer = window.setTimeout(() => { timer = null; paintSidebar(); }, 400);
        });
        sidebarObserver.observe(document.body, { childList: true, subtree: true });
      }
    }

    // UI 偏好：只记用户自己选的页签/筛选/排序；存不了就只在本轮生效。
    const PREF_KEY = 'cailemePrefsV1';
    function loadPrefs() {
      try {
        const parsed = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}');
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch { return {}; }
    }
    function savePrefs(patch) {
      try { localStorage.setItem(PREF_KEY, JSON.stringify({ ...loadPrefs(), ...patch })); } catch { /* 隐私模式 */ }
    }
    const namespace = 'caileme.panel';
    const projectUrl = 'https://github.com/Azhu9701/dsh-caileme';
    const tipUrl = 'https://ifdian.net/a/Azhu97';
    const relayUrl = 'https://ai.caileme.top/pricing';
    const zh = {
      relay: '采了么中转站', discount: '欢乐 6 折', relayScope: '限六折组',
      relayHint: '自营付费服务 · 查看六折组适用模型和实际价格',
      githubHint: '在 GitHub 查看采了么源码，欢迎点亮 Star', tip: '求打赏', tipHint: '前往爱发电支持作者，金额与周期由你选择',
      title: '采了么', refresh: '刷新记录', loading: '正在读取…', working: '正在处理…', done: '操作完成。',
      failed: '操作未完成。', network: '连接中断或服务不可用，请刷新记录后再试。',
      INVALID_INPUT: '请核对填写的值和字段说明。', RECORD_NOT_FOUND: '找不到该记录，请刷新后再试。',
      INVALID_TRANSITION: '当前记录状态不支持此操作，请刷新查看。', CAMPAIGN_UNVERIFIED: '官方活动规则还未核对成功，请重新核对规则。',
      BASELINE_ALREADY_RECORDED: '这个账户别名已有本活动的记录，请查看下方记录。',
      LEDGER_CORRUPT: '无法读取本地记录。', owner_required: '请用 DSH 所有者身份打开此面板。',
      origin_not_allowed: '请从原 DSH 页面打开此面板。', storage_unavailable: '本地记录暂不可用。',
      operation_failed: '服务处理失败，请刷新记录后再试。', scan_failed: '最近一次定期扫描失败。',
      credentialLike: '这个值看起来像凭据。请填写账户别名或 Magpie 来源 ID。',
      radar: '福利雷达', scan: '扫描公开来源', monitor: '定期监测', on: '已开启', off: '已暂停',
      lastScan: '最近扫描', nextScan: '下次扫描', monitorError: '监测异常', noScan: '还没有扫描记录。',
      noOpportunities: '本次扫描没有发现线索。', sources: '扫描来源', source_mozhenzhen: '模真真',
      source_cloudflare: 'Cloudflare 官方定价', source_siliconflow: '硅基流动官方公告', source_unknown: '来源', ok: '已读取', rules_changed: '规则有变，待核对',
      unavailable: '暂时无法读取', verified: '官方规则已核对', unverified: '公开线索，待核对',
      cloudflare: 'Cloudflare Workers AI 每日免费额度', allocation: 'Neurons／天', reset: '重置（UTC）',
      automatic: '每日自动重置', manual: '手动领取', eligibility: '账号资格待查', official: '官方公告', evidence: '原始证据',
      console: '打开国内站控制台', catalog: '浏览模真真活动', checkedAt: '核对时间',
      claim: '硅基流动认证专享礼', plan: '核对规则并查看领券指引',
      planIntro: '领取与到账核对均在硅基流动国内站由你操作。面板只保存人工核对记录。',
      matched: '官方公告规则已核对', campaign_date_needs_review: '活动日期需人工核对',
      planReview: '请在官方公告和控制台核对活动是否仍可领取，再决定是否继续。',
      planStepBaseline: '在同一账号的「账户管理 → 余额充值 → 代金券」核对领取前的可用券张数。已有认证专享礼时，在官方列表查看即可。此面板记录本次新增的券。',
      planStepClaim: '控制台显示符合资格、尚未领取，且没有支付、充值或绑卡要求时，在「活动中心 → 认证专享礼」手动领取一次。',
      planStepVerify: '回到同一账号的独立代金券列表，核对新增券的来源、面额、领取日期和有效期。点击结果不明确时，先查列表。',
      validFor: '有效天数', publishedEnd: '公告截止日', voucherValue: '券面额',
      baseline: '领取前基线', alias: '账户别名', aliasHint: '使用最多 24 字的别名（如「工作账号」）。避免填写账号、密钥或验证码。',
      before: '领取前可用券张数', beforeHint: '请填写独立代金券列表中的实际张数，零张填 0。',
      start: '保存领取前记录', records: '人工核对记录', noRecords: '还没有人工核对记录。',
      pending: '待核对到账', credited: '到账已核对', revoked: '本地记录已撤销',
      after: '领取后可用券张数', issued: '到账日期', expiry: '有效期至', credit: '保存到账核对',
      creditHint: '在同一账号的独立代金券列表查到新增的一张 ¥16 活动券后再填写。到期日应为到账后 180 天。',
      remaining: '券剩余（元）', cash: '实际支付（元）', usage: '保存用量核对',
      usageHint: '填写同一张券的剩余额和官方费用明细里的累计实付，最多 4 位小数。确认实付为零时填写 0。',
      updated: '最近更新', revoke: '撤销本地记录', revokeQuestion: '撤销这条本地记录？控制台的券和 Magpie 配置会保留。',
      confirmRevoke: '确认撤销', cancel: '取消',
      resource: 'Magpie 模型目录', provider: '来源 ID', check: '检查目录', resourceIntro: '在 Magpie 保存同一账号的来源后，填写来源 ID。此处检查模型目录可见性。',
      noResource: '还没有目录检查结果。', catalog_visible: '目录中已找到模型', provider_models_not_visible: '目录中没有此来源的模型',
      invalid_provider_id: '请输入有效的来源 ID。', magpie_cli_unavailable: '本机未找到 Magpie CLI',
      gateway_status_unavailable: '无法读取 Magpie 网关状态', gateway_not_running: 'Magpie 网关未运行',
      unsupported_gateway_address: 'Magpie 网关地址不是受支持的本机地址', gateway_auth_required: '请在 Magpie 界面查看需要授权的目录',
      catalog_unavailable: '无法读取 Magpie 模型目录',
      report: '收益报告', reportedCredit: '确认到账', reportedUsed: '确认使用', reportedCash: '已记录的实付', net: '净节省',
      missingBaseline: '缺少可比的基准成本', reportEvidence: '到账取自人工核对的官方代金券列表，用量取自同一张券及官方费用明细。',
      unknown: '未知', missing: '未记录',
    };
    const en = {
      relay: 'CaiLeMe Relay', discount: '40% off', relayScope: '六折组 only',
      relayHint: 'Our paid relay · Check eligible models and current pricing for the 六折组 group',
      githubHint: 'View and star CaiLeMe on GitHub', tip: 'Support us', tipHint: 'Support the author on Afdian. Choose an amount and billing period there.',
      title: 'CaiLeMe', refresh: 'Refresh records', loading: 'Loading…', working: 'Working…', done: 'Operation completed.',
      failed: 'Operation could not be completed.', network: 'The connection or service is unavailable. Refresh the records before retrying.',
      INVALID_INPUT: 'Check the values you entered against the field instructions.', RECORD_NOT_FOUND: 'Record not found. Refresh and try again.',
      INVALID_TRANSITION: 'This action is unavailable for the current record. Refresh to check its status.',
      CAMPAIGN_UNVERIFIED: 'The official rules could not be verified. Run the rules check again.',
      BASELINE_ALREADY_RECORDED: 'This account alias already has a record for this campaign. Check the existing entry below.',
      LEDGER_CORRUPT: 'Could not read the local records.', owner_required: 'Open this panel as the DSH owner.',
      origin_not_allowed: 'Open this panel from the original DSH page.', storage_unavailable: 'Local records are temporarily unavailable.',
      operation_failed: 'The service could not complete the action. Refresh the records before retrying.', scan_failed: 'The latest scheduled scan failed.',
      credentialLike: 'This value looks like a credential. Enter an account alias or a Magpie provider ID.',
      radar: 'Offer radar', scan: 'Scan public sources', monitor: 'Scheduled monitoring', on: 'On', off: 'Paused',
      lastScan: 'Last scan', nextScan: 'Next scan', monitorError: 'Monitoring error', noScan: 'No scans yet.',
      noOpportunities: 'No offers found in this scan.', sources: 'Scan sources', source_mozhenzhen: 'Mozhenzhen',
      source_cloudflare: 'Official Cloudflare pricing', source_siliconflow: 'Official SiliconFlow announcement', source_unknown: 'Source', ok: 'Read', rules_changed: 'Rules changed. Review needed',
      unavailable: 'Temporarily unavailable', verified: 'Official rules checked', unverified: 'Public lead. Verification pending',
      cloudflare: 'Cloudflare Workers AI daily free allocation', allocation: 'Neurons per day', reset: 'Reset (UTC)',
      automatic: 'Resets daily', manual: 'Manual claim', eligibility: 'Account eligibility unknown', official: 'Official announcement', evidence: 'Source evidence',
      console: 'Open China console', catalog: 'Browse Mozhenzhen offers', checkedAt: 'Checked',
      claim: 'SiliconFlow China verification voucher', plan: 'Check rules and view claim steps',
      planIntro: 'Claim and verify the voucher in the SiliconFlow China console. This panel saves manual readbacks.',
      matched: 'Official offer rules checked', campaign_date_needs_review: 'Review the campaign dates manually',
      planReview: 'Check the official announcement and console to see whether the offer is still available before proceeding.',
      planStepBaseline: 'On the same account, open Account Management → Balance Recharge → Vouchers and count the available vouchers. Check any previously claimed voucher there. This panel records newly claimed vouchers.',
      planStepClaim: 'If the console shows you are eligible, you have not claimed the offer, and no payment, deposit or card is required, claim once in the Activity Center under the verification offer.',
      planStepVerify: 'Return to the separate voucher list for the same account. Check the source, face value, issue date and expiry of the new voucher. If the claim outcome is unclear, check the list first.',
      validFor: 'Days valid', publishedEnd: 'Published end date', voucherValue: 'Face value',
      baseline: 'Before claiming', alias: 'Account alias', aliasHint: 'Use a nickname of up to 24 characters, such as “work”. Keep account identifiers, keys and codes out of the alias.',
      before: 'Available vouchers before claim', beforeHint: 'Count the available vouchers in the separate voucher list. Enter 0 if there are none.',
      start: 'Save pre-claim record', records: 'Manual verification records', noRecords: 'No manual verification records yet.',
      pending: 'Credit verification pending', credited: 'Credit verified', revoked: 'Local record revoked',
      after: 'Available vouchers after claim', issued: 'Issue date', expiry: 'Expiry date', credit: 'Save credit verification',
      creditHint: 'Fill this in after the separate voucher list for the same account shows a new ¥16 voucher from this offer. The expiry should be 180 days after issue.',
      remaining: 'Voucher balance (CNY)', cash: 'Cash paid (CNY)', usage: 'Save usage verification',
      usageHint: 'Enter the balance of the same voucher and total cash paid from official billing details, up to four decimal places. Enter 0 when you verified that no cash was paid.',
      updated: 'Updated', revoke: 'Revoke local record', revokeQuestion: 'Revoke this local record? The provider voucher and Magpie setup will stay in place.',
      confirmRevoke: 'Confirm revocation', cancel: 'Cancel',
      resource: 'Magpie model catalog', provider: 'Provider ID', check: 'Check catalog', resourceIntro: 'Save the provider for the same account in Magpie, then enter its ID here to check model visibility.',
      noResource: 'No catalog check yet.', catalog_visible: 'Models found in catalog', provider_models_not_visible: 'No models found for this provider',
      invalid_provider_id: 'Enter a valid provider ID.', magpie_cli_unavailable: 'Magpie CLI unavailable on this host',
      gateway_status_unavailable: 'Could not read Magpie gateway status', gateway_not_running: 'Magpie gateway is stopped',
      unsupported_gateway_address: 'Magpie gateway does not use a supported loopback address', gateway_auth_required: 'Use the Magpie interface to view the authenticated catalog',
      catalog_unavailable: 'Could not read the Magpie model catalog',
      report: 'Savings report', reportedCredit: 'Confirmed credit', reportedUsed: 'Confirmed usage', reportedCash: 'Recorded cash paid', net: 'Net savings',
      missingBaseline: 'Comparable baseline cost unavailable', reportEvidence: 'Credit comes from manually verified entries in the official voucher list. Usage comes from the same voucher and official billing details.',
      unknown: 'Unknown', missing: 'Unrecorded',
    };

    Object.assign(zh, {
      scan: '一键发现福利', rescan: '重新扫描', monitor: '每日监测', first: '发现福利', second: '核对到账', third: '接入 Magpie',
      discoverTitle: '今天有哪些 AI 福利？', discoverHint: '查询公开来源和官方规则。无需登录，不会自动领券或调用模型。',
      more: '羊毛集市', rule: '规则已核对', quotaChecked: '额度已核对', source: '待核对', sample: '示例',
      all: '全部', day: '每日', month: '每月', new: '新人', limited: '限时', otherCycle: '其他',
      filter: '按福利周期筛选', ends: '截止', past: '已截止', models: '展开模型', less: '收起模型', detailsMissing: '额度详情暂缺，查看来源核实。',
      searchOffers: '搜平台、模型或关键词', claimableOnly: '只看可领取', claim: '去领取', claimHint: '在官方页面领取，回来可继续核对',
      worth: '按性价比', worthOn: '性价比 ✓', worthy: '🔥 高性价比', worthyTop: '最值一档：约估值 ≥ 20 且门槛低', easeEasy: '免注册', easeEmail: '邮箱注册', easePhone: '需手机号', easeCard: '需绑卡', worthHint: '性价比 = 约估值 ÷ 门槛', catAll: '全部类型', catAi: '模型额度', catCloud: '云服务', catGpu: '算力', catRelay: '中转站', catFilter: '按羊毛类型筛选', backup: '备份与迁移', backupHint: '导出台账、领取打卡和邀请码为一个 JSON 文件；导入只合并不删除，坏条目会跳过。', exportBackup: '导出备份', importBackup: '导入备份', exported: '备份已导出。', frequent: '⭐ 常用', useWhere: '用在哪', ledgerTitle: '今日账本', ledgerClaimedToday: '今日已领', ledgerDailyLeft: '每日类还没领', ledgerExpiring: '7 天内到期', ledgerFace: '已记券面额', ledgerGoToday: '去今日领取 →', expiringBadge: '⏰ 7 天内到期', heroExpiring: '这张硅基流动券将在', assetsTab: '资产', assetsTitle: '我的羊毛资产', assetsFace: '已记券面额', assetsRemaining: '剩余可用', assetsUsed: '已用掉', assetsExpiring7: '7 天内到期', assetsEmpty: '还没有已到账的券。去「今日领取」领完后记一笔，这里就会出现你的羊毛账本。', assetsDaysLeft: '天后到期', assetsToday: '今天到期', assetsExpired: '已过期', assetsAccount: '账号', assetsGo: '去今日领取 →', nextClaimTitle: '领取节奏 · 下次可领时间', nextClaimToday: '今天可领', nextClaimTomorrow: '明天', nextClaimOnce: '一次性 · 已领', nextClaimByRule: '以渠道规则为准', nextClaimPrefix: '下次可领：', nextClaimEmpty: '打卡领过的渠道，会在这里告诉你下次什么时候能再领。', dailyResetTomorrow: '每日类已领完，明天 00:00 重置', checkinTab: '签到', checkinTitle: '每日签到', checkinSource: '数据来自本机 magpie 的自动签到（只读）：采了么不接触登录凭据，也不重复发签到请求。', checkinChecked: '今日已签', checkinServices: '家服务', checkinNone: '没找到 magpie 的签到记录。在 magpie 设置里打开「每日签到」并登录对应账号后，这里会自动出现。', checkinAt: 'magpie 每天按北京时间签到，当前设定', checkinPending: '今天还没签', checkinClaimed: '已签', checkinDone: '今日无需再领', checkinIneligible: '不符合条件', checkinFailed: '签到失败', checkinStreak: '连续', checkinDays: '天', checkinWeek: '近 7 天', checkinAccounts: '个账号', checkinLedger: '签到', checkinBeijing: '北京时间', xsTab: 'X 羊毛', xsTitle: 'X 羊毛信息源', xsIntro: '收录知名羊毛/线报 X 账号；由 Grok Bot 收集的帖子会出现在下面，都是未经过核实的线索，以原帖为准。', xsFeedTitle: '最新线索', xsFeedEmpty: '还没收集过。在对话里对 AI 说「让 Grok Bot 去收集 X 羊毛」，它会用 Grok Bot 把上面这些账号的新帖收进来。', xsFeedMeta: '最近收集', xsUnverified: '未核实', xsOpen: '看原帖 ↗', xsCore: '核心信息源（已核实帖子）', xsWatch: '第三方监控清单（待核对）', xsWatchNote: '来自 AI 羊毛站 18 个监控信源（2026-12-23 起暂停自动更新）', xsLeadsTitle: '站点线报', xsLeadsEmpty: '线报源暂时没有新内容（线报酷关键词搜索、aifree.dev）。', xsLeadsMeta: '来自公开 RSS / 接口，未核实，以原帖为准', xsSitesTitle: '羊毛信息源网站', xsSitesNote: 'Grok Bot 自己搜索并核对（2026-12-28），全部实测可访问；带 ✓ 的已接入雷达作为渠道来源，其余点开自行查看。', xsWired: '已接入雷达',   ckSelfTitle: '采了么自带签到', ckSelfNote1: '每天', ckSelfNote2: '（北京时间）自动签到；失败按 1/2/4/8/16/32 分钟退避，最多 6 次。只读本机 App 的登录态，不保存、不上传，只有签到结果写进本地台账。', ckRunNow: '立即签到', ckRunning: '签到中…', ckPause: '暂停自动签到', ckResume: '已暂停 · 恢复自动签到', ckGate: '每天', ckLoggedIn: '已检测到登录', ckNotLoggedIn: '未检测到本机登录', ckOnboardingTitle: '还没有可签到的账号', ckOnboardingBody: '两种方式，选一个就行：', ckHowTitle: '① 用采了么自带签到（推荐，不用装别的）', ckHowStep1: '打开 Trae 登录一次', ckHowStep2: '回到这里点「立即签到」，以后每天 09:00（北京时间）自动签', ckHowSupport: '目前自带支持：Trae CN；更多服务陆续加入。', ckHowMagpieTitle: '② 或者用 magpie', ckHowMagpieBody: '装了 magpie 并在它的设置里开启「每日签到」后，采了么会自动读取它的结果（只读）。', ckOpenMagpie: 'magpie 项目主页 ↗', ckOutcomeClaimed: '已签', ckOutcomeAlready: '今日已签过', ckOutcomeUnknown: '结果待确认', ckOutcomeFailed: '签到失败', ckOutcomeNotLoggedIn: '未登录', ckLastAt: '最近一次', ckMagpieSection: 'magpie 的签到结果（只读）', ckMagpieUnavailable: '没检测到 magpie 的签到记录：不装也不影响上面的自带签到。', ckAccounts: '个账号', ckScanTitle: '扫描本机已登录的 App', ckScanBtn: '扫描本机已登录的 App', ckScanBtnAgain: '重新扫描', ckScanHint: '只检查 App 的登录态文件是否存在，不读取任何凭据；点一下才跑。推荐先装 magpie，一步覆盖更多服务。', ckScanMagpieInstalled: '已检测到 magpie，它已覆盖', ckScanMagpieNone: '（还没开签到）', ckScanMagpieRecommend: '推荐安装 magpie（一步覆盖十多家服务）', ckScanNoneDetected: '没有检测到已登录的 App', ckCovBuiltin: '已内置', ckCovUser: '已有你的 provider', ckCovMagpie: 'magpie 已覆盖', ckCovCandidate: '可生成', ckGenBtn: '生成所选 provider', ckGenCopy: '复制提示词', ckGenCopied: '已复制', ckGenPromptTitle: '发给 DSH 对话里 AI 的提示词（复制后粘贴发送）', ckGenHint: 'AI 会按 caileme-checkin-provider 技能生成 provider 文件；生成后回到这里刷新签到页即可。',   todoTab: '今日待领', todoTitle: '今日待领', todoStatLeft: '今天可领', todoStatDone: '今日已领', todoStatDaily: '每日还剩', todoResetNote: '每日类每天 00:00（北京时间）重置；点「领到了」记一笔后自动消失。', todoAllDone: '🎉 今天能领的都领完了，明天再来。', todoDoneDetails: '今天已领', todoDoneNext: '下次可领', todoWizard: '去逐个过一遍 →', todoEmpty: '没有可领的渠道——先去「福利雷达」重新扫描。', customAdd: '＋ 自定义渠道', customTitle: '添加自定义渠道', customName: '名称（比如：某羊毛站）', customUrl: '链接（https://…）', customNote: '备注（可选，写送什么）', customSave: '保存', customCancel: '取消', customRemove: '删除', customHint: '列表里没有的羊毛站，自己加一条进台账：只做记录、提醒和资产统计，不替你领。', useInstall: '安装方式', frequentBadge: '常领', quickPlaceholder: '跳到页签或渠道…', quickEmpty: '没有匹配项', quickTabs: '页签', quickChannels: '渠道', quickHint: '⌘K 直达', imported: '备份已合并。', INVALID_BACKUP: '这个文件不是采了么的备份。', UNSUPPORTED_BACKUP_SCHEMA: '备份版本太新，请先升级插件。',
      channels: '个渠道', value: '约 ¥', verifiedOn: '目录核实', noMatch: '没有符合条件的渠道，换个关键词试试。',
      stale: '核验已久', aging: '待复核', translatedFrom: '原文',
      heroTitle: '今天的羊毛都在这了', outdated: '有新版本', newChannels: '较上次新增', newChannelsSuffix: '个可领渠道', onlyNew: '只看新增', notThisTime: '本次不再提醒', timeout: '请求超时，请稍后重试。', upToDate: '已是最新', notChecked: '未检查更新', versionLabel: '版本', allSourcesDown: '所有来源暂时不可用，显示的是上次结果。', retryNow: '立即重试', outdatedHint: '点此查看更新方式（插件 → 插件管理 → 检查更新）', voucherCheck: '券到账核对', backToRadar: '返回福利雷达',
      claimsTab: '今日领取', claimsTitle: '今日领取', claimsLeft: '个可领', claimsBtn: '一键过一遍',
      claimsMark: '已领，记一笔', claimsNext: '领到了，下一个', claimsSkip: '跳过', claimsExit: '退出',
      claimsDone: '今天的都过完了，明天再来。', claimsProgress: '第', claimsAllDone: '今天没有待领的了。',
      claimsHint: '点「去领取」会打开对应领取页（有邀请码自动带上）；领完点「已领，记一笔」就自动到下一个。',
      claimsClaimedToday: '今天已领', claimsAutoNext: '自助', claimsOpen: '去领取', refTab: '邀请码', refTitle: '我的邀请码', refIntro: '每个渠道存一条自己的邀请码。之后点「带我码去领取」会自动拼上，仅保存在本机。',
      refChannel: '渠道', refCode: '邀请码', refTemplate: '链接模板（可选，含 {code} 占位）', refTemplateHint: '留空则在领取链接后加 ?ref=你的码；平台有自己的格式时填写模板，例如 https://example.com/signup?aff={code}',
      refSave: '保存邀请码', refEmpty: '还没有保存邀请码。', refSaved: '已保存', refRemove: '移除',
      refWithCode: '带我码去领取', refDisclosure: '含我的邀请码', refPick: '请选择一个渠道', refNeedCode: '请填写邀请码（字母、数字、点、横线、下划线，最多 64 字）',
      refInvalidTemplate: '链接模板需为 https，并包含 {code} 占位；不能带账号密码或端口。', refBadge: '我的码',
      statsVerified: '官方已核对', statsClaimable: '可领取', heroHint: '聚合 11 个公开来源，英文原文自动译成中文。',
      openDetail: '详情', claimTitle: '官方领取入口', requests: '次请求 / 天', bonusRequests: '累计充值 $10 后',
      source_openrouter: 'OpenRouter 官方限额',
      modelOrigin: '模型示例来自模真真，实际可用性以平台为准。', cfReset: '北京时间', cfClock: '重置',
      voucher: '通用代金券', offerName: '硅基流动 · 认证奖励券', qualified: '国内站首次实名认证可领一张，有效期 180 天。资格以控制台为准。',
      go: '去官网领取 ↗', already: '已领过，核对到账', viewLedger: '查看官方券列表 ↗', reopen: '重新打开活动页 ↗',
      review: '请先在「余额充值 → 代金券」核对本次新增的认证奖励券。结果不明时只查券，不重复领。',
      historical: '已有券单独记录，不计入本次新增到账。请按官方券面填写起始日期。', historicalTitle: '核对已有券',
      newVoucher: '我已在同一账号的券列表看到本次新增的 ¥16 认证奖励券，日期与券面一致。',
      oldVoucher: '我已在同一账号的券列表看到这张 ¥16 认证奖励券，日期与券面一致。',
      saveCheck: '确认到账并检查 Magpie', saveExisting: '记录已有券并检查 Magpie', other: '切换账号', aliasDefault: '主账号',
      claimFallback: '若领取页没有打开，可重新打开活动页。若已经点击领取，请先查券。',
      missingRules: '暂时无法确认活动规则，先查看官方公告。', verifyAgain: '重新核对',
      existingTotal: '已有券面额', reportedCredit: '本次新增到账', records: '我的记录', onlyOld: '这是已有券',
      catalogMatched: '已找到 Magpie 模型', catalogTip: '请确认 Magpie 使用的是领券账号。此处只核对目录，不会发送模型请求。',
      openPreset: '打开 Magpie 配置 ↗', manualPreset: '在 Magpie 的「提供商」选择 SiliconFlow，使用领券账号的密钥。',
      presetRequested: '请在 Magpie 填入密钥并保存，然后返回检查目录。', keyPage: '官网创建密钥 ↗',
      chooseSource: '使用其他来源', check: '检查模型目录', recheck: '重新检查', viewRecords: '查看记录',
      local_only: '请从本机打开 Magpie 设置。', presetsFailed: '未能打开 Magpie，请手动选择 SiliconFlow 预设。',
      risk: '券用尽后平台可能扣充值余额，请按需启用模型。', expired: '这张券已过期，仅保留历史记录。', exhausted: '这张券已用完。',
      selectAccount: '使用哪一个账号？', newAccount: '另一个账号', useThis: '继续办理', close: '返回', account: '账号',
      claimBrief: '官网手动领取，回到这里核对到账。', detail: '来源与监测时间',
      checked: '已核对到账', prior: '已有券', recorded: '已保存记录', scanning: '正在核对 3 个公开来源…',
      scanDone: '扫描完成', openAccount: '核对账号', moreModels: '查看模型', startOver: '返回福利雷达',
      noHistory: '领券进度和到账记录会保存在这里。', chooseAlias: '账户别名用于区分本机记录，无需填写真实账号。',
      verifyVoucher: '核对认证奖励券', noAccess: '未读取到活动规则', continueClaim: '继续核对',
      modelHelp: '在 DSH 的模型选择器中选择对应的 Magpie 模型。', goBilling: '查看官方账单 ↗',
      balanceTitle: '核对用量', retryLoad: '重新读取', noExpiry: '请核对券面日期',
      PRIOR_VOUCHER: '券面日期早于本次办理，请按已有券记录。', PROVIDER_IN_USE: '此来源已用于其他账号，请换一个来源。',
      keepSource: '确认是领券账号', sourcePicked: '已选用此来源', addSource: '为此账号配置新来源',
      revokedGuide: '本期已撤销此账号的记录。可切换账号查看其他福利。',
      revokeQuestion: '撤销后本期无法用同一别名重建。官网的券和 Magpie 配置会保留。',
      existingSource: '已填过，检查已有来源', changeVoucher: '改为记录已有券',
    });
    Object.assign(en, {
      scan: 'Find AI offers', rescan: 'Scan again', monitor: 'Daily scan', first: 'Discover', second: 'Verify credit', third: 'Connect Magpie',
      discoverTitle: 'Find AI offers for today', discoverHint: 'Check public sources and official rules. No sign-in, claims or model calls.',
      more: 'Offer market', rule: 'Rules checked', quotaChecked: 'Quota checked', source: 'Unverified', sample: 'Examples',
      all: 'All', day: 'Daily', month: 'Monthly', new: 'New users', limited: 'Limited', otherCycle: 'Other',
      filter: 'Filter by offer cycle', ends: 'Ends', past: 'Ended', models: 'Show models', less: 'Show fewer models', detailsMissing: 'Details unavailable. Check the source.',
      searchOffers: 'Search vendors, models or terms', claimableOnly: 'Claimable only', claim: 'Claim', claimHint: 'Claim on the official site, then come back to verify.',
      worth: 'Best value', worthOn: 'Best value ✓', worthy: '🔥 Top value', worthyTop: 'Top tier: est. value ≥ 20 at low effort', easeEasy: 'No signup', easeEmail: 'Email signup', easePhone: 'Phone needed', easeCard: 'Card needed', worthHint: 'value score = est. value ÷ signup effort', catAll: 'All types', catAi: 'Model credits', catCloud: 'Cloud', catGpu: 'GPU', catRelay: 'Relay', catFilter: 'Filter by type', backup: 'Backup & migration', backupHint: 'Export records, claim marks and invite codes as one JSON file. Import merges without deleting; invalid rows are skipped.', exportBackup: 'Export backup', importBackup: 'Import backup', exported: 'Backup exported.', frequent: '⭐ Frequent', useWhere: 'Use it in', ledgerTitle: 'Today', ledgerClaimedToday: 'claimed today', ledgerDailyLeft: 'daily still open', ledgerExpiring: 'expiring in 7 days', ledgerFace: 'recorded face value', ledgerGoToday: 'Open today →', expiringBadge: '⏰ expires ≤7d', heroExpiring: 'SiliconFlow voucher expires on', assetsTab: 'Assets', assetsTitle: 'My welfare assets', assetsFace: 'Recorded face value', assetsRemaining: 'Remaining', assetsUsed: 'Used', assetsExpiring7: 'Expiring ≤7d', assetsEmpty: 'No credited vouchers yet. Claim one in Today and record it here.', assetsDaysLeft: 'days left', assetsToday: 'due today', assetsExpired: 'expired', assetsAccount: 'Account', assetsGo: 'Open today →', nextClaimTitle: 'Claim rhythm · next claimable', nextClaimToday: 'available today', nextClaimTomorrow: 'tomorrow', nextClaimOnce: 'one-off · claimed', nextClaimByRule: 'per channel rules', nextClaimPrefix: 'Next: ', nextClaimEmpty: 'Channels you marked will show when you can claim again.', dailyResetTomorrow: 'daily ones done — resets 00:00 tomorrow', checkinTab: 'Check-in', checkinTitle: 'Daily check-in', checkinSource: 'Read-only from the magpie app on this machine: CaiLeMe never touches login credentials or sends check-in requests.', checkinChecked: 'checked in today', checkinServices: 'services', checkinNone: 'No magpie check-in records found. Turn on daily check-in in magpie and sign in to the services; results appear here.', checkinAt: 'magpie checks in daily at Beijing time, set to', checkinPending: 'Not yet today', checkinClaimed: 'Claimed', checkinDone: 'Nothing to claim', checkinIneligible: 'Not eligible', checkinFailed: 'Failed', checkinStreak: 'streak', checkinDays: 'days', checkinWeek: 'last 7 days', checkinAccounts: 'accounts', checkinLedger: 'check-in', checkinBeijing: 'Beijing time', xsTab: 'X deals', xsTitle: 'X deal sources', xsIntro: 'Curated deal/leak accounts on X. Posts collected by Grok Bot show up below as unverified leads — always check the original post.', xsFeedTitle: 'Latest leads', xsFeedEmpty: 'Nothing collected yet. Tell the AI in DSH chat: “let Grok Bot collect X deals” and it will pull new posts from the accounts above via Grok Bot.', xsFeedMeta: 'collected', xsUnverified: 'unverified', xsOpen: 'Open post ↗', xsCore: 'Core sources (posts verified)', xsWatch: 'Third-party watchlist (to recheck)', xsWatchNote: 'From AI羊毛站 18 monitored X accounts (auto-update paused since 2026-12-23)', xsLeadsTitle: 'Site leads', xsLeadsEmpty: 'No fresh leads from the lead sources right now (Xianbaoku keyword search, aifree.dev).', xsLeadsMeta: 'Public RSS / APIs, unverified — check the original post', xsSitesTitle: 'Welfare source sites', xsSitesNote: 'Discovered and checked by Grok Bot (2026-12-28), all reachable; ✓ means wired into the radar as a channel feed.', xsWired: 'wired into radar',   ckSelfTitle: 'Built-in check-in', ckSelfNote1: 'Runs daily at', ckSelfNote2: 'Beijing time; failures back off 1/2/4/8/16/32 min, at most 6 tries. Reads local app sign-ins in memory only (never stored or uploaded); only the result is saved locally.', ckRunNow: 'Check in now', ckRunning: 'Checking in…', ckPause: 'Pause auto check-in', ckResume: 'Paused · resume auto check-in', ckGate: 'daily', ckLoggedIn: 'Sign-in detected', ckNotLoggedIn: 'No local sign-in detected', ckOnboardingTitle: 'No accounts to check in yet', ckOnboardingBody: 'Pick one of two ways:', ckHowTitle: '1. Use CaiLeMe\'s built-in check-in (recommended, nothing else to install)', ckHowStep1: 'Open Trae and sign in once', ckHowStep2: 'Come back and press “Check in now”; after that it runs daily at 09:00 Beijing time', ckHowSupport: 'Built-in providers so far: Trae CN; more coming.', ckHowMagpieTitle: '2. Or use magpie', ckHowMagpieBody: 'If magpie is installed and daily check-in is enabled in its settings, CaiLeMe reads its results (read-only).', ckOpenMagpie: 'magpie homepage ↗', ckOutcomeClaimed: 'Claimed', ckOutcomeAlready: 'Already done today', ckOutcomeUnknown: 'Unconfirmed', ckOutcomeFailed: 'Failed', ckOutcomeNotLoggedIn: 'Not signed in', ckLastAt: 'last run', ckMagpieSection: 'magpie check-in results (read-only)', ckMagpieUnavailable: 'No magpie check-in records found — that is fine, the built-in check-in above works without it.', ckAccounts: 'accounts', ckScanTitle: 'Scan apps signed in on this Mac', ckScanBtn: 'Scan apps signed in on this Mac', ckScanBtnAgain: 'Scan again', ckScanHint: 'Only checks whether each app\'s sign-in files exist — never reads credentials. Runs only when you click. Installing magpie is recommended: it covers many more services in one go.', ckScanMagpieInstalled: 'magpie found; it already covers', ckScanMagpieNone: '(check-in not enabled yet)', ckScanMagpieRecommend: 'Recommended: install magpie (covers 10+ services in one go)', ckScanNoneDetected: 'No signed-in apps detected', ckCovBuiltin: 'built in', ckCovUser: 'your provider', ckCovMagpie: 'covered by magpie', ckCovCandidate: 'can generate', ckGenBtn: 'Generate selected providers', ckGenCopy: 'Copy prompt', ckGenCopied: 'Copied', ckGenPromptTitle: 'Prompt for the AI in DSH chat (copy and send)', ckGenHint: 'The AI follows the caileme-checkin-provider skill to write the provider files; come back and refresh the check-in tab afterwards.',   todoTab: 'Today todo', todoTitle: 'To claim today', todoStatLeft: 'claimable today', todoStatDone: 'claimed today', todoStatDaily: 'daily left', todoResetNote: 'Daily ones reset at 00:00 Beijing time. Press “claimed” to record it and it disappears from the list.', todoAllDone: '🎉 Everything claimable today is done. See you tomorrow.', todoDoneDetails: 'Claimed today', todoDoneNext: 'next', todoWizard: 'Open the guided walkthrough →', todoEmpty: 'Nothing claimable — rescan from the radar first.', customAdd: '＋ Custom channel', customTitle: 'Add custom channel', customName: 'Name', customUrl: 'URL (https://…)', customNote: 'Note (optional)', customSave: 'Save', customCancel: 'Cancel', customRemove: 'Delete', customHint: 'Add a welfare site that is not in the list. Records, reminders and asset stats only; never claims for you.', useInstall: 'Install via', frequentBadge: 'frequent', quickPlaceholder: 'Jump to a tab or channel…', quickEmpty: 'No match', quickTabs: 'Tabs', quickChannels: 'Channels', quickHint: '⌘K to jump', imported: 'Backup merged.', INVALID_BACKUP: 'This is not a CaiLeMe backup file.', UNSUPPORTED_BACKUP_SCHEMA: 'This backup is newer than the plugin; update first.',
      channels: 'offers', value: '~¥', verifiedOn: 'Catalog checked', noMatch: 'Nothing matches. Try another keyword.',
      stale: 'Verification old', aging: 'Recheck due', translatedFrom: 'Original',
      heroTitle: 'Everything free today, in one place', outdated: 'New version', newChannels: 'Since last scan', newChannelsSuffix: 'new claimable channels', onlyNew: 'Show new only', notThisTime: 'Not this time', timeout: 'The request timed out. Try again shortly.', upToDate: 'up to date', notChecked: 'update not checked', versionLabel: 'version', allSourcesDown: 'All sources are unreachable right now; showing the last result.', retryNow: 'Retry now', outdatedHint: 'See update options (Plugins → Plugin manager → Check updates)', voucherCheck: 'Voucher check', backToRadar: 'Back to radar',
      claimsTab: 'Today', claimsTitle: "Today's claims", claimsLeft: 'claimable', claimsBtn: 'Walk through all',
      claimsMark: 'Claimed, log it', claimsNext: 'Claimed · next', claimsSkip: 'Skip', claimsExit: 'Exit',
      claimsDone: "That's all for today. See you tomorrow.", claimsProgress: 'Step', claimsAllDone: 'Nothing left to claim today.',
      claimsHint: 'Open takes you to the claim page (your invite code is attached when saved). Log it and move to the next.',
      claimsClaimedToday: 'Claimed today', claimsAutoNext: 'auto', claimsOpen: 'Open', refTab: 'Invite codes', refTitle: 'My invite codes', refIntro: 'Stored locally per channel. Claim links then carry your code automatically.',
      refChannel: 'Channel', refCode: 'Invite code', refTemplate: 'Link template (optional, contains {code})', refTemplateHint: 'Leave empty to append ?ref=code; use a template when the platform expects its own format.',
      refSave: 'Save code', refEmpty: 'No invite code saved yet.', refSaved: 'Saved', refRemove: 'Remove',
      refWithCode: 'Claim with my code', refDisclosure: 'includes my invite code', refPick: 'Pick a channel', refNeedCode: 'Enter a code (letters, digits, . _ -, up to 64).',
      refInvalidTemplate: 'Template must be https and contain {code}; no credentials or port.', refBadge: 'my code',
      statsVerified: 'Officially checked', statsClaimable: 'Claimable', heroHint: 'Aggregated from 11 public sources; English copy is translated.',
      openDetail: 'Details', claimTitle: 'Official claim page', requests: 'requests / day', bonusRequests: 'after $10 lifetime top-up',
      source_openrouter: 'OpenRouter limits',
      modelOrigin: 'Example models from Mozhenzhen. Check availability with the provider.', cfReset: 'Resets at', cfClock: 'UTC',
      voucher: 'General voucher', offerName: 'SiliconFlow · Verification voucher', qualified: 'Identity verification required. Once per account, valid for 180 days.',
      go: 'Claim on site ↗', already: 'Verify an existing voucher', viewLedger: 'View official vouchers ↗', reopen: 'Reopen campaign ↗',
      review: 'Check the new verification voucher under Balance Recharge → Vouchers. If unsure, check the list before trying again.',
      historical: 'Existing vouchers are tracked separately. Enter the start date shown on your voucher.', historicalTitle: 'Check an existing voucher',
      newVoucher: 'I verified a new ¥16 verification voucher on the same account, including the dates shown.',
      oldVoucher: 'I verified this ¥16 voucher on the same account, including the dates shown.',
      saveCheck: 'Confirm and check Magpie', saveExisting: 'Save and check Magpie', other: 'Switch account', aliasDefault: 'main',
      claimFallback: 'If the page did not open, reopen it. If you already claimed, check the voucher list first.',
      missingRules: 'The campaign could not be confirmed. Review the official terms.', verifyAgain: 'Check again',
      existingTotal: 'Existing vouchers', reportedCredit: 'New credit', records: 'My records', onlyOld: 'This voucher was already issued',
      catalogMatched: 'Found models in Magpie', catalogTip: 'Verify the voucher account in Magpie. Only the catalog was checked. No model request was sent.',
      openPreset: 'Open Magpie setup ↗', manualPreset: 'In Magpie Providers choose SiliconFlow. Use a key from the voucher account.',
      presetRequested: 'Save the key in Magpie, then return to check the catalog.', keyPage: 'Create key on site ↗',
      chooseSource: 'Use another provider', check: 'Check catalog', recheck: 'Check again', viewRecords: 'View records',
      local_only: 'Open Magpie settings on the host computer.', presetsFailed: 'Could not open Magpie. Select the SiliconFlow preset manually.',
      risk: 'Usage may draw from your paid balance when vouchers run out.', expired: 'This voucher has expired.', exhausted: 'This voucher is spent.',
      selectAccount: 'Choose an account', newAccount: 'Another account', useThis: 'Continue', close: 'Back', account: 'Account',
      claimBrief: 'Claim on the official site, then return to verify.', detail: 'Sources and monitoring',
      checked: 'Credit verified', prior: 'Existing voucher', recorded: 'Record saved', scanning: 'Checking three public sources…',
      scanDone: 'Scan complete', openAccount: 'Check account', moreModels: 'View models', startOver: 'Back to radar',
      noHistory: 'Your claims and verified vouchers will appear here.', chooseAlias: 'Use a local nickname, not your real account identifier.',
      verifyVoucher: 'Verify the reward voucher', noAccess: 'Rules unavailable', continueClaim: 'Continue verification',
      modelHelp: 'Select the corresponding Magpie model in DSH.', goBilling: 'Official bill ↗',
      balanceTitle: 'Record usage', retryLoad: 'Reload', noExpiry: 'Check the voucher dates',
      PRIOR_VOUCHER: 'This voucher predates the current claim. Record it as existing.', PROVIDER_IN_USE: 'This provider belongs to another account. Choose another source.',
      keepSource: 'Confirm voucher account', sourcePicked: 'Source selected', addSource: 'Set up a separate provider',
      revokedGuide: 'This account record is revoked for this campaign. Switch to another account to continue.',
      revokeQuestion: 'This alias cannot be reused for this campaign. The voucher and Magpie setup will remain.',
      existingSource: 'Already set up? Check existing provider', changeVoucher: 'Record as existing',
    });

    const styles = `
      .caileme-panel {
        flex: 1 1 auto; min-width: 0; min-height: 0; height: 100%; overflow: auto;
        color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1);
        font: 14px/1.55 var(--dsw-font-family, system-ui, sans-serif); overflow-wrap: anywhere;
      }
      .caileme-panel .cm-layout { width: min(100%, 1180px); margin-inline:auto; padding:12px clamp(12px, 2.5vw, 30px) 28px; box-sizing:border-box; }
      .caileme-panel .cm-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
      .caileme-panel .cm-between { justify-content: space-between; }
      .caileme-panel .cm-stack { display: grid; gap: 14px; }
      .caileme-panel .cm-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 10px; }
      .caileme-panel .cm-card { border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: clamp(12px, 2vw, 20px); }
      .caileme-panel .cm-record { border-top: 1px solid var(--dsw-alias-border-l2); padding-block: 12px 2px; }
      .caileme-panel h1, .caileme-panel h2, .caileme-panel h3, .caileme-panel p, .caileme-panel dl { margin: 0; }
      .caileme-panel h1 { font-size: 22px; } .caileme-panel h2 { font-size: 17px; } .caileme-panel h3 { font-size: 14px; }
      .caileme-panel .cm-muted, .caileme-panel dt { color: var(--dsw-alias-label-secondary); }
      .caileme-panel .cm-error { color: var(--dsw-alias-state-error-primary); }
      .caileme-panel .cm-status { margin-top: 6px; }
      .caileme-panel .cm-status:empty { margin: 0; }
      .caileme-panel button, .caileme-panel input {
        box-sizing: border-box; min-height: 34px; max-width: 100%; padding: 5px 10px; border-radius: 8px; font: inherit;
        color: inherit; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-label-secondary);
      }
      .caileme-panel input { width: 100%; } .caileme-panel button { cursor: pointer; }
      .caileme-panel button:hover:not([aria-disabled=true]) { background: var(--dsw-alias-interactive-bg-hover); }
      .caileme-panel .cm-primary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
      .caileme-panel .cm-primary:hover:not([aria-disabled=true]) { background: var(--dsw-alias-button-primary-hover); }
      .caileme-panel button[aria-disabled=true] { cursor: default; opacity: .55; }
      .caileme-panel a { color: var(--dsw-alias-link, inherit); text-decoration: underline; }
      .caileme-panel :is(button, input, a, h3):focus-visible { outline: 2px solid var(--dsw-alias-link, currentColor); outline-offset: 2px; }
      .caileme-panel label { display: grid; gap: 4px; min-width: 0; }
      .caileme-panel ol, .caileme-panel ul { margin: 0; padding-inline-start: 22px; }
      .caileme-panel li + li { margin-top: 6px; }
      .caileme-panel .cm-tag { border-radius: 6px; padding: 2px 7px; background: var(--dsw-alias-card-tile-fill); }
      .caileme-panel dd { margin: 2px 0 0; }
      .caileme-panel .cm-progress { display: block; width: 100%; height: 4px; accent-color: var(--dsw-alias-link); }
      .caileme-panel { container-type: inline-size; font-variant-numeric: tabular-nums; scroll-padding-top: 20px; }
      .caileme-panel .cm-header { margin-bottom: 12px; }
      .caileme-panel .cm-heading { display:flex;align-items:center;gap:8px;letter-spacing:-.04em; }
      .caileme-panel .cm-heading svg { width:29px; height:29px; color:var(--cm-orange); background:color-mix(in srgb,var(--cm-gold) 16%,var(--cm-paper)); border-radius:9px;transform:rotate(-8deg); }
      .caileme-panel .cm-toolbar { display:flex;align-items:center;gap:12px 25px;flex-wrap:wrap; }
      .caileme-panel .cm-tools { margin-inline-start:auto; }
      .caileme-panel .cm-support {display:flex;align-items:center;gap:6px;margin-inline-start:auto;}
      .caileme-panel .cm-support a {display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:9px;min-height:30px;box-sizing:border-box;font-size:13px;font-weight:600;white-space:nowrap;color:var(--cm-ink);}
      .caileme-panel .cm-support a:hover {background:var(--dsw-alias-interactive-bg-hover);text-decoration:none;}
      .caileme-panel .cm-kbd {font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l3);border-radius:6px;padding:0 6px;min-height:24px;}
      .caileme-panel .cm-version {font-size:12px;font-weight:500;color:var(--dsw-alias-label-secondary);letter-spacing:0;}
      .caileme-panel .cm-update {display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:3px 10px;border-radius:9px;font-size:13px;font-weight:600;color:#0d5c46;background:color-mix(in srgb,#0d5c46 10%,var(--cm-paper));}
      body[data-ds-dark-theme] .caileme-panel .cm-update {color:#7fe3b8;background:color-mix(in srgb,#7fe3b8 14%,var(--cm-paper));}
      .caileme-panel .cm-update:hover {text-decoration:none;background:color-mix(in srgb,#0d5c46 18%,var(--cm-paper));}
      .caileme-panel .cm-support .cm-tip {color:var(--cm-rose);background:color-mix(in srgb,var(--cm-rose) 9%,var(--cm-paper));}
      .caileme-panel .cm-support .cm-tip:hover {background:color-mix(in srgb,var(--cm-rose) 16%,var(--cm-paper));}
      .caileme-panel .cm-support + .cm-tools {margin-inline-start:0;}
      .caileme-panel .cm-relay {display:inline-flex;align-items:center;gap:7px;min-height:30px;box-sizing:border-box;padding:3px 9px 3px 4px;border-radius:9px;font-size:13px;font-weight:600;color:var(--cm-lilac);background:color-mix(in srgb,var(--cm-lilac) 10%,var(--cm-paper));}
      .caileme-panel .cm-relay:hover {background:color-mix(in srgb,var(--cm-lilac) 16%,var(--cm-paper));text-decoration:none;}
      .caileme-panel .cm-relay strong {white-space:nowrap;color:#70280f;background:linear-gradient(110deg,#ffe88d,#ffc075);padding:2px 7px;border-radius:6px;font-size:13px;font-weight:720;}
      .caileme-panel .cm-relay small {font-size:12px;font-weight:500;white-space:nowrap;}
      .caileme-panel .cm-relay svg {flex:none;}
      .caileme-panel .cm-card, .caileme-panel .cm-ticket { border-radius: 16px; }
      .caileme-panel .cm-muted, .caileme-panel dt { font-size: 13px; }
      .caileme-panel .cm-small { font-size: 12px; }
      .caileme-panel .cm-line > *, .caileme-panel .cm-stack > * { min-width: 0; }
      .caileme-panel .cm-stack, .caileme-panel .cm-grid { min-width: 0; grid-template-columns: minmax(0, 1fr); }
      .caileme-panel .cm-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 164px), 1fr)); }
      .caileme-panel button { padding: 5px 13px; border-color:var(--dsw-alias-border-l3); font-weight:500; }
      .caileme-panel button:active { transform: translateY(1px); }
      .caileme-panel .cm-primary { padding: 7px 16px; border-color: transparent; }
      .caileme-panel .cm-plain, .caileme-panel .cm-tabs button { background:transparent; border:0; padding-inline:4px; }
      .caileme-panel { --cm-paper:var(--dsw-alias-bg-layer-1); --cm-ink:var(--dsw-alias-label-primary); --cm-orange:#b83b13; --cm-green:#076c51; --cm-lilac:#7043b2; --cm-blue:#1b5cb2; --cm-rose:#aa285f; --cm-gold:#915600; }
      body[data-ds-dark-theme] .caileme-panel { --cm-orange:#ffab79; --cm-green:#62dfb9; --cm-lilac:#c8a6ff; --cm-blue:#86c0ff; --cm-rose:#ff98bf; --cm-gold:#ffd46b; }
      .caileme-panel .cm-tabs { display:flex; gap:2px;flex-wrap:wrap; }
      .caileme-panel .cm-tabs button { padding:5px 12px; color:var(--dsw-alias-label-secondary); min-height:32px; font-size:14px; }
      .caileme-panel .cm-tabs [aria-pressed=true] { color:var(--cm-orange);background:color-mix(in srgb,var(--cm-orange) 11%,var(--cm-paper)); font-weight:650; }
      .caileme-panel .cm-ticket { display:grid; grid-template-columns:minmax(132px,17%) minmax(0,1fr); overflow:hidden; position:relative; border:1px solid color-mix(in srgb,var(--cm-orange) 29%,var(--cm-paper)); background:linear-gradient(105deg,color-mix(in srgb,var(--cm-gold) 10%,var(--cm-paper)),color-mix(in srgb,var(--cm-orange) 5%,var(--cm-paper)) 60%,color-mix(in srgb,var(--cm-rose) 10%,var(--cm-paper))); }
      .caileme-panel .cm-stub { display:grid;justify-items:center;align-content:center;gap:3px;padding:14px 8px;position:relative;color:#6d240e;background:linear-gradient(140deg,#ffe997,#ffc267 69%,#ffaf69);border-inline-end:1.5px dashed #b9532580; }
      .caileme-panel .cm-stub::before,.caileme-panel .cm-stub::after { content:'';position:absolute;width:16px;height:16px;background:var(--cm-paper);border:1px solid color-mix(in srgb,var(--cm-orange) 29%,var(--cm-paper));border-radius:50%;right:-9px;top:-10px; }
      .caileme-panel .cm-stub::after {top:auto;bottom:-10px}
      .caileme-panel .cm-stub strong { font-size:45px;letter-spacing:-1.8px; line-height:1.1; font-weight:760; }
      .caileme-panel .cm-stub small { font-size:22px; margin-right:4px; }
      .caileme-panel .cm-stub .cm-muted { color:inherit; font-weight:600; }
      .caileme-panel .cm-stub .cm-plain { min-height:24px; padding:2px 9px;margin-top:4px; background:#ffffff69; color:inherit; border-radius:20px; }
      .caileme-panel .cm-stub .cm-plain:hover:not([aria-disabled=true]) {background:#ffffffac}
      .caileme-panel .cm-detail { min-width:0; display:grid; grid-template-columns:minmax(0,1fr);gap:9px; padding:15px 20px; }
      .caileme-panel .cm-ticket .cm-primary {color:#fff;background:#bf401a;box-shadow:0 2px 4px #9e2b0814;}
      .caileme-panel .cm-ticket .cm-primary:hover:not([aria-disabled=true]){background:#a63312}
      .caileme-panel .cm-ticket .cm-stack {gap:7px}
      .caileme-panel .cm-ticket .cm-welcome {gap:7px;align-content:center;min-height:92px}
      .caileme-panel .cm-welcome h2 {letter-spacing:-.02em}
      .caileme-panel .cm-welcome a {color:var(--cm-orange);font-size:13px}
      .caileme-panel .cm-welcome .cm-primary {padding:6px 17px;}
      .caileme-panel .cm-hero-illustrated .cm-detail {padding-right:clamp(152px,19cqw,195px)}
      .caileme-panel .cm-sheep {position:absolute;z-index:1;pointer-events:none;right:8px;bottom:0;width:clamp(146px,18cqw,190px);height:auto;max-height:100%}
      .caileme-panel .cm-steps { display:flex; flex-wrap:wrap; align-items:center; list-style:none; padding:0; gap:8px 12px; }
      .caileme-panel .cm-steps li { margin:0; display:flex; align-items:center; gap:8px; }
      .caileme-panel .cm-steps li+li:before { content:''; width:22px; height:1px; background:var(--dsw-alias-border-l3); }
      .caileme-panel .cm-steps [aria-current=step] { color:var(--cm-orange); font-weight:650; }
      .caileme-panel .cm-steps .cm-pass { color:var(--cm-green); }
      .caileme-panel .cm-leads { margin-top:2px; gap:10px; }
      .caileme-panel .cm-picks { display:flex;align-items:center;gap:3px;flex-wrap:wrap; }
      .caileme-panel .cm-picks button {font-size:13px;min-height:28px;padding:3px 9px;background:transparent;border:1px solid transparent; color:var(--dsw-alias-label-secondary);border-radius:20px;}
      .caileme-panel .cm-picks button[aria-pressed=true] {color:var(--cm-ink);background:color-mix(in srgb,var(--cm-ink) 9%,var(--cm-paper));font-weight:600;}
      .caileme-panel .cm-picks span {margin-left:4px;font-size:12px}
      .caileme-panel .cm-searchbox {position:relative;flex:1 1 190px;min-width:0;max-width:300px;}
      .caileme-panel .cm-searchbox input {width:100%;box-sizing:border-box;min-height:30px;padding:4px 10px 4px 28px;border-radius:9px;font-size:13px;}
      .caileme-panel .cm-searchbox svg {position:absolute;inset-inline-start:9px;top:50%;transform:translateY(-50%);opacity:.55;pointer-events:none;}
      .caileme-panel .cm-offerfoot {display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
      .caileme-panel .cm-offerfoot .cm-claim {margin-inline-start:auto;font-size:12px;font-weight:600;padding:2px 9px;border-radius:7px;color:var(--tone);background:color-mix(in srgb,var(--tone) 11%,var(--cm-paper));}
      .caileme-panel .cm-offerfoot .cm-claim:hover {background:color-mix(in srgb,var(--tone) 18%,var(--cm-paper));}
      .caileme-panel .cm-value {font-size:12px;font-weight:650;color:var(--cm-gold);background:color-mix(in srgb,var(--cm-gold) 12%,var(--cm-paper));padding:1px 7px;border-radius:6px;}
      .caileme-panel .cm-detail-link {font-size:12px;color:var(--dsw-alias-label-secondary);}
      .caileme-panel .cm-file {display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:4px 12px;border:1px solid var(--dsw-alias-border-l3);border-radius:9px;cursor:pointer;font-size:13px;}
      .caileme-panel .cm-file:hover {background:var(--dsw-alias-interactive-bg-hover);}
      .caileme-panel .cm-file input {position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;}
      .caileme-panel .cm-quick {position: absolute; inset: 0; z-index: 5; display: grid; place-items: start center; padding-top: 12vh;}
      .caileme-panel .cm-quick-scrim {position: absolute; inset: 0; background: rgba(15,17,21,.28); z-index: -1;}
      .caileme-panel .cm-quick-box {width: min(520px, 90%); background: var(--cm-paper); border: 1px solid var(--dsw-alias-border-l3); border-radius: 14px; padding: 10px; box-shadow: 0 18px 40px rgba(0,0,0,.18);}
      .caileme-panel .cm-quick-box input {width: 100%; box-sizing: border-box; min-height: 38px; border-radius: 10px;}
      .caileme-panel .cm-quick-list {list-style: none; margin: 8px 0 0; padding: 0; max-height: 320px; overflow: auto;}
      .caileme-panel .cm-quick-list button {width: 100%; display: flex; justify-content: space-between; gap: 10px; text-align: start; border: 0; background: transparent; padding: 6px 8px; border-radius: 8px;}
      .caileme-panel .cm-quick-list button[aria-current=true] {background: color-mix(in srgb, var(--cm-orange) 12%, var(--cm-paper));}
      .caileme-panel .cm-alert {display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px;padding:8px 12px;border-radius:10px;color:#8a3a00;background:color-mix(in srgb,#8a3a00 9%,var(--cm-paper));}
      body[data-ds-dark-theme] .caileme-panel .cm-alert {color:#ffc08a;background:color-mix(in srgb,#ffc08a 12%,var(--cm-paper));}
      .caileme-panel .cm-ease {font-size:12px;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l2);padding:0 6px;border-radius:6px;}
      .caileme-panel .cm-scan {display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);}
      .caileme-panel .cm-scan-result {display:flex;flex-direction:column;gap:4px;}
      .caileme-panel .cm-scan-row {display:flex;align-items:center;justify-content:space-between;gap:8px;}
      .caileme-panel .cm-scan-check {display:flex;align-items:center;gap:6px;cursor:pointer;}
      .caileme-panel .cm-scan-cov {font-size:12px;color:var(--dsw-alias-label-secondary);}
      .caileme-panel .cm-scan-prompt {display:flex;flex-direction:column;gap:4px;margin-top:4px;}
      .caileme-panel .cm-scan-prompt-text {white-space:pre-wrap;word-break:break-word;font-size:12px;padding:8px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 8%,var(--cm-paper));margin:0;}
      .caileme-panel .cm-scan-prompt-actions {align-items:center;}
      .caileme-panel .cm-ck-onboard {display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:12px;background:var(--cm-paper);border:1px dashed var(--cm-orange);}
      .caileme-panel .cm-ck-onboard h3 {margin:0;}
      .caileme-panel .cm-ck-onboard ol {margin:0;padding-left:20px;}
      .caileme-panel .cm-ck-self {display:flex;flex-direction:column;gap:8px;}
      .caileme-panel .cm-xs-feed {display:flex;flex-direction:column;gap:8px;}
      .caileme-panel .cm-xs-item {display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:12px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);}
      .caileme-panel .cm-xs-meta {flex-wrap:wrap;gap:2px 10px;}
      .caileme-panel .cm-xs-accounts {display:flex;flex-direction:column;gap:6px;}
      .caileme-panel .cm-xs-account {display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-radius:10px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);text-decoration:none;color:inherit;}
      .caileme-panel .cm-xs-name {font-weight:600;}
      .caileme-panel .cm-xs-focus {font-size:12px;color:var(--dsw-alias-label-secondary);}
      .caileme-panel .cm-ck-list {display:flex;flex-direction:column;gap:8px;}
      .caileme-panel .cm-ck-card {display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);}
      .caileme-panel .cm-ck-status {font-size:12px;font-weight:700;padding:1px 8px;border-radius:9px;white-space:nowrap;}
      .caileme-panel .cm-ck-claimed .cm-ck-status, .caileme-panel .cm-ck-done .cm-ck-status {color:#0d5c46;background:color-mix(in srgb,var(--cm-green,#0d5c46) 14%,var(--cm-paper));}
      .caileme-panel .cm-ck-failed .cm-ck-status {color:#b42318;background:color-mix(in srgb,#e5484d 16%,var(--cm-paper));}
      .caileme-panel .cm-ck-pending .cm-ck-status {color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 14%,var(--cm-paper));}
      .caileme-panel .cm-ck-msg {margin:0;}
      .caileme-panel .cm-ck-meta {flex-wrap:wrap;gap:2px 10px;}
      .caileme-panel .cm-ck-days {display:flex;gap:3px;}
      .caileme-panel .cm-ck-day {width:14px;height:14px;border-radius:3px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 16%,var(--cm-paper));}
      .caileme-panel .cm-ck-day.cm-ck-on {background:var(--cm-green,#0d5c46);}
      .caileme-panel .cm-ck-day.cm-ck-today {box-shadow:0 0 0 1.5px var(--cm-orange);}
      .caileme-panel .cm-next {font-size:12px;color:var(--cm-blue);white-space:nowrap;}
      .caileme-panel .cm-subhead {font-size:14px;margin:6px 0 0;}
      .caileme-panel .cm-next-list {display:flex;flex-direction:column;gap:6px;}
      .caileme-panel .cm-next-row {display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 12px;border-radius:10px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);font-size:13px;}
      .caileme-panel .cm-next-name {font-weight:600;}
      .caileme-panel .cm-next-val {margin-left:auto;color:var(--dsw-alias-label-secondary);}
      .caileme-panel .cm-asset-stats {display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;}
      .caileme-panel .cm-asset-stat {display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:12px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);}
      .caileme-panel .cm-asset-stat strong {font-size:20px;}
      .caileme-panel .cm-asset-list {display:flex;flex-direction:column;gap:10px;}
      .caileme-panel .cm-asset-row {display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);}
      .caileme-panel .cm-asset-bar {height:6px;border-radius:3px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 18%,var(--cm-paper));overflow:hidden;}
      .caileme-panel .cm-asset-bar span {display:block;height:100%;border-radius:3px;background:var(--cm-green,#0d5c46);}
      .caileme-panel .cm-offer[data-expiring] {border-color:#e5484d;box-shadow:0 0 0 1px #e5484d inset;}
      .caileme-panel .cm-expiring {font-size:12px;font-weight:700;color:#c2410c;margin-left:auto;white-space:nowrap;}
      .caileme-panel .cm-ledgerbar {display:flex;align-items:center;gap:10px 16px;flex-wrap:wrap;padding:8px 12px;border-radius:12px;background:var(--cm-paper);border:1px solid var(--dsw-alias-border-l3);font-size:13px;}
      .caileme-panel .cm-ledger-title {font-weight:700;}
      .caileme-panel .cm-ledger-item {color:var(--dsw-alias-label-secondary);}
      .caileme-panel .cm-ledger-item b {color:var(--dsw-alias-label-primary);font-size:15px;}
      .caileme-panel .cm-ledger-warn b {color:#c2410c;}
      .caileme-panel .cm-ledgerbar button {margin-left:auto;}
      .caileme-panel .cm-uses {display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--dsw-alias-label-secondary);}
      .caileme-panel .cm-use {padding:1px 6px;border-radius:6px;background:color-mix(in srgb,var(--cm-blue) 10%,var(--cm-paper));color:var(--cm-blue);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;}
      .caileme-panel .cm-worth.cm-freq {background:color-mix(in srgb,var(--cm-blue) 14%,var(--cm-paper));color:var(--cm-blue);}
      .caileme-panel .cm-worth {font-size:12px;font-weight:700;color:#7a3b00;background:linear-gradient(110deg,#ffe88d,#ffbe70);padding:1px 7px;border-radius:6px;}
      .caileme-panel .cm-stale {font-size:12px;font-weight:600;color:#a33b12;background:color-mix(in srgb,#a33b12 10%,var(--cm-paper));padding:1px 7px;border-radius:6px;}
      body[data-ds-dark-theme] .caileme-panel .cm-stale {color:#ffb38f;background:color-mix(in srgb,#ffb38f 14%,var(--cm-paper));}
      .caileme-panel .cm-stale.cm-aging {color:var(--cm-gold);background:color-mix(in srgb,var(--cm-gold) 12%,var(--cm-paper));}
      .caileme-panel article.cm-offer[data-stale=true] {opacity:.82;}
      .caileme-panel .cm-shelf {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}
      .caileme-panel .cm-offer {display:grid;min-width:0;grid-template-columns:minmax(0,1fr);align-content:start;gap:5px;padding:11px 14px;border-radius:13px;background:color-mix(in srgb,var(--tone) 5%,var(--cm-paper));border:1px solid color-mix(in srgb,var(--tone) 21%,var(--cm-paper));}
      .caileme-panel .cm-offer .cm-line {gap:4px 8px;}
      .caileme-panel .cm-brand {display:flex;gap:7px;align-items:center;flex:1;flex-wrap:wrap;}
      .caileme-panel .cm-brand b {font-size:14px;font-weight:660;line-height:1.3;}
      .caileme-panel .cm-logo {width:26px;height:26px;display:grid;place-items:center;background:color-mix(in srgb,var(--tone) 16%,var(--cm-paper));color:var(--tone);border-radius:8px;font-size:12px;font-weight:760;letter-spacing:-.03em;}
      .caileme-panel .cm-badge {font-size:12px;color:var(--tone);font-weight:600;}
      .caileme-panel .cm-offer a {font-size:12px;white-space:nowrap;color:var(--dsw-alias-label-secondary);}
      .caileme-panel .cm-offer a.cm-verified {color:var(--cm-green);font-weight:600;}
      .caileme-panel .cm-benefit {font-size:14px;line-height:1.5;}
      .caileme-panel .cm-benefit strong {font-weight:700;color:var(--tone);white-space:nowrap;}
      .caileme-panel .cm-examples {color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5;display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 7px;}
      .caileme-panel .cm-examples button {font-size:12px;line-height:1.35;min-height:24px;min-width:28px;color:var(--tone);border:0;background:color-mix(in srgb,var(--tone) 9%,var(--cm-paper));padding:1px 6px;border-radius:5px;}
      .caileme-panel .cm-offer:hover {border-color:color-mix(in srgb,var(--tone) 42%,var(--cm-paper));}
      .caileme-panel .cm-fine {display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:5px 10px;}
      .caileme-panel .cm-hint {font-size:12px;color:var(--dsw-alias-label-secondary)}
      .caileme-panel .cm-stack .cm-offer[data-ended=true] {--tone:var(--dsw-alias-label-secondary)!important;}
      .caileme-panel a {display:inline-flex;align-items:center;min-height:24px;text-decoration:none; font-weight:500; }
      .caileme-panel a:hover { text-decoration:underline; }
      .caileme-panel .cm-toggle { display:inline-flex; align-items:center; gap:8px; }
      .caileme-panel .cm-toggle i { display:block; padding:3px; width:30px; box-sizing:border-box; background:var(--dsw-alias-border-l3); border-radius:14px; }
      .caileme-panel .cm-toggle i:after { content:''; display:block; width:12px; height:12px; border-radius:50%; background:var(--dsw-alias-label-secondary); }
      .caileme-panel .cm-toggle[aria-checked=true] i { background:var(--dsw-alias-link); }
      .caileme-panel .cm-toggle[aria-checked=true] i:after { margin-left:auto; background:var(--dsw-alias-bg-layer-1); }
      .caileme-panel .cm-check { display:flex; align-items:flex-start; gap:8px; cursor:pointer; }
      .caileme-panel .cm-check input { width:17px; height:17px; min-height:0; flex:none; margin:2px 0; accent-color:var(--dsw-alias-link); }
      .caileme-panel summary { cursor:pointer; padding:5px 0; }
      .caileme-panel .cm-report dd { font-size:20px; font-weight:600; }
      .caileme-panel .cm-report dd:last-child { overflow-wrap:anywhere; }
      @container (min-width: 1110px) {
        .caileme-panel .cm-shelf {grid-template-columns:repeat(3,minmax(0,1fr))}
      }
      @container (min-width: 856px) and (max-width: 1140px) {
        .caileme-panel .cm-toolbar {gap:8px 12px;}
        .caileme-panel .cm-toolbar .cm-tabs button {padding-inline:7px;}
      }
      @container (max-width: 814px) {
        .caileme-panel .cm-toolbar {gap:6px 12px}
        .caileme-panel .cm-support {gap:2px;}
        .caileme-panel .cm-support a {padding-inline:6px;}
        .caileme-panel .cm-hero-illustrated .cm-detail {padding-right:123px}
        .caileme-panel .cm-sheep {width:116px;right:3px}
        .caileme-panel .cm-offer {padding:10px;}
      }
      @container (max-width: 1050px) {
        .caileme-panel .cm-toolbar .cm-tools {order:3;}
        .caileme-panel .cm-toolbar .cm-tabs {order:4;}
        .caileme-panel .cm-toolbar .cm-relay {order:5;margin-inline-start:auto;}
        .caileme-panel .cm-toolbar {display:grid;grid-template-columns:auto 1fr auto;gap:8px 12px;}
        .caileme-panel .cm-toolbar .cm-tools {justify-self:end;}
        .caileme-panel .cm-tabs {grid-column:1/3;}
        .caileme-panel .cm-tabs button {padding:4px 9px}
      }
      @container (max-width: 710px) {
        .caileme-panel .cm-shelf {grid-template-columns:minmax(0,1fr);gap:7px}
      }
      @container (max-width: 620px) {
        .caileme-panel .cm-toolbar {display:flex;}
        .caileme-panel .cm-toolbar .cm-tools {order:4;margin-inline-start:auto;}
        .caileme-panel .cm-toolbar .cm-tabs {order:3;}
        .caileme-panel .cm-toolbar .cm-relay {width:100%;margin:0;justify-content:center;flex-wrap:wrap;}
        .caileme-panel .cm-relay small {margin-inline-start:auto;}
      }
      @container (max-width: 640px) {
        .caileme-panel .cm-layout { padding-inline:16px; }
        .caileme-panel .cm-ticket { grid-template-columns:minmax(0,1fr); }
        .caileme-panel .cm-stub { display:flex; align-items:center; padding:10px 18px; gap:12px; border:0; border-bottom:1px dashed var(--dsw-alias-border-l3); }
        .caileme-panel .cm-stub strong { font-size:30px; }
        .caileme-panel .cm-detail, .caileme-panel .cm-hero-illustrated .cm-detail { padding:14px 16px; }
        .caileme-panel .cm-steps li+li:before, .caileme-panel .cm-stub:before,.caileme-panel .cm-stub:after { display:none; }
        .caileme-panel .cm-stub .cm-plain {margin-top:0}
        .caileme-panel .cm-stub {min-height:35px;padding:8px 14px;flex-wrap:wrap;}
        .caileme-panel .cm-hero-illustrated .cm-sheep {top:3px;right:12px;width:60px;}
        .caileme-panel .cm-hero-illustrated .cm-stub {padding-right:74px;}
        .caileme-panel .cm-steps { gap:6px 10px; font-size:12px; }
      }
    `;

    function trustedUrl(value) {
      if (typeof value !== 'string') return null;
      try {
        const url = new URL(value);
        if (url.origin !== `https://${url.hostname}` || url.username || url.password || url.search || url.hash) return null;
        const paths = {
          'mozhenzhen.com': /^\/wool(?:\/[a-z0-9][a-z0-9-]{0,79})?\/?$/,
          'developers.cloudflare.com': /^\/workers-ai\/platform\/pricing\/$/,
          'www.siliconflow.cn': /^\/developer-talk\/od7wj9rr23p95uhihmhrombp$/,
          'cloud.siliconflow.cn': /^\/(?:me\/(?:expensebill|bills|account\/ak|campaigns\/real-name))?$/,
        };
        return Object.hasOwn(paths, url.hostname) && paths[url.hostname].test(url.pathname) ? url : null;
      } catch (_error) {
        return null;
      }
    }

    function link(url, label) {
      const trusted = trustedUrl(url);
      return trusted && h('a', { key: trusted.href, href: trusted.href, target: '_blank', rel: 'noopener noreferrer' }, label);
    }

    function dateTime(value, locale, fallback) {
      if (!value) return fallback;
      const date = new Date(value);
      return Number.isFinite(date.getTime())
        ? h('time', { dateTime: value }, new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date))
        : fallback;
    }

    function currency(value, scale, locale, fallback) {
      if (!Number.isSafeInteger(value)) return fallback;
      const digits = scale === 100 ? 2 : 4;
      return new Intl.NumberFormat(locale, {
        style: 'currency', currency: 'CNY', minimumFractionDigits: digits, maximumFractionDigits: digits,
      }).format(value / scale);
    }

    function button(label, { disabled, onClick, ...props } = {}) {
      return h('button', {
        type: 'button', ...props, 'aria-disabled': disabled || undefined,
        onClick: disabled ? event => event.preventDefault() : onClick,
      }, label);
    }

    function field(label, name, props = {}) {
      return h('label', null, label, h('input', { required: true, name, ...props }));
    }

    function metric(label, value) {
      return h('div', null, h('dt', null, label), h('dd', null, value));
    }

    function form(event, action, payload, run) {
      event.preventDefault();
      const element = event.currentTarget;
      void run(action, payload(new FormData(element))).then(ok => { if (ok) element.reset(); });
    }

    function message(t, key) {
      return typeof key === 'string' && Object.hasOwn(en, key) ? t(key) : t('unknown');
    }

    function credentialLike(value, isAlias) {
      if (!value) return false;
      const id = value.normalize('NFKC');
      if (/^(?:akia|asia)[a-z0-9]{16}$/i.test(id)) return true;
      if (isAlias) {
        return /^(?:sk|pk|gh[pousr]|github[_-]pat|xox[baprs]|token|bearer|secret|password|api[_-]?key)[_-]/i.test(id) ||
          /[a-f0-9]{16,}|[a-z0-9]{20,}|\d{7,}/i.test(id);
      }
      return /^(?:sk|ak|sf|token|key|gh[pousr]|github[-_]pat)[-_]/i.test(id) || /[a-z0-9]{24,}/i.test(id);
    }

    const site = 'https://cloud.siliconflow.cn/me/';
    const campaign = `${site}campaigns/real-name`;
    const ledgerUrl = `${site}expensebill`;
    const offerId = 'siliconflow-cn-verified';
    const today = () => new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    // 硅基流动实名券面额固定 ¥16，台账不存这个字段（ledger.js faceValueMinor = 1600）。
    const VOUCHER_FACE = 160000;
    // 下次可领时间：口径与 claims.isClaimedInPeriod 一致（day 按天、month 按自然月、其余一次性/规则）。
    const addDays = (dateStr, n) => new Date(Date.parse(`${dateStr}T00:00:00+08:00`) + n * 86400000 + 8 * 3600000).toISOString().slice(0, 10);
    function nextClaimInfo(cycle, lastClaimDate) {
      const t = today();
      if (cycle === 'day') { if (!lastClaimDate || lastClaimDate < t) return { kind: 'today', date: t }; return { kind: 'date', date: addDays(t, 1) }; }
      if (cycle === 'month') {
        if (!lastClaimDate || String(lastClaimDate).slice(0, 7) !== t.slice(0, 7)) return { kind: 'today', date: t };
        const [y, m] = t.split('-').map(Number);
        return { kind: 'date', date: `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01` };
      }
      if (cycle === 'new') return { kind: 'once' };
      return { kind: 'rule' };
    }
    function nextClaimText(info, t) {
      if (info.kind === 'today') return t('nextClaimToday');
      if (info.kind === 'once') return t('nextClaimOnce');
      if (info.kind === 'rule') return t('nextClaimByRule');
      return info.date === addDays(today(), 1) ? `${t('nextClaimTomorrow')}（${info.date.slice(5)}）` : info.date;
    }
    function expiresOn(issuedOn) {
      const time = Date.parse(issuedOn);
      return /^2026-\d\d-\d\d$/.test(issuedOn) && Number.isFinite(time)
        ? new Date(time + 180 * 86400_000).toISOString().slice(0, 10) : '';
    }

    function Steps({ step, t }) {
      return h('ol', { className: 'cm-steps cm-muted' }, ['first', 'second', 'third'].map((key, index) =>
        h('li', { key, className: step > index ? 'cm-pass' : '', 'aria-current': step === index ? 'step' : undefined },
          `${step > index ? '✓' : index + 1} ${t(key)}`)));
    }

    function Verify({ record, alias, historical, t, busy, submit, changeMode, back }) {
      const [date, setDate] = useState(historical ? '' : today());
      const [confirmed, setConfirmed] = useState(false);
      const end = expiresOn(date);
      const earlier = !historical && date && record?.availableBefore === null && record.submittedAt &&
        date < new Date(Date.parse(record.submittedAt) + 8 * 3600_000).toISOString().slice(0, 10);
      return h('form', { className: 'cm-stack', onSubmit: event => {
        event.preventDefault();
        if (!confirmed || busy || !date || !end || earlier) return;
        const evidence = { issuedOn: date, expiresOn: end, confirmed };
        void submit(historical ? 'import_existing' : 'confirm_voucher', historical
          ? { ...evidence, accountAlias: alias } : { ...evidence, id: record.id });
      } },
      h('h2', null, t(historical ? 'historicalTitle' : 'verifyVoucher')),
      h('p', { className: 'cm-muted' }, t(historical ? 'historical' : 'review')),
      h('div', { className: 'cm-line' }, link(ledgerUrl, t('viewLedger')),
        !historical && record.availableBefore === null && button(t('onlyOld'), { className: 'cm-plain', disabled: busy, onClick: () => { setConfirmed(false); changeMode(); } })),
      h('div', { className: 'cm-grid' },
        field(t('issued'), 'issuedOn', { type: 'date', min: '2026-01-15', max: today() < '2026-12-31' ? today() : '2026-12-31',
          value: date, onChange: e => { setDate(e.target.value); setConfirmed(false); } }),
        h('label', null, t('expiry'), h('input', { readOnly: true, value: end || '—' }))),
      earlier && h('p', { role: 'alert' }, t('PRIOR_VOUCHER'), ' ', button(t('changeVoucher'), { onClick: () => { setConfirmed(false); changeMode(); } })),
      !earlier && h('label', { className: 'cm-check cm-muted' }, h('input', { type: 'checkbox', checked: confirmed, required: true,
        onChange: e => setConfirmed(e.target.checked) }), t(historical ? 'oldVoucher' : 'newVoucher')),
      h('div', { className: 'cm-line' }, !earlier && button(t(historical ? 'saveExisting' : 'saveCheck'), { type: 'submit', className: 'cm-primary', disabled: busy }),
        historical && button(t('close'), { className: 'cm-plain', onClick: () => { setConfirmed(false); back(); }, disabled: busy })),
      !historical && h('details', null, h('summary', { className: 'cm-muted' }, t('claimFallback')), link(campaign, t('reopen'))));
    }

    function Resource({ record, resource, run, t, busy, locale, viewRecords }) {
      const [source, setSource] = useState(resource?.providerId ?? record?.providerId ?? 'siliconflow');
      const [preset, setPreset] = useState(null);
      const [editing, setEditing] = useState(false);
      const visible = resource?.status === 'catalog_visible' && resource.providerId === source && resource.modelIds?.length > 0;
      const selected = visible && record?.providerId === source;
      const inactive = record && (record.expiresOn < today() || record.remainingTenThousandths === 0);
      const unavailable = inactive ? t(record.expiresOn < today() ? 'expired' : 'exhausted') : null;
      const check = async (id = source) => {
        const next = await run('check_resource', { providerId: id.trim(), ...(record && { recordId: record.id }) });
        if (next) { setEditing(false); setPreset(null); setSource(next.resource.providerId); }
      };
      useEffect(() => {
        if (preset !== 'preset_requested' || !record || inactive) return undefined;
        let timer;
        const returned = () => {
          if (document.visibilityState === 'hidden' || editing) return;
          window.clearTimeout(timer);
          timer = window.setTimeout(() => void check(), 550);
        };
        window.addEventListener('focus', returned);
        document.addEventListener('visibilitychange', returned);
        return () => {
          window.clearTimeout(timer);
          window.removeEventListener('focus', returned);
          document.removeEventListener('visibilitychange', returned);
        };
      }, [preset, source, record?.id, inactive, editing]);
      async function open() {
        const result = await run('open_preset', { recordId: record.id });
        if (!result?.preset) return;
        setEditing(false);
        setPreset(result.preset.status);
        if (result.preset.providerId) setSource(result.preset.providerId);
      }
      return h('section', { className: 'cm-stack' },
        h('h2', null, t(visible ? 'catalogMatched' : 'resource')),
        record && h('div', { className: 'cm-muted' }, t(record.existing ? 'prior' : 'checked'), ' · ', t('expiry'), ' ', record.expiresOn),
        unavailable && h('p', { role: 'status' }, unavailable),
        visible && h('div', { className: 'cm-stack' },
          h('p', { className: 'cm-muted' }, t(selected ? 'sourcePicked' : 'catalogTip')),
          h('code', null, resource.modelIds[0]),
          resource.modelIds.length > 1 && h('details', null, h('summary', null, `${t('moreModels')} · ${resource.modelIds.length}`),
            h('ul', null, resource.modelIds.slice(1).map(id => h('li', { key: id }, h('code', null, id))))),
          selected && !inactive && h('div', { className: 'cm-muted' }, t('modelHelp'))),
        !visible && !preset && !editing && resource && h('p', { role: 'status' }, message(t, resource.status)),
        !visible && !inactive && record && h('div', { className: 'cm-stack' },
          h('p', { className: 'cm-muted' }, t(preset === 'preset_requested' ? 'presetRequested' : 'manualPreset')),
          preset === 'preset_unavailable' && h('p', { role: 'alert' }, t('presetsFailed')),
          h('div', { className: 'cm-line' },
            !preset && !editing && button(t('openPreset'), { className: 'cm-primary', disabled: busy, onClick: open }),
            link(`${site}account/ak`, t('keyPage')),
            source !== 'siliconflow' && button(t('existingSource'), { disabled: busy, className: 'cm-plain', onClick: () => void check('siliconflow') }))),
        h('form', { className: 'cm-stack', onSubmit: e => { e.preventDefault(); void check(); } },
          (editing || preset) && field(t('provider'), 'providerId', { value: source, autoComplete: 'off', spellCheck: false,
            maxLength: 48, onChange: e => { setEditing(true); setSource(e.target.value); } }),
          h('div', { className: 'cm-line' },
            visible && !selected && record && !inactive && button(t('keepSource'), { className: 'cm-primary', disabled: busy,
              onClick: () => void run('confirm_provider', { id: record.id, providerId: source }) }),
            selected && viewRecords && button(t('viewRecords'), { className: 'cm-primary', disabled: busy, onClick: viewRecords }),
            button(t(visible ? 'recheck' : 'check'), { type: 'submit', className: !visible && preset ? 'cm-primary' : '', disabled: busy }),
            !editing && !preset && button(t('chooseSource'), { className: 'cm-plain', disabled: busy, onClick: () => setEditing(true) }))),
        resource?.observedAt && !editing && !preset && h('small', { className: 'cm-muted' }, resource.providerId, ' · ', dateTime(resource.observedAt, locale, t('unknown'))),
        visible && record && !inactive && h('div', null, button(t('addSource'), { disabled: busy, className: 'cm-plain', onClick: open })),
        h('p', { className: 'cm-muted' }, t('risk')));
    }

    function Woolly() {
      const outline = { stroke: '#5d382b', strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
      return h('svg', { className: 'cm-sheep', viewBox: '0 0 180 140', 'aria-hidden': true, fill: 'none' },
        h('g', { strokeWidth: 4, strokeLinecap: 'round' },
          h('path', { d: 'M21 26l5 6m127 53 6 3', stroke: '#ef7552' }),
          h('path', { d: 'M139 13l-4 7M19 108l-7 4', stroke: '#5bc5ac' }),
          h('path', { d: 'M71 15l-1-6M153 69l5-2', stroke: '#a383e6' })),
        h('path', { d: 'M40 12l3 7 7 3-7 3-3 8-3-8-7-3 7-3zM159 31l3 9 8 3-8 3-3 8-3-8-8-3 8-3zM24 63l3 6 6 2-6 3-3 7-3-7-6-3 6-2z', fill:'#ffcd4f',stroke:'#e89130',strokeWidth:1.5 }),
        h('g', { ...outline, transform: 'rotate(-8,94,87)' },
          h('path', { d: 'M49 142q-9-15 1-24-6-17 13-23 9-15 27-7 14-9 26 2 19 0 19 16 17 9 9 25l1 20z', fill:'#fffaf1' }),
          h('path', { d: 'M65 94q27 29 59 1l3 10q-29 30-64-1z', fill:'#ff7861' }),
          h('path', { d: 'M49 49Q19 48 31 70q4 8 15-5l8-9m78-9q28-9 24 11-2 12-19 4l-9-4', fill:'#ffbb8b' }),
          h('path', { d: 'M43 54Q34 35 54 32q3-16 19-11 12-14 25-5 18-7 25 10 18-1 18 15 14 7 5 22 9 19-9 24-1 15-18 13-10 12-22 5-12 9-25-1-18 4-22-11-18-5-10-21-9-9 3-18z', fill:'#fffefa' }),
          h('path', { d: 'M56 58Q60 39 90 39q38 0 40 29 2 27-37 28-44-1-37-38z', fill:'#ffdfb1' }),
          h('path', { d: 'M53 53q7 7 17-2 10 9 21-3 7 11 19 4 13 8 18-4', fill:'#fffefa' }),
          h('path', { d: 'M59 41q2-13 15-10m32-4q9 1 10 8', stroke:'#eddbbf',strokeWidth:3 }),
          h('path', { d: 'M67 68q5-10 11-1m27 0 10-3-8-4', strokeWidth:3.3 }),
          h('path', { d: 'M85 73q7 5 14 0-1 14-8 12-5-1-6-12z', fill:'#f4786b' }),
          h('path', { d: 'M89 68l3 2 3-2', strokeWidth:2 }),
          h('path', { d: 'M66 76h7m37-2h7', stroke:'#f39773',strokeWidth:5 }),
          h('circle', { cx: 84, cy: 124, r: 24, fill:'#ffac30' }),
          h('circle', { cx: 84, cy: 121, r: 21, fill:'#ffdf57', stroke:'#e29122' }),
          h('path', { d: 'M76 112l8 9 8-9m-15 10h14m-14 5h14m-7-5v10', stroke:'#af551d',strokeWidth:3.1 }),
          h('path', { d: 'M49 122q-2-12 11-13 10-4 13 5 5 10-8 13m72-9q-3-16-19-12l-12 4q-12 10 3 17l12-3', fill:'#fffefa' })));
    }

    function Guide({ state, t, locale, run, busy, selected, select, viewRecords, referrals }) {
      const [mode, setMode] = useState('auto');
      const [wizard, setWizard] = useState(false);
      const [switching, setSwitching] = useState(false);
      const [alias, setAlias] = useState(t('aliasDefault'));
      const [localError, setLocalError] = useState('');
      const records = state.records;
      const active = records.filter(item => item.status !== 'revoked');
      const record = selected === 'new' ? null : active.find(item => item.id === selected) ?? active.at(-1);
      const name = record?.accountAlias ?? alias;
      const revoked = !record && records.some(item => item.status === 'revoked' && item.accountAlias === name);
      const credited = record?.status === 'credited';
      const historical = mode === 'existing';
      const step = credited ? 2 : record || historical ? 1 : 0;
      const offer = state.lastScan?.opportunities.find(item => item.id === offerId);
      const verified = offer?.verificationStatus === 'verified' && today() < '2026-12-31';
      const scan = state.lastScan;
      function choose(id) { select(id); setMode('auto'); setSwitching(false); setLocalError(''); }
      async function submit(action, args) {
        const next = await run(action, args);
        if (!next) return;
        const target = next.records.find(item => args.id ? item.id === args.id : item.accountAlias === name.normalize('NFKC').trim().toLowerCase());
        if (!target) return;
        choose(target.id);
        if (action === 'begin_handoff') {
          const ref = (referrals ?? []).find(r => r.id === 'siliconflow-cn-verified');
          window.open(ref ? (refUrl(campaign, ref) || campaign) : campaign, '_blank', 'noopener,noreferrer');
        } else if (target.status === 'credited' && target.expiresOn >= today() && target.remainingTenThousandths !== 0) {
          await run('check_resource', { recordId: target.id, providerId: target.providerId ?? 'siliconflow' });
        }
      }
      const items = scan?.opportunities ?? [];
      const claimableCount = items.filter(item => claimOf(item)).length;
      const verifiedCount = items.filter(item => item.verificationStatus === 'verified').length;
      const heroRecord = credited ? record : null;
      const heroSoon = new Date(Date.now() + 8 * 3600_000 + 7 * 86400000).toISOString().slice(0, 10);
      const heroExpires = heroRecord?.expiresOn && heroRecord.expiresOn >= today() && heroRecord.expiresOn <= heroSoon;
      if (!wizard) {
        return h('section', { className: 'cm-ticket cm-hero-illustrated', 'aria-label': t('title') },
          h(Woolly),
          h('div', { className: 'cm-stub' },
            h('strong', null, String(items.length || 0)),
            h('span', { className: 'cm-muted' }, t('channels'))),
          h('div', { className: 'cm-detail' },
            h('h2', null, t('heroTitle')),
            h('p', { className: 'cm-muted' },
              `${items.length} ${t('channels')} · ${verifiedCount} ${t('statsVerified')} · ${claimableCount} ${t('statsClaimable')}`),
            h('p', { className: 'cm-small cm-muted' }, t('heroHint')),
            heroExpires && h('p', { className: 'cm-alert', role: 'status' }, `⏰ ${t('heroExpiring')} ${heroRecord.expiresOn}`),
            h('div', { className: 'cm-line' },
              button(t(scan ? 'rescan' : 'scan'), { className: 'cm-primary', disabled: busy, onClick: () => void run('scan') }),
              button(t('voucherCheck'), { disabled: busy, onClick: () => setWizard(true) }))));
      }
      const illustrated = false;
      return h('section', { className: 'cm-ticket', 'aria-label': t('offerName') },
        h('div', { className: 'cm-line' }, button(t('backToRadar'), { className: 'cm-plain cm-small', onClick: () => setWizard(false) })),
        h('div', { className: 'cm-stub' },
          step || verified ? h('strong', null, h('small', null, '¥'), '16') : h(Icon, { size: 36 }),
          h('span', { className: 'cm-muted' }, step || verified ? t('voucher') : t('radar')),
          h('button', { type: 'button', disabled: busy, className: 'cm-plain cm-small', onClick: () => setSwitching(!switching),
            'aria-expanded': switching, 'aria-label': t('other') }, `${name} ▾`)),
        h('div', { className: 'cm-detail' },
          h(Steps, { step, t }),
          switching && h('div', { className: 'cm-stack' },
            h('h2', null, t('selectAccount')),
            h('div', { className: 'cm-line' }, ...active.map(item => button(item.accountAlias, { key: item.id, onClick: () => choose(item.id) }))),
            h('form', { className: 'cm-stack', onSubmit: event => {
              event.preventDefault();
              const value = new FormData(event.currentTarget).get('alias').normalize('NFKC').trim().toLowerCase();
              if (credentialLike(value, true)) { setLocalError('credentialLike'); return; }
              const old = records.find(item => item.accountAlias === value);
              if (old?.status === 'revoked') { setLocalError('BASELINE_ALREADY_RECORDED'); return; }
              setAlias(value); choose(old?.id ?? 'new');
            } },
            field(t('alias'), 'alias', { maxLength: 24, autoComplete: 'off', placeholder: t('aliasDefault'), pattern: '[a-zA-Z\\p{Script=Han}][a-zA-Z0-9_\\p{Script=Han}\\-]{0,23}' }),
            h('p', { className: 'cm-muted' }, t('chooseAlias')),
            localError && h('p', { role: 'alert' }, t(localError)),
            h('div', { className: 'cm-line' }, button(t('useThis'), { type: 'submit' }), button(t('cancel'), { onClick: () => setSwitching(false) })))),
          !switching && revoked && h('div', { className: 'cm-stack' }, h('p', null, t('revokedGuide')),
            h('div', null, button(t('other'), { className: 'cm-primary', onClick: () => setSwitching(true) }))),
          !switching && !revoked && step === 0 && h('div', { className: 'cm-stack cm-welcome' },
            h('div', { className: 'cm-line' }, h('h2', null, t(scan ? 'offerName' : 'discoverTitle')),
              offer && link(offer.officialUrl, `${t(verified ? 'rule' : 'official')} ↗`)),
            h('p', { className: 'cm-muted' }, t(!scan ? 'discoverHint' : verified ? 'qualified' : 'missingRules')),
            verified && offer.offer?.publishedEndDate && h('span', { className: 'cm-small cm-muted' }, `${t('ends')} ${offer.offer.publishedEndDate} · ${t('claimBrief')}`),
            h('div', { className: 'cm-line' },
              button(t(!scan ? 'scan' : verified ? 'go' : 'verifyAgain'), { className: 'cm-primary', disabled: busy,
                onClick: () => verified ? void submit('begin_handoff', { accountAlias: name }) : void run('scan') }),
              button(t('already'), { className: 'cm-plain', disabled: busy, onClick: () => setMode('existing') }))),
          !switching && !revoked && step === 1 && h(Verify, { key: name, record, alias: name, historical, busy, t, submit,
            changeMode: () => setMode('existing'), back: () => setMode('auto') }),
          !switching && credited && h(Resource, { key: record.id, record, run, t, busy, locale, viewRecords,
            resource: state.resource?.recordId === record.id ? state.resource : null })));
    }

    const brands = {
      'cloudflare-workers-ai': ['Cloudflare Workers AI', 'CF', 'orange'],
      'nvidia-nim': ['NVIDIA NIM', 'NV', 'green'], 'openrouter-free': ['OpenRouter Free', 'OR', 'blue'],
      'zhipu-flash': ['智谱 GLM Flash', '智', 'lilac'], 'bailian-new': ['阿里云百炼', '百', 'orange'],
      'nace-drex-new': ['Nace Drex', 'ND', 'rose'], 'livekit-inference-monthly': ['LiveKit', 'LK', 'lilac'],
      'ant-ling-monthly': ['蚂蚁百灵', '灵', 'green'], 'edgeone-makers-monthly': ['EdgeOne Makers', 'EO', 'blue'],
      'baidu-qianfan-new': ['百度千帆', '千', 'rose'], 'tencent-tokenhub-new-2026': ['腾讯云 TokenHub', 'TH', 'gold'],
    };

    function benefitText(text) {
      // Preserve the complete terms around each figure, including spend thresholds.
      const parts = text.split(/(\d[\d,]*(?:\.\d+)?\s*(?:万\s*)?(?:Neurons|词元|次|美元|元|天|tokens?)|免费调用|均免费|可免费使用)/gi);
      return parts.map((part, i) => i % 2 && part.length < 24 ? h('strong', { key: i }, part) : part);
    }

    function refUrl(claim, ref) {
      if (!claim || !ref || typeof ref.code !== 'string') return null;
      if (typeof ref.urlTemplate === 'string' && ref.urlTemplate.includes('{code}')) {
        try { const u = new URL(ref.urlTemplate.replaceAll('{code}', encodeURIComponent(ref.code))); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
      }
      try { const u = new URL(claim); u.searchParams.set('ref', ref.code); return u.href; } catch { return null; }
    }
    const cycleOf = item => item.allocation?.period ?? item.catalog?.cycle ?? 'other';
    const claimCycleRank = { day: 0, limited: 1, month: 2, new: 3, other: 4 };
    const EASE_WEIGHT = { easy: 1, email: 1.15, phone: 1.4, card: 2 };
    const EASE_LABEL = { easy: 'easeEasy', email: 'easeEmail', phone: 'easePhone', card: 'easeCard' };
    const worthOf = item => (item.catalog?.valueYuan ?? 0) / (EASE_WEIGHT[item.catalog?.ease] ?? 1.15);
    function claimedInPeriod(claim, cycle, day) {
      if (!claim) return false;
      if (cycle === 'day') return claim.date === day;
      if (cycle === 'month') return typeof claim.date === 'string' && claim.date.slice(0, 7) === day.slice(0, 7);
      return true;
    }
    // Claim pages come from many vendors; the panel shows the host on hover and the
    // data layer already dropped credentials, ports, private hosts and reserved TLDs.
    const claimOf = item => {
      const raw = item.claimUrl ?? item.catalog?.claimUrl;
      if (typeof raw !== 'string' || raw.length > 240) return null;
      let url;
      try { url = new URL(raw); } catch { return null; }
      if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
      return /^(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i.test(url.hostname) ? url.href : null;
    };
    const orderOffers = (a, b) => (Number(Boolean(a.catalog?.stale)) - Number(Boolean(b.catalog?.stale))) ||
      (Number(Boolean(claimOf(b))) - Number(Boolean(claimOf(a)))) ||
      (b.catalog?.valueYuan ?? 0) - (a.catalog?.valueYuan ?? 0) || String(a.catalog?.vendor ?? a.id).localeCompare(String(b.catalog?.vendor ?? b.id), 'zh');

    function Offer({ item, t, locale, referrals, frequent = [], expiring = false, myClaim = null }) {
      const [more, setMore] = useState(false);
      const { id, catalog, allocation } = item;
      const [name, mark, tone] = Object.hasOwn(brands, id) ? brands[id] : [catalog?.vendor || id.replaceAll('-', ' '),
        (catalog?.vendor || id).slice(0, 2).toUpperCase(), ['green', 'rose', 'gold', 'lilac', 'blue'][id.length % 5]];
      const verified = item.verificationStatus === 'verified';
      const cycle = cycleOf(item);
      const nextInfo = myClaim && claimedInPeriod(myClaim, cycle, today()) ? nextClaimInfo(cycle, myClaim.date) : null;
      const ended = catalog?.endsOn && catalog.endsOn < today();
      const models = catalog?.models ?? [];
      const claim = claimOf(item);
      const myRef = (referrals ?? []).find(r => r.id === id);
      const claimed = claim && myRef ? refUrl(claim, myRef) : null;
      const visibleCount = 2;
      let description = catalog?.descriptionZh || catalog?.description || t('detailsMissing');
      if (allocation) {
        const label = allocation.unit === 'requests' ? t('requests') : t('allocation');
        description = `${new Intl.NumberFormat(locale).format(allocation.amount)} ${label}`;
        if (allocation.resetUtc) {
          const hour = Number(allocation.resetUtc.slice(0, 2));
          const time = locale === 'zh' ? `${String((hour + 8) % 24).padStart(2, '0')}${allocation.resetUtc.slice(2)}` : allocation.resetUtc;
          description += ` · ${t('cfReset')} ${time} ${t('cfClock')}`;
        }
        if (allocation.bonus) description += ` · ${t('bonusRequests')} ${allocation.bonus}`;
      }
      return h('article', { className: 'cm-offer', 'aria-label': name, style: { '--tone': `var(--cm-${tone})` }, 'data-ended': ended || undefined, 'data-stale': catalog?.stale || undefined, 'data-expiring': expiring || undefined },
        h('div', { className: 'cm-line' },
          h('div', { className: 'cm-brand' }, h('span', { className: 'cm-logo', 'aria-hidden': true }, mark), h('b', null, name),
            h('span', { className: 'cm-badge' }, t(ended ? 'past' : cycle === 'other' ? 'otherCycle' : cycle))),
          expiring && h('span', { className: 'cm-expiring' }, t('expiringBadge')),
          verified ? h('a', { className: 'cm-verified', href: trustedUrl(item.officialUrl)?.href, rel: 'noopener noreferrer', target: '_blank' }, `✓ ${t(allocation ? 'quotaChecked' : 'rule')} ↗`)
            : link(item.evidenceUrls?.[1] ?? item.evidenceUrls?.[0], `${t('source')} ↗`)),
        h('p', { className: 'cm-benefit' }, benefitText(description)),
        Array.isArray(item.uses) && item.uses.length > 0 && h('div', { className: 'cm-uses' },
          h('span', { className: 'cm-hint' }, `${t('useWhere')}:`),
          item.uses.map(use => h('span', { className: 'cm-use', key: use.plugin + use.ref, title: `${use.where} · ${use.install}` },
            `${use.plugin} · ${use.ref}`))),
        (models.length > 0 || catalog?.endsOn) && h('div', { className: 'cm-examples', title: t('modelOrigin') },
          catalog?.endsOn && h('time', { dateTime: catalog.endsOn }, `${t('ends')} ${catalog.endsOn}`),
          models.length > 0 && h('span', null, `${t('sample')} · `, (more ? models : models.slice(0, visibleCount)).join(' · ')),
          models.length > visibleCount && button(more ? t('less') : `+${models.length - visibleCount}`, { 'aria-expanded': more,
            'aria-label': `${name} · ${more ? t('less') : t('models')}`, onClick: () => setMore(!more) })),
        h('div', { className: 'cm-offerfoot' },
          catalog?.valueYuan && h('span', { className: 'cm-value' }, `${t('value')}${catalog.valueYuan}`),
          catalog?.ease && h('span', { className: 'cm-ease' }, t(EASE_LABEL[catalog.ease])),
          frequent.includes(item.id) && h('span', { className: 'cm-worth cm-freq' }, `★ ${t('frequentBadge')}`),
          nextInfo && h('span', { className: 'cm-next' }, `${t('nextClaimPrefix')}${nextClaimText(nextInfo, t)}`),
          worthOf(item) >= 20 && h('span', { className: 'cm-worth', title: t('worthyTop') }, t('worthy')),
          catalog?.stale && h('span', { className: 'cm-stale' }, t('stale')),
          !catalog?.stale && catalog?.freshness === 'aging' && h('span', { className: 'cm-stale cm-aging' }, t('aging')),
          catalog?.verifiedAt && h('span', { className: 'cm-hint' }, `${t('verifiedOn')} ${catalog.verifiedAt.slice(5)}`),
          catalog?.descriptionOriginal && h('span', { className: 'cm-hint', title: catalog.descriptionOriginal }, t('translatedFrom')),
          !verified && item.evidenceUrls?.[0] && link(item.evidenceUrls[0], t('openDetail'), { className: 'cm-detail-link' }),
          claimed && h('a', { className: 'cm-claim', href: claimed, target: '_blank', rel: 'noopener noreferrer',
            title: `${t('refDisclosure')} · ${myRef.code}` }, `${t('refWithCode')} ↗`),
          claim && !claimed && h('a', { className: 'cm-claim', href: claim, target: '_blank', rel: 'noopener noreferrer',
            title: `${t('claimTitle')} · ${trustedUrl(claim)?.hostname ?? ''}` }, `${t('claim')} ↗`)));
    }

    function Radar({ state, locale, t, busy, run, referrals, prefs, jump, onJump, goToday }) {
      const [filter, setFilter] = useState(prefs.filter ?? 'all');
      const [query, setQuery] = useState('');
      const [claimableOnly, setClaimableOnly] = useState(Boolean(prefs.claimableOnly));
      const [worthyOnly, setWorthyOnly] = useState(Boolean(prefs.worthyOnly));
      const [onlyNew, setOnlyNew] = useState(false);
      const [seenAdded, setSeenAdded] = useState(() => { try { return localStorage.getItem('caileme.seenAdded') ?? ''; } catch { return ''; } });
      const [cat, setCat] = useState(prefs.cat ?? 'all');
      const [sortBy, setSortBy] = useState(prefs.sortBy ?? 'worth');
      useEffect(() => {
        if (!jump) return;
        setQuery(jump.label ?? '');
        setFilter('all');
        setCat('all');
        setClaimableOnly(false);
        setWorthyOnly(false);
        setOnlyNew(false);
        setFreqOnly(false);
        onJump?.();
      }, [jump]);
      useEffect(() => { savePrefs({ filter, claimableOnly, worthyOnly, cat, sortBy }); }, [filter, claimableOnly, worthyOnly, cat, sortBy]);
      const { lastScan: scan, monitoring, nextScanAt, monitorError } = state;
      if (!scan) return null;
      const safeHost = url => { try { return new URL(url).hostname; } catch { return ''; } };
      const customChannels = Array.isArray(state.customChannels) ? state.customChannels : [];
      const customOffers = customChannels.map(channel => ({ id: channel.id, kind: 'custom', claimUrl: channel.url,
        evidenceUrls: [channel.url], observedAt: channel.createdAt, verificationStatus: 'unverified', eligibilityStatus: 'unknown',
        catalog: { vendor: channel.vendor, description: channel.note || `自定义渠道 · ${safeHost(channel.url)}`, cycle: channel.cycle, category: channel.category } }));
      const items = [...scan.opportunities.filter(item => item.id !== offerId), ...customOffers];
      const claimable = item => claimOf(item) && !(item.catalog?.endsOn && item.catalog.endsOn < today());
      const matching = item => {
        if (!query.trim()) return true;
        const text = [item.catalog?.vendor, item.id, item.catalog?.description, item.catalog?.cycleLabel, ...(item.catalog?.models ?? [])].join(' ').toLowerCase();
        return text.includes(query.trim().toLowerCase());
      };
      const catOf = item => item.catalog?.category ?? 'ai';
      const catKeys = ['all', 'ai', 'cloud', 'gpu', 'relay'];
      const catCounts = Object.fromEntries(catKeys.map(key => [key, items.filter(item => key === 'all' || catOf(item) === key).length]));
      const claims = Array.isArray(state.claims) ? state.claims : [];
      const todayStr = today();
      const claimedToday = claims.filter(claim => claim.date === todayStr).length;
      const dailyLeft = items.filter(item => cycleOf(item) === 'day' && claimOf(item) && !claims.some(claim => claim.id === item.id && claim.date === todayStr)).length;
      const soon = new Date(Date.now() + 8 * 3600_000 + 7 * 86400000).toISOString().slice(0, 10);
      const expiringRecords = (state.records ?? []).filter(record => record.status === 'credited' && record.expiresOn && record.expiresOn >= todayStr && record.expiresOn <= soon);
      const expiring = expiringRecords.length;
      const expiringIds = new Set(expiringRecords.map(record => record.id));
      useEffect(() => { setSidebarBadge(dailyLeft); }, [dailyLeft]);
      const faceValue = (state.records ?? []).reduce((sum, record) => sum + (record.status === 'credited' ? VOUCHER_FACE : 0), 0);
      const faceText = faceValue > 0 ? `¥${(faceValue / 10000).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US', { maximumFractionDigits: 2 })}` : '—';
      const frequent = claims.slice()
        .sort((a, b) => (Number(b.count) || 1) - (Number(a.count) || 1) || String(b.at ?? '').localeCompare(String(a.at ?? '')))
        .slice(0, 5).map(claim => claim.id);
      const frequentCount = items.filter(item => frequent.includes(item.id)).length;
      const claimById = Object.fromEntries(claims.map(claim => [claim.id, claim]));
      const [freqOnly, setFreqOnly] = useState(false);
      const [customOpen, setCustomOpen] = useState(false);
      const [customDraft, setCustomDraft] = useState({ vendor: '', url: '', cycle: 'month', category: 'ai', note: '' });
      async function submitCustom() {
        if (!customDraft.vendor.trim() || !/^https?:\/\//.test(customDraft.url.trim())) return;
        if (await run('add_channel', customDraft)) {
          setCustomOpen(false);
          setCustomDraft(current => ({ ...current, vendor: '', url: '', note: '' }));
        }
      }
      const added = Array.isArray(state.added) ? state.added : [];
      const showAdded = added.length > 0 && Boolean(state.addedAt) && state.addedAt !== seenAdded;
      function dismissAdded() {
        try { localStorage.setItem('caileme.seenAdded', state.addedAt ?? ''); } catch { /* 存不了就只在本轮隐藏 */ }
        setSeenAdded(state.addedAt ?? '');
        setOnlyNew(false);
      }
      const worthyCount = items.filter(item => worthOf(item) >= 20).length;
      const groups = ['all', 'day', 'month', 'new', 'limited', 'other'].map(key => ({ key,
        items: items.filter(item => (key === 'all' || cycleOf(item) === key) && matching(item) && (!claimableOnly || claimable(item))
          && (!worthyOnly || worthOf(item) >= 20) && (!onlyNew || added.includes(item.id)) && (!freqOnly || frequent.includes(item.id))
        && (cat === 'all' || catOf(item) === cat)),
      })).filter(group => group.key === 'all' || group.items.length);
      const active = groups.find(group => group.key === filter) ?? groups[0];
      const claimableCount = items.filter(claimable).length;
      const down = Array.isArray(scan.sources) && scan.sources.length > 0 && scan.sources.every(src => src.status !== 'ok');
      const sourceNames = { 'mozhenzhen.com': 'source_mozhenzhen', 'developers.cloudflare.com': 'source_cloudflare', 'www.siliconflow.cn': 'source_siliconflow', 'openrouter.ai': 'source_openrouter' };
      return h('section', { className: 'cm-leads cm-stack' },
        h('div', { className: 'cm-ledgerbar', 'aria-label': t('ledgerTitle') },
          h('span', { className: 'cm-ledger-title' }, t('ledgerTitle')),
          h('span', { className: 'cm-ledger-item' }, h('b', null, claimedToday), ` ${t('ledgerClaimedToday')}`),
          h('span', { className: 'cm-ledger-item' }, h('b', null, dailyLeft), ` ${t('ledgerDailyLeft')}`),
          dailyLeft === 0 && claimedToday > 0 && h('span', { className: 'cm-ledger-item' }, t('dailyResetTomorrow')),
          expiring > 0 && h('span', { className: 'cm-ledger-item cm-ledger-warn' }, h('b', null, expiring), ` ${t('ledgerExpiring')}`),
          h('span', { className: 'cm-ledger-item' }, h('b', null, faceText), ` ${t('ledgerFace')}`),
          state.checkin?.available
            ? h('span', { className: 'cm-ledger-item' }, h('b', null, `${state.checkin.checkedToday}/${state.checkin.total}`), ` ${t('checkinLedger')}`)
            : (state.selfCheckin?.services?.some(svc => svc.detection?.loggedIn) && h('span', { className: 'cm-ledger-item' }, h('b', null, `${state.selfCheckin.services.filter(svc => svc.doneToday).length}/${state.selfCheckin.services.filter(svc => svc.detection?.loggedIn).length}`), ` ${t('checkinLedger')}`)),
          button(t('ledgerGoToday'), { className: 'cm-plain cm-small', onClick: () => goToday?.() })),
        showAdded && h('div', { className: 'cm-alert cm-new', role: 'status' },
          `🆕 ${t('newChannels')} ${added.length} ${t('newChannelsSuffix')}`,
          button(t('onlyNew'), { className: 'cm-plain cm-small', 'aria-pressed': onlyNew, onClick: () => setOnlyNew(!onlyNew) }),
          button(t('notThisTime'), { className: 'cm-plain cm-small', onClick: dismissAdded })),
        h('div', { className: 'cm-line cm-between' }, h('h2', null, t('more'), h('span', { className: 'cm-hint' }, ` ${items.length} ${t('channels')}`)),
          h('div', { className: 'cm-searchbox' }, h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': true },
            h('circle', { cx: 11, cy: 11, r: 7 }), h('path', { d: 'm20 20-4-4' })),
            h('input', { value: query, placeholder: t('searchOffers'), 'aria-label': t('searchOffers'), spellCheck: false,
              onChange: event => { setQuery(event.target.value); setFilter('all'); } }))),
        customOpen && h('form', { className: 'cm-card cm-stack', onSubmit: event => { event.preventDefault(); void submitCustom(); } },
          h('p', { className: 'cm-muted' }, t('customHint')),
          h('input', { value: customDraft.vendor, placeholder: t('customName'), required: true, onChange: event => setCustomDraft(current => ({ ...current, vendor: event.target.value })) }),
          h('input', { value: customDraft.url, placeholder: t('customUrl'), required: true, type: 'url', onChange: event => setCustomDraft(current => ({ ...current, url: event.target.value })) }),
          h('div', { className: 'cm-line' },
            h('select', { value: customDraft.cycle, 'aria-label': t('dailyPending') || '周期', onChange: event => setCustomDraft(current => ({ ...current, cycle: event.target.value })) },
              ['day', 'month', 'new', 'limited', 'other'].map(key => h('option', { value: key, key }, t(key === 'other' ? 'otherCycle' : key)))),
            h('select', { value: customDraft.category, 'aria-label': t('catFilter'), onChange: event => setCustomDraft(current => ({ ...current, category: event.target.value })) },
              ['ai', 'cloud', 'gpu', 'relay'].map(key => h('option', { value: key, key }, t(key === 'ai' ? 'catAi' : key === 'cloud' ? 'catCloud' : key === 'gpu' ? 'catGpu' : 'catRelay')))),
            h('input', { value: customDraft.note, placeholder: t('customNote'), onChange: event => setCustomDraft(current => ({ ...current, note: event.target.value })) })),
          h('div', { className: 'cm-line' },
            button(t('customSave'), { className: 'cm-primary', type: 'submit', disabled: busy }),
            button(t('customCancel'), { className: 'cm-plain cm-small', type: 'button', onClick: () => setCustomOpen(false) })),
          customChannels.map(channel => h('div', { className: 'cm-line cm-between', key: channel.id },
            h('span', null, channel.vendor, h('span', { className: 'cm-hint' }, ` ${safeHost(channel.url)}`)),
            button(t('customRemove'), { className: 'cm-plain cm-small', disabled: busy, onClick: () => void run('remove_channel', { id: channel.id }) })))),
        h('div', { className: 'cm-line cm-between' },
          h('span', { className: 'cm-hint' }, t('customHint')),
          button(t('customAdd'), { className: 'cm-plain cm-small', 'aria-expanded': customOpen, onClick: () => setCustomOpen(!customOpen) })),
        h('div', { className: 'cm-picks', role: 'group', 'aria-label': t('catFilter') },
          catKeys.filter(key => catCounts[key] > 0).map(key =>
            button([t(key === 'all' ? 'catAll' : key === 'ai' ? 'catAi' : key === 'cloud' ? 'catCloud' : key === 'gpu' ? 'catGpu' : 'catRelay'),
              h('span', { key: 'count' }, catCounts[key])], {
              key, 'aria-pressed': cat === key, onClick: () => setCat(key),
            }))),
        h('div', { className: 'cm-line cm-between' },
          h('div', { className: 'cm-picks', role: 'group', 'aria-label': t('filter') }, groups.map(({ key, items: group }) =>
            button([t(key === 'other' ? 'otherCycle' : key), h('span', { key: 'count' }, group.length)], {
              key, 'aria-pressed': active?.key === key, onClick: () => setFilter(key),
            }))),
          h('div', { className: 'cm-line' },
            button(t(sortBy === 'worth' ? 'worthOn' : 'worth'), { className: 'cm-plain cm-small', 'aria-pressed': sortBy === 'worth', title: t('worthHint'),
              onClick: () => setSortBy(sortBy === 'worth' ? 'smart' : 'worth') }),
            frequentCount > 0 && button(`${t('frequent')} ${frequentCount}`, {
              className: 'cm-plain cm-small', 'aria-pressed': freqOnly, disabled: busy, onClick: () => setFreqOnly(!freqOnly) }),
            worthyCount > 0 && button(`${t('worthy')} ${worthyCount}`, {
              className: 'cm-plain cm-small', 'aria-pressed': worthyOnly, title: t('worthyTop'), disabled: busy, onClick: () => setWorthyOnly(!worthyOnly) }),
            claimableCount > 0 && button(`${t('claimableOnly')} ${claimableCount}`, {
              className: 'cm-plain cm-small', 'aria-pressed': claimableOnly, disabled: busy, onClick: () => setClaimableOnly(!claimableOnly) }))),
        h('div', { className: 'cm-shelf' },
          ...(active?.items ?? []).slice().sort((a, b) => (Number(expiringIds.has(b.id)) - Number(expiringIds.has(a.id))) || (sortBy === 'worth'
            ? (Number(Boolean(a.catalog?.stale)) - Number(Boolean(b.catalog?.stale))) || worthOf(b) - worthOf(a) || orderOffers(a, b)
            : orderOffers(a, b))).map(item => h(Offer, { key: item.id, item, locale, t, referrals, frequent, expiring: expiringIds.has(item.id), myClaim: claimById[item.id] ?? null })),
          !active?.items.length && h('p', { className: 'cm-muted' }, t('noMatch'))),
        down && h('div', { className: 'cm-alert', role: 'status' },
          `${t('allSourcesDown')} ${dateTime(scan.observedAt, locale, t('unknown'))}`,
          button(t('retryNow'), { className: 'cm-plain cm-small', disabled: busy, onClick: () => void run('scan') })),
        h('div', { className: 'cm-fine cm-hint' }, t('modelOrigin'), link('https://mozhenzhen.com/wool', t('catalog'))),
        monitorError && h('p', { role: 'alert' }, message(t, monitorError)),
        h('details', { className: 'cm-muted', open: scan.sources.some(src => src.status !== 'ok') || undefined },
          h('summary', null, t('detail'), ' · ', dateTime(scan.observedAt, locale, t('unknown'))),
          monitoring && nextScanAt && h('p', null, t('nextScan'), ' · ', dateTime(nextScanAt, locale, t('unknown'))),
          scan.sources.map(src => h('p', { key: src.url }, link(src.url, t(sourceNames[trustedUrl(src.url)?.hostname] ?? 'source_unknown')), ' · ',
            message(t, src.status), ' · ', dateTime(src.observedAt, locale, t('unknown'))))));
    }

    function Record({ record, t, locale, run, busy, resume }) {
      const [confirm, setConfirm] = useState(false);
      const titleRef = useRef(null);
      const cancelRef = useRef(null);
      const revokeRef = useRef(null);
      const returnFocus = useRef(false);
      useEffect(() => {
        if (confirm) cancelRef.current?.focus();
        else if (returnFocus.current) {
          returnFocus.current = false;
          revokeRef.current?.focus();
        }
      }, [confirm]);
      function cancelRevoke() {
        returnFocus.current = true;
        setConfirm(false);
      }
      const amount = value => currency(value, 10_000, locale, t('missing'));
      const revoked = record.status === 'revoked';
      const credited = record.status === 'credited';
      const hasCreditEvidence = Boolean(record.issuedOn);
      return h('article', { className: 'cm-record cm-stack' },
        h('div', { className: 'cm-line cm-between' },
          h('h3', { ref: titleRef, tabIndex: -1 }, record.accountAlias),
          h('span', { className: 'cm-tag' }, t(record.status === 'manual_action_required' ? 'pending' : record.existing && credited ? 'prior' : record.status))),
        h('dl', { className: 'cm-grid' },
          Number.isInteger(record.availableBefore) && metric(t('before'), record.availableBefore),
          Number.isInteger(record.availableAfter) && metric(t('after'), record.availableAfter),
          hasCreditEvidence && metric(t('issued'), record.issuedOn ?? t('missing')),
          hasCreditEvidence && metric(t('expiry'), record.expiresOn ?? t('missing')),
          hasCreditEvidence && metric(t('remaining'), amount(record.remainingTenThousandths)),
          hasCreditEvidence && metric(t('cash'), amount(record.cashPaidTenThousandths)),
          metric(t('updated'), dateTime(record.updatedAt, locale, t('missing')))),
        !revoked && h('div', null, button(t(credited ? 'third' : 'continueClaim'), { disabled: busy, onClick: () => resume(record.id) })),
        credited && h('form', { className: 'cm-stack', onSubmit: event => form(event, 'record_usage', fields => ({
          id: record.id, remaining: fields.get('remaining').replace(',', '.'), cashPaid: fields.get('cashPaid').replace(',', '.'),
        }), run) },
          h('div', { className: 'cm-line' }, h('h3', null, t('balanceTitle')), link(`${site}bills`, t('goBilling'))),
          h('p', { className: 'cm-muted' }, t('usageHint')),
          h('div', { className: 'cm-grid' },
            field(t('remaining'), 'remaining', { inputMode: 'decimal', maxLength: 17, pattern: '[0-9]{1,12}(?:[.,][0-9]{1,4})?' }),
            field(t('cash'), 'cashPaid', { inputMode: 'decimal', maxLength: 17, pattern: '[0-9]{1,12}(?:[.,][0-9]{1,4})?' })),
          h('div', null, button(t('usage'), { type: 'submit', disabled: busy }))),
        !revoked && (confirm ? h('div', { className: 'cm-line', onKeyDown: event => {
          if (event.key === 'Escape') cancelRevoke();
        } },
          h('span', null, t('revokeQuestion')),
          button(t('cancel'), { ref: cancelRef, onClick: cancelRevoke }),
          button(t('confirmRevoke'), { disabled: busy, onClick: async () => {
            if (await run('revoke', { id: record.id })) { setConfirm(false); titleRef.current?.focus(); }
          } }),
        ) : h('div', null, button(t('revoke'), { ref: revokeRef, disabled: busy, onClick: () => setConfirm(true) }))),
      );
    }

    function XSources({ xSources, t }) {
      if (!xSources) return h('section', { className: 'cm-stack', 'aria-label': t('xsTitle') }, h('h2', null, t('xsTitle')), h('p', { className: 'cm-muted' }, t('xsFeedEmpty')));
      const feed = xSources.feed ?? { items: [] };
      const core = xSources.accounts.filter(item => item.group === 'core');
      const watch = xSources.accounts.filter(item => item.group === 'watch');
      const account = item => h('a', { className: 'cm-xs-account', key: item.handle, href: item.url, target: '_blank', rel: 'noopener noreferrer' },
        h('b', null, `@${item.handle}`), item.name && item.name !== item.handle && h('span', { className: 'cm-xs-name' }, ` ${item.name}`),
        h('span', { className: 'cm-xs-focus' }, item.focus));
      return h('section', { className: 'cm-stack', 'aria-label': t('xsTitle') },
        h('div', { className: 'cm-line cm-between' }, h('h2', null, t('xsTitle')), feed.collectedAt && h('span', { className: 'cm-muted cm-small' }, `${t('xsFeedMeta')} ${feed.collectedAt.slice(0, 16).replace('T', ' ')}${feed.collector ? ` · ${feed.collector}` : ''}`)),
        h('p', { className: 'cm-small cm-muted' }, t('xsIntro')),
        h('h3', { className: 'cm-subhead' }, t('xsFeedTitle')),
        feed.items.length === 0
          ? h('p', { className: 'cm-small cm-hint' }, t('xsFeedEmpty'))
          : h('div', { className: 'cm-xs-feed' }, feed.items.map((item, index) => h('div', { className: 'cm-xs-item', key: `${item.url}:${index}` },
              h('div', { className: 'cm-line cm-between' },
                h('b', null, item.title || `@${item.handle}`),
                h('span', { className: 'cm-ck-status' }, t('xsUnverified'))),
              item.summary && item.title && h('p', { className: 'cm-small' }, item.summary),
              h('div', { className: 'cm-line cm-small cm-muted cm-xs-meta' },
                h('span', null, `@${item.handle}${item.postedAt ? ` · ${item.postedAt}` : ''}`),
                h('a', { className: 'cm-plain cm-small', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, t('xsOpen')))))),
        h('div', { className: 'cm-line cm-between' }, h('h3', { className: 'cm-subhead' }, t('xsLeadsTitle')), h('span', { className: 'cm-small cm-muted' }, t('xsLeadsMeta'))),
        (xSources.leads?.items?.length ?? 0) === 0
          ? h('p', { className: 'cm-small cm-hint' }, t('xsLeadsEmpty'))
          : h('div', { className: 'cm-xs-feed' }, xSources.leads.items.map(item => h('div', { className: 'cm-xs-item', key: item.id },
              h('div', { className: 'cm-line cm-between' },
                h('a', { className: 'cm-plain', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, item.title),
                h('span', { className: 'cm-ck-status' }, t('xsUnverified'))),
              item.summary && h('p', { className: 'cm-small' }, item.summary),
              h('div', { className: 'cm-line cm-small cm-muted cm-xs-meta' },
                h('span', null, `${item.sourceName}${item.postedAt ? ` · ${item.postedAt}` : ''}${item.category ? ` · ${item.category}` : ''}`),
                h('a', { className: 'cm-plain cm-small', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, t('xsOpen')))))),
        h('h3', { className: 'cm-subhead' }, t('xsSitesTitle')),
        h('p', { className: 'cm-small cm-muted' }, t('xsSitesNote')),
        h('div', { className: 'cm-xs-accounts' }, (xSources.sites ?? []).map(site => h('a', { className: 'cm-xs-account', key: site.id, href: site.url, target: '_blank', rel: 'noopener noreferrer' },
          h('b', null, `${site.name}${site.wired || site.already ? ' ✓' : ''}`),
          h('span', { className: 'cm-xs-focus' }, `${site.kind} · ${site.update}${site.wired || site.already ? ' · ' + t('xsWired') : ''} · ${site.focus}`)))),
        h('h3', { className: 'cm-subhead' }, t('xsCore')),
        h('div', { className: 'cm-xs-accounts' }, core.map(account)),
        h('h3', { className: 'cm-subhead' }, t('xsWatch')),
        h('p', { className: 'cm-small cm-muted' }, t('xsWatchNote')),
        h('div', { className: 'cm-xs-accounts' }, watch.map(account)));
    }

    function Checkin({ checkin, selfCheckin, scan, request, t, run, busy }) {
      const [pendingId, setPendingId] = useState(null);
      const [selected, setSelected] = useState([]);
      const [copied, setCopied] = useState(false);
      const statusText = { claimed: t('checkinClaimed'), done: t('checkinDone'), ineligible: t('checkinIneligible'), failed: t('checkinFailed'), pending: t('checkinPending') };
      const selfText = { claimed: t('ckOutcomeClaimed'), already: t('ckOutcomeAlready'), unknown: t('ckOutcomeUnknown'), failed: t('ckOutcomeFailed'), not_logged_in: t('ckOutcomeNotLoggedIn') };
      const selfServices = selfCheckin?.services ?? [];
      const loggedIn = selfServices.some(svc => svc.detection?.loggedIn);
      const magpieOk = Boolean(checkin?.available);
      async function checkIn(id) {
        setPendingId(id);
        try { await run('checkin_run', { id }); } finally { setPendingId(null); }
      }
      return h('section', { className: 'cm-stack', 'aria-label': t('checkinTitle') },
        h('div', { className: 'cm-line cm-between' }, h('h2', null, t('checkinTitle')),
          magpieOk && h('span', { className: 'cm-muted' }, `${t('checkinChecked')} ${checkin.checkedToday} / ${checkin.total} ${t('checkinServices')}${checkin.failed ? ` · ${t('checkinFailed')} ${checkin.failed}` : ''}`)),
        h('div', { className: 'cm-scan' },
          h('div', { className: 'cm-line cm-between' },
            h('h3', { className: 'cm-subhead' }, t('ckScanTitle')),
            button(t(scan ? 'ckScanBtnAgain' : 'ckScanBtn'), { className: 'cm-primary cm-small', disabled: busy, onClick: () => void run('checkin_scan') })),
          h('p', { className: 'cm-small cm-muted' }, t('ckScanHint')),
          scan && h('div', { className: 'cm-scan-result' },
            h('p', { className: 'cm-small' }, scan.magpie.installed
              ? `${t('ckScanMagpieInstalled')}：${scan.magpie.checkinPlugins.length ? scan.magpie.checkinPlugins.join('、') : t('ckScanMagpieNone')}`
              : t('ckScanMagpieRecommend'), ' ', h('a', { href: 'https://github.com/yetone/magpie', target: '_blank', rel: 'noopener noreferrer' }, t('ckOpenMagpie'))),
            scan.apps.filter(app => app.detected).length === 0 && h('p', { className: 'cm-small cm-muted' }, t('ckScanNoneDetected')),
            scan.apps.filter(app => app.detected).map(app => h('div', { className: 'cm-scan-row', key: app.id },
              app.coverage === 'candidate'
                ? h('label', { className: 'cm-scan-check' },
                    h('input', { type: 'checkbox', checked: selected.includes(app.id), onChange: event => setSelected(prev => event.target.checked ? [...prev, app.id] : prev.filter(id => id !== app.id)) }),
                    h('b', null, app.name))
                : h('b', null, app.name),
              h('span', { className: 'cm-scan-cov' }, t(app.coverage === 'builtin' ? 'ckCovBuiltin' : app.coverage === 'user' ? 'ckCovUser' : app.coverage === 'magpie' ? 'ckCovMagpie' : 'ckCovCandidate')))),
            scan.candidates.length > 0 && h('div', { className: 'cm-line' },
              button(t('ckGenBtn'), { className: 'cm-primary cm-small', disabled: busy || !selected.length, onClick: () => void run('checkin_generate', { ids: selected }) })),
            request && h('div', { className: 'cm-scan-prompt' },
              h('p', { className: 'cm-small cm-muted' }, t('ckGenPromptTitle')),
              h('pre', { className: 'cm-scan-prompt-text' }, request.prompt),
              h('div', { className: 'cm-line cm-scan-prompt-actions' },
                button(t(copied ? 'ckGenCopied' : 'ckGenCopy'), { className: 'cm-primary cm-small', onClick: () => { setCopied(false); void navigator.clipboard?.writeText(request.prompt).then(() => setCopied(true), () => {}); } }),
                h('span', { className: 'cm-small cm-muted' }, t('ckGenHint')))))),
        !loggedIn && !magpieOk && h('div', { className: 'cm-ck-onboard' },
          h('h3', null, t('ckOnboardingTitle')),
          h('p', { className: 'cm-muted' }, t('ckOnboardingBody')),
          h('b', null, t('ckHowTitle')),
          h('ol', null, h('li', null, t('ckHowStep1')), h('li', null, t('ckHowStep2'))),
          h('p', { className: 'cm-small cm-muted' }, t('ckHowSupport')),
          h('b', null, t('ckHowMagpieTitle')),
          h('p', { className: 'cm-muted' }, t('ckHowMagpieBody'), ' ', h('a', { href: 'https://github.com/yetone/magpie', target: '_blank', rel: 'noopener noreferrer' }, t('ckOpenMagpie')))),
        selfCheckin && selfServices.length > 0 && h('div', { className: 'cm-ck-self' },
          h('div', { className: 'cm-line cm-between' },
            h('h3', { className: 'cm-subhead' }, t('ckSelfTitle')),
            h('span', { className: 'cm-line' },
              selfCheckin.paused && h('span', { className: 'cm-ck-status' }, t('ckResume')),
              button(t(selfCheckin.paused ? 'ckResume' : 'ckPause'), { className: 'cm-plain cm-small', disabled: busy, onClick: () => void run('checkin_pause', { paused: !selfCheckin.paused }) }))),
          h('p', { className: 'cm-small cm-muted' }, `${t('ckSelfNote1')} ${selfCheckin.gate} ${t('ckSelfNote2')}`),
          selfServices.map(svc => {
            const ok = Boolean(svc.detection?.loggedIn);
            const outcome = ok ? svc.outcome : 'not_logged_in';
            const running = pendingId === svc.id;
            return h('div', { className: `cm-ck-card cm-ck-${svc.doneToday ? 'claimed' : outcome === 'failed' ? 'failed' : 'pending'}`, key: svc.id },
              h('div', { className: 'cm-line cm-between' },
                h('b', null, svc.name),
                h('span', { className: 'cm-ck-status' }, ok ? (selfText[outcome] ?? outcome) : t('ckNotLoggedIn'), svc.doneToday && svc.credit > 0 ? ` +${svc.credit}` : '')),
              h('div', { className: 'cm-line cm-small cm-muted cm-ck-meta' },
                h('span', null, ok ? t('ckLoggedIn') : svc.hint),
                svc.at && h('span', null, `${t('ckLastAt')} ${new Date(Date.parse(svc.at) + 8 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')}`),
                svc.accounts?.length > 1 && h('span', null, `${svc.accounts.length} ${t('ckAccounts')}`)),
              h('div', { className: 'cm-line' },
                button(running ? t('ckRunning') : t('ckRunNow'), { className: 'cm-primary cm-small', disabled: busy || running || !ok, onClick: () => void checkIn(svc.id) }),
                h('a', { className: 'cm-plain cm-small', href: svc.url, target: '_blank', rel: 'noopener noreferrer' }, `${t('claim')} ↗`)),
              svc.message && h('p', { className: 'cm-small cm-hint cm-ck-msg', title: svc.message }, svc.message.slice(0, 160)));
          })),
        magpieOk && h('div', null,
          h('h3', { className: 'cm-subhead' }, t('ckMagpieSection')),
          h('p', { className: 'cm-small cm-muted' }, `${t('checkinAt')} ${checkin.checkinAt}（${t('checkinBeijing')}）· `, t('checkinSource')),
          h('div', { className: 'cm-ck-list' }, checkin.services.map(svc => h('div', { className: `cm-ck-card cm-ck-${svc.status}`, key: svc.id },
            h('div', { className: 'cm-line cm-between' },
              h('b', null, svc.name),
              h('span', { className: 'cm-ck-status' }, statusText[svc.status] ?? svc.status, svc.creditToday > 0 ? ` +${svc.creditToday}` : '')),
            h('div', { className: 'cm-line cm-small cm-muted cm-ck-meta' },
              svc.accounts > 1 && h('span', null, `${svc.accounts} ${t('checkinAccounts')}`),
              svc.streak > 0 && h('span', null, `${t('checkinStreak')} ${svc.streak} ${t('checkinDays')}`),
              svc.weekCredit > 0 && h('span', null, `${t('checkinWeek')} +${svc.weekCredit}`),
              svc.at && h('span', null, svc.at.slice(0, 16).replace('T', ' '))),
            h('div', { className: 'cm-ck-days', 'aria-hidden': true }, svc.last14.map(day => h('span', { key: day.date, className: `cm-ck-day${day.done ? ' cm-ck-on' : ''}${day.date === checkin.today ? ' cm-ck-today' : ''}`, title: `${day.date}${day.credit ? ` +${day.credit}` : ''}` }))),
            svc.message && h('p', { className: 'cm-small cm-hint cm-ck-msg', title: svc.message }, svc.message.slice(0, 140)))))),
        selfCheckin && !magpieOk && h('p', { className: 'cm-small cm-hint' }, t('ckMagpieUnavailable')));
    }

    function Assets({ state, t, locale, go }) {
      const fmt = value => value == null ? '—' : `¥${(Number(value) / 10000).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US', { maximumFractionDigits: 2 })}`;
      const todayStr = today();
      const soon = new Date(Date.now() + 8 * 3600_000 + 7 * 86400000).toISOString().slice(0, 10);
      const credited = (state.records ?? []).filter(record => record.status === 'credited');
      const remainingOf = record => Number(record.remainingTenThousandths ?? VOUCHER_FACE) || 0;
      const face = credited.length * VOUCHER_FACE;
      const remaining = credited.reduce((sum, record) => sum + remainingOf(record), 0);
      const used = face - remaining;
      const expiring = credited.filter(record => record.expiresOn && record.expiresOn >= todayStr && record.expiresOn <= soon);
      const expiringValue = expiring.reduce((sum, record) => sum + remainingOf(record), 0);
      const sorted = credited.slice().sort((a, b) => String(a.expiresOn ?? '9999-12-31').localeCompare(String(b.expiresOn ?? '9999-12-31')));
      const daysLeft = date => Math.ceil((Date.parse(`${date}T00:00:00+08:00`) - Date.parse(`${todayStr}T00:00:00+08:00`)) / 86400000);
      const stat = (label, value, tone) => h('div', { className: `cm-asset-stat${tone ? ` ${tone}` : ''}` }, h('span', { className: 'cm-hint' }, label), h('strong', null, value));
      const claims = Array.isArray(state.claims) ? state.claims : [];
      const channelById = new Map((state.lastScan?.opportunities ?? []).map(offer => [offer.id, offer]));
      for (const channel of state.customChannels ?? []) channelById.set(channel.id, { id: channel.id, catalog: { vendor: channel.vendor, cycle: channel.cycle } });
      const rhythm = claims.map(claim => {
        const channel = channelById.get(claim.id);
        const cycle = channel ? cycleOf(channel) : 'other';
        return { id: claim.id, vendor: channel?.catalog?.vendor ?? claim.id, cycle, info: nextClaimInfo(cycle, claim.date), count: Number(claim.count) || 1 };
      }).sort((a, b) => (Number(b.info.kind === 'today') - Number(a.info.kind === 'today')) || String(a.info.date ?? '9999-12-31').localeCompare(String(b.info.date ?? '9999-12-31')));
      return h('section', { className: 'cm-stack', 'aria-label': t('assetsTitle') },
        h('div', { className: 'cm-line cm-between' }, h('h2', null, t('assetsTitle')),
          button(t('assetsGo'), { className: 'cm-plain cm-small', onClick: () => go?.('today') })),
        credited.length === 0 && h('p', { className: 'cm-muted' }, t('assetsEmpty')),
        credited.length > 0 && h('div', { className: 'cm-asset-stats' },
          stat(t('assetsFace'), fmt(face)), stat(t('assetsRemaining'), fmt(remaining)), stat(t('assetsUsed'), fmt(used)),
          stat(t('assetsExpiring7'), `${expiring.length} · ${fmt(expiringValue)}`, expiring.length ? 'cm-ledger-warn' : '')),
        credited.length > 0 && h('div', { className: 'cm-asset-list' }, sorted.map(record => {
          const left = record.expiresOn ? daysLeft(record.expiresOn) : null;
          const ratio = Math.max(0, Math.min(100, Math.round((remainingOf(record) / VOUCHER_FACE) * 100)));
          const warn = left !== null && left >= 0 && left <= 7;
          return h('div', { className: `cm-asset-row${warn ? ' cm-ledger-warn' : ''}`, key: record.id },
            h('div', { className: 'cm-line cm-between' },
              h('b', null, record.providerId === 'siliconflow' ? '硅基流动券' : record.providerId ?? record.id.slice(0, 8)),
              h('span', { className: 'cm-hint' }, `${t('assetsAccount')} ${record.accountAlias}`)),
            h('div', { className: 'cm-asset-bar', 'aria-hidden': true }, h('span', { style: { width: `${ratio}%` } })),
            h('div', { className: 'cm-line cm-between cm-small' },
              h('span', null, `${fmt(remainingOf(record))} / ${fmt(VOUCHER_FACE)}`),
              h('span', null, record.expiresOn
                ? (left < 0 ? `${t('assetsExpired')} ${record.expiresOn}` : `${record.expiresOn} · ${left === 0 ? t('assetsToday') : `${left} ${t('assetsDaysLeft')}`}`)
                : '—')));
        })),
        h('h3', { className: 'cm-subhead' }, t('nextClaimTitle')),
        rhythm.length === 0 && h('p', { className: 'cm-muted' }, t('nextClaimEmpty')),
        rhythm.length > 0 && h('div', { className: 'cm-next-list' }, rhythm.map(row => h('div', { className: 'cm-next-row', key: row.id },
          h('span', { className: 'cm-next-name' }, row.vendor),
          h('span', { className: 'cm-badge' }, t(row.cycle === 'other' ? 'otherCycle' : row.cycle)),
          row.count > 1 && h('span', { className: 'cm-hint' }, `已领 ${row.count} 次`),
          h('span', { className: `cm-next-val${row.info.kind === 'today' ? ' cm-ledger-warn' : ''}` }, nextClaimText(row.info, t))))));
    }

    function Report({ report, t, locale }) {
      return h('section', { className: 'cm-card cm-stack cm-report', 'aria-labelledby': 'cm-report-title' },
        h('h2', { id: 'cm-report-title' }, t('report')),
        h('dl', { className: 'cm-grid' },
          metric(t('reportedCredit'), currency(report.confirmedCreditMinor, 100, locale, t('missing'))),
          metric(t('existingTotal'), currency(report.existingCreditMinor, 100, locale, t('missing'))),
          metric(t('reportedUsed'), currency(report.confirmedUsedTenThousandths, 10_000, locale, t('missing'))),
          metric(t('reportedCash'), currency(report.confirmedCashPaidTenThousandths, 10_000, locale, t('missing'))),
          metric(t('net'), currency(report.netSavingsMinor, 100, locale, t('missingBaseline')))),
        h('p', { className: 'cm-muted' }, t('reportEvidence')),
      );
    }

    // Our paid offer stays separate from public discovery, eligibility and savings.
    function RelayLink({ t }) {
      return h('a', { className: 'cm-relay', href: relayUrl, target: '_blank', rel: 'noopener noreferrer', title: t('relayHint') },
        h('strong', null, t('discount')), h('span', null, t('relay')), h('small', null, t('relayScope')),
        h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
          h('path', { d: 'M3 13 13 3M4 3h9v9', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' })));
    }

    // These are maintained project links, separate from the market's untrusted catalog.
    function SupportLinks({ t }) {
      return h('div', { className: 'cm-support' },
        h('a', { href: projectUrl, target: '_blank', rel: 'noopener noreferrer', title: t('githubHint') },
          h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true },
            h('path', { d: 'm12 2 3.05 6.27 6.95.97-5.03 4.87L18.2 21 12 17.72 5.8 21l1.23-6.89L2 9.24l6.95-.97Z',
              fill: '#ffcf54', stroke: '#a05a0b', strokeWidth: 1.6, strokeLinejoin: 'round' })), 'GitHub'),
        h('a', { className: 'cm-tip', href: tipUrl, target: '_blank', rel: 'noopener noreferrer', title: t('tipHint') },
          h('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true },
            h('path', { d: 'M12 21C9.7 19.4 2 13.9 2 8.3A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 3.3C22 13.9 14.3 19.4 12 21Z' })), t('tip')));
    }

    function Todo({ state, t, run, busy, referrals, go }) {
      const [cycleFilter, setCycleFilter] = useState('all');
      const claims = state.claims ?? [];
      const scan = state.lastScan;
      if (!scan) return null;
      const day = today();
      const hostOf = url => { try { return new URL(url).hostname; } catch { return ''; } };
      const customOffers = (state.customChannels ?? []).map(channel => ({ id: channel.id, kind: 'custom', claimUrl: channel.url,
        evidenceUrls: [channel.url], observedAt: channel.createdAt, verificationStatus: 'unverified', eligibilityStatus: 'unknown',
        catalog: { vendor: channel.vendor, description: channel.note || `自定义渠道 · ${hostOf(channel.url)}`, cycle: channel.cycle, category: channel.category } }));
      const items = [...scan.opportunities, ...customOffers].filter(item => claimOf(item) && !(item.catalog?.endsOn && item.catalog.endsOn < day));
      const claimFor = id => claims.find(c => c.id === id);
      const done = item => claimedInPeriod(claimFor(item.id), cycleOf(item), day);
      const pending = items.filter(item => !done(item));
      const finished = items.filter(done);
      const dailyLeft = pending.filter(item => cycleOf(item) === 'day').length;
      const refOf = id => (referrals ?? []).find(r => r.id === id);
      const hrefOf = item => { const c = claimOf(item); const r = refOf(item.id); return r ? (refUrl(c, r) || c) : c; };
      const mark = id => void run('mark_claimed', { id });
      const bucket = cycle => cycle === 'day' ? 'day' : cycle === 'month' ? 'month' : cycle === 'new' ? 'new' : 'other';
      const buckets = ['all', 'day', 'month', 'new', 'other'];
      const counts = Object.fromEntries(buckets.map(key => [key, key === 'all' ? pending.length : pending.filter(item => bucket(cycleOf(item)) === key).length]));
      const shown = (cycleFilter === 'all' ? pending : pending.filter(item => bucket(cycleOf(item)) === cycleFilter))
        .slice().sort((a, b) => (claimCycleRank[cycleOf(a)] ?? 4) - (claimCycleRank[cycleOf(b)] ?? 4) || worthOf(b) - worthOf(a));
      return h('section', { className: 'cm-stack cm-today', 'aria-label': t('todoTitle') },
        h('div', { className: 'cm-line cm-between' }, h('h2', null, t('todoTitle')),
          h('span', { className: 'cm-muted' }, `${t('todoStatLeft')} ${pending.length} · ${t('todoStatDone')} ${finished.length} · ${t('todoStatDaily')} ${dailyLeft}`)),
        items.length === 0 && h('p', { className: 'cm-muted' }, t('todoEmpty')),
        items.length > 0 && h('div', { className: 'cm-picks', role: 'group' }, buckets.filter(key => key === 'all' || counts[key] > 0).map(key =>
          button([t(key === 'all' ? 'catAll' : key === 'day' ? 'day' : key === 'month' ? 'month' : key === 'new' ? 'new' : 'otherCycle'), h('span', { key: 'count' }, counts[key])], {
            key, 'aria-pressed': cycleFilter === key, onClick: () => setCycleFilter(key) }))),
        items.length > 0 && !pending.length && h('p', { className: 'cm-muted' }, t('todoAllDone')),
        shown.map(item => h('div', { className: 'cm-offer', key: item.id },
          h('div', { className: 'cm-line' },
            h('div', { className: 'cm-brand' }, h('b', null, item.catalog?.vendor || item.id),
              h('span', { className: 'cm-badge' }, t(cycleOf(item) === 'other' ? 'otherCycle' : cycleOf(item)))),
            h('a', { className: 'cm-claim', href: hrefOf(item), target: '_blank', rel: 'noopener noreferrer',
              title: refOf(item.id) ? `${t('refDisclosure')} · ${refOf(item.id).code}` : undefined }, `${t('claim')} ↗`),
            button(t('claimsMark'), { className: 'cm-plain cm-small', disabled: busy, onClick: () => mark(item.id) })),
          h('p', { className: 'cm-muted' }, item.catalog?.descriptionZh || item.catalog?.description || t('detailsMissing')))),
        h('p', { className: 'cm-small cm-muted' }, t('todoResetNote')),
        h('div', { className: 'cm-line' }, button(t('todoWizard'), { className: 'cm-plain cm-small', onClick: () => go('claims') })),
        finished.length > 0 && h('details', { className: 'cm-card' },
          h('summary', null, `${t('todoDoneDetails')} ${finished.length} ${t('channels')}`),
          finished.map(item => h('div', { className: 'cm-next-row', key: item.id },
            h('span', { className: 'cm-next-name' }, item.catalog?.vendor || item.id),
            h('span', { className: 'cm-badge' }, t(cycleOf(item) === 'other' ? 'otherCycle' : cycleOf(item))),
            h('span', { className: 'cm-next-val' }, `${t('todoDoneNext')} ${nextClaimText(nextClaimInfo(cycleOf(item), claimFor(item.id)?.date), t)}`)))));
    }

    function Today({ state, t, locale, run, busy, referrals, go }) {
      const [focus, setFocus] = useState(-1);
      const claims = state.claims ?? [];
      const scan = state.lastScan;
      if (!scan) return null;
      const day = today();
      const claimOfSafe = item => claimOf(item);
      const items = scan.opportunities.filter(item => claimOfSafe(item) && !(item.catalog?.endsOn && item.catalog.endsOn < day));
      const claimFor = id => claims.find(c => c.id === id);
      const done = item => claimedInPeriod(claimFor(item.id), cycleOf(item), day);
      const pending = items.filter(item => !done(item))
        .slice().sort((a, b) => (claimCycleRank[cycleOf(a)] ?? 4) - (claimCycleRank[cycleOf(b)] ?? 4)
          || worthOf(b) - worthOf(a));
      const refOf = id => (referrals ?? []).find(r => r.id === id);
      const hrefOf = item => { const c = claimOf(item); const r = refOf(item.id); return r ? (refUrl(c, r) || c) : c; };
      const labelOf = item => refOf(item.id) ? `${t('claim')}（${t('refDisclosure')}）` : t('claim');
      const mark = async id => { await run('mark_claimed', { id }); };
      if (focus >= 0 && focus < pending.length) {
        const item = pending[focus];
        const name = item.catalog?.vendor || item.id;
        return h('section', { className: 'cm-stack cm-today' },
          h('div', { className: 'cm-line cm-between' },
            h('h2', null, `${t('claimsTitle')} · ${t('claimsProgress')} ${focus + 1} / ${pending.length}`),
            button(t('claimsExit'), { className: 'cm-plain', onClick: () => setFocus(-1) })),
          h('p', { className: 'cm-muted' }, name, ' · ', item.catalog?.descriptionZh || item.catalog?.description || ''),
          h('div', { className: 'cm-line' },
            h('a', { className: 'cm-primary', href: hrefOf(item), target: '_blank', rel: 'noopener noreferrer' }, `${t('claimsOpen')} ↗`),
            button(t('claimsNext'), { className: 'cm-primary', disabled: busy, onClick: async () => { await mark(item.id); setFocus(focus); } }),
            button(t('claimsSkip'), { disabled: busy, onClick: () => setFocus(focus + 1) })),
          h('p', { className: 'cm-small cm-muted' }, t('claimsHint')));
      }
      return h('section', { className: 'cm-stack cm-today' },
        h('div', { className: 'cm-line cm-between' }, h('h2', null, t('claimsTitle')),
          h('span', { className: 'cm-muted' }, `${pending.length} ${t('claimsLeft')} · ${t('claimsClaimedToday')} ${items.length - pending.length}`)),
        pending.length ? h('div', null, button(t('claimsBtn'), { className: 'cm-primary', disabled: busy, onClick: () => setFocus(0) }))
          : h('p', { className: 'cm-muted' }, t('claimsAllDone')),
        h('p', { className: 'cm-small cm-muted' }, t('claimsHint')),
        pending.map(item => h('div', { className: 'cm-offer', key: item.id },
          h('div', { className: 'cm-line' },
            h('div', { className: 'cm-brand' }, h('b', null, item.catalog?.vendor || item.id),
              h('span', { className: 'cm-badge' }, t(cycleOf(item) === 'other' ? 'otherCycle' : cycleOf(item)))),
            h('a', { className: 'cm-claim', href: hrefOf(item), target: '_blank', rel: 'noopener noreferrer', title: refOf(item.id) ? `${t('refDisclosure')} · ${refOf(item.id).code}` : undefined }, `${labelOf(item)} ↗`),
            button(t('claimsMark'), { className: 'cm-plain cm-small', disabled: busy, onClick: () => void mark(item.id) })),
          h('p', { className: 'cm-muted' }, item.catalog?.descriptionZh || item.catalog?.description || t('detailsMissing')))));
    }

    function Referrals({ state, t, run, busy }) {
      const [channel, setChannel] = useState('');
      const [code, setCode] = useState('');
      const [tpl, setTpl] = useState('');
      const [note, setNote] = useState(null);
      const list = state.referrals ?? [];
      const options = (state.lastScan?.opportunities ?? []).filter(o => o.claimUrl || o.catalog?.claimUrl)
        .map(o => ({ id: o.id, label: o.catalog?.vendor || o.id }));
      async function save(event) {
        event.preventDefault();
        if (!channel) { setNote(t('refPick')); return; }
        if (!/^[\w.-]{1,64}$/.test(code.trim())) { setNote(t('refNeedCode')); return; }
        const args = { id: channel, label: (options.find(o => o.id === channel)?.label) ?? '', code: code.trim() };
        if (tpl.trim()) args.urlTemplate = tpl.trim();
        const next = await run('save_referral', args);
        if (next) { setNote(t('refSaved')); setCode(''); setTpl(''); }
      }
      return h('section', { className: 'cm-stack cm-referrals' },
        h('h2', null, t('refTitle')),
        h('p', { className: 'cm-muted' }, t('refIntro')),
        !list.length && h('p', { className: 'cm-muted' }, t('refEmpty')),
        list.map(ref => h('div', { className: 'cm-offer', key: ref.id },
          h('div', { className: 'cm-brand' }, h('b', null, ref.label || ref.id), h('span', { className: 'cm-badge' }, ref.code)),
          h('div', { className: 'cm-line' }, h('span', { className: 'cm-hint' }, ref.id),
            button(t('refRemove'), { className: 'cm-plain cm-small', disabled: busy,
              onClick: () => void run({ action: 'remove_referral', id: ref.id }) })))),
        h('form', { className: 'cm-stack', onSubmit: save },
          h('label', null, t('refChannel'),
            h('select', { value: channel, onChange: e => setChannel(e.target.value), name: 'ref-channel' },
              h('option', { value: '' }, '—'),
              ...options.map(o => h('option', { key: o.id, value: o.id }, `${o.label} · ${o.id}`)))),
          h('label', null, t('refCode'), h('input', { value: code, maxLength: 64, autoComplete: 'off', name: 'ref-code', onChange: e => setCode(e.target.value) })),
          h('label', null, t('refTemplate'), h('input', { value: tpl, maxLength: 300, autoComplete: 'off', name: 'ref-template', placeholder: 'https://example.com/signup?aff={code}', onChange: e => setTpl(e.target.value) })),
          h('p', { className: 'cm-muted cm-small' }, t('refTemplateHint')),
          note && h('p', { className: 'cm-muted', role: 'status' }, note),
          h('div', null, button(t('refSave'), { type: 'submit', className: 'cm-primary', disabled: busy }))));
    }

    function Panel({ getLocale, subscribe, translate }) {
      const locale = useSyncExternalStore(subscribe, getLocale);
      const copy = locale === 'zh' ? zh : en;
      const t = key => translate(locale, key, copy[key]);
      const prefs = useRef(loadPrefs()).current;
      const [state, setState] = useState(null);
      const [tab, setTab] = useState(prefs.tab ?? 'radar');
      const [selected, select] = useState(null);
      const [quick, setQuick] = useState(null);
      const [jump, setJump] = useState(null);
      const [running, setRunning] = useState('');
      const panel = useRef(null);
      useEffect(() => { savePrefs({ tab }); }, [tab]);
      useEffect(() => {
        function onKey(event) {
          if ((event.metaKey || event.ctrlKey) && !event.altKey && (event.key === 'k' || event.key === 'K')) {
            event.preventDefault();
            setQuick({ query: '', index: 0 });
            return;
          }
          if (event.key === 'Escape') setQuick(current => (current ? null : current));
        }
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, []);
      function quickEntries(current) {
        const needle = (current?.query ?? '').trim().toLowerCase();
        const tabs = [
          ['radar', t('radar')], ['todo', t('todoTab')], ['today', t('today')], ['records', t('records')], ['assets', t('assetsTab')],
          ['checkin', t('checkinTab')], ['xsources', t('xsTab')], ['referrals', t('referrals')], ['report', t('report')],
        ].filter(([, label]) => !needle || label.toLowerCase().includes(needle))
          .map(([key, label]) => ({ kind: 'tab', key, label }));
        const offers = (state?.lastScan?.opportunities ?? [])
          .map(item => ({ kind: 'offer', id: item.id, label: item.catalog?.vendor ?? item.id, hint: item.catalog?.category ?? '' }))
          .filter(entry => !needle || `${entry.label} ${entry.id}`.toLowerCase().includes(needle))
          .slice(0, 8);
        return [...tabs, ...offers];
      }
      function activateQuick(entry) {
        if (!entry) return;
        setQuick(null);
        if (entry.kind === 'tab') { go(entry.key); return; }
        go('radar');
        setJump({ id: entry.id, label: entry.label, at: Date.now() });
      }
      function go(tabName) {
        setTab(tabName);
        setNotice(null);
        panel.current?.scrollTo({ top: 0 });
      }
      const [notice, setNotice] = useState(null);
      useEffect(() => {
        if (!notice || notice.error) return undefined;
        const timer = window.setTimeout(() => setNotice(null), 4000);
        return () => window.clearTimeout(timer);
      }, [notice]);
      const [busy, setBusy] = useState(false);
      const pending = useRef(null);
      const sequence = useRef(0);

      async function run(action, args) {
        if (pending.current) return false;
        const seq = ++sequence.current;
        if (credentialLike(args?.accountAlias ?? args?.providerId, args?.accountAlias !== undefined)) {
          setNotice({ key: 'credentialLike', error: true });
          return false;
        }
        const controller = new AbortController();
        let timedOut = false;
        const timer = window.setTimeout(() => { timedOut = true; controller.abort(); }, 20_000);
        pending.current = controller;
        setBusy(true);
        setNotice(null);
        setRunning(action ?? 'read');
        try {
          const response = await fetch(`/api/caileme/${action ? 'action' : 'state'}`, {
            credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: controller.signal,
            ...(action && {
              method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ action, ...args }),
            }),
          });
          const data = await response.json();
          if (controller.signal.aborted || seq !== sequence.current) return false;
          if (!response.ok || typeof data?.error === 'string') {
            if (data?.error === 'CAMPAIGN_UNVERIFIED') setState(previous => ({ ...previous, lastScan: null }));
            const key = typeof data?.error === 'string' && Object.hasOwn(en, data.error) ? data.error : 'failed';
            setNotice({ key, error: true });
            return false;
          }
          if (action === 'open_preset' && data?.preset) return data;
          if (action === 'export_backup' && data?.backup) return data;
          if (typeof data?.monitoring !== 'boolean' || !Array.isArray(data.records) || !data.report) throw new Error('invalid_response');
          setState(data);
          if (action === 'record_usage' || action === 'revoke') setNotice({ key: 'recorded' });
          return data;
        } catch (_error) {
          if (timedOut) setNotice({ key: 'timeout', error: true });
          else if (!controller.signal.aborted) setNotice({ key: 'network', error: true });
          return false;
        } finally {
          window.clearTimeout(timer);
          if (pending.current === controller) {
            pending.current = null;
            setBusy(false);
          }
        }
      }

      useEffect(() => {
        // Fetch the public offers once when opening an empty or pre-summary panel.
        // A paused monitor remains paused. Refreshes and account actions never trigger this path.
        void run().then(snapshot => {
          if (!snapshot || document.visibilityState === 'hidden') return;
          const scan = snapshot.lastScan;
          const legacy = scan?.opportunities.some(item => !item.officialUrl && !item.catalog);
          const stale = scan && (Date.now() - Date.parse(scan.observedAt)) > 24 * 60 * 60_000;
          if (!scan || legacy || stale) void run('scan');
        });
        return () => {
          const controller = pending.current;
          pending.current = null;
          controller?.abort();
        };
      }, []);

      useEffect(() => {
        if (!state?.monitoring) return undefined;
        let current = true;
        let retries = 0;
        let timer;
        const refreshWhenVisible = () => {
          if (!current || document.visibilityState !== 'visible') return;
          window.clearTimeout(timer);
          void run().then(ok => {
            if (current && !ok && retries++ < 3) timer = window.setTimeout(refreshWhenVisible, 2000);
          });
        };
        const next = Date.parse(state.nextScanAt);
        const wait = Number.isFinite(next) ? Math.max(1000, next + 10_000 - Date.now()) : 10_000;
        timer = window.setTimeout(refreshWhenVisible, wait);
        document.addEventListener('visibilitychange', refreshWhenVisible);
        return () => {
          current = false;
          window.clearTimeout(timer);
          document.removeEventListener('visibilitychange', refreshWhenVisible);
        };
      }, [state?.monitoring, state?.nextScanAt]);

      async function exportBackup() {
        const data = await run('export_backup');
        if (!data?.backup) return;
        const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `caileme-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(url);
        setNotice({ key: 'exported' });
      }
      async function importBackup(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        try {
          const backup = JSON.parse(await file.text());
          if (await run('import_backup', { backup })) setNotice({ key: 'imported' });
        } catch (error) {
          setNotice({ key: error?.code === 'UNSUPPORTED_BACKUP_SCHEMA' ? 'UNSUPPORTED_BACKUP_SCHEMA' : 'INVALID_BACKUP', error: true });
        }
      }

      return h('div', { className: 'caileme-panel', ref: panel, role: 'region', 'aria-labelledby': 'cm-page-title' },
        h('style', null, styles),
        h('div', { className: 'cm-layout' },
          h('header', { className: 'cm-header' },
            h('div', { className: 'cm-toolbar' },
              h('h1', { id: 'cm-page-title', className: 'cm-heading' }, h(Icon), t('title'),
                h('span', { className: 'cm-version', title: `${t('versionLabel')} ${state?.update?.current ?? ''}` },
                  state?.update ? `v${state.update.current}` : '')),
              state && h('nav', { className: 'cm-tabs', 'aria-label': t('title') }, ...['radar', 'todo', 'claims', 'records', 'assets', 'checkin', 'xsources', 'referrals', 'report'].map(name =>
                button(t(name === 'referrals' ? 'refTab' : name === 'claims' ? 'claimsTab' : name === 'assets' ? 'assetsTab' : name === 'todo' ? 'todoTab' : name === 'checkin' ? 'checkinTab' : name === 'xsources' ? 'xsTab' : name), { key: name, disabled: busy, 'aria-pressed': tab === name, onClick: () => go(name) }))),
              h(RelayLink, { t }), h(SupportLinks, { t }),
              h('button', { className: 'cm-plain cm-small cm-kbd', title: t('quickHint'), onClick: () => setQuick({ query: '', index: 0 }),
                'aria-label': t('quickHint') }, '⌘K'),
              state?.update?.outdated && h('a', { className: 'cm-update', href: `${projectUrl}/releases`,
                target: '_blank', rel: 'noopener noreferrer', title: t('outdatedHint') }, `🔄 ${t('outdated')} ${state.update.latest}`),
              state ? h('div', { className: 'cm-line cm-tools' },
                button([t('monitor'), h('i', { key: 'switch', 'aria-hidden': true })], {
                  className: 'cm-plain cm-toggle', role: 'switch', 'aria-checked': state.monitoring, disabled: busy,
                  onClick: () => void run('set_monitoring', { enabled: !state.monitoring }),
                }),
                (state.lastScan || state.records.length || tab !== 'radar') ? button(t(tab === 'radar' ? 'rescan' : 'refresh'), {
                  disabled: busy, onClick: () => void run(tab === 'radar' ? 'scan' : undefined),
                }) : null) : !busy && button(t('retryLoad'), { onClick: () => void run() })),
            h('p', { className: 'cm-status cm-error', role: 'alert' }, notice?.error && t(notice.key)),
            h('p', { className: 'cm-status cm-muted', role: 'status' }, busy ? t(running === 'scan' ? 'scanning' : state ? 'working' : 'loading') : notice && !notice.error && t(notice.key)),
            busy && h('progress', { className: 'cm-progress', 'aria-label': t(state ? 'working' : 'loading') }),
          ),
          state && h('div', { className: 'cm-stack', 'aria-busy': busy },
            h('div', { hidden: tab !== 'radar' }, h('div', { className: 'cm-stack' },
              h(Guide, { state, t, locale, run, busy, selected, select, viewRecords: () => go('records'), referrals: state.referrals ?? [] }),
              h(Radar, { state, t, locale, busy, run, referrals: state.referrals ?? [], prefs, jump, onJump: () => setJump(null), goToday: () => go('today') }))),
            tab === 'records' && h('section', { className: 'cm-stack' },
              h('div', { className: 'cm-line cm-between' }, h('h2', null, t('records')), button(t('startOver'), { onClick: () => go('radar') })),
              h('p', { className: 'cm-muted' }, t(state.records.length ? 'planIntro' : 'noHistory')),
              ...state.records.map(record => h(Record, { key: record.id, record, t, locale, run, busy,
                resume: id => { select(id); go('radar'); } })),
              h('details', { className: 'cm-card' }, h('summary', null, t('resource')),
                h(Resource, { t, locale, run, busy, resource: !state.resource?.recordId ? state.resource : null })),
              h('section', { className: 'cm-card cm-stack' },
                h('h2', null, t('backup')),
                h('p', { className: 'cm-muted' }, t('backupHint')),
                h('div', { className: 'cm-line' },
                  button(t('exportBackup'), { disabled: busy, onClick: () => void exportBackup() }),
                  h('label', { className: 'cm-file' }, t('importBackup'),
                    h('input', { type: 'file', accept: 'application/json,.json', disabled: busy, onChange: event => void importBackup(event) }))))),
            tab === 'todo' && h(Todo, { state, t, run, busy, referrals: state.referrals ?? [], go }),
            tab === 'claims' && h(Today, { state, t, locale, run, busy, referrals: state.referrals ?? [], go }),
            tab === 'assets' && h(Assets, { state, t, locale, go }),
            tab === 'checkin' && h(Checkin, { checkin: state.checkin, selfCheckin: state.selfCheckin, scan: state.checkinScan, request: state.checkinRequest, t, run, busy }),
            tab === 'xsources' && h(XSources, { xSources: state.xSources, t }),
            tab === 'referrals' && h(Referrals, { state, t, run, busy }),
            tab === 'report' && h(Report, { report: state.report, t, locale })),
        ),
        quick && (() => {
          const entries = quickEntries(quick);
          const active = Math.min(quick.index ?? 0, Math.max(0, entries.length - 1));
          return h('div', { className: 'cm-quick', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('quickPlaceholder') },
            h('div', { className: 'cm-quick-box' },
              h('input', {
                autoFocus: true, value: quick.query, placeholder: t('quickPlaceholder'), 'aria-label': t('quickPlaceholder'),
                onChange: event => setQuick({ query: event.target.value, index: 0 }),
                onKeyDown: event => {
                  if (event.key === 'ArrowDown') { event.preventDefault(); setQuick(current => ({ ...current, index: Math.min((current.index ?? 0) + 1, entries.length - 1) })); }
                  else if (event.key === 'ArrowUp') { event.preventDefault(); setQuick(current => ({ ...current, index: Math.max((current.index ?? 0) - 1, 0) })); }
                  else if (event.key === 'Enter') { event.preventDefault(); activateQuick(entries[active]); }
                },
              }),
              entries.length === 0 && h('p', { className: 'cm-muted' }, t('quickEmpty')),
              h('ul', { className: 'cm-quick-list' }, entries.map((entry, index) => h('li', { key: `${entry.kind}:${entry.key ?? entry.id}` },
                h('button', { type: 'button', 'aria-current': index === active ? 'true' : undefined,
                  onMouseEnter: () => setQuick(current => ({ ...current, index })),
                  onClick: () => activateQuick(entry) },
                  h('span', null, entry.label),
                  h('span', { className: 'cm-hint' }, entry.kind === 'tab' ? t('quickTabs') : (entry.hint || t('quickChannels')))))))),
            h('div', { className: 'cm-quick-scrim', onClick: () => setQuick(null) }));
        })(),
      );
    }

    function Icon({ size = 20 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.65, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: 'M4 9h16v3a2 2 0 0 0 0 4v2H4v-2a2 2 0 0 0 0-4V9Zm5-3 3-2 3 2m-3 6v3' }));
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const locale = ctx.get?.('locale');
        if (locale) ctx.effect(() => locale.register(namespace, { zh, en }));
        const getLocale = () => /^zh(?:-|$)/i.test(locale?.getSnapshot().active ?? window.navigator.language) ? 'zh' : 'en';
        const subscribe = listener => {
          if (locale) return locale.subscribe(listener);
          window.addEventListener('languagechange', listener);
          return () => window.removeEventListener('languagechange', listener);
        };
        const translate = (lang, key, fallback) => {
          const active = locale?.getSnapshot().active;
          return active?.split('-')[0] === lang ? (locale.bind(namespace)(key) ?? fallback) : fallback;
        };
        const View = () => h(Panel, { getLocale, subscribe, translate });
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: panelId, order: 42, label: () => translate(getLocale(), 'title', getLocale() === 'zh' ? zh.title : en.title),
        }, Icon));
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: panelId }, View));
      },
    };
  },
});
