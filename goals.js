(() => {
  const local = !!document.querySelector('meta[name="local-budget"]');
  const storageKey = 'lumos.budget.v1';
  routes.push('goals');
  routeNames.goals = '财务目标';
  $('.nav-list').insertAdjacentHTML(
    'beforeend',
    '<a href="#goals" data-route="goals"><span class="nav-index"></span>财务目标</a>',
  );
  $('.site-footer').insertAdjacentHTML(
    'beforebegin',
    `<section class="view" id="view-goals" data-view="goals" aria-labelledby="goals-title" hidden>
    <header class="page-heading"><div><h1 id="goals-title">财务目标</h1></div><p>截至 ${esc(data.dataDate)} · ${local ? '本地预算' : '个人预算仅保存在此浏览器'}</p></header>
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
    const fields = [
      ['life', '日常生活费 · 元/月', plan.life],
      ['saving', '全年结余 · 元', plan.saving],
      ['spending', '全部开支 · 元/月', plan.spending],
      ['capital', '长期投资资产 · 元', plan.capital],
      ['rate', '参考提款率 · %', plan.rate],
    ];
    host.innerHTML = `<div class="goal-layout"><div id="goal-results" aria-live="polite"></div>
      <form id="goal-form"><header><h2>调整假设</h2><button type="reset">${local ? '还原预算' : '清除预算'}</button></header>
      ${fields.map(([id, title, value]) => `<label>${title}<input id="goal-${id}" name="${id}" type="number" inputmode="decimal" min="${id === 'capital' ? 0 : 0.01}" step="0.01" max="${id === 'rate' ? 100 : 9999999999}" value="${value}" required></label>`).join('')}
      <p>全部开支已含日常生活费。${local ? '若常规收入不变，调整全部开支时会同步调整全年结余。' : '全年结余按常规收入减去全部开支计算。'}</p><p id="budget-status">${local ? '仅在本页试算，刷新后恢复预算。' : '输入后自动保存在此浏览器，不上传预算。'}</p></form></div>`;
    const form = $('#goal-form'),
      out = $('#goal-results');
    if (!local) {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
        for (const [name] of fields)
          if (Number.isFinite(saved[name])) form.elements[name].value = saved[name];
      } catch {
        $('#budget-status').textContent = '本次仅可临时试算。';
      }
    }
    function render() {
      const [life, saving, spending, capital, rate] = fields.map(
        ([name]) => form.elements[name].valueAsNumber,
      );
      if (
        (local && !form.checkValidity()) ||
        [...form.elements].some((el) => el.value && !el.validity.valid) ||
        spending < life
      ) {
        out.textContent =
          spending < life
            ? '全部开支应包含日常生活费，请核对两项金额。'
            : '请填写有效金额。全年结余须大于零，提款率须在 0 到 100% 之间。';
        return;
      }
      function row(id, title, label, value, target, detail, strict = false) {
        if (!Number.isFinite(target) || Number.isNaN(value)) {
          const prompts = {
            '01': '填入日常生活费，查看分红覆盖率。',
            '02': '填入全年结余，比较含分红的投资收益。',
            '03': '填入全部开支、长期投资资产和提款率，试算提款能力。',
          };
          return `<article class="goal-row"><header><h2><em>${id}</em>${title}</h2></header><div class="goal-amount">${Number.isFinite(value) ? money(value) : '—'} <small>${label}</small></div><p>${prompts[id]}</p></article>`;
        }
        const pct = value === null ? null : (value / target) * 100;
        const done = strict ? value > target : value >= target;
        return `<article class="goal-row"><header><h2><em>${id}</em>${title}</h2><b>${pct === null ? '待核对' : number(pct) + '%'}</b></header>
        <div class="goal-amount">${value === null ? '—' : money(value)} <small>/ ${strict ? '超过 ' : ''}${money(target, 0)} · ${label}</small></div>
        <div class="goal-bar"><i style="width:${Math.max(0, Math.min(pct || 0, 100))}%"></i></div>
        <p>${value === null ? '年初价格资料不完整' : done ? '已达到当前目标' : strict && value === target ? '刚好持平，尚未超过开支' : `还差 ${money(target - value)}`} · ${detail}</p></article>`;
      }
      const annual = spending * 12,
        capacity = Math.round(capital * rate) / 100;
      out.innerHTML =
        row(
          '01',
          '分红覆盖日常生活',
          '年内净分红',
          net,
          life * 12,
          `折合每月目标 ${money(life)}。按现有持仓，全年税前分红参考 ${money(flow.annualGross)}，月均 ${money(flow.annualGross / 12)}。<a href="#cashflow">查看分红</a>`,
        ) +
        row(
          '02',
          '投资总收益追平全年结余',
          '年内总收益',
          profit,
          saving,
          `全年结余折合每月 ${money(saving / 12)}。年内收益包含分红、已实现盈亏和浮盈亏变动，已扣台账税费，部分费用暂估。`,
        ) +
        row(
          '03',
          '提款能力超过全部开支',
          '年度提款情景',
          capacity,
          annual,
          `按 ${number(rate)}% 估算，每月可提 ${money(capacity / 12)}，长期投资资产需超过 ${money((annual * 100) / rate)}。已花用的分红计入提款额。`,
          true,
        ) +
        `<details class="goal-basis"><summary>查看计算依据与统计范围</summary>
      <p>统计期为 ${start} 至 ${data.dataDate}。首页当前持仓累计净分红 ${money(flow.receivedNet)}，扣除统计期外 ${money(flow.receivedNet - currentNet)}，加上本年已清仓股票估算净分红 ${money(closedNet)}，合计 ${money(net)}。待到账不计入，部分到账日期按记录估计。</p>
      <p>${profit === null ? '暂无完整的期初盈亏。' : `年内投资收益 = 已记录总盈亏 ${money(data.stats.totalPnl)} − 上年末累计盈亏 ${money(plan.openingProfit)}。`}包含股票、场内 ETF 及已清仓 REIT，排除新增本金，不再另加分红。未计场外基金和存款收益。</p>
      <p>${local ? '长期投资资产默认使用证券账户累计入金加场外基金的规划本金，已排除备用金，未按账户实时净值调整。' : '长期投资资产应扣除备用金。'}提款率用于情景测算，实际可持续性受投资期限、市场波动、通胀及税费影响。</p></details>`;
    }
    form.onsubmit = (e) => e.preventDefault();
    form.oninput = (e) => {
      if (local && e.target.name === 'spending' && e.target.validity.valid) {
        form.elements.saving.value = (plan.saving + 12 * (plan.spending - e.target.valueAsNumber)).toFixed(2);
      }
      if (!local) {
        const values = Object.fromEntries(fields.map(([name]) => [name, form.elements[name].valueAsNumber]));
        try {
          localStorage.setItem(storageKey, JSON.stringify(values));
        } catch {
          $('#budget-status').textContent = '此浏览器无法保存预算，本次仅可临时试算。';
        }
      }
      render();
    };
    form.onreset = () => {
      if (!local) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          $('#budget-status').textContent = '请在浏览器设置中清除此站点的数据。';
        }
      }
      queueMicrotask(render);
    };
    render();
  }
  if (local) {
    req.onload = () => show(req.response);
    req.send();
  } else {
    show({
      date: data.dataDate,
      openingProfit: data.stats.openingProfit,
      life: '',
      saving: '',
      spending: '',
      capital: '',
      rate: 4,
    });
  }
})();
