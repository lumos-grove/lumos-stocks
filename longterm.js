function longTerm() {
  const flow = data.cashFlow,
    overview = $('#view-overview');
  const monthly = flow.annualGross / 12,
    target = flow.targetMonthly || 3000, // 同财务目标页的固定月分红目标
    progress = (monthly / target) * 100;
  const month = data.dataDate.slice(0, 7);
  const receipts = [...flow.received, ...flow.closed].filter((x) => x.date.includes(month)).reduce((n, x) => n + x.net, 0);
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
    <button class="annual-entry" type="button" data-open-annual aria-haspopup="dialog" aria-controls="annual-dialog">
      <span class="annual-entry-badge">2026 年度回顾</span>
      <span class="annual-entry-text"><strong>我把时间买回来了一点</strong><small>投资第一年的收益、低点、分红与方向</small></span>
      <span class="annual-entry-arrow">点击翻阅 →</span>
    </button>
    <div id="lt-home">
      <section class="lt-lead"><div><small>分红覆盖进度　 /　 ${esc(month)}</small><h2>${money(monthly)} <span>月均参考</span></h2>
      <div class="lt-track"><i style="width:${Math.min(progress, 100)}%"></i></div>
      <div class="lt-line"><span>每月目标 ${money(target, 0)}</span><b>${number(progress)}%</b></div></div>
      <div><b>年度税前分红参考　${money(flow.annualGross)}</b><p>股票按 ${flow.referenceYear} 年派息，ETF 按近 12 个月派息，均以现有份额折算。实际到账月份和金额会有变化。</p><a href="#goals">查看财务目标 ↗</a></div></section>
      <div class="lt-trio">${link('cashflow', '本月净实收', money(receipts), '累计分红净额 ' + money(flow.lifetimeNet) + '（含已清仓，税款暂估）')}${link('cashflow', '已公告待到账', money(flow.announcedGrossIfHeld), next ? `${esc(next.payDate || '日期待定')} · ${esc(next.name)}` : '暂无待到账分红')}${link('goals', '证券账户累计入金', money(data.stats.investedCapital, 0), '光大证券与东方财富，含账户闲置资金')}</div>
      <section class="lt-expenses" aria-label="日常开销覆盖进度">
        <h2>分红能付哪些日常开销？</h2>
        <p>按年度税前分红参考额 ${money(available / 100)} 依次分配，覆盖全年后再计入下一项。</p>
        <div class="lt-expense-grid">${allocate()}</div>
      </section>
      <details class="lt-routine"><summary>复盘节奏</summary><p>收盘后核对成交和到账。周末集中读重要公告，每月检查资金与行业占比。财报发布后复核分红能力，遇到重大变化及时处理。</p></details>
    </div>`,
  );
  const alerts = data.poolAlerts;
  if (alerts?.items?.length) {
    const guides = [
      ['pb', '工商银行 中国银行 招商银行', '银行依靠资本开展信贷业务。结合 ROE、净息差和不良率，判断净资产能否持续创造利润。'],
      ['pb', '中国人保', '投资损益会放大当期利润波动。先看股价相对净资产的位置，再核对财险综合成本率和偿付能力。'],
      ['pb', '中国平安', '保险资产和负债期限长，单期利润易波动。还要核对寿险内含价值和新业务价值。'],
      ['pb', '中信证券 国泰海通', '券商盈利随交易活跃度波动，结合资本回报和杠杆水平看市净率。'],
      ['pb', '中国石油 中国海油 中国石化 中国神华 中煤能源 中粮糖业 中国铝业 云铝股份 紫金矿业 海螺水泥', '商品周期会让利润高点的 PE 显得很低。用 PB 辅助定位，再看成本、库存和资产减值风险。'],
      ['dy', '招商公路 山东高速 粤高速A', '收费公路的现金分配直接影响收息回报，需结合剩余收费年限和改扩建支出。'],
      ['dy', '长江电力 国投电力 中国广核 中国核电 上港集团 招商港口 中国移动 中国电信 洪城环境 首创环保 中国国贸', '从长期收息角度先比较历史派息回报，再核对现金回款、资本开支和派息能否持续。'],
      ['pe', '伊利股份 安琪酵母 云南白药 华润三九 山西汾酒 五粮液 青岛啤酒 恒瑞医药 鱼跃医疗 华东医药 白云山 格力电器 海尔智家 美的集团 分众传媒 中创智领', '盈利能力和竞争优势较难从账面资产看全。用近十二个月利润衡量价格，同时核对利润周期及一次性损益。'],
      ['pe', '比亚迪', '盈利增速对估值影响较大，PE 需结合销量、利润率与竞争格局解读。'],
      ['pb', '隆基绿能 牧原股份', '利润容易随行业周期剧烈波动。PB 仅作辅助，还要核对产能、单位成本和资产减值风险。'],
      [null, '广誉远', '优先核对持续盈利和回款能力，暂不指定单一估值指标。'],
    ];
    const labels = {pe: 'PE', pb: 'PB', dy: '股息率'};
    const signals = { jHit: 'J 低位', drawdownHit: '深度回撤', priceHit: '长期低位' };
    function priceBar(item, years) {
      const rank = item.priceRanks?.[years];
      const label = `${years} 年价格分位`;
      if (rank == null) return `<span class="price-rank">${label}<span>历史不足</span></span>`;
      const level = rank <= 1 ? '极低位' : rank <= 10 ? '低位' : rank <= 20 ? '偏低位' : '';
      return `<span class="price-rank${level ? ' is-low' : ''}">${label}<span>${level} ${number(rank)}%</span>
        <span class="price-track" aria-hidden="true" style="--position:${rank}%"></span></span>`;
    }
    const previewLimit = 3;
    function industrySummary(items) {
      if (!items.length || items.some(item => !item.industry)) return '';
      function counts(rows) {
        const totals = new Map();
        for (const {industry} of rows) totals.set(industry, (totals.get(industry) || 0) + 1);
        return [...totals].sort((a, b) => b[1] - a[1]);
      }
      const top = counts(items).slice(0, 3);
      const other = items.length - top.reduce((sum, [, n]) => sum + n, 0);
      if (other) top.push(['其他', other]);
      const parts = top.map(([name, n]) => `<span>${esc(name)} ${n} 家</span>`);
      const oversold = items.filter(item => item.jHit);
      const [leader, n] = counts(oversold)[0] || [];
      const hint = n >= 3 && n * 2 >= oversold.length
        ? `<strong>J 低位共 ${oversold.length} 家，其中${esc(leader)} ${n} 家</strong>` : '';
      return `<div class="alert-industries">${parts.join('')}${hint}</div>`;
    }
    // Weight ranks rather than raw values, which use different scales.
    const weights = [50, 25, 25]; // J percentile, dividend yield, ROE
    const candidates = alerts.items.map(item => {
      const months = Number(item.period.slice(5, 7));
      const roe = item.roeBasis === '累计' ? item.roe * 12 / months : item.roe;
      const metrics = [item.percentile, -item.yieldPct, -roe];
      const complete = [item.percentile, item.yieldPct, item.roe, roe].every(Number.isFinite);
      return {item, metrics, complete};
    });
    const peers = candidates.filter(row => row.complete);
    const ranked = candidates.map(({item, metrics, complete}) => {
      const [key, , reason] = guides.find(([, names]) => names.split(' ').includes(item.name)) || [null, '', '企业类型尚待核对。'];
      const focus = key && item[key + 'Percentile'] != null ? key : null;
      const total = complete ? metrics.reduce((sum, value, i) => sum + weights[i] * peers.reduce((n, peer) => {
        const other = peer.metrics[i];
        return n + (other < value ? 1 : other === value ? 0.5 : 0);
      }, 0), 0) : Infinity;
      const hits = Object.keys(signals).filter(signal => item[signal]);
      return {item, key, focus, reason, total, hits};
    }).sort((a, b) => a.total - b.total || a.item.percentile - b.item.percentile || a.item.code.localeCompare(b.item.code));
    const preview = ranked.filter(row => row.item.jHit).slice(0, previewLimit);
    const ordered = [...preview, ...ranked.filter(row => !preview.includes(row))];
    const items = ordered.map(({item, key, focus, reason, hits}) => {
      const ranks = Object.entries(labels).map(([id, label]) => {
        const rank = item[id + 'Percentile'];
        return `<span class="rank-cell${focus === id ? ' main-rank' : ''}"><small>${label}分位${focus === id ? '<em>主看</em>' : ''}</small>${rank == null ? '—' : number(rank) + '%'}</span>`;
      }).join('');
      const samples = Object.entries(labels).map(([id, label]) => `${label} ${item[id+'Months'] ?? '—'} 个月`).join('，');
      const stage = !item.jHit ? '未触发' : item.newLow ? '新低' : item.percentile <= 1 ? '极低' : item.percentile <= 5 ? '低位' : '偏低';
      const period = item.period.slice(0, 4) + ({'03': '一季', '06': '半年', '09': '前三季', '12': '全年'})[item.period.slice(5, 7)];
      const delta = Math.round((item.yieldPct - alerts.medianYield) * 100) / 100;
      const relative = delta === 0 ? '与全池中位数持平' : `比全池中位数${delta > 0 ? '高' : '低'} ${number(Math.abs(delta))} 个百分点`;
      const direction = item.j > item.previousJ ? '回升至' : item.j < item.previousJ ? '降至' : '持平于';
      const comparison = item.roeChange == null ? '缺少可比同期数据' : Math.abs(item.roeChange) < 0.005 ? '与上年同期基本持平' :
        `较上年同期的 ${number(item.priorRoe)}% ${item.roeChange > 0 ? '上升' : '下降'} ${number(Math.abs(item.roeChange))} 个百分点`;
      return `<li><details class="alert-stock"><summary class="alert-grid">
        <span><strong>${esc(item.name)}</strong><small>${esc(item.code)}</small></span>
        <span class="alert-close">${number(item.close)}</span>
        <span>${item.jHit ? `<b>${number(item.percentile)}%</b>` : `${number(item.percentile)}%`}<small>${stage}</small></span>
        <span>${number(item.yieldPct)}%<small class="yield-rank" title="全池股息率排名，按显示值并列">${item.yieldRank} / ${alerts.poolSize} 名</small></span>
        <span>${number(item.roe)}%<small>${esc(item.roeBasis)}</small></span>
        <span class="alert-signal">${hits.map(key => `<strong class="${key}">${signals[key]}</strong>`).join('')}
          ${item.drawdownRatio == null ? '回撤数据暂缺' : `回撤 ${number(item.drawdown)}% <span>占历史最大 ${number(item.drawdownRatio)}%</span>`}</span>
        <span class="price-strip">${priceBar(item, 3)}${priceBar(item, 5)}</span>
        <span class="valuation-strip">${ranks}</span>
      </summary><div class="alert-reading">
        <p><strong>价格位置</strong>圆点越靠左，当前股价在历史上越低。绿色区间为最低 20%。价格分位只反映历史位置，估值还要结合盈利与分红判断。</p>
        ${item.drawdownRatio == null ? '' : `<p><strong>近三年含息回撤</strong>自 ${esc(item.peakDate)} 高点回落 ${number(item.drawdown)}%。此前最大回撤 ${number(item.maxDrawdown)}%（${esc(item.worstPeak)} 至 ${esc(item.worstTrough)}），提醒线为 ${number(item.maxDrawdown * 0.8)}%。</p>`}
        <p><strong>${focus ? '主看 ' + labels[focus] : '估值参考'}</strong>${reason}${key && !focus ? '该指标当前无有效分位，暂不高亮。' : ''}</p>
        <p><strong>有效样本</strong>${samples}。PE、PB 分位越低，估值倍数越低。股息率分位越高，当前股息率相对历史越高。</p>
        <p><strong>收盘价</strong>${number(item.close)} 元，PE（TTM）${item.pe == null ? '—' : number(item.pe) + ' 倍'}，PB ${item.pb == null ? '—' : number(item.pb) + ' 倍'}。</p>
        <p><strong>日 J</strong>从 ${number(item.previousJ)} ${direction} ${number(item.j)}。${item.short ? '上市以来' : '近五年'} ${item.sampleDays} 个交易日中，${item.lowerDays} 天更低。</p>
        <p><strong>股息率</strong>${relative}，全池排名第 ${item.yieldRank}。</p>
        <p><strong>ROE</strong>${esc(period)}${esc(item.roeBasis)} ${number(item.roe)}%，${comparison}。</p>
      </div></details></li>`;
    }).join('');
    overview.querySelector('.lt-switch').insertAdjacentHTML('afterend',
      `<details class="pool-alerts" open><summary><strong>近期关注</strong><span>${alerts.items.length} 家</span><time>${esc(alerts.date)} 收盘${alerts.stale ? ` · 当前 ${esc(alerts.requestedDate)} 行情未完整更新` : ''}</time></summary>
       ${industrySummary(alerts.items)}
       ${preview.length ? '' : '<p class="alert-empty">今日没有公司达到 J 分位 ≤ 10% 的展示条件。</p>'}
       <div class="alert-grid alert-head"><span>公司</span><span>收盘价</span><span>J 分位</span><span>股息率</span><span>ROE</span></div>
       <ul>${items}</ul>
       ${ranked.length > preview.length ? '<button type="button" class="alert-more" aria-expanded="false"></button>' : ''}
       <details class="alert-method"><summary>分析方法</summary>
        <p><b>展示顺序</b>　仅在 J 分位 ≤ 10% 的公司中默认展示综合排名最靠前的 ${previewLimit} 家，不足时按实际家数展示。其余公司展开可见。在近期关注名单内，J 分位从低到高排名，占 ${weights[0]}%。股息率和 ROE 从高到低排名，分别占 ${weights[1]}% 和 ${weights[2]}%。累计 ROE 按报告月数简单年化后参与排名，列表仍显示原值。单项并列取平均名次，加权名次相同时 J 分位较低的优先。缺项排在最后。排名仅供复核参考。</p>
        <p><b>看长期低位</b>　分别统计过去 3 年和 5 年中，前复权收盘价严格低于今天的交易日占比，不含今天。任一完整窗口分位 ≤ 20% 即入选。≤ 1% 为极低位，超过 1% 至 10% 为低位，超过 10% 至 20% 为偏低位。历史不足的窗口不参与判断。多项同时触发的公司只计一次。</p>
        <p><b>看回撤</b>　近三年内，当前从含息净值高点回落的幅度达到此前最大回撤的 80% 即提醒。历史最大回撤不含当天，按税前分红再投资并处理送转。占比可超过 100%，历史跌幅不代表未来下限。两项条件独立触发，重复入选只显示一次。</p>
        <p><b>看估值</b>　蓝色标出按业务特点优先参考的指标，不代表买入信号。最近 60 个完整月末逐月使用未复权收盘价和当时已公告的财报、已除息派息，按已生效的送转调整。PE 用近十二个月每股收益，PB 用每股净资产。分位为历史值严格低于当前值的有效月份占比。分母非正、缺少有效派息或有效月份少于 48 个时，对应分位显示为“—”。</p>
       <p><b>看走势</b>　日线前复权 KDJ（9,3,3），J = 3K − 2D。近五年中 J 严格低于今天的交易日数除以样本日数，不含今天。上市不足五年用上市以来可算数据。分位 ≤ 10% 入选，≤ 5% 为低位，≤ 1% 为极低，跌破前低单列新低。单日回升无法确认股价见底。</p>
       <p><b>看收息</b>　最近已除息的年末派息（620 天内）加最近一期中期或季度派息（400 天内），按税前每股金额除以收盘价。全池 ${alerts.poolSize} 家按显示值从高到低排名，同值并列，中位数 ${number(alerts.medianYield)}%。跨行业排名只衡量股息率高低，未来派息可能变化。</p>
       <p><b>看盈利</b>　中国银行、工商银行、招商银行的季度和中期加权 ROE 按累计原值 × 12 ÷ 报告期月数年化，其他公司保留累计值。年报直接使用全年值。同比按相同口径、未取整数据计算，年化值不代表全年预测。财报和前复权日线来自东方财富。日线延迟时，仅在无除权且前收与当日行情均核对一致时，用新浪当日行情续接。估值和回撤使用新浪未复权收盘价，当日收盘价与腾讯行情核对。</p></details></details>`);
    const more = overview.querySelector('.alert-more');
    if (more) {
      const extra = [...overview.querySelectorAll('.alert-stock')].slice(preview.length);
      const header = overview.querySelector('.alert-head');
      const empty = overview.querySelector('.alert-empty');
      const showMore = expanded => {
        if (empty) {
          header.style.display = expanded ? '' : 'none';
          empty.hidden = expanded;
        }
        for (const node of extra) node.parentElement.hidden = !expanded;
        more.setAttribute('aria-expanded', String(expanded));
        more.textContent = expanded ? '收起更多公司' : `展开${preview.length ? '其余' : '全部'} ${extra.length} 家`;
      };
      showMore(false);
      more.addEventListener('click', () => showMore(more.getAttribute('aria-expanded') !== 'true'));
    }
  }
  function mode(name) {
    const quiet = name === 'quiet';
    for (const node of overview.children) {
      if (node.matches('.lt-switch, .annual-entry')) continue;
      const hide = node.matches('#lt-home, .pool-alerts') ? !quiet : quiet;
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
