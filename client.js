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
          'cloud.siliconflow.cn': /^\/$/,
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

    function Radar({ state, t, locale, run, busy }) {
      const { lastScan, monitoring, nextScanAt, monitorError } = state;
      return h('section', { className: 'cm-card cm-stack', 'aria-labelledby': 'cm-radar-title' },
        h('div', { className: 'cm-line cm-between' },
          h('h2', { id: 'cm-radar-title' }, t('radar')),
          h('div', { className: 'cm-line' },
            button(`${t('monitor')} · ${t(monitoring ? 'on' : 'off')}`, {
              role: 'switch', 'aria-label': t('monitor'), 'aria-checked': monitoring, disabled: busy,
              onClick: () => void run('set_monitoring', { enabled: !monitoring }),
            }),
            button(t('scan'), { className: 'cm-primary', disabled: busy, onClick: () => void run('scan') }),
          ),
        ),
        h('div', { className: 'cm-line cm-muted' },
          lastScan && h('span', null, t('lastScan'), ' · ', dateTime(lastScan.observedAt, locale, t('unknown'))),
          monitoring && nextScanAt && h('span', null, t('nextScan'), ' · ', dateTime(nextScanAt, locale, t('unknown'))),
          monitoring && monitorError && h('span', { className: 'cm-error' }, t('monitorError'), ' · ', message(t, monitorError)),
        ),
        lastScan ? h('div', { className: 'cm-stack' },
          lastScan.sources?.length > 0 && h('div', { className: 'cm-stack' },
            h('h3', null, t('sources')),
            h('ul', null, lastScan.sources.map(source => {
              const url = trustedUrl(source.url);
              const sourceNames = {
                'mozhenzhen.com': 'source_mozhenzhen',
                'developers.cloudflare.com': 'source_cloudflare',
                'www.siliconflow.cn': 'source_siliconflow',
              };
              const label = t(sourceNames[url?.hostname] ?? 'source_unknown');
              return h('li', { key: source.url }, link(source.url, label) || label,
                ' · ', message(t, source.status), ' · ', dateTime(source.observedAt, locale, t('unknown')));
            })),
          ),
          lastScan.opportunities?.length > 0 ? h('ul', null, lastScan.opportunities.map(item => {
            const knownNames = { 'cloudflare-workers-ai': 'cloudflare', 'siliconflow-cn-verified': 'claim' };
            const titleKey = Object.hasOwn(knownNames, item.id) && knownNames[item.id];
            const name = titleKey ? t(titleKey) : item.title || item.id;
            const links = [...new Set([item.officialUrl, ...(item.evidenceUrls ?? [])].filter(Boolean))];
            return h('li', { key: item.id },
              h('div', { className: 'cm-line' }, h('strong', null, name),
                h('span', { className: 'cm-tag' }, t(item.verificationStatus === 'verified' ? 'verified' : 'unverified'))),
              h('div', { className: 'cm-line cm-muted' },
                item.allocation && h('span', null, new Intl.NumberFormat(locale).format(item.allocation.amount), ' ', t('allocation')),
                item.allocation?.resetUtc && h('span', null, t('reset'), ' ', item.allocation.resetUtc),
                item.claimMethod === 'automatic_reset' && h('span', null, t('automatic')),
                item.claimMethod === 'manual' && h('span', null, t('manual')),
                item.offer && h('span', null, t('voucherValue'), ' ', currency(item.offer.amountMinor, 100, locale, t('unknown'))),
                h('span', null, t('eligibility'))),
              h('div', { className: 'cm-line' }, links.map(url => link(url,
                `${t('evidence')} · ${trustedUrl(url)?.hostname ?? ''}`))),
            );
          })) : h('p', { className: 'cm-muted' }, t('noOpportunities')),
        ) : h('p', { className: 'cm-muted' }, t('noScan')),
        link('https://mozhenzhen.com/wool', t('catalog')),
      );
    }

    function ClaimPlan({ plan, t, locale }) {
      const ready = plan.status === 'manual_action_required' && plan.ruleStatus === 'matched';
      return h('div', { className: 'cm-stack' },
        h('div', { className: 'cm-line cm-muted' },
          h('span', { className: 'cm-tag' }, message(t, plan.ruleStatus)), t('eligibility'),
          h('span', null, t('checkedAt'), ' · ', dateTime(plan.verifiedAt ?? plan.generatedAt, locale, t('unknown')))),
        h('div', { className: 'cm-line' }, link(plan.officialRuleUrl, t('official')), link(plan.consoleUrl, t('console'))),
        ready && plan.offer && h('dl', { className: 'cm-grid' },
          metric(t('voucherValue'), currency(plan.offer.amountMinor, 100, locale, t('unknown'))),
          metric(t('validFor'), plan.offer.validForDays), metric(t('publishedEnd'), plan.offer.publishedEndDate)),
        ready ? h('ol', null, ['planStepBaseline', 'planStepClaim', 'planStepVerify'].map(key => h('li', { key }, t(key))))
          : h('p', { className: 'cm-muted' }, t('planReview')),
      );
    }

    function Record({ record, t, locale, run, busy }) {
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
      const hasCreditEvidence = record.availableAfter !== undefined;
      return h('article', { className: 'cm-record cm-stack' },
        h('div', { className: 'cm-line cm-between' },
          h('h3', { ref: titleRef, tabIndex: -1 }, record.accountAlias),
          h('span', { className: 'cm-tag' }, t(record.status === 'manual_action_required' ? 'pending' : record.status))),
        h('dl', { className: 'cm-grid' },
          metric(t('before'), record.availableBefore), metric(t('after'), record.availableAfter ?? t('missing')),
          hasCreditEvidence && metric(t('issued'), record.issuedOn ?? t('missing')),
          hasCreditEvidence && metric(t('expiry'), record.expiresOn ?? t('missing')),
          hasCreditEvidence && metric(t('remaining'), amount(record.remainingTenThousandths)),
          hasCreditEvidence && metric(t('cash'), amount(record.cashPaidTenThousandths)),
          metric(t('updated'), dateTime(record.updatedAt, locale, t('missing')))),
        record.status === 'manual_action_required' && h('form', { className: 'cm-stack', onSubmit: event => form(event, 'record_credit', fields => ({
          id: record.id, availableAfter: Number(fields.get('availableAfter')),
          issuedOn: fields.get('issuedOn'), expiresOn: fields.get('expiresOn'),
        }), async (...args) => {
          const ok = await run(...args);
          if (ok) titleRef.current?.focus();
          return ok;
        }) },
          h('p', { className: 'cm-muted' }, t('creditHint')),
          h('div', { className: 'cm-grid' },
            field(t('after'), 'availableAfter', { type: 'number', min: record.availableBefore + 1, max: record.availableBefore + 1, step: 1 }),
            field(t('issued'), 'issuedOn', { type: 'date' }), field(t('expiry'), 'expiresOn', { type: 'date' })),
          h('div', null, button(t('credit'), { type: 'submit', disabled: busy }))),
        credited && h('form', { className: 'cm-stack', onSubmit: event => form(event, 'record_usage', fields => ({
          id: record.id, remaining: fields.get('remaining').replace(',', '.'), cashPaid: fields.get('cashPaid').replace(',', '.'),
        }), run) },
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

    function Claim({ records, plan, t, locale, run, busy }) {
      return h('section', { className: 'cm-card cm-stack', 'aria-labelledby': 'cm-claim-title' },
        h('h2', { id: 'cm-claim-title' }, t('claim')),
        h('p', { className: 'cm-muted' }, t('planIntro')),
        h('div', null, button(t('plan'), { disabled: busy, onClick: () => void run('plan') })),
        plan && h(ClaimPlan, { plan, t, locale }),
        h('h3', null, t('baseline')),
        h('form', { className: 'cm-stack', onSubmit: event => form(event, 'start_claim', fields => ({
          accountAlias: fields.get('accountAlias').trim(), availableBefore: Number(fields.get('availableBefore')),
        }), run) },
          h('div', { className: 'cm-grid' },
            h('div', null, field(t('alias'), 'accountAlias', {
              autoComplete: 'off', maxLength: 24, pattern: '[A-Za-z\\p{Script=Han}][A-Za-z0-9_\\p{Script=Han}\\-]{0,23}',
              'aria-describedby': 'cm-alias-hint',
            }),
              h('p', { className: 'cm-muted', id: 'cm-alias-hint' }, t('aliasHint'))),
            h('div', null, field(t('before'), 'availableBefore', { type: 'number', min: 0, step: 1, 'aria-describedby': 'cm-before-hint' }),
              h('p', { className: 'cm-muted', id: 'cm-before-hint' }, t('beforeHint')))),
          h('div', null, button(t('start'), { type: 'submit', disabled: busy }))),
        h('h3', null, t('records')),
        records.length ? records.map(record => h(Record, { key: record.id, record, t, locale, run, busy }))
          : h('p', { className: 'cm-muted' }, t('noRecords')),
      );
    }

    function Resource({ resource, t, locale, run, busy }) {
      return h('section', { className: 'cm-card cm-stack', 'aria-labelledby': 'cm-resource-title' },
        h('h2', { id: 'cm-resource-title' }, t('resource')),
        h('p', { className: 'cm-muted', id: 'cm-resource-hint' }, t('resourceIntro')),
        h('form', { className: 'cm-line', onSubmit: event => {
          event.preventDefault();
          void run('check_resource', { providerId: new FormData(event.currentTarget).get('providerId').trim() });
        } },
          field(t('provider'), 'providerId', {
            defaultValue: resource?.providerId ?? '', placeholder: 'siliconflow-2',
            maxLength: 48, pattern: '[A-Za-z0-9][A-Za-z0-9_\\-]{0,47}',
            autoComplete: 'off', spellCheck: false, 'aria-describedby': 'cm-resource-hint',
          }),
          button(t('check'), { type: 'submit', disabled: busy })),
        resource ? h('div', { className: 'cm-stack' },
          h('p', null, message(t, resource.status), resource.providerId && ` · ${resource.providerId}`),
          resource.observedAt && h('p', { className: 'cm-muted' }, t('checkedAt'), ' · ', dateTime(resource.observedAt, locale, t('unknown'))),
          resource.modelIds?.length > 0 && h('ul', null, resource.modelIds.map(id => h('li', { key: id }, h('code', null, id)))),
        ) : h('p', { className: 'cm-muted' }, t('noResource')),
      );
    }

    function Report({ report, t, locale }) {
      return h('section', { className: 'cm-card cm-stack', 'aria-labelledby': 'cm-report-title' },
        h('h2', { id: 'cm-report-title' }, t('report')),
        h('dl', { className: 'cm-grid' },
          metric(t('reportedCredit'), currency(report.confirmedCreditMinor, 100, locale, t('missing'))),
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
      const [plan, setPlan] = useState(null);
      const [notice, setNotice] = useState(null);
      const [busy, setBusy] = useState(false);
      const pending = useRef(null);

      async function run(action, args) {
        if (pending.current) return false;
        if (credentialLike(args?.accountAlias ?? args?.providerId, action === 'start_claim')) {
          setNotice({ key: 'credentialLike', error: true });
          return false;
        }
        const controller = new AbortController();
        pending.current = controller;
        setBusy(true);
        setNotice(null);
        if (action === 'plan') setPlan(null);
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
            if (data?.error === 'CAMPAIGN_UNVERIFIED') setPlan(null);
            const key = typeof data?.error === 'string' && Object.hasOwn(en, data.error) ? data.error : 'failed';
            setNotice({ key, error: true });
            return false;
          }
          if (action === 'plan' && data?.plan) setPlan(data.plan);
          else if (typeof data?.monitoring === 'boolean' && Array.isArray(data.records) && data.report) setState(data);
          else throw new Error('invalid_response');
          if (action) setNotice({ key: 'done' });
          return true;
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

      return h('div', { className: 'caileme-panel', role: 'region', 'aria-labelledby': 'cm-page-title' },
        h('style', null, styles),
        h('div', { className: 'cm-layout' },
          h('header', { className: 'cm-header' },
            h('div', { className: 'cm-line cm-between' },
              h('h1', { id: 'cm-page-title' }, t('title')),
              button(t('refresh'), { disabled: busy, onClick: () => void run() })),
            h('p', { className: 'cm-status cm-error', role: 'alert' }, notice?.error && t(notice.key)),
            h('p', { className: 'cm-status cm-muted', role: 'status' }, busy ? t(state ? 'working' : 'loading') : notice && !notice.error && t(notice.key)),
            busy && h('progress', { className: 'cm-progress', 'aria-label': t(state ? 'working' : 'loading') }),
          ),
          state && h('div', { className: 'cm-stack', 'aria-busy': busy },
            h(Radar, { state, t, locale, run, busy }),
            h(Claim, { records: state.records, plan, t, locale, run, busy }),
            h(Resource, { resource: state.resource, t, locale, run, busy }),
            h(Report, { report: state.report, t, locale })),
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
