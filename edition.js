(() => {
  const notes = window.LUMOS_NOTES,
    flow = data.cashFlow,
    stats = data.stats;
  const paths = {
    overview: 'M3 3h7v10H3z M14 3h7v6h-7z M14 13h7v8h-7z M3 17h7v4H3z',
    holdings: 'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 4 18 0 M12 13v3',
    trades: 'M3 7h17l-4-4 M21 17H4l4 4',
    cashflow: 'M4 7h16v12H4z M4 7l13-4v4 M21 11h-6v4h6z',
    lookthrough: 'M11 3a9 9 0 1 0 10 10H11z M15 3v6h6a8 8 0 0 0-6-6z',
    goals: 'M20 12a8 8 0 1 1-8-8 M16 12a4 4 0 1 1-4-4 M12 12l9-9m-4 1v3h3',
    notes: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    fold: 'M3 4h18v16H3z M9 4v16 M16 9l-3 3 3 3',
    more: 'M4 12h1m6 0h1m6 0h1',
  };
  const icon = (key) =>
    `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;
  const nav = $('.nav-list');
  for (const [group, keys] of [
    ['资产', ['overview', 'holdings', 'trades', 'cashflow']],
    ['分析', ['lookthrough', 'goals']],
    ['记录', ['notes']],
  ]) {
    nav.insertAdjacentHTML('beforeend', `<small>${group}</small>`);
    for (const key of keys) {
      const link = $(`[data-route="${key}"]`);
      link.title = routeNames[key];
      link.querySelector('.nav-index').outerHTML = icon(key);
      nav.append(link);
    }
  }
  $('.topbar').insertAdjacentHTML(
    'afterbegin',
    `<button id="fold" aria-label="收起侧栏" aria-controls="sidebar">${icon('fold')}</button>`,
  );
  document.body.insertAdjacentHTML(
    'beforeend',
    `<nav class="dock" aria-label="常用页面">${['overview', 'holdings', 'cashflow', 'notes'].map((k, i) => `<a href="#${k}" data-route="${k}">${icon(k)}${['总览', '持仓', '分红', '笔记'][i]}</a>`).join('')}<button id="more-nav">${icon('more')}更多</button></nav><div id="read-line"></div>`,
  );
  const more = $('#more-nav');
  more.insertAdjacentHTML('afterend', `<nav id="dock-extra" aria-label="更多页面" hidden>${['trades', 'lookthrough', 'goals'].map(k => `<a href="#${k}" data-route="${k}">${icon(k)}${routeNames[k]}</a>`).join('')}</nav>`);
  const extra = $('#dock-extra');
  more.setAttribute('aria-controls', extra.id);
  function showExtra(open) {
    extra.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
  }
  showExtra(false);
  more.onclick = () => showExtra(extra.hidden);
  document.addEventListener('click', (e) => {
    if (!more.contains(e.target)) showExtra(false);
  });
  window.addEventListener('hashchange', () => showExtra(false));
  window.addEventListener('resize', () => {
    if (window.innerWidth > 860) showExtra(false);
  });
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) closeSidebar();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !extra.hidden) {
      showExtra(false);
      more.focus();
    }
  });
  function fold(value) {
    document.body.classList.toggle('folded', value);
    $('#fold').setAttribute('aria-expanded', String(!value));
    $('#fold').title = value ? '展开侧栏' : '收起侧栏';
    $('#fold').setAttribute('aria-label', $('#fold').title);
    if (!$('#view-overview').hidden) requestAnimationFrame(drawReturnChart);
  }
  $('#fold').onclick = () => {
    fold(!document.body.classList.contains('folded'));
    localStorage.setItem('lumos.folded', String(document.body.classList.contains('folded')));
  };
  // A single summary line and a paired chart and calendar.
  const daily = window.LUMOS_PERFORMANCE?.dailyPnl;
  const metrics = [
    ['持仓市值', money(stats.marketTotal), `成本 ${money(stats.costTotal)}`, 'holdings'],
    [
      '已记录总盈亏',
      signedMoney(stats.totalPnl),
      `持仓浮盈亏 ${signedMoney(stats.pnl)}`,
      'trades',
      stats.totalPnl,
    ],
    [
      '交易日盈亏',
      daily ? signedMoney(daily.amount) : '—',
      daily?.date || '暂无数据',
      'holdings',
      daily?.amount,
    ],
    ['累计分红净额', money(flow.lifetimeNet), '含已清仓 · 部分税款暂估', 'cashflow'],
  ];
  $('#overview-metrics').innerHTML = metrics
    .map(
      ([name, val, hint, href, n]) =>
        `<a href="#${href}"><span>${name} <i>↗</i></span><strong class="${n == null ? '' : pnlClass(n)}">${val}</strong><small>${hint}</small></a>`,
    )
    .join('');
  $('.overview-summary-grid').before($('#overview-metrics'));
  $('.overview-summary-grid').prepend($('.return-panel'));
  $$('.pnl-calendar-modes button').forEach((b, i) => {
    b.title = b.textContent;
    b.textContent = ['日', '月', '年'][i];
  });
  const upcoming = [...flow.announced].sort((a, b) =>
    (a.payDate || '9999').localeCompare(b.payDate || '9999'),
  );
  const jump = (text, id) => `<a class="jump" href="#${id}">${text} ↗</a>`;
  $('.dashboard-grid').insertAdjacentHTML(
    'beforeend',
    `<div class="daily-journal"><section><header><h2>分红日程</h2>${jump('现金流', 'cashflow')}</header>
    ${
      upcoming
        .slice(0, 3)
        .map(
          (item) =>
            `<a href="#cashflow"><time>${item.payDate?.slice(5) || '待定'}</time><span>${esc(item.name)}</span><b>${money(item.grossIfHeld)}</b></a>`,
        )
        .join('') || '<p>暂无待到账公告</p>'
    }
    <small>按公告发放日排列，金额为当前持仓税前估算。</small></section>
    <section><header><h2>近期笔记</h2>${jump('全部笔记', 'notes')}</header>${notes
      .slice(0, 3)
      .map(
        (n) =>
          `<a href="#notes/${n.id}"><time>${n.date.slice(5)}</time><span>${esc(n.title)}</span><i>↗</i></a>`,
      )
      .join('')}</section></div>`,
  );
  if (window.ResizeObserver)
    new ResizeObserver(() => {
      if (!$('#view-overview').hidden) drawReturnChart();
    }).observe($('.return-chart-wrap'));
  // Let the existing sort controls remain the source of truth across breakpoints.
  const sort = $('#holding-sort'),
    order = $('#holding-sort-direction');
  for (const el of [sort, order]) {
    const pref = localStorage.getItem(el.id);
    if ([...el.options].some((o) => o.value === pref)) el.value = pref;
    el.onchange = () => localStorage.setItem(el.id, el.value);
  }
  const list = $('#holdings-list');
  function sortable() {
    for (const head of list.querySelectorAll('.holdings-table-head')) {
      head.removeAttribute('aria-hidden');
      for (const [index, key] of [
        [1, 'shares'],
        [3, 'market'],
        [4, 'pnlPct'],
        [5, 'dailyPnl'],
      ]) {
        const cell = head.children[index],
          active = sort.value === key;
        cell.innerHTML = `<button type="button" data-sort="${key}" title="${sort.querySelector(`[value="${key}"]`).textContent}">${index === 4 ? '盈亏率' : cell.textContent} ${active ? (order.value === 'desc' ? '↓' : '↑') : '↕'}</button>`;
      }
    }
  }
  list.onclick = (e) => {
    const btn = e.target.closest('[data-sort]');
    if (!btn) return;
    const key = btn.dataset.sort;
    order.value = sort.value === key && order.value === 'desc' ? 'asc' : 'desc';
    sort.value = key;
    sort.onchange();
    order.onchange();
    renderHoldings();
  };
  new MutationObserver(sortable).observe(list, { childList: true });
  renderHoldings();
  $('.lookthrough-sources').open = false;
  const reader = $('#note-reader');
  function progress() {
    if (reader.hidden) return;
    const distance = Math.max(1, reader.offsetTop + reader.offsetHeight - innerHeight);
    $('#read-line').style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / distance))})`;
  }
  function navigate() {
    const reading = !reader.hidden;
    document.body.classList.toggle('reading', reading);
    $('#more-nav').classList.toggle('selected', ['#lookthrough', '#trades', '#goals'].includes(location.hash));
    fold(localStorage.getItem('lumos.folded') === 'true');
    if (!reading || reader.querySelector('.endnotes')) return;
    const ix = notes.findIndex((n) => location.hash === `#notes/${n.id}`);
    const adjacent = (n, label) =>
      n ? `<a href="#notes/${n.id}"><small>${label}</small>${esc(n.title)}</a>` : '';
    reader.insertAdjacentHTML(
      'beforeend',
      `<nav class="endnotes">${adjacent(notes[ix + 1], '← 较早一篇')}${adjacent(notes[ix - 1], '较新一篇 →')}<a href="#notes">返回笔记列表</a></nav>`,
    );
    $('.note-back').insertAdjacentHTML(
      'afterend',
      '<div class="read-tools"><button id="size">大字</button><button id="focus-mode">专注阅读</button><button id="copy-note">复制链接</button></div>',
    );
    const update = () => {
      $('#size').textContent = reader.classList.contains('large') ? '标准字号' : '大字';
      $('#focus-mode').textContent = document.body.classList.contains('focus-mode') ? '退出专注' : '专注阅读';
    };
    $('#size').onclick = () => {
      reader.classList.toggle('large');
      update();
      progress();
    };
    $('#focus-mode').onclick = () => {
      document.body.classList.toggle('focus-mode');
      update();
      progress();
    };
    $('#copy-note').onclick = async (e) => {
      const button = e.currentTarget;
      try {
        await navigator.clipboard.writeText(location.href);
        button.textContent = '已复制';
      } catch {
        window.prompt('复制本地链接', location.href);
      }
    };
    update();
    requestAnimationFrame(progress);
  }
  addEventListener('scroll', progress, { passive: true });
  addEventListener('resize', progress);
  addEventListener('hashchange', navigate);
  addEventListener('popstate', navigate);
  setRoute();
  navigate();
})();
