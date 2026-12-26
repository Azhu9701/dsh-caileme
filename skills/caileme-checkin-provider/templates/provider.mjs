// 采了么用户级签到 provider 模板。
// 放在：~/.dsh/profiles/<profile>/caileme/checkin-providers/<id>.mjs
// 引擎会按文件 mtime 自动加载：默认导出工厂函数（收到 { now, fetch, home, env }）或直接导出对象。
//
// 硬规则（照 SKILL.md）：
//  - 凭据只在本文件内存里用一次：不写日志、不进返回值、不落盘、不写回 App；
//  - 只连该服务的 https 域名；先查状态再领，领完回读确认；回读不到 → outcome:'unknown'，不重复提交；
//  - 验证码/二次验证/实名 → 直接 returned failed 并提示手动去 App 签，不绕。

export default function create({ now = Date.now, fetch = globalThis.fetch, home, env = process.env } = {}) {
  const APP_URL = 'https://demo.example.dev/';
  const API = 'https://demo.example.dev/api';

  async function readSession() {
    // TODO: 只读本机该 App 的登录态（cookie / token），仅返回内存值；
    // 没装/没登录时返回 null。不要在这里 console.log 任何凭据。
    return null;
  }

  async function call(path, { method = 'GET', session, body } = {}) {
    // TODO: 按该服务的真实接口拼请求头（referer / UA / 设备头 / cookie）
    throw new Error('not implemented');
  }

  return {
    id: 'demo-wool',              // [a-z0-9-]{1,32}，与 trae / lingxi / astudio 不重名
    name: 'Demo 羊毛',
    unit: '积分',
    url: APP_URL,                 // 签到页「去领取 ↗」的跳转地址
    hint: '去哪登录（例如：打开 Demo App 登录一次）',
    async detect() {
      const session = await readSession();
      return session ? { loggedIn: true, accounts: 1, detail: '本机检测到 1 个账号' } : { loggedIn: false, accounts: 0, detail: '未检测到本机登录' };
    },
    async checkin() {
      const session = await readSession();
      if (!session) return { ok: false, outcome: 'not_logged_in', accounts: [], message: '未检测到本机登录：先去 App 登录一次' };
      // 1) 查今日状态
      // const status = await call('/checkin/status', { session });
      // if (status.checkedIn) return { ok: true, outcome: 'already', accounts: [{ label: '账号 1', outcome: 'already', message: '今天已签' }], message: '今天已签过' };
      // 2) 领取
      // const claim = await call('/checkin/claim', { method: 'POST', session, body: {} });
      // 3) 回读确认；回读不到不要下已签的结论
      // const after = await call('/checkin/status', { session });
      // if (!after.checkedIn) return { ok: true, outcome: 'unknown', accounts: [], message: '已请求领取但回读未见已签，暂不重复提交' };
      // return { ok: true, outcome: 'claimed', credit: 10, accounts: [{ label: '账号 1', outcome: 'claimed', credit: 10, message: '+10' }], message: '账号 1 +10' };
      throw new Error('TODO：实现查状态 → 领取 → 回读');
    },
  };
}
