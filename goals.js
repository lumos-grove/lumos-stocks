(() => {
  const local = !!document.querySelector('meta[name="local-budget"]');
  const monthlyDividend = 3000,
    monthlySaving = 10000,
    monthlyDraw = 3000,
    rate = 0.04;
  routes.push('goals');
  routeNames.goals = '财务目标';
  $('.nav-list').insertAdjacentHTML(
    'beforeend',
    '<a href="#goals" data-route="goals"><span class="nav-index"></span>财务目标</a>',
  );
  $('.site-footer').insertAdjacentHTML(
    'beforebegin',
    `<section class="view" id="view-goals" data-view="goals" aria-labelledby="goals-title" hidden>
    <header class="page-heading"><div><h1 id="goals-title">财务目标<small>（以月花销${monthlyDividend}记）</small></h1></div><p>截至 ${esc(data.dataDate)}</p></header>
    <div id="goal-body">正在核对年初持仓…</div></section>`,
  );
  const host = $('#goal-body');
  const req = new XMLHttpRequest();
  req.open('GET', 'goals.json');
  req.responseType = 'json';
  req.onerror = () => {
    host.textContent = '规划数据暂时无法读取，请刷新页面。';
  };
  function show(plan) {
    if (!plan || plan.date !== data.dataDate) return req.onerror();
    const flow = data.cashFlow,
      start = data.dataDate.slice(0, 4) + '-01-01';
    const divs = [...flow.received, ...flow.closed].filter((r) => {
      const day = (r.date + ' ' + (r.dateNote || '')).match(/\d{4}-\d{2}-\d{2}/)?.[0];
      return day >= start && day <= data.dataDate;
    });
    const net = Math.round(divs.reduce((sum, r) => sum + r.net, 0) * 100) / 100;
    const closedNet = divs.filter((r) => flow.closed.includes(r)).reduce((sum, r) => sum + r.net, 0);
    const currentNet = net - closedNet;
    const profit =
      plan.openingProfit == null || data.stats.totalPnl == null
        ? null
        : Math.round((data.stats.totalPnl - plan.openingProfit) * 100) / 100;
    const capital = plan.capital;
    const required = (monthlyDraw * 12) / rate;
    const draw = (capital * rate) / 12;
    function row(id, title, label, value, target, detail) {
      const pct = value === null ? null : (value / target) * 100;
      const gap =
        value === null ? '年初价格待核对' : value >= target ? '已达到目标' : `还差 ${money(target - value)}`;
      return `<article class="goal-row"><header><h2><em>${id}</em>${title}</h2><b>${pct === null ? '待核对' : number(pct) + '%'}</b></header>
        <div class="goal-amount">${value === null ? '—' : money(value)} <small>/ ${money(target, 0)} · ${label}</small></div>
        <div class="goal-bar"><i style="width:${Math.max(0, Math.min(pct || 0, 100))}%"></i></div>
        <p>${detail} ${gap}。</p></article>`;
    }
    host.innerHTML =
      `<div class="goal-layout" id="goal-results">` +
      row(
        '01',
        '分红覆盖日常生活',
        '年内净分红',
        net,
        monthlyDividend * 12,
        `折合每月目标 ${money(monthlyDividend)}。按现有持仓，全年税前分红参考 ${money(flow.annualGross)}，月均 ${money(flow.annualGross / 12)}。<a href="#cashflow">查看分红</a> ·`,
      ) +
      row(
        '02',
        '投资总收益追平结余目标',
        '年内总收益',
        profit,
        monthlySaving * 12,
        `折合每月结余 ${money(monthlySaving)}。年内投资收益已含分红及盈亏变动，扣除台账税费，部分费用暂估。`,
      ) +
      row(
        '03',
        '按 4% 年提款率覆盖生活费',
        local ? '长期投资规划本金' : '证券账户累计入金',
        capital,
        required,
        `每月目标 ${money(monthlyDraw)}，全年 ${money(monthlyDraw * 12)}。按当前本金估算，月均可提 ${money(draw)}。`,
      ) +
      `<details class="goal-basis"><summary>查看计算依据与统计范围</summary>
      <p>统计期为 ${start} 至 ${data.dataDate}。首页当前持仓累计净分红 ${money(flow.receivedNet)}，扣除统计期外 ${money(flow.receivedNet - currentNet)}，加上本年已清仓股票估算净分红 ${money(closedNet)}，合计 ${money(net)}。待到账不计入，部分到账日期按记录估计。</p>
      <p>${profit === null ? '暂无完整的期初盈亏。' : `年内投资收益 = 已记录总盈亏 ${money(data.stats.totalPnl)} − 上年末累计盈亏 ${money(plan.openingProfit)}。`}包含股票、场内 ETF 及已清仓 REIT，排除新增本金，不再另加分红。未计场外基金和存款收益。</p>
      </details></div>`;
  }
  if (local) {
    req.onload = () => show(req.response);
    req.send();
  } else {
    show({
      date: data.dataDate,
      openingProfit: data.stats.openingProfit,
      capital: data.stats.investedCapital,
    });
  }
})();
