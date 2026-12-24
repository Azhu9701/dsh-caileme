// 「下次可领时间」：只按渠道周期与本人打卡日期推算，不预测平台活动，不把「可能」写成「保证」。
// 周期口径与 claims.isClaimedInPeriod 一致：day 按天，month 按自然月，其余为一次性（new）或不按周期（limited/other）。

const DAY = 86_400_000;
const OFFSET = 8 * 3_600_000;

/** 北京时间的 YYYY-MM-DD。 */
export function shanghaiToday(now = Date.now()) {
  return new Date(now + OFFSET).toISOString().slice(0, 10);
}

export function addDays(dateStr, days) {
  const t = Date.parse(`${dateStr}T00:00:00+08:00`) + days * DAY;
  return new Date(t + OFFSET).toISOString().slice(0, 10);
}

/**
 * 下一次可领的日期（YYYY-MM-DD）；今天就能领返回 today；不按周期/一次性返回 null。
 * lastClaimDate 为空表示还没领过 → 如果它本来可领，就是今天。
 */
export function nextClaimDate(cycle, lastClaimDate, today) {
  if (cycle === 'day') {
    if (!lastClaimDate || lastClaimDate < today) return today;
    return addDays(today, 1);
  }
  if (cycle === 'month') {
    if (!lastClaimDate || String(lastClaimDate).slice(0, 7) !== today.slice(0, 7)) return today;
    const [year, month] = today.split('-').map(Number);
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
  }
  return null;
}

/** 给界面用的形态：today | date | once | rule */
export function nextClaimInfo(cycle, lastClaimDate, today) {
  if (cycle === 'new') return { kind: 'once' };
  const date = nextClaimDate(cycle, lastClaimDate, today);
  if (!date) return { kind: 'rule' };
  return date === today ? { kind: 'today', date } : { kind: 'date', date };
}
