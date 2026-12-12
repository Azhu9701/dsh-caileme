window.__ModuleLoader__.load({
  id: 'dsh-caileme',
  factory(require) {
    const { createElement: h, useEffect, useRef, useState, useSyncExternalStore } = require('react');
    const panelId = 'caileme';
    const namespace = 'caileme.panel';
    const zh = {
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
      more: '更多福利', leads: '待核对', verifiedCount: '已核对', showMore: '展开全部线索', less: '收起线索', rule: '查看规则', source: '查看来源',
      voucher: '通用代金券', offerName: '硅基流动 · 认证奖励券', qualified: '需实名认证，每个账号限领一次。领券后 180 天内有效。',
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
      more: 'More offers', leads: 'Unverified', verifiedCount: 'Checked', showMore: 'Show all leads', less: 'Show fewer', rule: 'Official rules', source: 'Source',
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
      .caileme-panel .cm-layout { width: min(100%, 960px); margin-inline: auto; padding: 0 clamp(12px, 3vw, 32px) 28px; box-sizing: border-box; }
      .caileme-panel .cm-header {
        position: sticky; top: 0; z-index: 1; padding: 14px 0; margin-bottom: 14px;
        background: var(--dsw-alias-bg-layer-1); border-bottom: 1px solid var(--dsw-alias-border-l2);
      }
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
      .caileme-panel .cm-layout { max-width: 934px; padding-top: 18px; }
      .caileme-panel .cm-header { position: static; padding: 4px 0; border: none; margin-bottom: 6px; }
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
      .caileme-panel .cm-tabs { display:flex; gap:clamp(10px,3vw,26px); flex-wrap:wrap; border-bottom:1px solid var(--dsw-alias-border-l2); margin:12px 0 22px; }
      .caileme-panel .cm-tabs button { border-radius:0; padding:9px 0 12px; color:var(--dsw-alias-label-secondary); }
      .caileme-panel .cm-tabs [aria-pressed=true] { color:inherit; font-weight:600; box-shadow:inset 0 -2px currentColor; }
      .caileme-panel .cm-ticket { display:grid; grid-template-columns: minmax(128px,19%) minmax(0,1fr); border:1px solid var(--dsw-alias-border-l2); overflow:hidden; }
      .caileme-panel .cm-stub { display:grid; justify-items:center; align-content:center; gap:5px; padding:22px 8px; background:color-mix(in srgb,var(--dsw-alias-link) 9%,var(--dsw-alias-bg-layer-1)); border-inline-end:1px dashed var(--dsw-alias-border-l3); }
      .caileme-panel .cm-stub strong { font-size:42px; letter-spacing:-1.4px; line-height:1.2; font-weight:640; }
      .caileme-panel .cm-stub small { font-size:22px; margin-right:3px; }
      .caileme-panel .cm-detail { min-width:0; display:grid; grid-template-columns:minmax(0,1fr); gap:12px; padding:22px 26px; }
      .caileme-panel .cm-steps { display:flex; flex-wrap:wrap; align-items:center; list-style:none; padding:0; gap:8px 12px; }
      .caileme-panel .cm-steps li { margin:0; display:flex; align-items:center; gap:8px; }
      .caileme-panel .cm-steps li+li:before { content:''; width:22px; height:1px; background:var(--dsw-alias-border-l3); }
      .caileme-panel .cm-steps [aria-current=step] { color:var(--dsw-alias-label-primary); font-weight:600; }
      .caileme-panel .cm-steps .cm-pass { color:var(--dsw-alias-link); }
      .caileme-panel .cm-leads { margin-top:12px; }
      .caileme-panel .cm-offer { display:flex; gap:14px; align-items:center; min-height:68px; border-bottom:1px solid var(--dsw-alias-border-l1); padding:8px 0; }
      .caileme-panel .cm-offer > div { flex:1; }
      .caileme-panel .cm-logo { width:34px; height:34px; display:grid; place-items:center; border:1px solid var(--dsw-alias-border-l2); border-radius:10px; font-weight:600; font-size:12px; }
      .caileme-panel a { text-decoration:none; font-weight:500; }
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
      @container (max-width: 640px) {
        .caileme-panel .cm-layout { padding-inline:16px; }
        .caileme-panel .cm-ticket { grid-template-columns:minmax(0,1fr); }
        .caileme-panel .cm-stub { display:flex; align-items:center; padding:10px 18px; gap:12px; border:0; border-bottom:1px dashed var(--dsw-alias-border-l3); }
        .caileme-panel .cm-stub strong { font-size:30px; }
        .caileme-panel .cm-detail { padding:16px; }
        .caileme-panel .cm-steps li+li:before, .caileme-panel .cm-logo { display:none; }
        .caileme-panel .cm-steps { gap:6px 10px; font-size:12px; }
        .caileme-panel .cm-offer { gap:10px; }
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

    function Guide({ state, t, locale, run, busy, selected, select, viewRecords }) {
      const [mode, setMode] = useState('auto');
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
          window.open(campaign, '_blank', 'noopener,noreferrer');
        } else if (target.status === 'credited' && target.expiresOn >= today() && target.remainingTenThousandths !== 0) {
          await run('check_resource', { recordId: target.id, providerId: target.providerId ?? 'siliconflow' });
        }
      }
      return h('section', { className: 'cm-ticket', 'aria-label': t('offerName') },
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
          !switching && !revoked && step === 0 && h('div', { className: 'cm-stack' },
            h('h2', null, t(scan ? 'offerName' : 'discoverTitle')),
            h('p', { className: 'cm-muted' }, t(!scan ? 'discoverHint' : verified ? 'qualified' : 'missingRules')),
            h('div', { className: 'cm-line' },
              button(t(!scan ? 'scan' : verified ? 'go' : 'verifyAgain'), { className: 'cm-primary', disabled: busy,
                onClick: () => verified ? void submit('begin_handoff', { accountAlias: name }) : void run('scan') }),
              button(t('already'), { className: 'cm-plain', disabled: busy, onClick: () => setMode('existing') })),
            offer && h('div', { className: 'cm-line cm-muted' }, link(offer.officialUrl, t('official')), verified && t('claimBrief'))),
          !switching && !revoked && step === 1 && h(Verify, { key: name, record, alias: name, historical, busy, t, submit,
            changeMode: () => setMode('existing'), back: () => setMode('auto') }),
          !switching && credited && h(Resource, { key: record.id, record, run, t, busy, locale, viewRecords,
            resource: state.resource?.recordId === record.id ? state.resource : null })));
    }

    const offerNames = {
      'cloudflare-workers-ai': 'Cloudflare Workers AI', 'siliconflow-free': 'SiliconFlow Free', 'openrouter-free': 'OpenRouter Free',
      'nvidia-nim': 'NVIDIA NIM', 'zhipu-flash': 'GLM Flash', 'groq-free': 'Groq Free', 'bailian-new': 'Alibaba Cloud Model Studio',
      'modelscope-daily': 'ModelScope', 'xfyun-spark-free': 'Spark', 'rime-monthly': 'Rime', 'cerebras-new': 'Cerebras',
    };
    function Radar({ state, locale, t }) {
      const [expanded, setExpanded] = useState(false);
      const { lastScan: scan, monitoring, nextScanAt, monitorError } = state;
      if (!scan) return null;
      const items = scan.opportunities.filter(item => item.id !== offerId);
      const checked = scan.opportunities.filter(item => item.verificationStatus === 'verified').length;
      const sourceNames = { 'mozhenzhen.com': 'source_mozhenzhen', 'developers.cloudflare.com': 'source_cloudflare', 'www.siliconflow.cn': 'source_siliconflow' };
      return h('section', { className: 'cm-leads cm-stack' },
          h('div', { className: 'cm-line cm-between' }, h('h2', null, t('more')),
          h('span', { className: 'cm-muted' }, `${t('verifiedCount')} ${checked} · ${t('leads')} ${scan.opportunities.length - checked}`)),
        h('div', null, (expanded ? items : items.slice(0, 3)).map(item => {
          const name = Object.hasOwn(offerNames, item.id) ? offerNames[item.id] : item.id.replaceAll('-', ' ').replace(/\b[a-z]/g, c => c.toUpperCase());
          const official = item.verificationStatus === 'verified';
          const target = item.officialUrl ?? item.evidenceUrls?.[0];
          const info = item.allocation ? `${new Intl.NumberFormat(locale).format(item.allocation.amount)} ${t('allocation')} · ${t('reset')} ${item.allocation.resetUtc}` : t('unverified');
          return h('div', { className: 'cm-offer', key: item.id }, h('span', { className: 'cm-logo', 'aria-hidden': true }, name.slice(0, 2).toUpperCase()),
            h('div', null, h('b', null, name), h('p', { className: 'cm-muted' }, info)), link(target, `${t(official ? 'rule' : 'source')} ↗`));
        })),
        items.length > 3 && h('div', { className: 'cm-line cm-between' }, button(expanded ? t('less') : `${t('showMore')} (${items.length})`, {
          className: 'cm-plain', onClick: () => setExpanded(!expanded), 'aria-expanded': expanded }), link('https://mozhenzhen.com/wool', t('catalog'))),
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

    function Panel({ getLocale, subscribe, translate }) {
      const locale = useSyncExternalStore(subscribe, getLocale);
      const copy = locale === 'zh' ? zh : en;
      const t = key => translate(locale, key, copy[key]);
      const [state, setState] = useState(null);
      const [tab, setTab] = useState('radar');
      const [selected, select] = useState(null);
      const [running, setRunning] = useState('');
      const panel = useRef(null);
      function go(tabName) {
        setTab(tabName);
        setNotice(null);
        panel.current?.scrollTo({ top: 0 });
      }
      const [notice, setNotice] = useState(null);
      const [busy, setBusy] = useState(false);
      const pending = useRef(null);

      async function run(action, args) {
        if (pending.current) return false;
        if (credentialLike(args?.accountAlias ?? args?.providerId, args?.accountAlias !== undefined)) {
          setNotice({ key: 'credentialLike', error: true });
          return false;
        }
        const controller = new AbortController();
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
          if (controller.signal.aborted) return false;
          if (!response.ok || typeof data?.error === 'string') {
            if (data?.error === 'CAMPAIGN_UNVERIFIED') setState(previous => ({ ...previous, lastScan: null }));
            const key = typeof data?.error === 'string' && Object.hasOwn(en, data.error) ? data.error : 'failed';
            setNotice({ key, error: true });
            return false;
          }
          if (action === 'open_preset' && data?.preset) return data;
          if (typeof data?.monitoring !== 'boolean' || !Array.isArray(data.records) || !data.report) throw new Error('invalid_response');
          setState(data);
          if (action === 'record_usage' || action === 'revoke') setNotice({ key: 'recorded' });
          return data;
        } catch (_error) {
          if (!controller.signal.aborted) setNotice({ key: 'network', error: true });
          return false;
        } finally {
          if (pending.current === controller) {
            pending.current = null;
            setBusy(false);
          }
        }
      }

      useEffect(() => {
        void run();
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

      return h('div', { className: 'caileme-panel', ref: panel, role: 'region', 'aria-labelledby': 'cm-page-title' },
        h('style', null, styles),
        h('div', { className: 'cm-layout' },
          h('header', { className: 'cm-header' },
            h('div', { className: 'cm-line cm-between' },
              h('h1', { id: 'cm-page-title' }, t('title')),
              state ? h('div', { className: 'cm-line' },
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
          state && h('nav', { className: 'cm-tabs', 'aria-label': t('title') }, ...['radar', 'records', 'report'].map(name =>
            button(t(name), { key: name, disabled: busy, 'aria-pressed': tab === name, onClick: () => go(name) }))),
          state && h('div', { className: 'cm-stack', 'aria-busy': busy },
            h('div', { hidden: tab !== 'radar' }, h('div', { className: 'cm-stack' },
              h(Guide, { state, t, locale, run, busy, selected, select, viewRecords: () => go('records') }),
              h(Radar, { state, t, locale }))),
            tab === 'records' && h('section', { className: 'cm-stack' },
              h('div', { className: 'cm-line cm-between' }, h('h2', null, t('records')), button(t('startOver'), { onClick: () => go('radar') })),
              h('p', { className: 'cm-muted' }, t(state.records.length ? 'planIntro' : 'noHistory')),
              ...state.records.map(record => h(Record, { key: record.id, record, t, locale, run, busy,
                resume: id => { select(id); go('radar'); } })),
              h('details', { className: 'cm-card' }, h('summary', null, t('resource')),
                h(Resource, { t, locale, run, busy, resource: !state.resource?.recordId ? state.resource : null }))),
            tab === 'report' && h(Report, { report: state.report, t, locale })),
        ),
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
