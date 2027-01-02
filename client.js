window.__ModuleLoader__.load({
  id: 'dsh-caileme',
  factory(require) {
    const { createElement: h, useCallback, useEffect, useRef, useState, useSyncExternalStore } = require('react');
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
      worth: '按性价比', worthOn: '性价比 ✓', worthy: '🔥 高性价比', worthyTop: '最值一档：约估值 ≥ 20 且门槛低', easeEasy: '免注册', easeEmail: '邮箱注册', easePhone: '需手机号', easeCard: '需绑卡', worthHint: '性价比 = 约估值 ÷ 门槛', catAll: '全部类型', catAi: '模型额度', catCloud: '云服务', catGpu: '算力', catRelay: '中转站', catFilter: '按羊毛类型筛选', backup: '备份与迁移', backupHint: '导出台账、领取打卡、邀请码，连同技术雷达的项目选择、适配器、关注主题与收藏为一个 JSON 文件；导入只合并不删除，坏条目会跳过。', exportBackup: '导出备份', importBackup: '导入备份', exported: '备份已导出。', frequent: '⭐ 常用', useWhere: '用在哪', ledgerTitle: '今日账本', ledgerClaimedToday: '今日已领', ledgerDailyLeft: '每日类还没领', ledgerExpiring: '7 天内到期', ledgerFace: '已记券面额', ledgerGoToday: '去今日领取 →', expiringBadge: '⏰ 7 天内到期', heroExpiring: '这张硅基流动券将在', assetsTab: '资产', assetsTitle: '我的羊毛资产', assetsFace: '已记券面额', assetsRemaining: '剩余可用', assetsUsed: '已用掉', assetsExpiring7: '7 天内到期', assetsEmpty: '还没有已到账的券。去「今日领取」领完后记一笔，这里就会出现你的羊毛账本。', assetsDaysLeft: '天后到期', assetsToday: '今天到期', assetsExpired: '已过期', assetsAccount: '账号', assetsGo: '去今日领取 →', nextClaimTitle: '领取节奏 · 下次可领时间', nextClaimToday: '今天可领', nextClaimTomorrow: '明天', nextClaimOnce: '一次性 · 已领', nextClaimByRule: '以渠道规则为准', nextClaimPrefix: '下次可领：', nextClaimEmpty: '打卡领过的渠道，会在这里告诉你下次什么时候能再领。', dailyResetTomorrow: '每日类已领完，明天 00:00 重置', checkinTab: '签到', checkinTitle: '每日签到', checkinSource: '数据来自本机 magpie 的自动签到（只读）：采了么不接触登录凭据，也不重复发签到请求。', checkinChecked: '今日已签', checkinServices: '家服务', checkinNone: '没找到 magpie 的签到记录。在 magpie 设置里打开「每日签到」并登录对应账号后，这里会自动出现。', checkinAt: 'magpie 每天按北京时间签到，当前设定', checkinPending: '今天还没签', checkinClaimed: '已签', checkinDone: '今日无需再领', checkinIneligible: '不符合条件', checkinFailed: '签到失败', checkinStreak: '连续', checkinDays: '天', checkinWeek: '近 7 天', checkinAccounts: '个账号', checkinLedger: '签到', checkinBeijing: '北京时间', xsTab: 'X 羊毛', xsTitle: 'X 羊毛信息源', xsIntro: '收录知名羊毛/线报 X 账号；由 Grok Bot 收集的帖子会出现在下面，都是未经过核实的线索，以原帖为准。', xsFeedTitle: '最新线索', xsFeedEmpty: '还没收集过。在对话里对 AI 说「让 Grok Bot 去收集 X 羊毛」，它会用 Grok Bot 把上面这些账号的新帖收进来。', xsFeedMeta: '最近收集', xsUnverified: '未核实', xsOpen: '看原帖 ↗', xsCore: '核心信息源（已核实帖子）', xsWatch: '第三方监控清单（待核对）', xsWatchNote: '来自 AI 羊毛站 18 个监控信源（2026-12-23 起暂停自动更新）', xsLeadsTitle: '站点线报', xsLeadsEmpty: '线报源暂时没有新内容（线报酷关键词搜索、aifree.dev）。', xsLeadsMeta: '来自公开 RSS / 接口，未核实，以原帖为准', xsSitesTitle: '羊毛信息源网站', xsSitesNote: 'Grok Bot 自己搜索并核对（2026-12-28），全部实测可访问；带 ✓ 的已接入雷达作为渠道来源，其余点开自行查看。', xsWired: '已接入雷达',   ckSelfTitle: '采了么自带签到', ckSelfNote1: '每天', ckSelfNote2: '（北京时间）自动签到；失败按 1/2/4/8/16/32 分钟退避，最多 6 次。只读本机 App 的登录态，不保存、不上传，只有签到结果写进本地台账。', ckRunNow: '立即签到', ckRunning: '签到中…', ckPause: '暂停自动签到', ckResume: '已暂停 · 恢复自动签到', ckGate: '每天', ckLoggedIn: '已检测到登录', ckNotLoggedIn: '未检测到本机登录', ckOnboardingTitle: '还没有可签到的账号', ckOnboardingBody: '两种方式，选一个就行：', ckHowTitle: '① 用采了么自带签到（推荐，不用装别的）', ckHowStep1: '打开 Trae 登录一次', ckHowStep2: '回到这里点「立即签到」，以后每天 09:00（北京时间）自动签', ckHowSupport: '目前自带支持：Trae CN；更多服务陆续加入。', ckHowMagpieTitle: '② 或者用 magpie', ckHowMagpieBody: '装了 magpie 并在它的设置里开启「每日签到」后，采了么会自动读取它的结果（只读）。', ckOpenMagpie: 'magpie 项目主页 ↗', ckOutcomeClaimed: '已签', ckOutcomeAlready: '今日已签过', ckOutcomeUnknown: '结果待确认', ckOutcomeFailed: '签到失败', ckOutcomeNotLoggedIn: '未登录', ckLastAt: '最近一次', ckMagpieSection: 'magpie 的签到结果（只读）', ckMagpieUnavailable: '没检测到 magpie 的签到记录：不装也不影响上面的自带签到。', ckAccounts: '个账号', ckScanTitle: '扫描本机已登录的 App', ckScanBtn: '扫描本机已登录的 App', ckScanBtnAgain: '重新扫描', ckScanHint: '只检查 App 的登录态文件是否存在，不读取任何凭据；点一下才跑。推荐先装 magpie，一步覆盖更多服务。', ckScanMagpieInstalled: '已检测到 magpie，它已覆盖', ckScanMagpieNone: '（还没开签到）', ckScanMagpieRecommend: '推荐安装 magpie（一步覆盖十多家服务）', ckScanNoneDetected: '没有检测到已登录的 App', ckCovBuiltin: '已内置', ckCovUser: '已有你的 provider', ckCovMagpie: 'magpie 已覆盖', ckCovCandidate: '可生成', ckGenBtn: '生成所选 provider', ckGenCopy: '复制提示词', ckGenCopied: '已复制', ckGenPromptTitle: '发给 DSH 对话里 AI 的提示词（复制后粘贴发送）', ckGenHint: 'AI 会按 caileme-checkin-provider 技能生成 provider 文件；生成后回到这里刷新签到页即可。',   todoTab: '今日待领', todoTitle: '今日待领', todoStatLeft: '今天可领', todoStatDone: '今日已领', todoStatDaily: '每日还剩', todoResetNote: '每日类每天 00:00（北京时间）重置；点「领到了」记一笔后自动消失。', todoAllDone: '🎉 今天能领的都领完了，明天再来。', todoDoneDetails: '今天已领', todoDoneNext: '下次可领', todoWizard: '去逐个过一遍 →', todoEmpty: '没有可领的渠道——先去「福利雷达」重新扫描。', customAdd: '＋ 自定义渠道', customTitle: '添加自定义渠道', customName: '名称（比如：某羊毛站）', customUrl: '链接（https://…）', customNote: '备注（可选，写送什么）', customSave: '保存', customCancel: '取消', customRemove: '删除', customHint: '列表里没有的羊毛站，自己加一条进台账：只做记录、提醒和资产统计，不替你领。', useInstall: '安装方式', frequentBadge: '常领', quickPlaceholder: '跳到页签或渠道…', quickEmpty: '没有匹配项', quickTabs: '页签', quickChannels: '渠道', quickHint: '⌘K 直达', imported: '备份已合并。', INVALID_BACKUP: '这个文件不是采了么的备份。', UNSUPPORTED_BACKUP_SCHEMA: '备份版本太新，请先升级插件。',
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
      worth: 'Best value', worthOn: 'Best value ✓', worthy: '🔥 Top value', worthyTop: 'Top tier: est. value ≥ 20 at low effort', easeEasy: 'No signup', easeEmail: 'Email signup', easePhone: 'Phone needed', easeCard: 'Card needed', worthHint: 'value score = est. value ÷ signup effort', catAll: 'All types', catAi: 'Model credits', catCloud: 'Cloud', catGpu: 'GPU', catRelay: 'Relay', catFilter: 'Filter by type', backup: 'Backup & migration', backupHint: 'Export records, claim marks and invite codes, plus Tech Radar project, adapters, topics and saved items as one JSON file. Import merges without deleting; invalid rows are skipped.', exportBackup: 'Export backup', importBackup: 'Import backup', exported: 'Backup exported.', frequent: '⭐ Frequent', useWhere: 'Use it in', ledgerTitle: 'Today', ledgerClaimedToday: 'claimed today', ledgerDailyLeft: 'daily still open', ledgerExpiring: 'expiring in 7 days', ledgerFace: 'recorded face value', ledgerGoToday: 'Open today →', expiringBadge: '⏰ expires ≤7d', heroExpiring: 'SiliconFlow voucher expires on', assetsTab: 'Assets', assetsTitle: 'My welfare assets', assetsFace: 'Recorded face value', assetsRemaining: 'Remaining', assetsUsed: 'Used', assetsExpiring7: 'Expiring ≤7d', assetsEmpty: 'No credited vouchers yet. Claim one in Today and record it here.', assetsDaysLeft: 'days left', assetsToday: 'due today', assetsExpired: 'expired', assetsAccount: 'Account', assetsGo: 'Open today →', nextClaimTitle: 'Claim rhythm · next claimable', nextClaimToday: 'available today', nextClaimTomorrow: 'tomorrow', nextClaimOnce: 'one-off · claimed', nextClaimByRule: 'per channel rules', nextClaimPrefix: 'Next: ', nextClaimEmpty: 'Channels you marked will show when you can claim again.', dailyResetTomorrow: 'daily ones done — resets 00:00 tomorrow', checkinTab: 'Check-in', checkinTitle: 'Daily check-in', checkinSource: 'Read-only from the magpie app on this machine: CaiLeMe never touches login credentials or sends check-in requests.', checkinChecked: 'checked in today', checkinServices: 'services', checkinNone: 'No magpie check-in records found. Turn on daily check-in in magpie and sign in to the services; results appear here.', checkinAt: 'magpie checks in daily at Beijing time, set to', checkinPending: 'Not yet today', checkinClaimed: 'Claimed', checkinDone: 'Nothing to claim', checkinIneligible: 'Not eligible', checkinFailed: 'Failed', checkinStreak: 'streak', checkinDays: 'days', checkinWeek: 'last 7 days', checkinAccounts: 'accounts', checkinLedger: 'check-in', checkinBeijing: 'Beijing time', xsTab: 'X deals', xsTitle: 'X deal sources', xsIntro: 'Curated deal/leak accounts on X. Posts collected by Grok Bot show up below as unverified leads — always check the original post.', xsFeedTitle: 'Latest leads', xsFeedEmpty: 'Nothing collected yet. Tell the AI in DSH chat: “let Grok Bot collect X deals” and it will pull new posts from the accounts above via Grok Bot.', xsFeedMeta: 'collected', xsUnverified: 'unverified', xsOpen: 'Open post ↗', xsCore: 'Core sources (posts verified)', xsWatch: 'Third-party watchlist (to recheck)', xsWatchNote: 'From AI羊毛站 18 monitored X accounts (auto-update paused since 2026-12-23)', xsLeadsTitle: 'Site leads', xsLeadsEmpty: 'No fresh leads from the lead sources right now (Xianbaoku keyword search, aifree.dev).', xsLeadsMeta: 'Public RSS / APIs, unverified — check the original post', xsSitesTitle: 'Welfare source sites', xsSitesNote: 'Discovered and checked by Grok Bot (2026-12-28), all reachable; ✓ means wired into the radar as a channel feed.', xsWired: 'wired into radar',   ckSelfTitle: 'Built-in check-in', ckSelfNote1: 'Runs daily at', ckSelfNote2: 'Beijing time; failures back off 1/2/4/8/16/32 min, at most 6 tries. Reads local app sign-ins in memory only (never stored or uploaded); only the result is saved locally.', ckRunNow: 'Check in now', ckRunning: 'Checking in…', ckPause: 'Pause auto check-in', ckResume: 'Paused · resume auto check-in', ckGate: 'daily', ckLoggedIn: 'Sign-in detected', ckNotLoggedIn: 'No local sign-in detected', ckOnboardingTitle: 'No accounts to check in yet', ckOnboardingBody: 'Pick one of two ways:', ckHowTitle: '1. Use CaiLeMe\'s built-in check-in (recommended, nothing else to install)', ckHowStep1: 'Open Trae and sign in once', ckHowStep2: 'Come back and press “Check in now”; after that it runs daily at 09:00 Beijing time', ckHowSupport: 'Built-in providers so far: Trae CN; more coming.', ckHowMagpieTitle: '2. Or use magpie', ckHowMagpieBody: 'If magpie is installed and daily check-in is enabled in its settings, CaiLeMe reads its results (read-only).', ckOpenMagpie: 'magpie homepage ↗', ckOutcomeClaimed: 'Claimed', ckOutcomeAlready: 'Already done today', ckOutcomeUnknown: 'Unconfirmed', ckOutcomeFailed: 'Failed', ckOutcomeNotLoggedIn: 'Not signed in', ckLastAt: 'last run', ckMagpieSection: 'magpie check-in results (read-only)', ckMagpieUnavailable: 'No magpie check-in records found — that is fine, the built-in check-in above works without it.', ckAccounts: 'accounts', ckScanTitle: 'Scan apps signed in on this Mac', ckScanBtn: 'Scan apps signed in on this Mac', ckScanBtnAgain: 'Scan again', ckScanHint: 'Only checks whether each app\'s sign-in files exist — never reads credentials. Runs only when you click. Installing magpie is recommended: it covers many more services in one go.', ckScanMagpieInstalled: 'magpie found; it already covers', ckScanMagpieNone: '(check-in not enabled yet)', ckScanMagpieRecommend: 'Recommended: install magpie (covers 10+ services in one go)', ckScanNoneDetected: 'No signed-in apps detected', ckCovBuiltin: 'built in', ckCovUser: 'your provider', ckCovMagpie: 'covered by magpie', ckCovCandidate: 'can generate', ckGenBtn: 'Generate selected providers', ckGenCopy: 'Copy prompt', ckGenCopied: 'Copied', ckGenPromptTitle: 'Prompt for the AI in DSH chat (copy and send)', ckGenHint: 'The AI follows the caileme-checkin-provider skill to write the provider files; come back and refresh the check-in tab afterwards.',   todoTab: 'Today todo', todoTitle: 'To claim today', todoStatLeft: 'claimable today', todoStatDone: 'claimed today', todoStatDaily: 'daily left', todoResetNote: 'Daily ones reset at 00:00 Beijing time. Press “claimed” to record it and it disappears from the list.', todoAllDone: '🎉 Everything claimable today is done. See you tomorrow.', todoDoneDetails: 'Claimed today', todoDoneNext: 'next', todoWizard: 'Open the guided walkthrough →', todoEmpty: 'Nothing claimable — rescan from the radar first.', customAdd: '＋ Custom channel', customTitle: 'Add custom channel', customName: 'Name', customUrl: 'URL (https://…)', customNote: 'Note (optional)', customSave: 'Save', customCancel: 'Cancel', customRemove: 'Delete', customHint: 'Add a welfare site that is not in the list. Records, reminders and asset stats only; never claims for you.', useInstall: 'Install via', frequentBadge: 'frequent', quickPlaceholder: 'Jump to a tab or channel…', quickEmpty: 'No match', quickTabs: 'Tabs', quickChannels: 'Channels', quickHint: '⌘K to jump', imported: 'Backup merged.', INVALID_BACKUP: 'This is not a CaiLeMe backup file.', UNSUPPORTED_BACKUP_SCHEMA: 'This backup is newer than the plugin; update first.',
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
    // 数字格式化（合并视图与技术雷达趋势共用；空值与非法数字显示为破折号）。
    const nf = value => { if (value == null || value === '') return '—'; const n = Number(value); return Number.isFinite(n) ? n.toLocaleString('zh-CN') : '—'; };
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

    function Panel({ getLocale, subscribe, translate, embedded = false }) {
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

      return h('div', { className: 'caileme-panel', ref: panel, role: 'region', 'aria-labelledby': embedded ? undefined : 'cm-page-title', 'aria-label': embedded ? t('title') : undefined },
        h('style', null, styles),
        h('div', { className: 'cm-layout' },
          h('header', { className: 'cm-header' },
            h('div', { className: 'cm-toolbar' },
              embedded ? null : h('h1', { id: 'cm-page-title', className: 'cm-heading' }, h(Icon), t('title'),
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

    // ═══ 技术雷达域（并入自 dsh-stack-compass v1.8.0，MIT License，Copyright (c) 2026 AIMAN contributors）═══
    const Compass = (() => {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;

    const REPORT = '/project-ops/stack-report';
    const PROJECT = '/project-ops/project';
    const PREPARE = '/project-ops/project/prepare';
    const CONFIRM = '/project-ops/project/confirm';
    const BROWSE = '/project-ops/browse';
    const OVERVIEW = '/project-ops/ai-overview';
    const PROBE = '/project-ops/ecosystem/probe';
    const ADAPTERS = '/project-ops/ecosystem/adapters';
    const WORKSPACES = '/project-ops/workspaces';
    const TRENDING = '/project-ops/trending';
    const RECOMMEND = '/project-ops/ai-recommend';
    const UPDATES = '/project-ops/updates';
    const PREFLIGHT = '/project-ops/updates/preflight';
    const APPLY = '/project-ops/updates/apply';
    const AI = '/project-ops/ai-interpret';
    const TRENDS = '/project-ops/trends';
    const TRENDS_PREFS = '/project-ops/trends/prefs';
    const TRENDS_FEEDBACK = '/project-ops/trends/feedback';
    const DENSITY_KEY = 'project-ops-density';

    const RISK = {
      high: { label: '优先升级', color: 'var(--red)' },
      medium: { label: '建议排期', color: 'var(--orange)' },
      low: { label: '可顺手升', color: 'var(--blue)' },
      unknown: { label: '待核验', color: 'var(--dsw-alias-label-tertiary,var(--sub))' },
      ok: { label: '已是最新', color: 'var(--green)' },
      types: { label: '类型定义', color: 'var(--dsw-alias-state-done-primary,var(--sub))' },
    };
    const RISK_ORDER = Object.keys(RISK);
    const URGENCY = { now: '现在就做', soon: '排进本迭代', later: '可以等', none: '不必处理' };
    const SOURCE = { all: '全部', deps: '依赖', plugins: '插件', skills: 'Skill' };
    const PERIODS = { daily: '日榜', weekly: '周榜', archive: '归档' };
    const ICONS = {
      folder: 'M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
      down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6',
      reload: 'M20 11a8 8 0 0 0-14-4L4 10m0-5v5h5m-5 3a8 8 0 0 0 14 4l2-3m0 5v-5h-5',
      idea: 'M10 21h4m-4-4h4c0-4 4-4 4-9a6 6 0 1 0-12 0c0 5 4 5 4 9zm-8-6h1m18 0h1M2 3l1 1m18 0 1-1',
      star: 'M12 3l2.9 5.7 6.3 1-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.3-1z',
      search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
      calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2m3-2v4m8-4v4M3 11h18',
    };
    function glyph(name, size = 16) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: ICONS[name] }));
    }
    // 首条插图内嵌在客户端包中，不要求宿主额外挂静态资源路径。
    const COVER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 198 150" fill="none">
  <defs>
    <pattern id="grid" x="5" y="4" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".75" fill="#b6b5b2"/></pattern>
    <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M1 0V4" stroke="#22282b" stroke-width=".9"/></pattern>
    <g id="page" stroke="#242526" stroke-width="1.4" stroke-linejoin="round">
      <path d="M15 50l79-37 79 37v6L94 94 15 56Z" fill="white"/>
      <path d="M94 88v6l79-38v-6Z" fill="url(#hatch)"/>
      <path d="M15 50l79 38 79-38"/>
    </g>
  </defs>
  <rect x="1" y="1" width="196" height="148" fill="url(#grid)"/>
  <path d="M15 36v74M94 2v146M173 31v82M3 91l93 47 96-46" stroke="#929797" stroke-dasharray="3 4"/>
  <use href="#page" y="40"/>
  <path d="M15 70l79-37 79 37v6L94 114 15 76Z" fill="#c74230" stroke="#9c3023" stroke-width="1.4"/>
  <path d="M15 70l79 38 79-38" stroke="#fff"/>
  <use href="#page"/>
  <path d="M42 47l52-24 21 10-52 25z" fill="url(#hatch)"/>
  <path d="M71 62l49-24m-40 28 30-14m-21 18 48-23m-40 27 33-16" stroke="#252525" stroke-width="1.6"/>
  <path d="M109 53l40-19 30 14-42 20Z" fill="#c74230" stroke="#a42d22" stroke-width="1.3"/>
  <path d="M124 53l18-9m-10 13 29-14" stroke="white" stroke-width="1.4"/>
  <g stroke="#212529" stroke-width="1.1"><path d="M14 15h8m-4-4v8m156 113h8m-4-4v8"/><path d="M145 31V12h38" stroke="#bd3d2b"/></g>
  <circle cx="145" cy="34" r="3" fill="#bd3d2b"/><circle cx="185" cy="12" r="3" stroke="#bd3d2b" stroke-width="1.4" fill="#fff"/>
</svg>`);
    const formatError = e => e instanceof Error ? e.message : String(e);
    function loading(text) {
      return h('div', { className: 'po-loading', role: 'status' }, h('progress', { 'aria-label': text }), text);
    }
    function errorBox(error, retry) {
      return h('div', { className: 'po-alert', role: 'alert' }, error, ' ', retry && h('button', { className: 'po-text', onClick: retry }, '重试'));
    }
    function httpUrl(url) {
      try { const u = new URL(url); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
    }
    async function getJson(url, options) {
      const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || '接口未返回有效结果（HTTP ' + res.status + '）');
      return data;
    }
    function postJson(url, body) {
      return getJson(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    }
    // 同一视图切日期或切项目时，旧请求不得把新结果覆盖掉。
    function useRead(url, revision = 0, scope = '') {
      const [state, set] = useState(null);
      const key = JSON.stringify([url, revision, scope]);
      useEffect(() => {
        if (!url) return undefined;
        const ctrl = new AbortController();
        getJson(url, { signal: ctrl.signal }).then(data => {
          if (!ctrl.signal.aborted) set({ key, data });
        }, error => {
          if (!ctrl.signal.aborted) set({ key, error: formatError(error) });
        });
        return () => ctrl.abort();
      }, [url, key]);
      return state?.key === key ? state : { loading: !!url };
    }
    function Overlay({ onClose, children, label }) {
      const ref = React.useRef(null);
      useEffect(() => {
        const dialog = ref.current;
        const before = document.activeElement;
        const focusable = () => [...dialog.querySelectorAll('button:enabled,input:enabled,select:enabled,a[href]')];
        (focusable()[0] || dialog).focus({ preventScroll: true });
        function trap(event) {
          if (event.key !== 'Tab' || event.target.closest('.po-mask') !== dialog) return;
          const nodes = focusable();
          const index = nodes.indexOf(document.activeElement);
          if (index === -1 || (event.shiftKey ? index === 0 : index === nodes.length - 1)) {
            event.preventDefault();
            (nodes[event.shiftKey ? nodes.length - 1 : 0] || dialog).focus();
          }
        }
        dialog.addEventListener('keydown', trap);
        return () => {
          dialog.removeEventListener('keydown', trap);
          if (before?.isConnected) before.focus({ preventScroll: true });
        };
      }, []);
      return h('div', { className: 'po-mask', ref, role: 'dialog', tabIndex: -1, 'aria-label': label, 'aria-modal': true,
        onClick: e => { e.stopPropagation(); if (e.currentTarget === e.target) onClose?.(); },
        onKeyDown: e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); onClose?.(); } },
      }, children);
    }

    const CSS = `
.po-root {
  --paper:var(--dsw-alias-bg-base, Canvas); --tile:var(--dsw-alias-bg-layer-1,var(--paper));
  --fg:var(--dsw-alias-label-primary,CanvasText); --line:var(--dsw-alias-border-l3,color-mix(in srgb,var(--fg) 12%,transparent));
  --sub:color-mix(in srgb,var(--dsw-alias-label-secondary,var(--fg)) 75%,var(--fg));
  --copy:color-mix(in srgb,var(--fg) 82%,var(--paper)); --hover:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,var(--fg) 6%,transparent));
  --red:var(--dsw-alias-state-error-primary,var(--fg)); --orange:var(--dsw-alias-state-warn-label,var(--sub));
  --green:var(--dsw-alias-state-success-primary,var(--fg)); --blue:var(--dsw-alias-state-business-primary,var(--sub));
  --accent:color-mix(in srgb,var(--red) 76%,var(--fg)); --soft:color-mix(in srgb,var(--accent) 9%,var(--tile));
  --code:var(--ds-font-family-code,ui-monospace,Menlo,monospace);
  position:relative; contain:layout paint; isolation:isolate; container:compass / inline-size;
  display:flex; flex-direction:column; height:100%; min-height:0; min-width:0; width:100%; overflow:hidden;
  background:var(--paper); color:var(--fg); font-family:inherit; font-size:var(--dsh-content-font-size,14px); line-height:1.5;
  font-variant-numeric:tabular-nums; text-align:left; font-style:normal; overflow-wrap:anywhere;
}
.po-root * {box-sizing:border-box;min-width:0}
.po-root :is(h2,h3,h4,p) {margin:0;font-style:normal}
.po-root h2 {font-size:1.2857em;font-weight:600;line-height:1.35;letter-spacing:-.025em}
.po-root strong {font-weight:600}
.po-root :where(input,button,select) {border:0;padding:0;background:transparent;color:inherit;font:inherit;line-height:1.4;font-variant-numeric:inherit}
.po-root :is(button,a,select,input[type=checkbox]) {touch-action:manipulation;cursor:pointer}
.po-root button {min-height:28px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-align:inherit}
.po-root button:disabled {opacity:.5;cursor:default}
.po-root button:enabled:hover {background:var(--hover)}
.po-root :is(button,a,input,select):focus-visible {outline:2px solid var(--accent);outline-offset:2px}
.po-root a {color:var(--accent);text-decoration:none;text-underline-offset:3px}
.po-root a:hover {text-decoration:underline}
.po-root svg {flex:none;vertical-align:middle}
.po-root .po-main {flex:1;overflow:auto;overscroll-behavior:contain;min-height:0;scroll-padding:74px 0 16px}
.po-root .po-wrap {max-width:1370px;margin:auto;padding:0 28px 36px}
.po-root :is(.po-head,.po-nav,.po-actions,.po-line,.po-switch,.po-byline,.po-calendar,.po-mode,.po-chips,.po-controls,.po-field,.po-sugg,.po-meta,.po-verline,.po-ai .top,.po-browse .bar,.po-browse .short,.po-mask .head,.po-mask .foot,.po-over .nm) {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.po-root .po-head {position:sticky;top:0;z-index:3;justify-content:space-between;padding:12px 0 16px;border-bottom:2px solid var(--fg);background:var(--paper)}
.po-root .po-brand {font-size:1.2857em;font-weight:600;letter-spacing:-.025em;padding-inline:4px;margin-left:-4px;gap:8px;min-height:32px;max-width:250px}
.po-root .po-brand svg:first-child {color:var(--accent)}
.po-root .po-nav button {color:var(--sub);padding-inline:10px}
.po-root .po-nav button[aria-current] {font-weight:600;color:var(--fg)}
.po-root .po-count {background:var(--hover);padding:1px 5px;border-radius:4px;font-size:12px;color:var(--copy)}
.po-root .po-btn,.po-root .po-chip,.po-root .po-sugg button,.po-root .po-browse .short button {border:1px solid var(--line);padding:5px 11px;min-height:32px;font-weight:500;background:var(--tile)}
.po-root .po-btn.primary {background:var(--fg);color:var(--paper);border-color:transparent}
.po-root .po-btn.primary:enabled:hover {background:color-mix(in srgb,var(--fg) 87%,var(--paper))}
.po-root .po-text {padding:2px 4px;color:var(--accent);font-weight:500;font-size:12px}
.po-root .po-tail,.po-root .grow,.po-root .close {margin-left:auto}
.po-root .po-dash {display:grid;grid-template-columns:minmax(0,1fr) clamp(297px,30cqw,375px);gap:30px;align-items:start}
.po-root .po-work {border-left:1px solid var(--line);padding-left:24px}
.po-root .po-section {padding-top:21px;outline:none}
.po-root .po-line {min-height:32px;gap:10px}
.po-root :is(.po-sub,.po-note,.po-foot,.po-svc,.po-ws-meta,.po-ws-path,.po-kv,.po-preview,.po-browse .path,.po-browse .mark,.po-pick .desc) {font-size:12px;line-height:1.6;color:var(--sub)}
.po-root .po-note {margin-top:10px;text-wrap:pretty}
.po-root .po-foot {border-top:1px solid var(--line);padding-top:10px;margin-top:16px}
.po-root :is(.po-loading,.po-empty) {padding:28px 6px;color:var(--sub);text-align:center;line-height:1.7}
.po-root .po-alert {margin-block:10px;padding:10px 12px;background:var(--soft);color:var(--fg);border-left:2px solid var(--accent);font-size:13px;line-height:1.6}
.po-root .po-loading progress {display:block;width:90px;height:5px;margin:0 auto 10px;accent-color:var(--accent)}
.po-root .po-input,.po-root .po-select {min-height:32px;max-width:100%;border:1px solid var(--line);padding:4px 8px;border-radius:7px;background:var(--tile);color:var(--fg);font-size:12px}
.po-root input::placeholder {color:var(--sub);opacity:1}
/* 早报正文与项目侧栏仅由主视图滚动。 */
.po-root .po-news {container:news / inline-size}
.po-root .po-news h2 {font:700 2.143em/1.4 'Songti SC','STSong','Noto Serif SC',serif;letter-spacing:.04em}
.po-root .po-imprint {font:500 12px/1.6 var(--code);letter-spacing:.08em;color:var(--accent);margin-left:6px}
.po-root .po-switch button {border-radius:0;min-height:32px;color:var(--sub);padding:0 6px}
.po-root .po-switch button[aria-pressed=true] {color:var(--accent);font-weight:600;box-shadow:inset 0 -2px currentColor}
.po-root .po-edition {margin:8px 0 12px;font-size:12px;color:var(--sub);gap:12px}
.po-root .po-calendar {gap:3px;flex-wrap:nowrap;color:var(--fg)}
.po-root .po-calendar button {width:28px;height:30px;border:1px solid var(--line)}
.po-root .po-calendar label {min-height:30px;display:inline-flex;align-items:center;gap:6px;border-radius:7px;border:1px solid var(--line);padding:0 6px}
.po-root .po-calendar select {min-height:28px;max-width:150px}
.po-root .po-calendar input {width:124px;min-height:28px}
.po-root .po-trend {border-top:1px solid var(--fg)}
.po-root .po-story {display:grid;grid-template-columns:38px minmax(0,1fr);gap:12px;padding:24px 0;border-bottom:1px solid var(--line)}
.po-root .po-rank {color:var(--sub);font:400 2.143em/1.05 Georgia,'Songti SC',serif;letter-spacing:-.035em}
.po-root .po-story:first-child .po-rank {color:var(--accent);font-weight:600}
.po-root .po-repo {font-size:1.2857em;letter-spacing:-.01em;line-height:1.5;overflow-wrap:anywhere}
.po-root .po-repo a {display:inline-block;min-height:24px;color:var(--fg);max-width:100%}
.po-root .po-repo a:hover {color:var(--accent)}
.po-root .po-owner {color:var(--sub)}
.po-root .po-byline {margin-top:6px;gap:10px;color:var(--sub);font-size:12px;min-height:20px}
.po-root .po-byline>span {display:inline-flex;align-items:center;gap:5px}
.po-root .po-dot {display:inline-block;width:8px;height:8px;flex:none;background:currentColor;border-radius:50%}
.po-root .po-positive {color:color-mix(in srgb,var(--green) 63%,var(--fg));font-weight:500}
.po-root .po-art {width:165px;height:125px;float:right;margin:14px 0 12px 22px;object-fit:contain}
body[data-ds-dark-theme] .po-root .po-art {filter:invert(1) hue-rotate(180deg)}
.po-root .po-trend-desc {font-size:1.14286em;margin-top:14px;line-height:1.6;overflow:visible;white-space:normal;text-wrap:pretty;overflow-wrap:anywhere;color:var(--copy)}
.po-root .po-trend-desc p {line-height:inherit;white-space:pre-wrap}
.po-root .po-trend-desc p+p {margin-top:14px}
.po-root .po-opinion {clear:both;margin-top:18px;padding-left:12px;line-height:1.65;border-left:2px solid var(--accent);color:var(--copy)}
.po-root .po-opinion b {margin-right:8px;color:var(--accent)}
.po-root .po-end {margin-top:14px;color:var(--sub);font-size:12px}
/* 只列出扫描到的项目分组，旁边的数字也是筛选入口。 */
.po-root .po-work {container:rail / inline-size}
.po-root .po-meter {display:flex;gap:3px;height:9px;margin:14px 0 8px}
.po-root .po-meter span {border-radius:2px;min-width:3px}
.po-root .po-legend {display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;margin-bottom:9px}
.po-root .po-legend button {padding-inline:5px;font-size:12px;color:var(--copy);width:100%}
.po-root .po-legend button strong {font-size:14px;font-weight:600;margin-left:auto;color:var(--fg)}
.po-root .po-legend button[aria-pressed=true],.po-root .po-chip.active {background:var(--soft);color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.po-root .po-search {position:relative;width:100%;display:flex;align-items:center;color:var(--sub)}
.po-root .po-search svg {position:absolute;left:8px;pointer-events:none}
.po-root .po-search input {width:100%;padding-left:30px}
.po-root .po-controls select {flex:1 1 95px}
.po-root .po-meta {margin:6px 0;min-height:28px;font-size:12px;color:var(--sub)}
.po-root .po-check {display:inline-flex;align-items:center;min-height:28px;gap:5px;cursor:pointer}
.po-root .po-check input {width:24px;height:24px;accent-color:var(--accent);margin:0 -3px 0 0;appearance:none;display:grid;place-items:center}
.po-root .po-check input:before {content:'';grid-area:1/1;width:14px;height:14px;border:1px solid var(--sub);border-radius:4px}
.po-root .po-check input:checked:before {background:var(--accent);border-color:var(--accent)}
.po-root .po-check input:checked:after {content:'';grid-area:1/1;width:8px;height:4px;border:solid var(--paper);border-width:0 0 2px 2px;transform:translateY(-1px) rotate(-45deg)}
.po-root .po-row {display:grid;grid-template-columns:minmax(0,1fr) auto;justify-content:normal;align-items:center;gap:4px 10px;padding:8px 3px;width:100%;border-radius:0;border-bottom:1px solid var(--line);text-align:left}
.po-root .po-comfy .po-row {padding-block:13px;gap:8px}
.po-root .po-pkg {display:flex;align-items:center;gap:9px;overflow-wrap:anywhere}
.po-root .po-score {font-weight:600;text-align:right}
.po-root .po-row .po-svc {padding-left:17px}
.po-root .po-version {text-align:right;font:400 12px/1.55 var(--code);color:var(--sub);overflow-wrap:anywhere}
.po-root .po-version strong {color:var(--fg);font-weight:500}
.po-root .po-row .po-meta-row {grid-column:1/-1;color:var(--sub);font-size:12px;line-height:1.6}
.po-root .po-risk-items .po-meta-row {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);align-items:center;gap:6px}
.po-root .po-upd {border-top:1px solid var(--fg);margin-top:22px}
.po-root .po-chips {justify-content:space-between;gap:3px;margin:8px 0}
.po-root .po-chip {padding:3px 5px;font-size:12px;color:var(--sub);min-height:28px;border:0}
.po-root .po-chips .po-chip.active {font-weight:600;box-shadow:none}
.po-root .po-upd .po-row {padding:11px 4px;border-bottom:0;border-top:1px solid var(--line)}
.po-root .po-upd .po-version {grid-column:1/-1;text-align:left}
.po-root .po-badge,.po-root .po-pill,.po-root .po-tag,.po-root .badge {font-size:12px;line-height:1.5;border-radius:4px;background:var(--hover);color:var(--sub);padding:1px 5px;display:inline-block}
.po-root .po-badge.same,.po-root .po-flag,.po-root .badge {color:var(--accent);background:var(--soft);white-space:nowrap;font-weight:500}
.po-root .po-upd-log {margin-top:12px;max-height:32vh;overflow:auto;overscroll-behavior:contain}
.po-root .po-upd-log pre,.po-root .po-release-copy {font:inherit;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;margin:8px 0}
/* 项目选择、详情与校验对话框。 */
.po-root .po-mask {position:fixed;inset:0;background:color-mix(in srgb,var(--fg) 20%,transparent);z-index:10;display:grid;grid-template:minmax(0,1fr) / minmax(0,1fr);place-items:center;padding:22px;overscroll-behavior:contain}
.po-root .po-mask .po-mask {z-index:11}
.po-root .po-mask>:is(.po-over,.po-pick,.po-sheet,.po-browse) {width:min(675px,100%);max-height:100%;overflow:auto;overscroll-behavior:contain;background:var(--tile);border:1px solid var(--line);border-radius:14px;padding:20px;margin:0;box-shadow:0 12px 48px color-mix(in srgb,var(--fg) 15%,transparent)}
.po-root .po-mask .head {align-items:center}
.po-root .po-mask .meta {display:flex;flex-wrap:wrap;gap:6px;margin-block:12px}
.po-root .po-mask .foot {justify-content:flex-end;margin-top:14px}
.po-root .po-mask h3 {font-size:17px;font-weight:600}
.po-root .po-bar {height:5px;background:var(--hover);border-radius:5px;margin:8px 0}
.po-root .po-bar i {height:100%;display:block;border-radius:inherit}
.po-root .po-verline {font-family:var(--code);font-size:13px}
.po-root .po-verline .lbl {font-size:12px;color:var(--sub);margin-right:4px}
.po-root .po-sec,.po-root .po-ai {margin-top:16px}
.po-root .po-sec h4 {font-size:13px;font-weight:600;margin:0 0 7px}
.po-root .po-sec :is(ol,ul) {margin:0;padding-left:20px;line-height:1.65}
.po-root .po-kv,.po-root .po-preview .row {display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--line)}
.po-root .k {flex:none}
.po-root .v {text-align:right}
.po-root .po-ai,.po-root .prio,.po-root .po-preview,.po-root .po-ws-item {border:1px solid var(--line);padding:12px;border-radius:10px}
.po-root .po-lead-box {border-left:2px solid var(--accent);padding-left:12px;line-height:1.7}
.po-root .prio {margin:10px 0}
.po-root .prio .nm {font-weight:600}
.po-root .prio .row {display:flex;gap:12px;margin-top:8px;font-size:13px;line-height:1.65}
.po-root .prio .lb {flex:0 0 92px;color:var(--sub)}
.po-root .prio .benefit .lb {color:color-mix(in srgb,var(--green) 60%,var(--fg))}
.po-root .prio .risk .lb {color:var(--accent)}
.po-root .prio .no {color:var(--sub)}
.po-root .po-ws {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(235px,100%),1fr));gap:8px;margin-top:10px}
.po-root .po-ws-item {display:flex;flex-direction:column;align-items:start;margin:0;overflow-wrap:anywhere}
.po-root .po-ws-item.active {border-color:var(--accent)}
.po-root .po-ws-name {font-weight:600}
.po-root .po-ws-path {font-family:var(--code)}
.po-root .po-field .po-input,.po-root .po-browse .path {flex:1 1 184px}
.po-root :is(.po-mode,.po-pick .desc,.po-browse .bar,.po-browse .short,.po-sugg,.po-preview) {margin-block:10px}
.po-root .po-browse .folder {width:100%;padding:8px 0;border-bottom:1px solid var(--line);justify-content:flex-start}
.po-root .po-browse .folder .n {flex:auto}
.po-root .po-check-result {border-top:1px solid var(--line);padding:10px 0}
.po-root .po-check-result p {margin-top:4px;color:var(--copy);font-size:13px;line-height:1.6;white-space:pre-wrap}
@container news (max-width:520px) {
  .po-root .po-art,.po-root .po-imprint {display:none}
  .po-root .po-story {grid-template-columns:24px minmax(0,1fr);gap:8px;padding-block:20px}
  .po-root .po-rank {font-size:18px;line-height:1.5}
  .po-root .po-edition {gap:4px 12px}
  .po-root .po-calendar {width:100%;margin-bottom:6px}
  .po-root .po-edition .po-tail {margin-left:0}
  .po-root .po-edition .po-text {margin-left:auto}
}
@container rail (min-width:460px) {
  .po-root .po-legend {grid-template-columns:repeat(3,minmax(0,1fr))}
  .po-root .po-search {flex:2 1 170px}
  .po-root .po-chips {justify-content:flex-start;gap:8px}
}
@container compass (max-width:935px) {
  .po-root .po-wrap {padding-inline:20px}
  .po-root .po-dash {grid-template-columns:minmax(0,1fr) 280px;gap:18px}
  .po-root .po-work {padding-left:18px}
  .po-root .po-nav button {padding-inline:5px}
}
@container compass (max-width:790px) {
  .po-root .po-dash {display:block}
  .po-root .po-work {padding:0;border:0}
  .po-root .po-head {padding:8px 0}
  .po-root .po-nav {order:3;width:100%;gap:12px}
  .po-root .po-main {scroll-padding-top:100px}
  .po-root .po-btn,.po-root .po-select,.po-root .po-input {min-height:34px}
}
@container compass (max-width:520px) {
  .po-root .po-wrap {padding-inline:14px}
  .po-root .po-head {gap:6px}
  .po-root .po-head .po-sub,.po-root .po-refresh span {display:none}
  .po-root .po-head .po-brand {max-width:49cqw;font-size:16px}
  .po-root .po-refresh {padding-inline:9px}
  .po-root .po-nav {justify-content:space-between;gap:2px}
  .po-root .po-mask {align-items:end;padding:0}
  .po-root .po-mask>:is(.po-over,.po-pick,.po-sheet,.po-browse) {max-height:96%;padding:14px;border-radius:14px 14px 0 0}
  .po-root .po-field .po-input {flex:1 1 100%}
  .po-root .po-news h2 {font-size:24px}
}
@media (prefers-reduced-motion:reduce) { .po-root * {transition:none;scroll-behavior:auto} }
.po-root .po-left {display:grid;min-width:0;align-content:start}
.po-root .po-trends {border-bottom:1px solid var(--line);padding-bottom:24px}
.po-root .po-trends h2 {font:700 2.143em/1.4 'Songti SC','STSong','Noto Serif SC',serif;letter-spacing:.04em}
.po-root .po-trends-intro {margin:6px 0 10px;max-width:78ch;font-size:12px;line-height:1.65;color:var(--sub)}
.po-root .po-trends-bar {justify-content:space-between;margin:8px 0 4px}
.po-root .po-trends-kinds {gap:6px;margin:6px 0 4px}
.po-root .po-trends-src {margin:2px 0 4px;font-size:12px;line-height:1.65;color:var(--sub);gap:2px 14px}
.po-root .po-trends-src .ok {color:color-mix(in srgb,var(--green) 70%,var(--fg))}
.po-root .po-trends-src .bad {color:var(--red)}
.po-root .po-trend-item {padding:16px 0 15px;border-top:1px solid var(--line)}
.po-root .po-trends-bar + .po-trends-kinds + .po-trends-src + .po-trend-item {border-top:1px solid var(--fg)}
.po-root .po-trend-meta {display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;font-size:12px;color:var(--sub);min-height:24px}
.po-root .po-trend-src {font-weight:600;color:var(--accent);letter-spacing:.02em}
.po-root .po-trend-score {display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:999px;background:var(--soft);color:var(--accent);font-weight:600;font-size:11px}
.po-root .po-trend-time {margin-left:auto}
.po-root .po-trend-title {margin:5px 0 0;font-size:1.2em;font-weight:650;line-height:1.5;letter-spacing:-.01em;overflow-wrap:anywhere}
.po-root .po-trend-title a {color:var(--fg)}
.po-root .po-trend-title a:hover {color:var(--accent)}
.po-root .po-trend-sum {margin:5px 0 0;font-size:.95em;line-height:1.65;color:var(--copy);text-wrap:pretty}
.po-root .po-trend-why {list-style:none;margin:8px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:5px 8px}
.po-root .po-trend-why li {font-size:11px;line-height:1.5;padding:2px 7px;border-radius:6px;background:var(--hover);color:var(--copy)}
.po-root .po-trend-foot {display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;margin-top:10px;font-size:12px;color:var(--sub)}
.po-root .po-trend-actions {margin-left:auto;display:flex;gap:4px;flex-wrap:wrap}
.po-root .po-trend-actions button {border:1px solid var(--line);padding:2px 8px;min-height:26px;font-size:12px;background:transparent}
.po-root .po-trend-actions button[aria-pressed=true] {color:var(--accent);border-color:color-mix(in srgb,var(--accent) 45%,var(--line));background:var(--soft)}
.po-root .po-prefs {margin:8px 0 14px;padding:14px;border:1px solid var(--line);background:var(--tile)}
.po-root .po-prefs-list {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:6px 12px;margin:8px 0 12px}
.po-root .po-prefs-list label {display:flex;align-items:flex-start;gap:7px;font-size:13px;line-height:1.5;cursor:pointer}
.po-root .po-prefs-list input {margin-top:4px;accent-color:var(--accent)}
.po-root .po-prefs-list small {display:block;font-size:11px;color:var(--sub);line-height:1.5}
.po-root .po-prefs-row {display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px}
.po-root .po-prefs-row .po-input {flex:1 1 240px}
.po-root .po-trend-empty {padding:22px 6px;text-align:center;color:var(--sub);font-size:12px;line-height:1.7}
@container compass (max-width:520px) {
  .po-root .po-trends h2 {font-size:24px}
  .po-root .po-trend-time {margin-left:0}
  .po-root .po-trend-actions {margin-left:0}
}
`;

    function nf(value) {
      if (value == null || value === '') return '—';
      const n = Number(value);
      return Number.isFinite(n) ? n.toLocaleString('zh-CN') : '—';
    }

    function fmtTime(iso) {
      if (!iso) return '—';
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return iso;
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    }

    function fmtRelative(iso) {
      if (!iso) return '—';
      const time = Date.parse(iso);
      if (!Number.isFinite(time)) return '—';
      const minutes = Math.round((Date.now() - time) / 60000);
      if (minutes < 60) return Math.max(1, minutes) + ' 分钟前';
      const hours = Math.round(minutes / 60);
      if (hours < 24) return hours + ' 小时前';
      const days = Math.round(hours / 24);
      if (days < 30) return days + ' 天前';
      return new Date(time).toISOString().slice(0, 10);
    }

    function behindWeight(component) {
      const gap = component.gap || {};
      return (gap.majorBehind || 0) * 100 + (gap.minorBehind || 0) * 10 + (gap.patchBehind || 0);
    }

    function RiskPill({ risk }) {
      const meta = RISK[risk] || RISK.unknown;
      return h('span', { className: 'po-pill', style: { color: `color-mix(in srgb,${meta.color} 62%,var(--fg))` } }, meta.label);
    }

    function AiBlock(props) {
      const component = props.component;
      const [state, setState] = useState({ status: 'idle' });

      async function run() {
        setState({ status: 'loading' });
        try {
          const res = await fetch(AI, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ component }),
          });
          let data;
          try {
            data = await res.json();
          } catch {
            throw new Error('接口返回了非 JSON（HTTP ' + res.status + '）');
          }
          if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
          setState({ status: 'done', data });
        } catch (error) {
          setState({ status: 'error', error: error && error.message ? error.message : String(error) });
        }
      }

      if (!props.available) {
        return h('div', { className: 'po-ai' },
          h('div', { className: 'top' }, h('b', { style: { fontSize: 12 } }, 'AI 解读'), h('span', { className: 'badge' }, '不可用')),
          h('div', { className: 'po-note' }, '当前没有可用的模型。在 DSH 设置里配置一个 LLM 提供方后，这里会显示「升级的好处与风险」。'),
        );
      }

      const data = state.status === 'done' ? state.data : null;

      return h('div', { className: 'po-ai' },
        h('div', { className: 'top' },
          h('b', { style: { fontSize: 12 } }, 'AI 解读'),
          h('span', { className: 'badge' }, '模型观点'),
          data ? h('span', { className: 'po-tag' }, (data.model ? data.model.provider + '/' + data.model.model : '') + (data.cached ? ' · 缓存' : '')) : null,
          h('span', { className: 'grow' }),
          h('button', {
            className: 'po-btn' + (data ? '' : ' primary'),
            disabled: state.status === 'loading',
            onClick: run,
          }, state.status === 'loading' ? '模型分析中…' : data ? '重新解读' : 'AI 解读好处与风险'),
        ),
        state.status === 'error' ? h('div', { className: 'po-alert', style: { marginTop: 9, marginBottom: 0 } }, state.error) : null,
        data ? h('div', null,
          h('div', { className: 'po-sec' },
            h('h4', null, '这个组件在这里干什么'),
            h('div', { style: { fontSize: 12, lineHeight: 1.65 } }, data.purpose || '模型没有给出用途说明。'),
            data.evidence && data.evidence.officialSummary
              ? h('div', { className: 'po-note' }, '官方简介：' + data.evidence.officialSummary.slice(0, 160))
              : null,
            data.evidence && data.evidence.usage && data.evidence.usage.length
              ? h('div', { className: 'po-note' }, '源码引用 ' + data.evidence.usage.length + ' 处：' + data.evidence.usage.map((item) => item.file).join('；'))
              : h('div', { className: 'po-note' }, '源码里没有找到它的直接 import/use（可能是自动 JSX 运行时或通过子依赖间接使用）。'),
          ),
          h('div', { className: 'po-sec' },
            h('h4', null, '升级的好处'),
            data.benefits && data.benefits.length
              ? h('ul', null, ...data.benefits.map((line, i) => h('li', { key: 'b' + i }, line)))
              : h('div', { className: 'po-note' }, '模型没有给出好处。'),
          ),
          h('div', { className: 'po-sec' },
            h('h4', null, '升级的风险'),
            data.risks && data.risks.length
              ? h('ul', null, ...data.risks.map((line, i) => h('li', { key: 'r' + i }, line)))
              : h('div', { className: 'po-note' }, '模型没有给出风险。'),
          ),
          data.action ? h('div', { className: 'po-sec' },
            h('h4', null, '行动建议'),
            h('div', { style: { fontSize: 12 } }, data.action),
            h('div', { className: 'po-note' }, '紧急度：' + (URGENCY[data.urgency] || '可以等') + ' · 生成于 ' + fmtTime(data.generatedAt)),
          ) : null,
        ) : null,
        state.status === 'loading' ? h('div', { className: 'po-note' }, '正在让模型结合版本差距、依赖类型和引用情况分析，通常 10–30 秒。') : null,
        h('div', { className: 'po-note' }, 'AI 解读是基于组件事实的模型观点，可能不准确，也不等同官方发布说明；升级决定仍以发布说明、测试结果和你的判断为准。'),
      );
    }

    function Detail(props) {
      const c = props.component;
      const meta = RISK[c.risk] || RISK.unknown;
      const width = c.score > 0 ? Math.max(6, Math.min(100, c.score)) : 0;
      return h(Overlay, { label: '组件详情', onClose: props.onClose },
        h('div', { className: 'po-sheet', onClick: (event) => event.stopPropagation() },
          h('div', { className: 'head' },
            h('div', null,
              h('h3', null, c.name),
              h('div', { className: 'po-svc' }, c.service + ' · ' + (c.depType === 'dev' ? '开发依赖（不影响运行时）' : '生产依赖（进入运行时）'))),
            h('button', { className: 'po-btn close', onClick: props.onClose }, '关闭'),
          ),
          h('div', { className: 'meta' },
            h(RiskPill, { risk: c.risk }),
            h('span', { className: 'po-tag' }, c.ecosystem),
            h('span', { className: 'po-tag' }, c.gap && c.gap.label ? c.gap.label : '—'),
            !['unknown', 'types'].includes(c.risk) && h('span', { className: 'po-tag' }, '风险分 ' + c.score + '/100'),
          ),
          h('div', { className: 'po-verline' },
            h('span', null, h('span', { className: 'lbl' }, '当前'), c.installed || '未解析'),
            h('span', { style: { opacity: .6 } }, '→'),
            h('span', null, h('span', { className: 'lbl' }, '最新'), c.latest || '未知'),
          ),
          h('div', { className: 'po-bar' }, h('i', { style: { width: width + '%', background: meta.color } })),
          h('div', { className: 'po-sec' },
            h('h4', null, '升级建议'),
            h('ol', null, ...(c.advice && c.advice.length ? c.advice : ['暂无建议']).map((line, i) => h('li', { key: 'a' + i }, line))),
          ),
          h('div', { className: 'po-sec' },
            h('h4', null, '影响范围'),
            h('ul', null, ...(c.impact && c.impact.length ? c.impact : ['暂无影响范围数据']).map((line, i) => h('li', { key: 'i' + i }, line))),
          ),
          h('div', { className: 'po-sec' },
            h('h4', null, '数据来源'),
            h('div', null,
              h('div', { className: 'po-kv' }, h('span', { className: 'k' }, '声明清单'), h('span', { className: 'v' }, (c.manifest || '—') + (c.range ? '（' + c.range + '）' : ''))),
              h('div', { className: 'po-kv' }, h('span', { className: 'k' }, '版本来源'), h('span', { className: 'v' }, c.lockfile || '清单声明')),
              h('div', { className: 'po-kv' }, h('span', { className: 'k' }, '上游最新版'), h('span', { className: 'v' }, (c.latestSource || '—') + (c.latestError ? '（失败：' + c.latestError + '）' : ''))),
            ),
          ),
          h(AiBlock, { component: c, available: !!props.aiAvailable }),
          h('div', { className: 'po-note' }, '风险分规则：补丁 15–33、小版本 45–75、大版本 80–100；开发依赖按 0.8 折算。分数只表示版本差距幅度，不代表实际故障概率。'),
        ));
    }

    function FolderBrowser(props) {
      const [path, setPath] = useState(props.start || '');
      const [listing, setListing] = useState({ loading: true, error: '', data: null });

      const load = useCallback(async (target) => {
        setListing({ loading: true, error: '', data: null });
        try {
          const res = await fetch(BROWSE + '?path=' + encodeURIComponent(target || ''), { credentials: 'same-origin', cache: 'no-store' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
          setPath(data.path);
          setListing({ loading: false, error: '', data });
        } catch (error) {
          setListing({ loading: false, error: error && error.message ? error.message : String(error), data: null });
        }
      }, []);

      useEffect(() => { load(props.start || ''); }, [load, props.start]);

      return h(Overlay, { label: '浏览文件夹', onClose: props.onClose },
        h('div', { className: 'po-browse', onClick: (event) => event.stopPropagation() },
          h('div', { className: 'bar' },
            h('button', { className: 'po-btn small', disabled: !listing.data || !listing.data.parent, onClick: () => load(listing.data ? listing.data.parent : '') }, '上一级'),
            h('span', { className: 'path' }, listing.data ? listing.data.path : path || '—'),
            h('button', { className: 'po-btn', onClick: () => props.onPick(listing.data ? listing.data.path : path) }, '选择此文件夹'),
          ),
          listing.data && listing.data.shortcuts && listing.data.shortcuts.length
            ? h('div', { className: 'short' },
                ...listing.data.shortcuts.map((item) => h('button', { key: item.path, onClick: () => load(item.path) }, item.label)),
              )
            : null,
          listing.loading ? h('div', { className: 'po-loading' }, '正在读取目录…') : null,
          listing.error ? h('div', { className: 'po-alert', style: { marginTop: 8 } }, listing.error) : null,
          listing.data && !listing.loading
            ? h('div', { className: 'list' },
                ...(listing.data.entries.length
                  ? listing.data.entries.map((entry) => h('button', { key: entry.path, className: 'folder', onClick: () => load(entry.path) },
                      glyph('folder'),
                      h('span', { className: 'n' }, entry.name),
                      entry.npm ? h('span', { className: 'mark' }, 'npm') : null,
                      entry.cargo ? h('span', { className: 'mark' }, 'Cargo') : null,
                      entry.compose ? h('span', { className: 'mark' }, 'compose') : null,
                    ))
                  : [h('div', { key: 'empty', className: 'po-note', style: { padding: '10px 2px' } }, '这个目录下没有可进入的子文件夹，选中它即可。')]),
              )
            : null,
          h('div', { className: 'foot' },
            h('button', { className: 'po-btn', onClick: props.onClose }, '取消'),
            h('button', { className: 'po-btn', disabled: !listing.data, onClick: () => load(listing.data.parent) }, '上级'),
            h('button', { className: 'po-btn primary', disabled: !listing.data, onClick: () => props.onPick(listing.data ? listing.data.path : path) }, '用这个文件夹'),
          ),
        ),
      );
    }

    function OverviewModal(props) {
      const [state, setState] = useState({ status: 'loading' });

      const run = useCallback(async () => {
        setState({ status: 'loading' });
        try {
          const data = await postJson(OVERVIEW, { projectPath: props.projectPath });
          setState({ status: 'done', data });
        } catch (error) {
          setState({ status: 'error', error: error && error.message ? error.message : String(error) });
        }
      }, [props.projectPath]);

      useEffect(() => { run(); }, [run]);

      const data = state.status === 'done' ? state.data : null;

      return h(Overlay, { label: '技术栈现状', onClose: props.onClose },
        h('div', { className: 'po-over', onClick: (event) => event.stopPropagation() },
          h('div', { className: 'head', style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('h3', { style: { margin: 0, fontSize: 15 } }, '技术栈现状 · AI 分析'),
            data ? h('span', { className: 'po-tag' }, (data.model ? data.model.provider + '/' + data.model.model : '') + (data.cached ? ' · 缓存' : '')) : null,
            h('span', { style: { marginLeft: 'auto' } }),
            h('button', { className: 'po-btn', disabled: state.status === 'loading', onClick: run }, state.status === 'loading' ? '分析中…' : '重新分析'),
            h('button', { className: 'po-btn', onClick: props.onClose }, '关闭'),
          ),
          state.status === 'loading' ? h('div', { className: 'po-loading' }, '正在让模型通读组件清单与版本差距，通常 15–40 秒。') : null,
          state.status === 'error' ? h('div', { className: 'po-alert', style: { marginTop: 10 } }, state.error) : null,
          data ? h('div', null,
            h('div', { className: 'po-sec' },
              h('h4', null, '先说结论'),
              h('div', { className: 'po-lead-box po-lead' }, data.verdict),
            ),
            data.priorities && data.priorities.length
              ? h('div', { className: 'po-sec' },
                  h('h4', null, '先做这几件事（按顺序）'),
                  ...data.priorities.map((item, index) => h('div', { key: 'p' + index, className: 'prio' },
                    h('div', { className: 'nm' }, h('span', { className: 'no' }, String(index + 1)), item.name),
                    item.benefit ? h('div', { className: 'row benefit' }, h('span', { className: 'lb' }, '升了能得到'), h('span', null, item.benefit)) : null,
                    item.risk ? h('div', { className: 'row risk' }, h('span', { className: 'lb' }, '要小心什么'), h('span', null, item.risk)) : null,
                    item.action ? h('div', { className: 'row action' }, h('span', { className: 'lb' }, '第一步'), h('span', null, item.action)) : null,
                  )),
                )
              : null,
            data.patterns && data.patterns.length
              ? h('div', { className: 'po-sec' }, h('h4', null, '顺带发现的规律'), h('ul', null, ...data.patterns.map((line, i) => h('li', { key: 'pa' + i }, line))))
              : null,
            data.leaveAlone && data.leaveAlone.length
              ? h('div', { className: 'po-sec' }, h('h4', null, '可以先放着'), h('ul', null, ...data.leaveAlone.map((line, i) => h('li', { key: 'la' + i }, line))))
              : null,
            h('div', { className: 'po-foot' },
              data.note ? h('div', null, '补充：' + data.note) : null,
              h('div', null, '以上是模型观点，不是发布说明；升不升、怎么升，以官方 CHANGELOG 和你自己的测试为准。'),
            ),
          ) : null,
        ),
      );
    }

    function ProbeModal(props) {
      const [state, setState] = useState({ status: 'loading' });

      const run = useCallback(async () => {
        setState({ status: 'loading' });
        try {
          const res = await fetch(PROBE, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ path: props.path }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
          setState({ status: 'done', data });
        } catch (error) {
          setState({ status: 'error', error: error && error.message ? error.message : String(error) });
        }
      }, [props.path]);

      useEffect(() => { run(); }, [run]);

      async function save() {
        if (state.status !== 'done') return;
        setState({ ...state, status: 'saving' });
        try {
          const res = await fetch(ADAPTERS, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ adapter: state.data.adapter }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
          props.onSaved(state.data.adapter);
        } catch (error) {
          setState({ status: 'error', error: error && error.message ? error.message : String(error) });
        }
      }

      const data = state.status === 'done' || state.status === 'saving' ? state.data : null;

      return h(Overlay, { label: 'AI 探索生态', onClose: props.onClose },
        h('div', { className: 'po-over', onClick: (event) => event.stopPropagation() },
          h('div', { className: 'head', style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('h3', { style: { margin: 0, fontSize: 15 } }, 'AI 探索生态'),
            data ? h('span', { className: 'po-tag' }, data.adapter.label + ' · ' + data.adapter.upstream) : null,
            h('span', { style: { marginLeft: 'auto' } }),
            h('button', { className: 'po-btn', disabled: state.status === 'loading', onClick: run }, state.status === 'loading' ? '探索中…' : '重新探索'),
            h('button', { className: 'po-btn', onClick: props.onClose }, '关闭'),
          ),
          h('div', { className: 'po-note', style: { marginTop: 8 } }, '目标目录：' + props.path),
          state.status === 'loading' ? h('div', { className: 'po-loading' }, '正在读候选清单并让模型提出适配器，通常 10–30 秒。') : null,
          state.status === 'error' ? h('div', { className: 'po-alert', style: { marginTop: 10 } }, state.error) : null,
          data ? h('div', null,
            h('div', { className: 'po-sec' },
              h('h4', null, '识别结果'),
              h('div', { style: { fontSize: 12, lineHeight: 1.7 } },
                '生态 ' + data.adapter.label + '（' + data.adapter.id + '） · 清单 ' + data.adapter.manifests.join('、') + ' · 上游源 ' + data.adapter.upstream + ' · 提取到 ' + data.total + ' 条依赖'),
            ),
            data.matched && data.matched.length
              ? h('div', { className: 'po-sec' },
                  h('h4', null, '试跑提取'),
                  ...data.matched.map((item, i) => h('div', { key: 'm' + i, className: 'prio' },
                    h('div', { className: 'nm' }, item.file),
                    h('div', { className: 'why' }, item.deps.map((dep) => dep.name + '@' + (dep.version || '未知')).join('、')),
                  )),
                )
              : null,
            h('div', { className: 'po-sec' },
              h('h4', null, '规则'),
              h('div', { className: 'po-note', style: { marginTop: 0 } }, data.adapter.rules.map((rule) => rule.pattern).join('  ‖  ')),
            ),
            h('div', { className: 'po-note' }, '保存后只影响这台机器（~/.dsh/project-ops/adapters.json）；规则先在本地试跑过，提取不到依赖不会保存。'),
          ) : null,
          h('div', { className: 'foot', style: { display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 } },
            h('button', { className: 'po-btn', onClick: props.onClose }, '取消'),
            data ? h('button', { className: 'po-btn primary', disabled: state.status === 'saving', onClick: save }, state.status === 'saving' ? '保存中…' : '保存并重新校验') : null,
          ),
        ),
      );
    }

    function Picker(props) {
      const [mode, setMode] = useState('local');
      const [value, setValue] = useState('');
      const [busy, setBusy] = useState('');
      const [error, setError] = useState(null);
      const [preview, setPreview] = useState(null);
      const [browsing, setBrowsing] = useState(false);
      const [probing, setProbing] = useState(false);
      const [workspaces, setWorkspaces] = useState([]);
      const [showAllWorkspaces, setShowAllWorkspaces] = useState(false);
      const [activePath, setActivePath] = useState('');

      useEffect(() => {
        let alive = true;
        (async () => {
          try {
            const res = await fetch(WORKSPACES, { credentials: 'same-origin', cache: 'no-store' });
            const data = await res.json().catch(() => ({}));
            if (alive && Array.isArray(data.workspaces)) setWorkspaces(data.workspaces);
          } catch {
            /* 读不到就只显示手动输入 */
          }
        })();
        return () => { alive = false; };
      }, []);

      async function prepare(target, kind = mode) {
        if (busy) return;
        const nextValue = (typeof target === 'string' ? target : value).trim();
        setValue(nextValue);
        setBusy('prepare');
        setActivePath(nextValue);
        setError(null);
        setPreview(null);
        try {
          const res = await fetch(PREPARE, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ kind, value: nextValue }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            const err = new Error(data.error || 'HTTP ' + res.status);
            err.hints = data.hints;
            err.recognized = data.recognized;
            throw err;
          }
          setPreview(data);
        } catch (err) {
          setError({ message: err && err.message ? err.message : String(err), hints: err && err.hints, recognized: err && err.recognized });
        } finally {
          setBusy('');
        }
      }

      async function confirm() {
        if (busy || !preview || value !== activePath || preview.kind !== mode) return;
        setBusy('confirm');
        setError(null);
        try {
          const res = await fetch(CONFIRM, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ kind: preview.kind, path: preview.path, name: preview.name, url: preview.url }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
          if (data.project?.path !== preview.path) throw new Error('项目路径已变化，请重新校验。');
          props.onDone(data.project);
        } catch (err) {
          setError({ message: err && err.message ? err.message : String(err) });
          setBusy('');
        }
      }

      function pickWorkspace(target) {
        if (busy) return;
        setMode('local');
        setValue(target);
        prepare(target, 'local');
      }

      const suggestions = Array.isArray(props.suggestions) ? props.suggestions : [];

      return h(Overlay, { label: '选择项目', onClose: busy === 'confirm' ? null : props.onCancel },
        h('fieldset', { className: 'po-pick', disabled: !!busy, 'aria-busy': !!busy },
        h('div', { className: 'head' }, h('h2', null, props.canCancel ? '切换项目' : '选择项目'),
          h('button', { className: 'po-btn close', onClick: props.onCancel, disabled: !!busy }, '关闭')),
        h('div', { className: 'desc' },
          '不会自动扫配置目录。选好之后点「校验」，确认预览里的项目再开始扫描；选错了随时可以切换。',
        ),
        h('div', { className: 'po-mode' },
          h('button', { className: 'po-chip' + (mode === 'local' ? ' active' : ''), onClick: () => { setMode('local'); setPreview(null); setError(null); } }, '本地目录'),
          h('button', { className: 'po-chip' + (mode === 'remote' ? ' active' : ''), onClick: () => { setMode('remote'); setPreview(null); setError(null); } }, '远程仓库'),
        ),
        h('div', { className: 'po-field' },
          h('input', {
            className: 'po-input',
            'aria-label': mode === 'local' ? '本地目录' : '远程仓库地址',
            placeholder: mode === 'local' ? '本地目录绝对路径，或点下方工作区直接选' : 'https://github.com/owner/repo（或 gitee.com）',
            value,
            onChange: (event) => { setValue(event.target.value); setPreview(null); setError(null); },
            onKeyDown: (event) => { if (event.key === 'Enter' && !busy) prepare(); },
          }),
          h('button', { className: 'po-btn', disabled: !!busy, onClick: () => prepare() }, busy === 'prepare' ? (mode === 'remote' ? '克隆中…' : '校验中…') : '校验'),
          mode === 'local'
            ? h('button', { className: 'po-btn', onClick: () => setBrowsing(true) }, '浏览文件夹')
            : null,
          mode === 'local'
            ? h('button', { className: 'po-btn', disabled: !value.trim(), onClick: () => setProbing(true) }, 'AI 探索生态')
            : null,
        ),
        // 结果紧跟表单，点完就能看到，不再被工作区列表挤到屏幕外
        busy === 'prepare'
          ? h('div', { className: 'po-note', style: { marginTop: 8 } }, '正在校验 ' + (activePath || value || '') + ' …')
          : null,
        error
          ? h('div', null,
              h('div', { className: 'po-alert', style: { marginTop: 8 } }, error.message),
              error.recognized && error.recognized.length
                ? h('div', { className: 'po-note', style: { marginTop: 6 } }, '识别到项目标记：' + error.recognized.join('、') + '。这些生态暂时不做版本比对；想扫它需要在 stack 配置里扩展生态并实现对应解析。')
                : null,
              error.hints && error.hints.length
                ? h('div', { className: 'po-sugg' },
                    h('span', { className: 'po-note', style: { marginTop: 0 } }, '试试这些：'),
                    ...error.hints.map((item) => h('button', {
                      key: item,
                      onClick: () => { setMode('local'); setValue(item); setPreview(null); setError(null); prepare(item, 'local'); },
                    }, item)),
                  )
                : null,
            )
          : null,
        preview
          ? h('div', { className: 'po-preview' },
              h('div', { className: 'row' }, h('span', { className: 'k' }, '项目'), h('span', { className: 'v' }, preview.name)),
              h('div', { className: 'row' }, h('span', { className: 'k' }, '路径'), h('span', { className: 'v' }, preview.path)),
              preview.url ? h('div', { className: 'row' }, h('span', { className: 'k' }, '仓库'), h('span', { className: 'v' }, preview.url + (preview.cloned === false ? '（已更新）' : preview.cloned === true ? '（刚克隆）' : ''))) : null,
              h('div', { className: 'row' }, h('span', { className: 'k' }, '检测到'), h('span', { className: 'v' },
                'npm ' + (preview.projects.npm.length) + ' 个 · Cargo ' + (preview.projects.cargo.length) + ' 个' + (preview.projects.compose.length ? ' · compose ' + preview.projects.compose.length + ' 个' : ''),
              )),
              h('div', { className: 'row' }, h('span', { className: 'k' }, '包含'), h('span', { className: 'v' },
                [...preview.projects.npm, ...preview.projects.cargo].slice(0, 6).join('、') || '—',
              )),
              h('div', { className: 'foot' },
                props.canCancel ? h('button', { className: 'po-btn', onClick: props.onCancel }, '取消') : null,
                h('button', { className: 'po-btn primary', disabled: busy === 'confirm', onClick: confirm }, busy === 'confirm' ? '确认中…' : '确认并开始扫描'),
              ),
            )
          : null,
        workspaces.length
          ? h('div', null,
              h('div', { className: 'po-sub', style: { marginTop: 14 } },
                'DSH 里正在开发的项目（' + workspaces.length + ' 个，点一下直接校验）'),
              h('div', { className: 'po-ws' },
                ...(showAllWorkspaces ? workspaces : workspaces.slice(0, 6)).map((ws) => h('button', {
                  key: ws.path,
                  className: 'po-ws-item' + (activePath === ws.path ? ' active' : ''),
                  title: ws.path,
                  onClick: () => pickWorkspace(ws.path),
                },
                  h('span', { className: 'po-ws-name' }, ws.name, ws.detected ? h('span', { className: 'po-badge same' }, '含清单') : null),
                  h('span', { className: 'po-ws-meta' }, ws.sessions + ' 个会话 · ' + fmtRelative(ws.lastActiveAt) + (activePath === ws.path && busy === 'prepare' ? ' · 校验中…' : '')),
                  h('span', { className: 'po-ws-path' }, ws.path),
                )),
              ),
              workspaces.length > 6
                ? h('button', { className: 'po-btn', style: { marginTop: 6 }, onClick: () => setShowAllWorkspaces(!showAllWorkspaces) }, showAllWorkspaces ? '收起' : '显示全部 ' + workspaces.length + ' 个')
                : null,
            )
          : null,
        suggestions.length
          ? h('div', { className: 'po-sugg' },
              ...suggestions.map((item) => h('button', { key: item, onClick: () => { setMode('local'); setValue(item); setPreview(null); } }, item)),
            )
          : null,
        props.canCancel ? h('div', { className: 'foot', style: { display: 'flex', justifyContent: 'flex-end', marginTop: 10 } },
          h('button', { className: 'po-btn', onClick: props.onCancel }, '返回当前项目'),
        ) : null,
        h('div', { className: 'po-note' },
          '远程仓库只接受 https 地址（github.com / gitee.com / gitlab.com / codeberg.org），浅克隆到 ~/.dsh/project-ops/repos 下；只读解析，不执行仓库里的任何脚本。',
        ),
        probing
          ? h(ProbeModal, {
              path: value || '',
              onClose: () => setProbing(false),
              onSaved: () => {
                setProbing(false);
                prepare();
              },
            })
          : null,
        browsing
          ? h(FolderBrowser, {
              start: value || '',
              onClose: () => setBrowsing(false),
              onPick: (picked) => {
                setBrowsing(false);
                setMode('local');
                setValue(picked);
                setPreview(null);
                setError(null);
                prepare(picked, 'local');
              },
            })
          : null,
      ));
    }

    function RecommendModal(props) {
      const [state, setState] = useState({ status: 'loading' });

      const run = useCallback(async () => {
        setState({ status: 'loading' });
        try {
          const res = await fetch(RECOMMEND, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ period: props.period || 'daily', date: props.date || '', projectPath: props.projectPath }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
          if (props.date && data.trendingDate !== props.date) throw new Error('榜单期数不匹配，请重新打开推荐。');
          if (!Array.isArray(data.recommendations)) throw new Error('模型未返回可用的推荐。');
          props.onResult(data);
          setState({ status: 'done', data });
        } catch (error) {
          setState({ status: 'error', error: error && error.message ? error.message : String(error) });
        }
      }, [props.period, props.date]);

      useEffect(() => { run(); }, [run]);
      const data = state.status === 'done' ? state.data : null;

      return h(Overlay, { label: 'AI 推荐', onClose: props.onClose },
        h('div', { className: 'po-over', onClick: (event) => event.stopPropagation() },
          h('div', { className: 'head', style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('h3', { style: { margin: 0, fontSize: 15 } }, 'AI 推荐 · ' + props.date),
            data ? h('span', { className: 'po-tag' }, (data.model ? data.model.provider + '/' + data.model.model : '') + (data.cached ? ' · 缓存' : '')) : null,
            h('span', { style: { marginLeft: 'auto' } }),
            h('button', { className: 'po-btn', disabled: state.status === 'loading', onClick: run }, state.status === 'loading' ? '分析中…' : '重新推荐'),
            h('button', { className: 'po-btn', onClick: props.onClose }, '关闭'),
          ),
          state.status === 'loading' ? h('div', { className: 'po-loading' }, '正在结合项目说明、技术栈和所选榜单做推荐…') : null,
          state.status === 'error' ? h('div', { className: 'po-alert', style: { marginTop: 10 } }, state.error) : null,
          data ? h('div', null,
            data.verdict ? h('div', { className: 'po-sec' },
              h('h4', null, '先说结论'),
              h('div', { className: 'po-lead-box po-lead' }, data.verdict),
            ) : null,
            ...data.recommendations.map((item, index) => h('div', { key: item.repo, className: 'prio' },
              h('div', { className: 'nm' },
                h('span', { className: 'no' }, String(index + 1)),
                h('a', { href: 'https://github.com/' + item.repo, target: '_blank', rel: 'noreferrer', style: { color: 'inherit', textDecoration: 'none' } }, item.repo),
              ),
              item.why ? h('div', { className: 'row benefit' }, h('span', { className: 'lb' }, '为什么用得上'), h('span', null, item.why)) : null,
              item.evidence ? h('div', { className: 'row' }, h('span', { className: 'lb' }, '榜单证据'), h('span', null, item.evidence)) : null,
              item.risk ? h('div', { className: 'row risk' }, h('span', { className: 'lb' }, '要小心什么'), h('span', null, item.risk)) : null,
              item.action ? h('div', { className: 'row action' }, h('span', { className: 'lb' }, '第一步'), h('span', null, item.action)) : null,
            )),
            h('div', { className: 'po-foot' },
              data.note ? h('div', null, '补充：' + data.note) : null,
              h('div', null, '推荐是模型观点。项目说明来自 README，星标与排名请以所选榜单为准。'),
            ),
          ) : null,
        ),
      );
    }

    function paragraphs(value) {
      // 仅按段落或完整句子的边界分段，不截断原文和网址。
      return String(value || '仓库未提供简介。').split(/\r?\n+/).flatMap(line => {
        const lines = [];
        let start = 0;
        for (const match of line.matchAll(/[。！？]|[.!?](?=\s)/g)) {
          const end = match.index + 1;
          if (end - start >= 58 && line.length - end > 24) {
            lines.push(line.slice(start, end));
            start = end;
          }
        }
        lines.push(line.slice(start));
        return lines;
      }).filter(Boolean);
    }

    function Story({ item, index, original, same, previous, weekly, note }) {
      const repo = String(item.repo || '');
      const split = repo.indexOf('/') + 1;
      const url = httpUrl(item.url);
      const description = (original ? item.description : item.descriptionZh) || item.description || item.descriptionZh;
      const delta = item.rankChange;
      return h('article', { className: 'po-story' },
        h('span', { className: 'po-rank' }, String(item.rank || index + 1).padStart(2, '0')),
        h('div', null,
          h('h3', { className: 'po-repo', style: { fontWeight: 400 } },
            h(url ? 'a' : 'span', url ? { href: url, target: '_blank', rel: 'noopener noreferrer' } : {},
              h('span', { className: 'po-owner' }, split ? repo.slice(0, split - 1) + ' / ' : ''),
              h('strong', null, repo.slice(split)))),
          h('div', { className: 'po-byline' },
            item.language && h('span', null, h('i', { className: 'po-dot', style: { color: same ? 'var(--orange)' : 'var(--blue)' } }), item.language),
            same && h('span', { className: 'po-badge same' }, '同栈'),
            previous && (item.isNew ? h('span', null, '新上榜') : delta ? h('span', { title: '对比 ' + previous }, (delta > 0 ? '↑' : '↓') + Math.abs(delta)) : null),
            item.stars != null && h('span', { className: 'po-tail', title: '累计星标' }, glyph('star', 14), nf(item.stars)),
            item.starsToday != null && h('span', { className: 'po-positive', title: weekly ? '本周新增' : '当天新增' }, '+' + nf(item.starsToday))),
          index === 0 && h('img', { className: 'po-art', src: COVER, width: 165, height: 125, alt: '' }),
          h('div', { className: 'po-trend-desc' }, paragraphs(description).map((p, i) => h('p', { key: i }, p))),
          note && h('div', { className: 'po-opinion' }, h('b', null, 'AI 观点'), note)));
    }

    function Edition({ period, date, history, onPick }) {
      const weekly = period === 'weekly';
      const archive = period === 'archive';
      const dates = React.useMemo(() => [...new Set([date, ...(history || []).map(entry => entry.date)])].filter(Boolean).sort().reverse(), [date, history]);
      const index = dates.indexOf(date);
      const year = date?.slice(0, 4);
      const years = archive && [...new Set(dates.map(d => d.slice(0, 4)))];
      return h('div', { className: 'po-calendar' },
        h('button', { 'aria-label': '上一期', disabled: !dates[index + 1], onClick: () => onPick(dates[index + 1]) }, glyph('left', 14)),
        archive && years.length ? h('label', null,
          h('select', { 'aria-label': '归档年份', value: year, onChange: e => onPick(dates.find(d => d.startsWith(e.target.value))) },
            years.map(y => h('option', { key: y, value: y }, y + ' 年')))) : null,
        h('label', null, !archive && glyph('calendar', 15),
          h('select', { 'aria-label': weekly ? '期数' : '日期', value: date, onChange: e => onPick(e.target.value) },
            dates.filter(d => !archive || d.startsWith(year)).map(d => h('option', { key: d, value: d },
              archive ? d.slice(5) : d.replace(/^(\d+)-W(\d+)$/, '$1 年第 $2 周'))))),
        h('button', { 'aria-label': '下一期', disabled: !dates[index - 1], onClick: () => onPick(dates[index - 1]) }, glyph('right', 14)));
    }

    function TrendingView({ sectionRef, issue, setIssue, result, report, recommendation, onTop }) {
      const [original, setOriginal] = useState(false);
      const { period, date } = issue;
      const data = result.data;
      const today = data?.today;
      const items = today?.items || [];
      const languages = new Set(report?.languages || []);
      const matches = item => languages.has(String(item.language || '').toLowerCase());
      const same = items.filter(matches).length;
      const translated = items.some(item => item.descriptionZh);
      const choose = (nextPeriod, key = '') => setIssue({ period: nextPeriod, date: key, serial: issue.serial + 1 });
      const mismatch = date && today && today.date !== date;
      const error = mismatch ? '没有找到所选期数，请重新选择。' : result.error;
      return h('section', { ref: sectionRef, className: 'po-news po-section', 'aria-label': 'GitHub 热门榜', tabIndex: -1 },
        h('div', { className: 'po-line' }, h('h2', null, '开源早报'), h('span', { className: 'po-imprint' }, 'GITHUB TRENDING'),
          h('div', { className: 'po-switch po-tail' }, Object.entries(PERIODS).map(([key, title]) =>
            h('button', { key, 'aria-pressed': key === period, onClick: () => choose(key) }, title)))),
        result.loading && loading('正在读取榜单…'),
        error && h('div', null, errorBox(error, () => choose(period, date)),
          date && h('button', { className: 'po-text', onClick: () => choose(period) }, '返回最新一期')),
        today && !error && h(React.Fragment, null,
          h('div', { className: 'po-line po-edition' },
            h(Edition, { period, date: today.date, history: data.history, onPick: key => choose(period, key) }),
            h('span', { className: 'po-tail' }, (data.archive ? '收录 ' + nf(data.archive.total) + ' 期 · ' : '') + nf(items.length) + ' 个项目' + (report ? ' · 同栈 ' + nf(same) : '')),
            translated && h('button', { className: 'po-text', onClick: () => setOriginal(!original) }, original ? '看中文' : '看原文')),
          (today.fallbackFrom || data.archive?.error) && h('div', { className: 'po-alert' }, today.fallbackFrom ? '本期改用 ' + today.source : data.archive.error),
          data.archive && h('label', { className: 'po-line po-sub' }, '跳转日期',
            h('input', { key: today.date, className: 'po-input', type: 'date', defaultValue: today.date,
              onBlur: e => { if (e.target.value && e.target.value !== today.date) choose(period, e.target.value); },
              onKeyDown: e => { if (e.key === 'Enter') e.currentTarget.blur(); } })),
          h('div', { className: 'po-trend' }, items.length ? items.map((item, index) => h(Story, {
            key: item.repo + ':' + index, item, index, original, previous: today.previousDate, weekly: period === 'weekly', same: matches(item),
            note: recommendation?.recommendations?.find(rec => rec.repo === item.repo)?.why,
          })) : h('div', { className: 'po-empty' }, '本期没有项目。')),
          h('div', { className: 'po-line po-end' },
            h('span', null, today.source || 'GitHub', ' · ', today.date, today.cached ? ' · 本地快照' : '', today.note ? ' · ' + today.note : ''),
            h('button', { className: 'po-text po-tail', onClick: onTop }, '回到顶部 ↑')),
          data.translation && h('p', { className: 'po-note' }, data.translation.available
            ? '可对照译文 ' + nf(items.filter(item => item.descriptionZh).length) + ' 条' + (data.translation.errors ? '，另有 ' + nf(data.translation.errors) + ' 条翻译失败，已保留原文。' : '')
            : '未启用翻译服务，当前显示仓库原文。')));
    }

    function Radar({ report, sectionRef, onOpen, onPick, onOverview, onRetry }) {
      const [risk, setRisk] = useState('all');
      const [sort, setSort] = useState('risk');
      const [service, setService] = useState('all');
      const [query, setQuery] = useState('');
      const [hideQuiet, setHideQuiet] = useState(true);
      const [allRows, setAllRows] = useState(false);
      const [comfy, setComfy] = useState(() => {
        try { return window.localStorage.getItem(DENSITY_KEY) === 'comfy'; } catch { return false; }
      });
      const data = report.data;
      const components = data?.components || [];
      const services = [...new Set(components.map(c => c.service).filter(Boolean))].sort();
      const counts = Object.fromEntries(RISK_ORDER.map(key => [key, 0]));
      for (const c of components) counts[c.risk in RISK ? c.risk : 'unknown']++;
      const needle = query.trim().toLowerCase();
      const rows = components.filter(c => (risk === 'all' || risk === c.risk) && (!hideQuiet || !['ok', 'types'].includes(c.risk)) &&
        (service === 'all' || c.service === service) && (!needle || (c.name + ' ' + c.service).toLowerCase().includes(needle)));
      const sorters = {
        risk: (a, b) => RISK_ORDER.indexOf(a.risk) - RISK_ORDER.indexOf(b.risk) || b.score - a.score || a.name.localeCompare(b.name),
        behind: (a, b) => behindWeight(b) - behindWeight(a) || b.score - a.score,
        lowfirst: (a, b) => a.score - b.score || a.name.localeCompare(b.name),
        name: (a, b) => a.name.localeCompare(b.name),
        service: (a, b) => String(a.service).localeCompare(String(b.service)) || b.score - a.score,
      };
      rows.sort(sorters[sort]);
      function filter(key) {
        setRisk(key === risk ? 'all' : key);
        if (['ok', 'types'].includes(key)) setHideQuiet(false);
        setAllRows(false);
      }
      const visible = allRows ? rows : rows.slice(0, 6);
      return h('section', { ref: sectionRef, className: 'po-section', tabIndex: -1, 'aria-label': '技术栈雷达' },
        h('div', { className: 'po-line' }, h('h2', null, '技术栈雷达'), data && h('span', { className: 'po-sub' }, nf(components.length) + ' 个组件'),
          data && h('button', { className: 'po-text po-tail', onClick: onOverview }, 'AI 解读')),
        report.loading ? loading('正在比对已解析版本和上游版本…') : report.error ? errorBox(report.error, onRetry) : !data
          ? h('div', { className: 'po-empty' }, h('p', null, '确认项目后查看风险和同栈推荐。'), h('button', { className: 'po-btn', onClick: onPick }, '选择项目'))
          : h(React.Fragment, null,
            data.errors?.length > 0 && errorBox(data.errors.join('、')),
            components.length > 0 && h('div', { className: 'po-meter', 'aria-hidden': true }, RISK_ORDER.filter(k => counts[k]).map(key =>
              h('span', { key, style: { flex: counts[key], background: RISK[key].color } }))),
            h('div', { className: 'po-legend' }, RISK_ORDER.filter(key => counts[key] || risk === key).map(key =>
              h('button', { key, 'aria-pressed': risk === key, onClick: () => filter(key) },
                h('i', { className: 'po-dot', style: { color: RISK[key].color } }), RISK[key].label, h('strong', null, nf(counts[key]))))),
            h('div', { className: 'po-controls' },
              h('label', { className: 'po-search' }, glyph('search', 15), h('input', { type: 'search', className: 'po-input', 'aria-label': '搜索组件或服务', placeholder: '搜索组件或服务', value: query, onChange: e => setQuery(e.target.value) })),
              h('select', { className: 'po-select', 'aria-label': '服务筛选', value: service, onChange: e => setService(e.target.value) },
                h('option', { value: 'all' }, '全部服务'), services.map(name => h('option', { key: name, value: name }, name))),
              h('select', { className: 'po-select', 'aria-label': '排序方式', value: sort, onChange: e => setSort(e.target.value) },
                Object.entries({ risk: '风险优先', behind: '落后幅度', lowfirst: '低风险优先', name: '组件名称', service: '所属服务' }).map(([key,title]) => h('option', { key, value: key }, title)))),
            h('div', { className: 'po-meta' },
              h('span', null, nf(rows.length) + ' / ' + nf(components.length) + ' 个组件'),
              (risk !== 'all' || service !== 'all' || needle) && h('button', { className: 'po-text', onClick: () => { setRisk('all'); setQuery(''); setService('all'); } }, '清除筛选'),
              h('label', { className: 'po-check po-tail' }, h('input', { type: 'checkbox', checked: hideQuiet, onChange: e => {
                setHideQuiet(e.target.checked); if (['ok', 'types'].includes(risk)) setRisk('all');
              } }), '隐藏已最新')),
            h('div', { className: 'po-risk-items' + (comfy ? ' po-comfy' : '') }, visible.length ? visible.map(c => {
              const type = RISK[c.risk] || RISK.unknown;
              return h('button', { key: c.id, className: 'po-row', onClick: () => onOpen(c), title: type.label + ' · ' + (c.gap?.label || c.latestError || c.name) },
                h('span', { className: 'po-pkg' }, h('i', { className: 'po-dot', style: { color: type.color }, role: 'img', 'aria-label': type.label }), h('strong', null, c.name)),
                h('span', { className: 'po-score', style: { color: `color-mix(in srgb,${type.color} 65%,var(--fg))` } }, c.risk === 'unknown' || c.risk === 'types' ? '—' : nf(c.score)),
                h('span', { className: 'po-meta-row' }, h('span', { className: 'po-svc' }, c.service, c.depType === 'dev' ? ' · 开发' : ''),
                  h('span', { className: 'po-version' }, c.installed || '未解析', c.latest !== c.installed || !c.installed ? h(React.Fragment, null, ' → ', h('strong', null, c.latest || '待核验')) : null)),
                comfy && h('span', { className: 'po-meta-row' }, type.label + ' · ' + (c.gap?.label || c.ecosystem)));
            }) : h('div', { className: 'po-empty' }, components.length ? '当前筛选下没有组件。' : '未扫描到组件。')),
            h('div', { className: 'po-line' }, rows.length > 6 && h('button', { className: 'po-text', onClick: () => setAllRows(!allRows) }, allRows ? '仅看前 6 项' : '显示全部 ' + nf(rows.length) + ' 项'),
              h('button', { className: 'po-text po-tail', onClick: () => {
                try { window.localStorage.setItem(DENSITY_KEY, comfy ? 'compact' : 'comfy'); } catch { /* 存储不可用时仍允许切换 */ }
                setComfy(!comfy);
              } }, comfy ? '紧凑视图' : '舒适视图')),
            h('p', { className: 'po-sub' }, '风险分反映版本差距，仅供安排升级顺序。', data.summary?.averageScore != null && components.length > 0 ? '平均 ' + data.summary.averageScore + ' 分。' : '')));
    }

    function UpdateDialog({ items, project, onClose, onApplied }) {
      const [phase, setPhase] = useState('detail');
      const [check, setCheck] = useState(null);
      const [failure, setFailure] = useState('');
      const single = items.length === 1 ? items[0] : null;
      const touchesProject = items.some(item => item.source === 'deps' || item.scope === 'project');
      const ids = items.map(item => item.id);
      const busy = phase === 'checking' || phase === 'applying';
      const link = httpUrl(single?.notes?.url) || httpUrl(single?.repoUrl);
      const checks = Array.isArray(check?.checks) ? check.checks : [];
      const canApply = phase === 'review' && check?.ok === true && !check.error && typeof check.token === 'string' && check.token.trim() &&
        checks.length > 0 && checks.every(step => step?.ok === true);

      async function preflight() {
        setPhase('checking'); setCheck(null); setFailure('');
        try {
          const result = await postJson(PREFLIGHT, {
            ids, projectPath: project?.path || null,
            targets: items.map(({ id, current, latest, currentHash, latestHash }) => ({ id, current, latest, currentHash, latestHash })),
          });
          setCheck(result); setPhase('review');
        } catch (error) {
          setFailure(formatError(error)); setPhase('review');
        }
      }
      async function confirm() {
        if (!canApply) return;
        setPhase('applying'); setFailure('');
        try {
          const result = await postJson(APPLY, { ids, token: check.token, confirm: true });
          if (!Array.isArray(result.results) || result.results.length !== ids.length || !ids.every(id => result.results.some(row => row?.id === id))) {
            throw new Error(result.error || '没有收到完整的更新记录。');
          }
          onApplied(result);
        } catch (error) {
          // 确认已发出，断线时服务端可能已经写入。读回清单，不沿用旧凭据重试。
          onApplied({ results: [], unknown: formatError(error) });
        }
      }
      return h(Overlay, { label: '更新详情', onClose: busy ? null : onClose },
        h('div', { className: 'po-over' },
          h('div', { className: 'head' },
            h('h3', null, single?.name || '全部更新 · ' + nf(items.length) + ' 项'),
            h('button', { className: 'po-btn close', disabled: busy, onClick: onClose }, '关闭')),
          phase === 'detail' && single && h('div', { className: 'po-sec' },
            h('div', { className: 'po-meta' }, SOURCE[single.source], single.service, single.scope === 'project' ? '项目级' : single.scope === 'user' ? '用户级' : null,
              h('span', { className: 'po-tag' }, single.current + ' → ' + single.latest),
              single.important && h('span', { className: 'po-badge po-flag' }, '重要'), single.publishedAt ? fmtTime(single.publishedAt) + ' 发布' : '发布时间未知'),
            h('h4', null, '变更说明'), h('p', { className: 'po-release-copy' }, single.notes?.body || single.summary || '上游没有提供可用的变更说明。'),
            link && h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, '查看上游原文 ↗')),
          phase === 'detail' && !single && h('div', { className: 'po-sec' },
            h('p', { className: 'po-sub' }, '包含所有来源，不受当前筛选影响。'),
            items.map(item => h('div', { key: item.id, className: 'po-kv' }, h('strong', null, item.name, item.service && ' · ' + item.service), h('span', { className: 'po-version' }, item.current + ' → ' + item.latest)))),
          phase === 'detail' && h('div', { className: 'po-note' },
            project && h('p', null, '当前项目：', project.path),
            touchesProject && h('p', null, project?.kind === 'remote' ? '远程项目只读，不执行仓库脚本。' : '本地项目校验可能执行 ./aiman verify --fast 或包管理器检查，并生成缓存或校验记录。'),
            h('p', null, '校验不会升级软件，校验通过后还需要确认。')),
          busy && loading(phase === 'checking' ? '正在核对版本与本地状态，等待桌面校验…' : '正在应用已确认的更新…'),
          phase === 'review' && h('div', { className: 'po-sec', 'aria-live': 'polite' },
            h('h4', null, canApply ? '校验通过' : '校验未通过，未执行更新'),
            checks.filter(Boolean).map((step, i) => h('div', { className: 'po-check-result', key: i },
              h('strong', null, step.ok ? '通过 · ' : '未通过 · ', step.label), h('p', null, step.message))),
            (failure || check?.error) && errorBox(failure || check.error),
            canApply && h('div', { className: 'po-alert' }, '确认后将修改所选的 ', nf(items.length), ' 项。涉及插件或 Skill 的改动会影响其他会话。')),
          !busy && h('div', { className: 'foot' },
            h('button', { className: 'po-btn', onClick: onClose }, '取消'),
            canApply ? h('button', { className: 'po-btn primary', onClick: confirm }, '确认更新 ' + nf(items.length) + ' 项')
              : h('button', { className: 'po-btn primary', onClick: preflight }, phase === 'review' ? '重新校验' : '开始校验'))));
    }

    function UpdatesPanel({ sectionRef, state, onRetry, onReview, log }) {
      const [filter, setFilter] = useState('all');
      const items = state.data?.items || [];
      const counts = state.data?.counts;
      const visible = items.filter(item => filter === 'all' || item.source === filter);
      return h('section', { className: 'po-section po-upd', ref: sectionRef, tabIndex: -1, 'aria-label': '更新中心' },
        h('div', { className: 'po-line' }, h('h2', null, '更新中心'),
          counts?.important > 0 && h('span', { className: 'po-sub' }, nf(counts.important) + ' 项重要'),
          items.length > 0 && h('button', { className: 'po-text po-tail', onClick: () => onReview(items) }, '校验全部 ' + nf(items.length) + ' 项')),
        log && h('div', { className: 'po-upd-log', role: 'status' }, h('strong', null, '更新结果'),
          log.unknown && errorBox('更新结果未确认。请核对重新读取的版本清单。' + log.unknown),
          log.results.map(row => h('div', { className: 'po-check-result', key: row.id },
            h('strong', null, row.ok ? '完成 · ' : row.skipped ? '跳过 · ' : '失败 · ', row.command || row.id), h('pre', null, row.output)))),
        state.loading ? loading('正在检查依赖、插件与 Skill…') : state.error ? errorBox(state.error, onRetry) : h(React.Fragment, null,
          h('div', { className: 'po-chips' }, Object.entries(SOURCE).map(([key, title]) => h('button', { key, className: 'po-chip' + (filter === key ? ' active' : ''),
            'aria-pressed': filter === key, onClick: () => setFilter(key) }, title, nf(counts?.[key === 'all' ? 'total' : key])))),
          visible.length ? visible.map(item => h('button', { className: 'po-row', key: item.id, onClick: () => onReview([item]) },
            h('span', { className: 'po-pkg' }, h('strong', null, item.name), item.important && h('span', { className: 'po-badge po-flag' }, '重要')),
            h('span', { className: 'po-sub', title: item.publishedAt || undefined }, item.publishedAt ? fmtTime(item.publishedAt).slice(0, 5) : '日期未知'),
            h('span', { className: 'po-version' }, item.current, ' → ', h('strong', null, item.latest)),
            h('span', { className: 'po-meta-row' }, SOURCE[item.source], item.service && ' · ' + item.service, ' · ', item.notes?.summary || item.summary || '暂无变更说明')))
            : h('div', { className: 'po-empty' }, '没有待更新的条目。'),
          h('p', { className: 'po-note' }, '插件对比已安装的注册表版本，Skill 仅比较来源文件，内容不同未必代表新版。')));
    }

    // ── 技术雷达 · AI／技术趋势视图（独立数据域，接口 /project-ops/trends*） ──

    const TREND_KINDS = [['all', '全部'], ['model', '模型'], ['paper', '论文'], ['repo', '开源项目'], ['discussion', '讨论']];
    const TREND_KIND_LABEL = { model: '模型', paper: '论文', repo: '开源项目', discussion: '讨论' };
    function trendAgo(value) {
      const t = Date.parse(value || '');
      if (!Number.isFinite(t)) return '';
      const minutes = Math.round((Date.now() - t) / 60000);
      if (minutes < 1) return '刚刚';
      if (minutes < 60) return minutes + ' 分钟前';
      const hours = Math.round(minutes / 60);
      if (hours < 24) return hours + ' 小时前';
      const days = Math.round(hours / 24);
      if (days <= 14) return days + ' 天前';
      const d = new Date(t);
      return (d.getMonth() + 1) + '月' + d.getDate() + '日';
    }
    function trendClock(value) {
      const t = Date.parse(value || '');
      if (!Number.isFinite(t)) return '';
      return new Date(t).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
    function trendSourceStatus(source) {
      if (!source) return null;
      return h('span', { key: source.id, className: source.status === 'ok' ? 'ok' : 'bad' },
        source.name, ' ', source.status === 'ok' ? (source.count ? nf(source.count) + ' 条' : '已刷新') : '不可用' + (source.error ? '（' + source.error + '）' : ''));
    }

    function TrendsView({ sectionRef, result, onRefresh, onTop }) {
      const [filter, setFilter] = useState('forYou');
      const [kind, setKind] = useState('all');
      const [override, setOverride] = useState(null);
      const [showPrefs, setShowPrefs] = useState(false);
      const [draft, setDraft] = useState({ disabled: [], extra: '' });
      const [pending, setPending] = useState('');
      const [notice, setNotice] = useState('');
      const [localError, setLocalError] = useState('');
      const data = result?.data;
      const dataKey = data ? [data.observedAt, data.cached ? 'cached' : 'fresh', data.items?.length || 0].join(':') : '';
      const feed = override && override.key === dataKey ? override.data : data;
      const prefs = feed?.prefs ?? { disabledTopics: [], extraKeywords: [] };
      const items = Array.isArray(feed?.items) ? feed.items : [];
      const forYou = new Set(Array.isArray(feed?.forYou) ? feed.forYou : []);
      const project = feed?.project;

      function openPrefs() {
        setDraft({ disabled: [...(prefs.disabledTopics ?? [])], extra: (prefs.extraKeywords ?? []).join(', ') });
        setLocalError(''); setNotice('');
        setShowPrefs(true);
      }
      async function send(url, body) {
        const response = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload || !Array.isArray(payload.items)) throw new Error(payload?.error || ('接口未返回有效结果（HTTP ' + response.status + '）'));
        setOverride({ key: dataKey, data: payload });
        return payload;
      }
      async function feedback(item, action) {
        if (pending) return;
        setPending(item.id); setLocalError(''); setNotice('');
        try {
          await send(TRENDS_FEEDBACK, { id: item.id, action });
          setNotice(action === 'save' ? '已收藏，可在「收藏」里随时回看。' : action === 'unsave' ? '已取消收藏。' : action === 'hide' ? '已隐藏，不再出现在推荐里。' : '已恢复显示。');
        } catch (error) { setLocalError('操作失败：' + error.message); }
        finally { setPending(''); }
      }
      async function savePreferences() {
        if (pending) return;
        setPending('prefs'); setLocalError(''); setNotice('');
        try {
          const extraKeywords = draft.extra.split(/[,，;；\n]/).map(value => value.trim()).filter(Boolean).slice(0, 20);
          await send(TRENDS_PREFS, { disabledTopics: draft.disabled, extraKeywords });
          setShowPrefs(false);
          setNotice('关注偏好已保存，已按新的主题重新排序。');
        } catch (error) { setLocalError('保存失败：' + error.message); }
        finally { setPending(''); }
      }
      function toggleTopic(id) {
        setDraft(current => ({ ...current, disabled: current.disabled.includes(id) ? current.disabled.filter(value => value !== id) : [...current.disabled, id] }));
      }
      const shown = items.filter(item => (kind === 'all' || item.kind === kind) && (filter === 'all' || (filter === 'forYou' ? forYou.has(item.id) : item.saved)));
      if (filter === 'forYou') shown.sort((a, b) => (b.relevance?.score ?? 0) - (a.relevance?.score ?? 0));
      else if (filter === 'saved') shown.sort((a, b) => String(b.savedAt ?? '').localeCompare(String(a.savedAt ?? '')) || (b.relevance?.score ?? 0) - (a.relevance?.score ?? 0));
      else shown.sort((a, b) => (Number(Boolean(b.relevance?.matched)) - Number(Boolean(a.relevance?.matched))) || (b.relevance?.score ?? 0) - (a.relevance?.score ?? 0));
      const matchedCount = items.filter(item => item.relevance?.matched).length;
      const savedCount = items.filter(item => item.saved).length;
      const failedSources = Array.isArray(feed?.sources) ? feed.sources.filter(source => source.status !== 'ok') : [];
      const enabledTopics = (feed?.topicCatalog ?? []).filter(topic => !(prefs.disabledTopics ?? []).includes(topic.id));

      return h('section', { ref: sectionRef, className: 'po-trends po-section', 'aria-label': 'AI 趋势', tabIndex: -1 },
        h('div', { className: 'po-line' }, h('h2', null, 'AI 趋势'), h('span', { className: 'po-imprint' }, 'TECH & AI RADAR')),
        h('p', { className: 'po-trends-intro' },
          '公开来源的技术与 AI 趋势：Hacker News 热议、Hugging Face 趋势模型与每日论文、V2EX、GitHub 热门。按你的关注主题',
          project?.name ? '和项目「' + project.name + '」的本地技术栈' : '', '打分；数据与福利分开保存。'),
        result?.error && !feed && errorBox(result.error, onRefresh),
        result?.loading && !feed && loading('正在采集并整理技术趋势…'),
        feed && h(React.Fragment, null,
          h('div', { className: 'po-line po-trends-bar' },
            h('div', { className: 'po-switch', role: 'group', 'aria-label': '趋势筛选' },
              [['forYou', '为你推荐 ' + nf(feed.forYou?.length ?? 0)], ['all', '全部 ' + nf(items.length)], ['saved', '收藏 ' + nf(savedCount)]].map(([key, label]) =>
                h('button', { key, 'aria-pressed': filter === key, onClick: () => setFilter(key) }, label))),
            h('div', { className: 'po-line po-tail' },
              h('button', { className: 'po-btn', 'aria-expanded': showPrefs, onClick: () => (showPrefs ? setShowPrefs(false) : openPrefs()) }, '关注设置'),
              h('button', { className: 'po-btn', disabled: !!result?.loading, onClick: onRefresh }, result?.loading ? '采集中…' : '刷新趋势'))),
          h('div', { className: 'po-line po-trends-kinds' },
            TREND_KINDS.map(([key, label]) => h('button', { key, className: 'po-chip' + (kind === key ? ' active' : ''), 'aria-pressed': kind === key, onClick: () => setKind(key) }, label))),
          h('div', { className: 'po-line po-trends-src' },
            h('span', null, '更新于 ' + (trendClock(feed.observedAt) || '—'), feed.cached ? ' · 30 分钟缓存' : ' · 刚采集'),
            (feed.sources ?? []).map(trendSourceStatus)),
          feed.stale && h('div', { className: 'po-alert', role: 'status' }, '趋势来源这次没有全部返回，正在显示上一份缓存。', feed.refreshError ? '（' + feed.refreshError + '）' : ''),
          failedSources.length > 0 && !feed.stale && h('div', { className: 'po-alert', role: 'status' }, '部分来源暂不可用：' + failedSources.map(source => source.name).join('、') + '；其余来源照常展示。'),
          h('div', { className: 'po-line po-trends-src' },
            h('span', null, '相关度在本地计算：命中 ' + nf(matchedCount) + ' / ' + nf(items.length) + ' 条'),
            h('span', null, '主题：', enabledTopics.length ? enabledTopics.map(topic => topic.label).join('、') : '已全部关闭'),
            project?.name && h('span', null, '项目：' + project.name),
            Array.isArray(feed.stackTokens) && feed.stackTokens.length > 0 && h('span', null, '栈关键词：' + feed.stackTokens.slice(0, 8).join('、'))),
          showPrefs && h('div', { className: 'po-prefs', role: 'group', 'aria-label': '关注设置' },
            h('strong', null, '关注主题'),
            h('div', { className: 'po-prefs-list' },
              (feed.topicCatalog ?? []).map(topic => h('label', { key: topic.id },
                h('input', { type: 'checkbox', checked: !draft.disabled.includes(topic.id), onChange: () => toggleTopic(topic.id) }),
                h('span', null, topic.label, h('small', null, topic.keywords.slice(0, 6).join(' · ')))))),
            h('strong', null, '额外关键词（逗号分隔，最多 20 个）'),
            h('div', { className: 'po-prefs-row' },
              h('input', { className: 'po-input', type: 'text', value: draft.extra, placeholder: '例如 embibot, tauri, 数控', 'aria-label': '额外关键词',
                onChange: event => setDraft(current => ({ ...current, extra: event.target.value })) }),
              h('button', { className: 'po-btn primary', disabled: pending === 'prefs', onClick: () => void savePreferences() }, pending === 'prefs' ? '保存中…' : '保存偏好'),
              h('button', { className: 'po-btn', onClick: () => setShowPrefs(false) }, '取消')),
            h('p', { className: 'po-note' }, '主题关闭后，不再按该主题推荐；已收藏的条目会保留在「收藏」里。热度和时间对所有条目都生效。')),
          notice && h('p', { className: 'po-note', role: 'status' }, notice),
          localError && h('div', { className: 'po-alert', role: 'alert' }, localError),
          shown.length === 0
            ? h('div', { className: 'po-trend-empty' },
              filter === 'saved' ? '还没有收藏的条目；点任意条目的「收藏」，它就会留在这里，即使之后关闭主题也还在。'
                : filter === 'forYou' ? '当前没有命中的条目。可以在「关注设置」里打开主题或添加关键词，也可以切到「全部」看看所有来源。'
                  : '没有符合筛选的条目，换个分类试试。')
            : shown.map(item => {
              const relevance = item.relevance ?? {};
              const reasons = Array.isArray(relevance.reasons) ? relevance.reasons.slice(0, 3) : [];
              const url = httpUrl(item.url);
              return h('article', { key: item.id, className: 'po-trend-item' },
                h('div', { className: 'po-trend-meta' },
                  h('span', { className: 'po-trend-src' }, item.sourceName || item.source),
                  h('span', null, TREND_KIND_LABEL[item.kind] || item.kind),
                  relevance.matched && h('span', { className: 'po-trend-score', title: '相关度满分 100，由主题、项目技术栈、热度与时效组成' }, '相关度 ', nf(relevance.score)),
                  !relevance.matched && h('span', null, '未命中主题'),
                  h('span', { className: 'po-trend-time' }, trendAgo(item.publishedAt))),
                h('h3', { className: 'po-trend-title' },
                  url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, item.title) : item.title),
                item.summary && h('p', { className: 'po-trend-sum' }, item.summary),
                reasons.length > 0 && h('ul', { className: 'po-trend-why' }, reasons.map(reason => h('li', { key: reason }, reason))),
                h('div', { className: 'po-trend-foot' },
                  h('span', null, item.heatLabel || ''),
                  Array.isArray(item.tags) && item.tags.length > 0 && h('span', null, item.tags.slice(0, 3).join(' · ')),
                  h('div', { className: 'po-trend-actions' },
                    h('button', { 'aria-pressed': !!item.saved, disabled: pending === item.id, onClick: () => void feedback(item, item.saved ? 'unsave' : 'save') }, item.saved ? '★ 已收藏' : '☆ 收藏'),
                    h('button', { disabled: pending === item.id, onClick: () => void feedback(item, 'hide') }, '不感兴趣'))));
            }),
          h('div', { className: 'po-line po-end' },
            h('span', null, '来源：' + (feed.sources ?? []).map(source => source.name).join(' · ')),
            h('button', { className: 'po-text po-tail', onClick: onTop }, '回到顶部 ↑'))
        ));
    }

    function Panel({ refreshSignal = 0 } = {}) {
      const [revision, bump] = React.useReducer(n => n + 1, 0);
      const [projectKey, refreshProject] = React.useReducer(n => n + 1, 0);
      const [issue, setIssue] = useState({ period: 'daily', date: '', serial: 0 });
      const [modal, setModal] = useState(null);
      const [recommendation, setRecommendation] = useState(null);
      const [log, setLog] = useState(null);
      const [active, setActive] = useState('trends');
      const [trendsSerial, setTrendsSerial] = useState(0);
      const [trendsQuery, setTrendsQuery] = useState('');
      const scroll = React.useRef(null);
      const sections = { trends: React.useRef(null), news: React.useRef(null), radar: React.useRef(null), updates: React.useRef(null) };
      const selection = useRead(PROJECT, projectKey);
      const project = selection.data?.project;
      const identity = [project?.path, project?.confirmedAt].join(':');
      const scan = useRead(project ? REPORT + (revision ? '?refresh=1' : '') : null, revision, identity);
      const updates = useRead(selection.data ? UPDATES + (revision ? '?refresh=1' : '') : null, revision, identity);
      const issueQuery = new URLSearchParams({ period: issue.period });
      if (issue.date) issueQuery.set('date', issue.date);
      if (issue.force) issueQuery.set('force', '1');
      const result = useRead(TRENDING + '?' + issueQuery, issue.serial);
      const trends = useRead(TRENDS + trendsQuery, trendsSerial);
      const lastRefreshSignal = React.useRef(refreshSignal);
      useEffect(() => {
        if (refreshSignal && refreshSignal !== lastRefreshSignal.current) {
          lastRefreshSignal.current = refreshSignal;
          setTrendsQuery('');
          setTrendsSerial(n => n + 1);
        }
      }, [refreshSignal]);
      function refreshTrendsView(force = false) {
        setTrendsQuery(force ? '?force=1' : '');
        setTrendsSerial(n => n + 1);
      }
      const today = result.data?.today;
      const adviceKey = [identity, issue.period, today?.date, today?.fetchedAt, revision].join(':');
      const busy = selection.loading || scan.loading || updates.loading || result.loading;
      const ready = project && today?.items?.length && (!issue.date || today.date === issue.date) && scan.data?.aiAvailable !== false;
      const close = () => setModal(null);
      const pick = () => setModal({ type: 'project' });
      function selected() {
        setLog(null); close(); refreshProject();
      }
      function refresh() {
        setLog(null); bump(); refreshProject();
        setIssue(prev => ({ ...prev, serial: prev.serial + 1, force: true }));
        refreshTrendsView(true);
      }
      function go(id) {
        const el = sections[id].current;
        if (!el) return;
        setActive(id);
        const area = scroll.current;
        const head = area.querySelector('.po-head');
        const y = area.scrollTop + el.getBoundingClientRect().top - area.getBoundingClientRect().top - (head ? head.offsetHeight : 0);
        area.scrollTop = id === 'trends' ? 0 : Math.max(0, y);
        el.focus({ preventScroll: true });
      }
      const stale = (scan.data?.project && scan.data.project.path !== project?.path) ||
        (updates.data && Object.hasOwn(updates.data, 'projectPath') && updates.data.projectPath !== (project?.path || null));
      const updateCount = !stale && updates.data?.counts?.total;
      return h('div', { className: 'po-root' },
        h('style', null, CSS),
        h('main', { className: 'po-main', ref: scroll, 'aria-label': '技术罗盘', inert: modal ? true : undefined },
          h('div', { className: 'po-wrap' },
            h('header', { className: 'po-head' },
              h('div', { className: 'po-line' },
                h('button', { className: 'po-brand', 'aria-label': project ? '切换项目，当前为 ' + project.name : '选择项目', 'aria-haspopup': 'dialog', title: project?.path || '选择项目', disabled: selection.loading, onClick: pick },
                  glyph('folder', 18), h('span', null, project?.name || (selection.loading ? '读取项目…' : '选择项目')), glyph('down', 14)),
                scan.data?.checkedAt && h('span', { className: 'po-sub', title: fmtTime(scan.data.checkedAt) }, fmtTime(scan.data.checkedAt).slice(-5), ' 检查')),
              h('nav', { className: 'po-nav', 'aria-label': '本页导航' },
                Object.entries({ trends: '趋势', news: '热门榜', radar: '技术栈', updates: '更新中心' }).map(([id,title]) => h('button', { key: id, 'aria-current': active === id ? 'location' : undefined, onClick: () => go(id) }, title,
                  id === 'updates' && Number.isFinite(updateCount) && h('span', { className: 'po-count' }, nf(updateCount))))),
              h('div', { className: 'po-actions' },
                h('button', { className: 'po-btn po-refresh', 'aria-label': '刷新榜单和项目', disabled: busy, onClick: refresh }, glyph('reload'), h('span', null, busy ? '读取中' : '刷新')),
                h('button', { className: 'po-btn primary', disabled: !ready || stale, title: !project ? '先选择项目' : scan.data?.aiAvailable === false ? '请在 DSH 配置可用的模型' : '结合项目 README 和所选榜单推荐', onClick: () => setModal({ type: 'recommend' }) }, glyph('idea'), 'AI 推荐'))),
            h('div', { className: 'po-dash' },
              h('div', { className: 'po-left' },
                h(TrendsView, { sectionRef: sections.trends, result: trends, onRefresh: () => refreshTrendsView(true), onTop: () => go('trends') }),
                h(TrendingView, { result, sectionRef: sections.news, issue, setIssue, report: !stale && scan.data, onTop: () => go('news'),
                  recommendation: recommendation?.key === adviceKey ? recommendation.data : null })),
              h('aside', { className: 'po-work' },
                selection.error || stale ? errorBox(selection.error || '项目已切换，请重新读取。', refreshProject) : h(React.Fragment, null,
                  h(Radar, { key: 'radar-' + identity, sectionRef: sections.radar, report: selection.loading ? selection : scan, onRetry: refreshProjectAndScan, onPick: pick,
                    onOpen: component => setModal({ type: 'detail', component }), onOverview: () => setModal({ type: 'overview' }) }),
                  h(UpdatesPanel, { key: 'updates-' + identity, sectionRef: sections.updates, state: selection.loading ? selection : updates, log,
                    onRetry: bump, onReview: items => setModal({ type: 'update', items }) }))))),
        ),
        modal?.type === 'project' && h(Picker, { suggestions: selection.data?.suggestions || [], canCancel: !!project, onCancel: close, onDone: selected }),
        modal?.type === 'detail' && h(Detail, { component: modal.component, aiAvailable: scan.data?.aiAvailable, onClose: close }),
        modal?.type === 'overview' && h(OverviewModal, { onClose: close, projectPath: project.path }),
        modal?.type === 'recommend' && h(RecommendModal, { period: issue.period, date: today.date, projectPath: project.path, onClose: close,
          onResult: data => setRecommendation({ key: adviceKey, data }) }),
        modal?.type === 'update' && h(UpdateDialog, { project, items: modal.items, onClose: close, onApplied: data => { setLog(data); close(); bump(); } }));
      function refreshProjectAndScan() { refreshProject(); bump(); }
    }

    function Icon(props) {
      const size = (props && props.size) || 20;
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('circle', { cx: 12, cy: 12, r: 8.4, stroke: 'currentColor', strokeWidth: 1.5, opacity: .9 }),
        h('circle', { cx: 12, cy: 12, r: 4.4, stroke: 'currentColor', strokeWidth: 1.3, opacity: .55 }),
        h('circle', { cx: 12, cy: 12, r: 1.5, fill: 'currentColor' }),
        h('path', { d: 'M12 12l5.4-6.4', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
        h('circle', { cx: 18.6, cy: 4.2, r: 1.9, fill: 'currentColor' }),
      );
    }

      return { Panel, Icon, TRENDS, TRENDING, trendAgo };
    })();

    // ── 统一入口外壳：合并 / 福利 / 技术雷达；共享调度状态与备份入口 ──

    const SHELL_MODE_KEY = 'caileme.shell.mode';
    const SHELL_COPY = {
      zh: {
        brand: '采了么', tagline: '福利 · 技术雷达', modesLabel: '视图切换',
        modes: [['all', '合并'], ['welfare', '福利'], ['radar', '技术雷达']],
        mergedTitle: '今天的福利与 AI 趋势', mergedIntro: '同一个入口，两个独立数据域：福利额度与台账照旧，技术雷达看开源早报、项目技术栈与 AI 趋势；定时刷新和备份共用一套。',
        statDaily: '今日可领额度', statClaimable: '可领取优惠', statRelevant: '相关技术趋势', statHot: '今日热门项目',
        welfareCol: '采了么 · 今日福利', welfareMore: '进入福利页 →', welfareTop: '按性价比挑出的今日可领项',
        techCol: '技术雷达 · 为你推荐', techMore: '进入技术雷达 →', hotTitle: '今日 GitHub 热门',
        monitoringOn: '监测中', monitoringOff: '监测已暂停', expiringSoon: '即将到期', recordsCredited: '已到账',
        loading: '正在读取…', retry: '重试',
        sharedTitle: '共享底座', scheduleTitle: '定时调度', scheduleText: '福利监测的扫描计时与技术雷达的小时级刷新共用同一个调度器，暂停技术雷达刷新不会影响福利监测。',
        backupTitle: '备份与迁移', backupText: '福利台账、领取打卡、邀请码，加上技术雷达的项目选择、适配器、关注主题与收藏，都在这一个 JSON 里；导入只合并不删除。',
        exportBackup: '导出备份', importBackup: '导入备份', exported: '备份已导出。', imported: '备份已导入并合并。', importFailed: '导入失败：', invalidJson: '不是有效的 JSON',
        scheduleFail: '上次刷新失败', pause: '暂停', resume: '恢复', runNow: '立即刷新', running: '刷新中…',
        radarOff: '技术雷达刷新已暂停', radarOn: '技术雷达自动刷新',
        noScan: '还没有福利扫描结果。打开福利页会自动拉取公开优惠。', offerEmpty: '当前没有可领取的优惠。', noTrends: '暂时没有趋势条目。',
        openWelfare: '打开福利页', openRadar: '打开技术雷达', project: '项目', noProject: '未确认项目：仍按关注主题打分', errorLoad: '读取失败'
      },
      en: {
        brand: 'CaiLeMe', tagline: 'Deals · Tech Radar', modesLabel: 'Switch view',
        modes: [['all', 'Merged'], ['welfare', 'Deals'], ['radar', 'Tech Radar']],
        mergedTitle: 'Deals and AI trends, together', mergedIntro: 'One entry, two independent data domains: welfare credits and your ledger as before, plus open-source digest, project stack and AI trends. Scheduling and backup are shared.',
        statDaily: 'Claimable today', statClaimable: 'Open offers', statRelevant: 'Relevant trends', statHot: 'Hot repos today',
        welfareCol: 'CaiLeMe · Today’s deals', welfareMore: 'Open deals →', welfareTop: 'Top claimable offers by value',
        techCol: 'Tech Radar · For you', techMore: 'Open Tech Radar →', hotTitle: 'GitHub trending today',
        monitoringOn: 'Monitoring on', monitoringOff: 'Monitoring paused', expiringSoon: 'Expiring soon', recordsCredited: 'Credited',
        loading: 'Loading…', retry: 'Retry',
        sharedTitle: 'Shared foundation', scheduleTitle: 'Scheduler', scheduleText: 'Welfare monitoring and the hourly Tech Radar refresh share one scheduler; pausing the radar does not pause welfare monitoring.',
        backupTitle: 'Backup & migration', backupText: 'Welfare ledger, claim marks and invite codes, plus Tech Radar project, adapters, topics and saved items live in one JSON. Import merges without deleting.',
        exportBackup: 'Export backup', importBackup: 'Import backup', exported: 'Backup exported.', imported: 'Backup imported and merged.', importFailed: 'Import failed: ', invalidJson: 'not valid JSON',
        scheduleFail: 'Last refresh failed', pause: 'Pause', resume: 'Resume', runNow: 'Refresh now', running: 'Refreshing…',
        radarOff: 'Radar auto-refresh paused', radarOn: 'Radar auto-refresh on',
        noScan: 'No welfare scan yet. Open Deals to fetch public offers.', offerEmpty: 'No open offers right now.', noTrends: 'No trend items yet.',
        openWelfare: 'Open Deals', openRadar: 'Open Tech Radar', project: 'Project', noProject: 'No project confirmed: ranked by topics only', errorLoad: 'Load failed'
      }
    };

    function safeHttpUrl(value) {
      try {
        const url = new URL(value);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
      } catch { return null; }
    }

    function mergedWelfareSummary(state) {
      const scan = state?.lastScan;
      const day = today();
      const claims = Array.isArray(state?.claims) ? state.claims : [];
      const records = Array.isArray(state?.records) ? state.records : [];
      const credited = records.filter(record => record.status === 'credited');
      const soon = new Date(Date.now() + 8 * 3600_000 + 7 * 86400000).toISOString().slice(0, 10);
      const expiring = credited.filter(record => record.expiresOn && record.expiresOn >= day && record.expiresOn <= soon).length;
      if (!scan) return { items: [], dailyLeft: 0, claimable: 0, worthy: 0, records: credited.length, expiring, monitoring: !!state?.monitoring };
      const customChannels = Array.isArray(state.customChannels) ? state.customChannels : [];
      const customOffers = customChannels.map(channel => ({ id: channel.id, kind: 'custom', claimUrl: channel.url,
        evidenceUrls: [channel.url], observedAt: channel.createdAt, verificationStatus: 'unverified', eligibilityStatus: 'unknown',
        catalog: { vendor: channel.vendor, description: channel.note || channel.url, cycle: channel.cycle, category: channel.category } }));
      const all = [...scan.opportunities.filter(item => item.id !== offerId), ...customOffers];
      const claimable = item => !!claimOf(item) && !(item.catalog?.endsOn && item.catalog.endsOn < day);
      const open = all.filter(claimable);
      const dailyLeft = all.filter(item => cycleOf(item) === 'day' && claimOf(item) && !claims.some(claim => claim.id === item.id && claim.date === day)).length;
      const top = open.slice().sort((a, b) => worthOf(b) - worthOf(a) || String(a.catalog?.vendor ?? a.id).localeCompare(String(b.catalog?.vendor ?? b.id), 'zh')).slice(0, 3);
      return { items: top, dailyLeft, claimable: open.length, worthy: open.filter(item => worthOf(item) >= 20).length, records: credited.length, expiring, monitoring: !!state?.monitoring };
    }

    function SchedulerControl({ copy, onRefreshed }) {
      const [snapshot, setSnapshot] = useState(null);
      const [pending, setPending] = useState('');
      const [error, setError] = useState('');
      const load = useCallback(async () => {
        try {
          const res = await fetch('/api/caileme/scheduler', { credentials: 'same-origin', cache: 'no-store' });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data || !Array.isArray(data.jobs)) throw new Error(data?.error || ('HTTP ' + res.status));
          setSnapshot(data);
        } catch (failure) { setError(copy.errorLoad + '：' + (failure?.message || failure)); }
      }, [copy]);
      useEffect(() => {
        void load();
        const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 30000);
        return () => window.clearInterval(timer);
      }, [load]);
      const job = snapshot?.jobs?.find(entry => entry.id === 'radar-refresh');
      if (!job) return error ? h('span', { className: 'cu-sched-error', role: 'status' }, error) : null;
      async function act(action) {
        if (pending) return;
        setPending(action); setError('');
        try {
          const res = await fetch('/api/caileme/scheduler', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action, id: job.id }) });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data || !Array.isArray(data.jobs)) throw new Error(data?.error || ('HTTP ' + res.status));
          setSnapshot(data);
          if (action === 'run') {
            if (data.ok) onRefreshed?.();
            else {
              const updated = data.jobs.find(entry => entry.id === job.id);
              setError(copy.scheduleFail + (updated?.lastError ? '：' + updated.lastError : ''));
            }
          }
        } catch (failure) { setError(copy.errorLoad + '：' + (failure?.message || failure)); }
        finally { setPending(''); }
      }
      const nextText = job.nextAt ? new Date(job.nextAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '';
      return h('div', { className: 'cu-sched', 'data-paused': !job.enabled || undefined },
        h('span', { className: 'cu-sched-dot', 'aria-hidden': true }),
        h('span', { className: 'cu-sched-text', title: job.lastError || '' },
          job.enabled ? copy.radarOn : copy.radarOff,
          job.enabled && nextText ? ' · ' + nextText : '',
          job.running ? ' · ' + copy.running : ''),
        h('button', { type: 'button', disabled: !!pending || job.running, onClick: () => void act('run') }, pending === 'run' ? copy.running : copy.runNow),
        h('button', { type: 'button', disabled: !!pending, onClick: () => void act(job.enabled ? 'pause' : 'resume') }, job.enabled ? copy.pause : copy.resume),
        error && h('span', { className: 'cu-sched-error', role: 'status' }, error));
    }

    function MergedView({ copy, t, locale, go, refreshSignal }) {
      const [revision, setRevision] = useState(0);
      const [welfare, setWelfare] = useState({ loading: true });
      const [trends, setTrends] = useState({ loading: true });
      const [hot, setHot] = useState({ loading: true });
      const [notice, setNotice] = useState('');
      const [importing, setImporting] = useState(false);
      const lastScanAttempt = useRef('');
      const summary = welfare.data ? mergedWelfareSummary(welfare.data) : null;
      useEffect(() => {
        if (welfare.data) setSidebarBadge(mergedWelfareSummary(welfare.data).dailyLeft);
      }, [welfare.data]);
      useEffect(() => {
        let cancelled = false;
        const get = async url => {
          const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data) throw new Error(data?.error || ('HTTP ' + res.status));
          return data;
        };
        setWelfare(current => ({ ...current, loading: true, error: '' }));
        setTrends(current => ({ ...current, loading: true, error: '' }));
        setHot(current => ({ ...current, loading: true, error: '' }));
        // 合并页可能比福利页先打开：没有扫描结果、旧格式或超过 24 小时时，像福利页一样自动拉一次公开优惠。
        const needsScan = data => {
          const scan = data?.lastScan;
          if (!scan) return true;
          if (Array.isArray(scan.opportunities) && scan.opportunities.some(item => !item.officialUrl && !item.catalog)) return true;
          const at = Date.parse(scan.observedAt);
          return !Number.isFinite(at) || (Date.now() - at) > 24 * 60 * 60_000;
        };
        const loadWelfare = async () => {
          let data = await get('/api/caileme/state');
          if (cancelled) return;
          const scanKey = revision + ':' + refreshSignal;
          if (needsScan(data) && lastScanAttempt.current !== scanKey) {
            lastScanAttempt.current = scanKey;
            setWelfare({ loading: true, data });
            try {
              const res = await fetch('/api/caileme/action', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ action: 'scan' }), signal: AbortSignal.timeout(30000) });
              const next = await res.json().catch(() => null);
              if (!res.ok || !next || !Array.isArray(next.records) || !next.report) throw new Error(next?.error || ('HTTP ' + res.status));
              data = next;
            } catch (failure) {
              if (!cancelled) setWelfare({ loading: false, data, error: failure?.message || String(failure) });
              return;
            }
          }
          if (!cancelled) setWelfare({ loading: false, data });
        };
        void loadWelfare().catch(failure => { if (!cancelled) setWelfare({ loading: false, error: failure.message }); });
        void get(Compass.TRENDS).then(data => { if (!cancelled) setTrends({ loading: false, data }); }, failure => { if (!cancelled) setTrends({ loading: false, error: failure.message }); });
        void get(Compass.TRENDING + '?period=daily').then(data => { if (!cancelled) setHot({ loading: false, data }); }, failure => { if (!cancelled) setHot({ loading: false, error: failure.message }); });
        return () => { cancelled = true; };
      }, [revision, refreshSignal]);
      async function exportBackup() {
        setNotice('');
        try {
          const res = await fetch('/api/caileme/action', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'export_backup' }) });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.backup) throw new Error(data?.error || ('HTTP ' + res.status));
          const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `caileme-backup-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(link); link.click(); link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          setNotice(copy.exported);
        } catch (failure) { setNotice(copy.errorLoad + '：' + (failure?.message || failure)); }
      }
      async function importBackup(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setImporting(true); setNotice('');
        try {
          let backup;
          try { backup = JSON.parse(await file.text()); } catch { throw new Error(copy.invalidJson); }
          const res = await fetch('/api/caileme/action', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'import_backup', backup }) });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data) throw new Error(data?.error || ('HTTP ' + res.status));
          const radar = data.imported?.radar;
          let extra = '';
          if (radar) {
            const projectText = radar.project === 'restored' ? (locale === 'zh' ? '已恢复' : 'restored') : radar.project === 'kept-local' ? (locale === 'zh' ? '保留本机' : 'kept local') : radar.project === 'skipped' ? (locale === 'zh' ? '跳过' : 'skipped') : (locale === 'zh' ? '无' : 'none');
            extra = locale === 'zh'
              ? `技术雷达：新增适配器 ${radar.adapters ?? 0} · 主题/关键词 ${radar.prefs ?? 0} · 新增收藏 ${radar.saved ?? 0} · 新增隐藏 ${radar.hidden ?? 0} · 项目${projectText}`
              : `Radar: adapters +${radar.adapters ?? 0} · topics ${radar.prefs ?? 0} · saved +${radar.saved ?? 0} · hidden +${radar.hidden ?? 0} · project ${projectText}`;
          }
          setNotice(copy.imported + (extra ? ' ' + extra : ''));
          setRevision(n => n + 1);
        } catch (failure) { setNotice(copy.importFailed + (failure?.message || failure)); }
        finally { setImporting(false); }
      }
      const trendItems = trends.data ? (() => {
        const ids = new Set(trends.data.forYou ?? []);
        return trends.data.items.filter(item => ids.has(item.id)).sort((a, b) => (b.relevance?.score ?? 0) - (a.relevance?.score ?? 0)).slice(0, 4);
      })() : [];
      const hotItems = hot.data?.today?.items ?? [];

      return h('div', { className: 'caileme-panel cm-merged', role: 'region', 'aria-label': copy.brand },
        h('div', { className: 'cm-layout cu-merged' },
          h('section', { className: 'cu-hero' },
            h('div', { className: 'cu-hero-copy' },
              h('p', { className: 'cu-eyebrow' }, 'CAILEME × STACK COMPASS'),
              h('h2', null, copy.mergedTitle),
              h('p', { className: 'cm-muted' }, copy.mergedIntro)),
            h('div', { className: 'cu-stats' },
              h('button', { type: 'button', className: 'cu-stat', onClick: () => go('welfare') }, h('strong', null, summary ? nf(summary.dailyLeft) : '…'), h('span', null, copy.statDaily)),
              h('button', { type: 'button', className: 'cu-stat', onClick: () => go('welfare') }, h('strong', null, summary ? nf(summary.claimable) : '…'), h('span', null, copy.statClaimable)),
              h('button', { type: 'button', className: 'cu-stat', onClick: () => go('radar') }, h('strong', null, trends.data ? nf(trends.data.forYou?.length ?? 0) : '…'), h('span', null, copy.statRelevant)),
              h('button', { type: 'button', className: 'cu-stat', onClick: () => go('radar') }, h('strong', null, hot.data?.today ? nf(hotItems.length) : '…'), h('span', null, copy.statHot)))),
          h('div', { className: 'cu-merged-grid' },
            h('section', { className: 'cu-col cu-col-welfare', 'aria-label': copy.welfareCol },
              h('div', { className: 'cu-col-head' },
                h('div', null, h('h3', null, copy.welfareCol), h('p', { className: 'cm-muted cm-small' }, copy.welfareTop)),
                h('button', { type: 'button', className: 'cu-link-btn', onClick: () => go('welfare') }, copy.welfareMore)),
              welfare.loading && !welfare.data && h('p', { className: 'cu-placeholder' }, copy.loading),
              welfare.error && !welfare.data && h('div', { className: 'cu-error', role: 'alert' }, copy.errorLoad + '：' + welfare.error, ' ',
                h('button', { type: 'button', className: 'cu-link-btn', onClick: () => setRevision(n => n + 1) }, copy.retry)),
              welfare.error && welfare.data && h('div', { className: 'cu-error', role: 'alert' }, copy.errorLoad + '：' + welfare.error, ' ',
                h('button', { type: 'button', className: 'cu-link-btn', onClick: () => setRevision(n => n + 1) }, copy.retry)),
              welfare.data && !welfare.data.lastScan && h('div', { className: 'cu-placeholder' }, copy.noScan, ' ',
                h('button', { type: 'button', className: 'cu-link-btn', onClick: () => go('welfare') }, copy.openWelfare)),
              welfare.data && welfare.data.lastScan && (summary.items.length > 0
                ? h('div', { className: 'cu-offer-list' }, summary.items.map(item => h(Offer, { key: item.id, item, t, locale, referrals: welfare.data.referrals ?? [], frequent: [] })))
                : h('div', { className: 'cu-placeholder' }, copy.offerEmpty)),
              welfare.data && summary && h('div', { className: 'cu-mini-row' },
                h('span', null, (summary.monitoring ? '● ' : '○ ') + (summary.monitoring ? copy.monitoringOn : copy.monitoringOff)),
                summary.expiring > 0 && h('span', null, copy.expiringSoon + ' ' + summary.expiring),
                summary.records > 0 && h('span', null, copy.recordsCredited + ' ' + summary.records))),
            h('section', { className: 'cu-col cu-col-tech', 'aria-label': copy.techCol },
              h('div', { className: 'cu-col-head' },
                h('div', null, h('h3', null, copy.techCol), h('p', { className: 'cm-muted cm-small' }, trends.data?.project?.name ? copy.project + ' · ' + trends.data.project.name : copy.noProject)),
                h('button', { type: 'button', className: 'cu-link-btn', onClick: () => go('radar') }, copy.techMore)),
              trends.loading && !trends.data && h('p', { className: 'cu-placeholder' }, copy.loading),
              trends.error && !trends.data && h('div', { className: 'cu-error', role: 'alert' }, copy.errorLoad + '：' + trends.error, ' ',
                h('button', { type: 'button', className: 'cu-link-btn', onClick: () => setRevision(n => n + 1) }, copy.retry)),
              trends.data && (trendItems.length === 0
                ? h('div', { className: 'cu-placeholder' }, copy.noTrends, ' ',
                  h('button', { type: 'button', className: 'cu-link-btn', onClick: () => go('radar') }, copy.openRadar))
                : h('ol', { className: 'cu-tech-list' }, trendItems.map((item, index) => h('li', { key: item.id, className: 'cu-tech-card' },
                  h('span', { className: 'cu-tech-rank' }, String(index + 1).padStart(2, '0')),
                  h('div', { className: 'cu-tech-body' },
                    h('div', { className: 'cu-tech-meta' },
                      h('span', { className: 'cu-tech-src' }, item.sourceName),
                      h('span', null, (locale === 'zh' ? '相关度 ' : 'Relevance ') + nf(item.relevance?.score ?? 0)),
                      h('span', { className: 'cu-tech-time' }, Compass.trendAgo(item.publishedAt))),
                    h('h4', null, safeHttpUrl(item.url) ? h('a', { href: safeHttpUrl(item.url), target: '_blank', rel: 'noopener noreferrer' }, item.title) : item.title),
                    Array.isArray(item.relevance?.reasons) && item.relevance.reasons.length > 0 && h('p', { className: 'cu-tech-why' }, item.relevance.reasons.slice(0, 2).join(' · '))))))),
              hotItems.length > 0 && h('div', { className: 'cu-hot' },
                h('div', { className: 'cu-col-head cu-hot-head' }, h('h4', null, copy.hotTitle), h('span', { className: 'cm-muted cm-small' }, hot.data.today.date || '')),
                h('ol', { className: 'cu-hot-list' }, hotItems.slice(0, 4).map(item => h('li', { key: item.repo },
                  h('a', { href: safeHttpUrl(item.url) || '#', target: '_blank', rel: 'noopener noreferrer', onClick: event => { if (!safeHttpUrl(item.url)) event.preventDefault(); } }, item.repo),
                  h('span', { className: 'cu-hot-meta' }, [item.language, item.starsToday ? '+' + nf(item.starsToday) + '★' : ''].filter(Boolean).join(' · ')))))))),
          h('section', { className: 'cu-shared', 'aria-label': copy.sharedTitle },
            h('h3', null, copy.sharedTitle),
            h('div', { className: 'cu-shared-grid' },
              h('article', { className: 'cu-shared-card' },
                h('h4', null, copy.scheduleTitle), h('p', { className: 'cm-muted' }, copy.scheduleText)),
              h('article', { className: 'cu-shared-card' },
                h('h4', null, copy.backupTitle), h('p', { className: 'cm-muted' }, copy.backupText),
                h('div', { className: 'cu-shared-actions' },
                  h('button', { type: 'button', className: 'cm-primary', onClick: () => void exportBackup() }, copy.exportBackup),
                  h('label', { className: 'cu-file-btn' }, importing ? copy.loading : copy.importBackup,
                    h('input', { type: 'file', accept: 'application/json,.json', disabled: importing, onChange: event => void importBackup(event) })),
                  notice && h('span', { className: 'cm-small', role: 'status' }, notice)))))));
    }

    function UnifiedShell({ getLocale, subscribe, translate }) {
      const locale = useSyncExternalStore(subscribe, getLocale);
      const copy = SHELL_COPY[locale] ?? SHELL_COPY.zh;
      const t = key => translate(locale, key, (locale === 'zh' ? zh : en)[key] ?? key);
      const [mode, setMode] = useState(() => {
        try {
          const saved = window.localStorage.getItem(SHELL_MODE_KEY);
          return ['all', 'welfare', 'radar'].includes(saved) ? saved : 'all';
        } catch { return 'all'; }
      });
      const [refreshSignal, setRefreshSignal] = useState(0);
      function switchMode(next) {
        setMode(next);
        try { window.localStorage.setItem(SHELL_MODE_KEY, next); } catch { /* 隐私模式只在本轮生效 */ }
      }
      return h('div', { className: 'caileme-shell', 'data-mode': mode },
        h('style', null, styles),
        h('style', null, shellStyles),
        h('header', { className: 'cu-bar' },
          h('div', { className: 'cu-bar-brand' },
            h(Icon, { size: 22 }),
            h('span', { className: 'cu-bar-name' }, copy.brand),
            h('span', { className: 'cu-bar-tag' }, copy.tagline)),
          h('nav', { className: 'cu-modes', 'aria-label': copy.modesLabel },
            copy.modes.map(([key, label]) => h('button', { key, type: 'button', 'aria-pressed': mode === key, onClick: () => switchMode(key) }, label))),
          h(SchedulerControl, { copy, onRefreshed: () => setRefreshSignal(n => n + 1) })),
        h('div', { className: 'cu-body' },
          mode === 'all' && h(MergedView, { copy, t, locale, go: switchMode, refreshSignal }),
          mode === 'welfare' && h(Panel, { getLocale, subscribe, translate, embedded: true }),
          mode === 'radar' && h(Compass.Panel, { refreshSignal })));
    }

    const shellStyles = `
      .caileme-shell {
        --cm-paper: var(--dsw-alias-bg-layer-1, Canvas); --cm-ink: var(--dsw-alias-label-primary, CanvasText);
        --cm-orange: #b83b13; --cm-green: #076c51; --cm-lilac: #7043b2; --cm-blue: #1b5cb2; --cm-rose: #aa285f; --cm-gold: #915600;
        --cm-line: var(--dsw-alias-border-l3, color-mix(in srgb, var(--cm-ink) 14%, transparent));
        display: flex; flex-direction: column; height: 100%; min-height: 0; width: 100%; overflow: hidden;
        color: var(--cm-ink); background: var(--cm-paper); font: 14px/1.55 var(--dsw-font-family, system-ui, sans-serif); overflow-wrap: anywhere;
      }
      body[data-ds-dark-theme] .caileme-shell { --cm-orange: #ffab79; --cm-green: #62dfb9; --cm-lilac: #c8a6ff; --cm-blue: #86c0ff; --cm-rose: #ff98bf; --cm-gold: #ffd46b; }
      .caileme-shell .cu-bar { flex: none; display: flex; align-items: center; gap: 8px 14px; flex-wrap: wrap; padding: 8px clamp(12px, 2.5vw, 30px); border-bottom: 1px solid var(--cm-line); background: var(--cm-paper); }
      .caileme-shell .cu-bar-brand { display: flex; align-items: center; gap: 7px; font-weight: 700; letter-spacing: -.02em; }
      .caileme-shell .cu-bar-brand svg { color: var(--cm-orange); }
      .caileme-shell .cu-bar-name { font-size: 16px; white-space: nowrap; }
      .caileme-shell .cu-bar-tag { font-size: 12px; font-weight: 500; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
      .caileme-shell .cu-modes { display: flex; gap: 2px; padding: 3px; border-radius: 11px; background: color-mix(in srgb, var(--cm-ink) 6%, transparent); }
      .caileme-shell .cu-modes button { min-height: 30px; padding: 3px 14px; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-weight: 600; font-size: 13px; cursor: pointer; white-space: nowrap; }
      .caileme-shell .cu-modes button:hover { color: var(--cm-ink); }
      .caileme-shell .cu-modes button[aria-pressed=true] { background: var(--cm-paper); color: var(--cm-orange); box-shadow: 0 1px 3px rgba(0, 0, 0, .16); }
      .caileme-shell :is(button, a, label):focus-visible { outline: 2px solid var(--dsw-alias-link, currentColor); outline-offset: 2px; }
      .caileme-shell .cu-sched { display: flex; align-items: center; gap: 6px 8px; flex-wrap: wrap; margin-left: auto; font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .caileme-shell .cu-sched-dot { width: 8px; height: 8px; flex: none; border-radius: 50%; background: #1f9d6b; }
      .caileme-shell .cu-sched[data-paused] .cu-sched-dot { background: #b08900; }
      .caileme-shell .cu-sched button { min-height: 28px; padding: 2px 10px; border: 1px solid var(--cm-line); border-radius: 8px; background: var(--cm-paper); color: var(--cm-ink); font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; }
      .caileme-shell .cu-sched button:hover:enabled { background: var(--dsw-alias-interactive-bg-hover); }
      .caileme-shell .cu-sched button:disabled { opacity: .55; cursor: default; }
      .caileme-shell .cu-sched-error { flex-basis: 100%; text-align: right; color: var(--dsw-alias-state-error-primary); font-size: 12px; }
      .caileme-shell .cu-body { flex: 1 1 auto; min-height: 0; min-width: 0; display: flex; position: relative; }
      .caileme-shell .cu-body > * { flex: 1 1 auto; min-width: 0; min-height: 0; }
      .caileme-shell .cu-body > .po-root { height: 100%; }
      .caileme-shell .cu-body > .caileme-panel { height: 100%; overflow: auto; }
      .caileme-shell .cu-merged { display: grid; gap: 16px; padding-top: 18px; }
      .caileme-shell .cu-hero { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 14px 24px; align-items: center; padding: 18px clamp(14px, 2.2vw, 22px); border: 1px solid color-mix(in srgb, var(--cm-orange) 26%, var(--cm-line)); border-radius: 18px; background: linear-gradient(120deg, color-mix(in srgb, var(--cm-gold) 10%, var(--cm-paper)), color-mix(in srgb, var(--cm-orange) 5%, var(--cm-paper)) 55%, color-mix(in srgb, var(--cm-blue) 7%, var(--cm-paper))); }
      .caileme-shell .cu-eyebrow { margin: 0 0 4px; font-size: 11px; font-weight: 700; letter-spacing: .09em; color: var(--cm-orange); }
      .caileme-shell .cu-hero h2 { margin: 0 0 6px; font-size: clamp(20px, 2.4vw, 26px); line-height: 1.3; letter-spacing: -.02em; }
      .caileme-shell .cu-hero p { margin: 0; font-size: 13px; line-height: 1.65; max-width: 62ch; }
      .caileme-shell .cu-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .caileme-shell .cu-stat { display: grid; gap: 2px; justify-items: start; text-align: left; padding: 10px 12px; min-height: 62px; border: 1px solid color-mix(in srgb, var(--cm-ink) 12%, transparent); border-radius: 13px; background: color-mix(in srgb, var(--cm-paper) 72%, transparent); color: var(--cm-ink); font: inherit; cursor: pointer; }
      .caileme-shell .cu-stat:hover { background: var(--cm-paper); border-color: color-mix(in srgb, var(--cm-orange) 35%, transparent); }
      .caileme-shell .cu-stat strong { font-size: 22px; line-height: 1.15; font-weight: 750; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
      .caileme-shell .cu-stat span { font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .caileme-shell .cu-merged-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); gap: 16px; align-items: start; }
      .caileme-shell .cu-col { min-width: 0; padding: 16px clamp(12px, 1.8vw, 18px); border: 1px solid var(--cm-line); border-radius: 18px; background: var(--cm-paper); }
      .caileme-shell .cu-col-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
      .caileme-shell .cu-col-head h3 { margin: 0 0 2px; font-size: 16px; letter-spacing: -.01em; }
      .caileme-shell .cu-col-head p { margin: 0; font-size: 12px; }
      .caileme-shell .cu-link-btn { flex: none; padding: 4px 6px; border: 0; border-radius: 7px; background: transparent; color: var(--dsw-alias-link); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
      .caileme-shell .cu-link-btn:hover { background: var(--dsw-alias-interactive-bg-hover); }
      .caileme-shell .cu-placeholder { margin: 0; padding: 18px 4px; font-size: 13px; line-height: 1.7; color: var(--dsw-alias-label-secondary); }
      .caileme-shell .cu-error { padding: 9px 11px; border-radius: 9px; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, var(--cm-paper)); color: var(--dsw-alias-state-error-primary); font-size: 13px; }
      .caileme-shell .cu-offer-list { display: grid; gap: 10px; }
      .caileme-shell .cu-mini-row { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--cm-line); font-size: 12px; color: var(--dsw-alias-label-secondary); }
      .caileme-shell .cu-tech-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
      .caileme-shell .cu-tech-list li + li { margin-top: 0; }
      .caileme-shell .cu-tech-card { display: flex; gap: 10px; align-items: flex-start; padding: 11px 12px; border-radius: 13px; border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l3) 70%, transparent); border-left: 3px solid var(--dsw-alias-state-business-primary, #1b5cb2); background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #1b5cb2) 4%, var(--cm-paper)); }
      .caileme-shell .cu-tech-rank { flex: none; font-variant-numeric: tabular-nums; font-size: 12px; font-weight: 700; color: var(--dsw-alias-state-business-primary, #1b5cb2); padding-top: 2px; min-width: 20px; }
      .caileme-shell .cu-tech-body { min-width: 0; display: grid; gap: 3px; }
      .caileme-shell .cu-tech-meta { display: flex; flex-wrap: wrap; gap: 4px 8px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
      .caileme-shell .cu-tech-src { font-weight: 650; color: var(--dsw-alias-state-business-primary, #1b5cb2); }
      .caileme-shell .cu-tech-card h4 { margin: 0; font-size: 14px; line-height: 1.5; font-weight: 650; }
      .caileme-shell .cu-tech-card h4 a { color: var(--cm-ink); text-decoration: none; }
      .caileme-shell .cu-tech-card h4 a:hover { text-decoration: underline; }
      .caileme-shell .cu-tech-why { margin: 0; font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
      .caileme-shell .cu-hot { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--cm-line); }
      .caileme-shell .cu-hot-head { margin-bottom: 6px; align-items: center; }
      .caileme-shell .cu-hot-head h4 { margin: 0; font-size: 13px; }
      .caileme-shell .cu-hot-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
      .caileme-shell .cu-hot-list li { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 13px; }
      .caileme-shell .cu-hot-list a { color: var(--cm-ink); text-decoration: none; font-weight: 550; overflow-wrap: anywhere; }
      .caileme-shell .cu-hot-list a:hover { color: var(--cm-orange); text-decoration: underline; }
      .caileme-shell .cu-hot-meta { flex: none; font-size: 11px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
      .caileme-shell .cu-shared { padding: 16px clamp(12px, 1.8vw, 18px); border: 1px solid var(--cm-line); border-radius: 18px; }
      .caileme-shell .cu-shared h3 { margin: 0 0 10px; font-size: 15px; }
      .caileme-shell .cu-shared-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .caileme-shell .cu-shared-card { padding: 12px 14px; border-radius: 13px; border: 1px solid var(--cm-line); background: color-mix(in srgb, var(--cm-ink) 2.5%, var(--cm-paper)); min-width: 0; }
      .caileme-shell .cu-shared-card h4 { margin: 0 0 4px; font-size: 14px; }
      .caileme-shell .cu-shared-card p { margin: 0; font-size: 12.5px; line-height: 1.65; }
      .caileme-shell .cu-shared-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin-top: 10px; }
      .caileme-shell .cu-shared-actions button, .caileme-shell .cu-file-btn { box-sizing: border-box; min-height: 32px; padding: 5px 12px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l3); background: var(--cm-paper); color: var(--cm-ink); font: inherit; font-size: 13px; font-weight: 550; cursor: pointer; display: inline-flex; align-items: center; }
      .caileme-shell .cu-shared-actions button:hover { background: var(--dsw-alias-interactive-bg-hover); }
      .caileme-shell .cu-shared-actions button.cm-primary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); border-color: transparent; }
      .caileme-shell .cu-file-btn { position: relative; overflow: hidden; }
      .caileme-shell .cu-file-btn input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
      .caileme-shell .cu-file-btn:focus-within { outline: 2px solid var(--dsw-alias-link, currentColor); outline-offset: 2px; }
      @media (max-width: 980px) {
        .caileme-shell .cu-hero { grid-template-columns: minmax(0, 1fr); }
        .caileme-shell .cu-merged-grid { grid-template-columns: minmax(0, 1fr); }
      }
      @media (max-width: 620px) {
        .caileme-shell .cu-bar { padding-block: 7px; gap: 6px 10px; }
        .caileme-shell .cu-bar-tag { display: none; }
        .caileme-shell .cu-sched { margin-left: 0; flex-basis: 100%; }
        .caileme-shell .cu-shared-grid { grid-template-columns: minmax(0, 1fr); }
        .caileme-shell .cu-sched-error { text-align: left; }
      }
    `;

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
        const View = () => h(UnifiedShell, { getLocale, subscribe, translate });
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: panelId, order: 42, label: () => translate(getLocale(), 'title', getLocale() === 'zh' ? zh.title : en.title),
        }, Icon));
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: panelId }, View));
      },
    };
  },
});
