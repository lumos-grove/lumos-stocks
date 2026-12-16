function longTerm() {
  const flow = data.cashFlow,
    overview = $('#view-overview');
  const monthly = flow.annualGross / 12,
    target = flow.targetMonthly || 3000, // 同财务目标页的固定月分红目标
    progress = (monthly / target) * 100;
  const month = data.dataDate.slice(0, 7);
  const receipts = flow.received.filter((x) => x.date.startsWith(month)).reduce((n, x) => n + x.net, 0);
  const next = [...flow.announced].sort((a, b) =>
    (a.payDate || '9999').localeCompare(b.payDate || '9999'),
  )[0];
  const link = (href, label, value, detail) =>
    `<a href="#${href}"><span>${label} ↗</span><strong>${value}</strong><small>${detail}</small></a>`;
  const year = Number(data.dataDate.slice(0, 4));
  const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const expenses = [
    { label: '话费', frequency: '每月', unit: '个月', periods: 12, price: 18 },
    { label: '咖啡', frequency: '每天', unit: '杯', periods: days, price: 12 },
    { label: '理发', frequency: '每月', unit: '个月', periods: 12, price: 10 },
    { label: '吃饭', frequency: '每天', unit: '天', periods: days, price: 60 },
    { label: '购物', frequency: '每年', periods: 1, price: 2000 },
  ];
  const available = Math.round(flow.annualGross * 100);
  function allocate() {
    let left = available;
    const items = expenses.map((item) => {
      const total = item.price * item.periods * 100;
      const covered = Math.min(left, total);
      left -= covered;
      return { ...item, total, covered };
    });
    const done = items.filter((item) => item.covered === item.total).length;
    const current = items[done];
    const budget = items.reduce((n, item) => n + item.total, 0);
    let focus = `<strong>全部已覆盖</strong><h3>全年开销已覆盖</h3><p>五项合计 ${money(budget / 100, 0)}，剩余 ${money(left / 100)}。</p>`;
    if (current) {
      const { label, frequency, price, unit, periods, total, covered } = current;
      const percent = Math.min(99.99, (100 * covered) / total);
      focus = `<div class="lt-line"><strong>${covered ? '正在积攒' : '下一项目标'}</strong><span>第 ${done + 1} 项</span></div>
        <div class="lt-line lt-focus"><h3>${label}</h3><b>${number(percent)}%</b></div>
        <div class="lt-track"><i style="width:${percent}%"></i></div>
        <div class="lt-line"><span>已分配 ${money(covered / 100)}</span><span>全年 ${money(total / 100, 0)}</span></div>
        <p>${frequency} ${price} 元${unit ? `，可覆盖 ${Math.floor(covered / (price * 100))} / ${periods} ${unit}` : ''}</p>
        <b>还差 ${money((total - covered) / 100)}</b>`;
    }
    const list = items
      .map((item) => {
        const active = item === current && item.covered > 0;
        const complete = item.covered === item.total;
        return `<li class="${complete ? 'covered' : active ? 'saving' : ''}"><span>${item.label}</span><span>${money(item.total / 100, 0)} / 年</span><b>${complete ? '已覆盖' : active ? '积攒中' : '待开始'}</b></li>`;
      })
      .join('');
    return `<article>${focus}</article><article><div class="lt-line"><strong>全部项目</strong><span>已覆盖 ${done} / ${items.length} 项</span></div><ol>${list}</ol><div class="lt-line"><b>全年合计</b><b>${money(budget / 100, 0)}</b></div></article>`;
  }
  overview.insertAdjacentHTML(
    'afterbegin',
    `<div class="lt-switch"><button data-mode="quiet">长期投资</button><button data-mode="market">行情总览</button></div>
    <div id="lt-home">
      <section class="lt-lead"><div><small>分红覆盖进度　 /　 ${esc(month)}</small><h2>${money(monthly)} <span>月均参考</span></h2>
      <div class="lt-track"><i style="width:${Math.min(progress, 100)}%"></i></div>
      <div class="lt-line"><span>每月目标 ${money(target, 0)}</span><b>${number(progress)}%</b></div></div>
      <div><b>年度税前分红参考　${money(flow.annualGross)}</b><p>股票按 ${flow.referenceYear} 年派息，ETF 按近 12 个月派息，均以现有份额折算。实际到账月份和金额会有变化。</p><a href="#goals">查看财务目标 ↗</a></div></section>
      <div class="lt-trio">${link('cashflow', '本月净实收', money(receipts), '当前持仓 · 累计 ' + money(flow.receivedNet))}${link('cashflow', '已公告待到账', money(flow.announcedGrossIfHeld), next ? `${esc(next.payDate || '日期待定')} · ${esc(next.name)}` : '暂无待到账分红')}${link('goals', '证券账户累计入金', money(data.stats.investedCapital, 0), '光大证券与东方财富，含账户闲置资金')}</div>
      <section class="lt-expenses" aria-label="日常开销覆盖进度">
        <h2>分红能付哪些日常开销？</h2>
        <p>按年度税前分红参考额 ${money(available / 100)} 依次分配，覆盖全年后再计入下一项。</p>
        <div class="lt-expense-grid">${allocate()}</div>
      </section>
      <details class="lt-routine"><summary>复盘节奏</summary><p>收盘后核对成交和到账。周末集中读重要公告，每月检查资金与行业占比。财报发布后复核分红能力，遇到重大变化及时处理。</p></details>
    </div>`,
  );
  function mode(name) {
    const quiet = name === 'quiet';
    for (const node of overview.children) {
      if (node.matches('.lt-switch')) continue;
      const hide = node.id === 'lt-home' ? !quiet : quiet;
      if (hide) node.style.setProperty('display', 'none', 'important');
      else node.style.removeProperty('display');
    }
    if (!quiet && !overview.hidden) requestAnimationFrame(drawReturnChart);
    $$('.lt-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === name)));
  }
  $$('.lt-switch button').forEach(
    (b) =>
      (b.onclick = () => {
        mode(b.dataset.mode);
        localStorage.setItem('lumos.home', b.dataset.mode);
      }),
  );
  mode(localStorage.getItem('lumos.home') === 'market' ? 'market' : 'quiet');
}
longTerm();
