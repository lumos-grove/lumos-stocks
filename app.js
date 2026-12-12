const data = window.LUMOS_DATA;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = (value, digits = 2) => `¥${Number(value).toLocaleString("zh-CN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const signedMoney = (value) => `${value >= 0 ? "+" : "−"}${money(Math.abs(value))}`;
const number = (value, digits = 2) => Number(value).toLocaleString("zh-CN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = (value, digits = 2) => `${value >= 0 ? "+" : ""}${number(value, digits)}`;
const pnlClass = (value) => value >= 0 ? "positive" : "negative";
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const emptyState = (title, copy) => `<div class="empty-state"><strong>${title}</strong><p>${copy}</p></div>`;
const routes = ["overview", "cashflow", "holdings", "trades", "lookthrough", "notes"];
const routeNames = { overview: "投资总览", holdings: "我的持仓", trades: "交易记录", cashflow: "分红现金流", lookthrough: "穿透分析", notes: "投资笔记" };
const colors = ["#244b40", "#c75932", "#5b7e68", "#d58a5f", "#87a28b", "#b9754d", "#6d9278", "#db9b73", "#3f6b5a", "#a04a2c", "#9fb89c", "#e3b48f"];
// Split a trade reason like "…（2026-11-29 用户补充）" into the main text and a muted provenance note.
const splitReason = (reason) => {
  const match = String(reason || "").match(/^(.*?)\s*（([^（）]*(?:用户|说明|补充|确认)[^（）]*)）\s*$/);
  return match ? { text: match[1], note: match[2] } : { text: String(reason || ""), note: "" };
};
const shortName = (name) => {
  const base = String(name || "").replace(/^中国/, "");
  return base.slice(0, 2) || String(name || "").slice(0, 1);
};
const riskGroups = [
  { name: "居民消费", industries: ["食品饮料", "家用电器", "纺织服饰", "商贸零售", "美容护理", "社会服务", "农林牧渔", "轻工制造"] },
  { name: "利率与信用", industries: ["银行"] },
  { name: "资本市场景气", industries: ["非银金融"] },
  { name: "政策定价", industries: ["通信", "环保", "公用事业"] },
  { name: "特许期限与流量", industries: ["交通运输"] },
  { name: "地产租金与广告", industries: ["房地产", "传媒"] },
  { name: "医药医疗", industries: ["医药生物"] },
  { name: "商品价格", industries: ["煤炭", "石油石化", "有色金属", "基础化工", "钢铁", "建筑材料"] },
  { name: "科技、制造与基建", industries: ["电子", "计算机", "国防军工", "电力设备", "汽车", "机械设备", "建筑装饰", "综合"] },
  { name: "ETF（不穿透）", industries: ["ETF"] },
];
const TRADE_PAGE_SIZE = 50;
const state = {
  side: "全部",
  tradeAsset: "全部",
  tradeReasonOnly: false,
  tradeVisible: TRADE_PAGE_SIZE,
  recentMode: "stock",
  noteCategory: "全部",
  calendarMonth: null,
  calendarMode: "day",
  calendarSelectedDate: null,
};
const chartState = { holding: null, frame: 0, drag: null, returnHover: null };
const RETURN_WINDOW_MONTHS = 12;
const RETURN_SERIES = [
  { key: "stock", label: "股票", color: "#b6cbb7" },
  { key: "etf", label: "ETF", color: "#8fb0c4" },
  { key: "benchmark", label: "上证", color: "#dfb979", dashed: true },
];
const heroQuotes = [
  { text: "股票就是公司的所有权", author: "" },
  { text: "市场先生是来服务你的，不是来指导你的", author: "" },
  { text: "便宜是硬道理", author: "" },
  { text: "要清楚自己知道什么、不知道什么", author: "" },
  { text: "去有鱼的地方钓鱼", author: "" },
  { text: "财富的本质是经济体中的购买力占比", author: "" },
  { text: "好公司不一定是好投资，买入价格同样重要", author: "—— 霍华德·马克斯（意译）" },
  { text: "后视镜总比挡风玻璃清晰", author: "—— 沃伦·巴菲特（意译）" },
  { text: "你无法预测，但你可以准备", author: "—— 霍华德·马克斯" },
];

function setupHeroQuotes() {
  const button = $("#hero-quote");
  let index = Math.floor(Math.random() * heroQuotes.length);
  let pending;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const show = () => {
    const quote = heroQuotes[index];
    $("#hero-quote-text").textContent = `「${quote.text}」`;
    $("#hero-quote-author").textContent = quote.author;
  };
  const next = () => {
    clearTimeout(pending);
    button.classList.add("is-changing");
    pending = setTimeout(() => {
      index = (index + 1) % heroQuotes.length;
      show();
      button.classList.remove("is-changing");
    }, reduceMotion.matches ? 0 : 250);
  };
  button.addEventListener("click", next);
  show();
}

function renderHeader() {
  $("#data-date").textContent = data.dataDate;
  $("#data-date").dateTime = data.dataDate;
  const ledgerDate = $("#ledger-date");
  ledgerDate.hidden = !data.ledgerDate || data.ledgerDate <= data.dataDate;
  if (!ledgerDate.hidden) ledgerDate.textContent = ` · 交易至 ${data.ledgerDate}`;
  $("#first-trade-date").textContent = data.firstTradeDate;
  $("#first-trade-date").title = `股票记录自 ${data.firstTradeDate} 首笔买入起；更早的股票交易历史未保留${data.firstEtfTradeDate ? `，ETF 流水自 ${data.firstEtfTradeDate} 起` : ""}`;
  $("#nav-holding-count").textContent = data.stats.holdingCount;
  $("#nav-trade-count").textContent = data.trades.length;
  $("#nav-note-count").textContent = window.LUMOS_NOTES?.length || 0;
  const stockTradeCount = data.trades.filter((t) => (t.assetType || "股票") === "股票").length;
  $("#trade-total-heading").textContent = `${data.trades.length} 笔成交（股票 ${stockTradeCount} · ETF/REIT ${data.trades.length - stockTradeCount}）`;
}

function renderOverview() {
  const s = data.stats;
  const performance = window.LUMOS_PERFORMANCE;
  const champion = performance?.dailyChampion;
  const championLabel = champion?.amount < 0 ? "今日巨亏" : "今日老大";
  if (champion) {
    $("#daily-champion").classList.add(pnlClass(champion.amount));
    const nameEl = $("#daily-champion-name");
    nameEl.textContent = champion.name;
    nameEl.classList.toggle("is-long", champion.name.length > 5);
    $("#daily-champion-pnl").textContent = `${champion.amount >= 0 ? "+" : "−"}${number(Math.abs(champion.amount))}`;
    $("#daily-champion-date").textContent = champion.date.slice(5).replace("-", "/");
    $("#daily-champion-date").dateTime = champion.date;
    $("#daily-champion-badge").textContent = championLabel;
    $("#daily-champion").title = `${champion.date} 按当日持仓市值变动计算，含当天交易现金影响`;
  }
  const marketComposition = data.holdings.map((holding) => ({
    name: holding.name,
    industry: holding.industry,
    value: holding.shares * holding.closePrice,
  })).sort((a, b) => b.value - a.value);
  const topFiveValue = marketComposition.slice(0, 5).reduce((sum, item) => sum + item.value, 0);
  const marketByIndustry = new Map();
  for (const item of marketComposition) {
    marketByIndustry.set(item.industry, (marketByIndustry.get(item.industry) || 0) + item.value);
  }
  const marketIndustries = [...marketByIndustry].map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  const closeDates = [...new Set(data.holdings.map((holding) => holding.closeDate))].sort();
  const featured = [];
  let featuredValue = 0;
  for (const item of marketComposition) {
    featured.push(item);
    featuredValue += item.value;
    if (featuredValue / s.marketTotal * 100 >= 60) break;
  }
  const metrics = [
    { label: "持仓市值", code: "MARKET VALUE", value: money(s.marketTotal), foot: `成本 ${money(s.costTotal)}` },
    {
      label: "浮动盈亏", code: "UNREALIZED P/L", value: signedMoney(s.pnl),
      foot: `${signed(s.pnlPct)}% · 按摊薄成本`, cls: pnlClass(s.pnl),
      total: Number.isFinite(s.totalPnl) ? signedMoney(s.totalPnl) : "待补全",
      totalClass: Number.isFinite(s.totalPnl) ? pnlClass(s.totalPnl) : "",
    },
  ];
  $("#overview-metrics").innerHTML = metrics.map((item) => `
    <article class="metric">
      <div class="metric-label">${item.label}<span>${item.code}</span></div>
      <div class="metric-value ${item.cls || ""}">${item.value}</div>
      ${item.total
        ? `<div class="metric-foot-row"><span class="metric-foot">${item.foot}</span><span class="metric-total" title="股票、ETF 与已清仓 REIT 按交易和到账分红记录计算总盈亏；现价日期见各只持仓。">已记录盈亏 <strong class="${item.totalClass}">${item.total}</strong></span></div>`
        : `<div class="metric-foot">${item.foot}</div>`}
    </article>`).join("")
    + (champion ? `<p class="champion-inline ${pnlClass(champion.amount)}">${champion.date.slice(5).replace("-", "/")} ${championLabel} · ${esc(champion.name)} ${signedMoney(champion.amount)}</p>` : "");
  renderPnlCalendar(performance, performance?.end || data.dataDate);

  const featuredPct = featuredValue / s.marketTotal * 100;
  const closeDateLabel = closeDates.length === 1 ? `${closeDates[0]} 收盘` : `${closeDates[0]}—${closeDates.at(-1)} 收盘`;
  $("#allocation-note").textContent = `按市值排序 · ${closeDateLabel} · 累计至 60%`;
  $("#capital-bar").innerHTML = `<span class="invested" style="width:${featuredPct}%" title="主要持仓市值 ${number(featuredPct)}%"></span><span class="cash" style="width:${100 - featuredPct}%" title="其他持仓市值 ${number(100 - featuredPct)}%"></span>`;
  $("#capital-bar").setAttribute("aria-label", `主要持仓市值占 ${number(featuredPct)}%，其他持仓占 ${number(100 - featuredPct)}%`);
  $("#donut-total").textContent = money(s.marketTotal, 0);
  $("#featured-share-label").textContent = `前${featured.length}大持仓`;
  $("#featured-share").textContent = `${number(featuredPct)}%`;
  const otherCount = marketComposition.length - featured.length;
  const slices = [...featured, { name: `其他 ${otherCount} 只`, value: s.marketTotal - featuredValue }];
  const sliceColors = slices.map((_, index) => index === slices.length - 1 ? "#d7d5c8" : colors[index % colors.length]);
  $("#holding-donut").setAttribute("aria-label", `${closeDateLabel}市值，累计覆盖约 60% 的前 ${featured.length} 只持仓，以及其他 ${otherCount} 只持仓`);
  let cursor = 0;
  const stops = slices.map((item, index) => {
    const start = cursor;
    cursor += item.value / s.marketTotal * 100;
    return `${sliceColors[index]} ${start}% ${cursor}%`;
  });
  $("#holding-donut").style.background = `conic-gradient(${stops.join(",")})`;
  $("#allocation-legend").innerHTML = slices.map((item, index) => `
    <li><i style="background:${sliceColors[index]}"></i><span title="${esc(item.name)}">${esc(item.name)}</span><strong>${number(item.value / s.marketTotal * 100)}%</strong><small>${money(item.value, 0)}</small></li>`).join("");

  if (performance) {
    const window_ = returnWindow();
    if (window_?.dates.length) {
      const last = window_.dates[window_.dates.length - 1];
      const read = (map) => {
        const value = map.get(last);
        return Number.isFinite(value) ? `${signed(value)}%` : "—";
      };
      $("#return-total").textContent = read(window_.stock);
      $("#etf-return-total").textContent = read(window_.etf);
      $("#return-benchmark").textContent = read(window_.bench);
      $("#return-range").textContent = `${window_.start} — ${last}`;
    }
  }

  const industryRows = marketIndustries.slice(0, 8).map((item) => ({ name: item.name, value: item.value }));
  const restIndustries = marketIndustries.slice(8);
  if (restIndustries.length) {
    industryRows.push({
      name: `其他 ${restIndustries.length} 个行业`,
      value: restIndustries.reduce((sum, item) => sum + item.value, 0),
      title: restIndustries.map((item) => `${item.name} ${number(item.value / s.marketTotal * 100)}%`).join(" · "),
    });
  }
  $("#industry-list").innerHTML = industryRows.map((item) => {
    const weight = item.value / s.marketTotal * 100;
    return `<div class="industry-row" ${item.title ? `title="${esc(item.title)}"` : ""}><span>${esc(item.name)}</span><div class="industry-track"><span style="width:${Math.min(weight / 30 * 100, 100)}%"></span></div><strong>${number(weight)}%</strong></div>`;
  }).join("");
  const estimatedCash = s.investedCapital - s.costTotal;
  const estimatedPositionPct = s.marketTotal / (s.marketTotal + estimatedCash) * 100;
  const coordinates = [
    [`${number(topFiveValue / s.marketTotal * 100)}%`, "前五大占比", "前五大持仓市值占当前持仓总市值比例"],
    [`${number(estimatedPositionPct)}%`, "估算仓位", `按累计入金 ${money(s.investedCapital)} 减当前持仓成本 ${money(s.costTotal)} 估算闲置现金（未含历史已实现盈亏与未投分红）`],
    [s.holdingCount, "持仓数", `股票 ${data.holdings.filter((h) => h.assetType !== "ETF").length} 只 · ETF ${data.holdings.filter((h) => h.assetType === "ETF").length} 只`],
  ];
  $("#portfolio-coordinates").innerHTML = coordinates.map(([value, label, tip]) => `<div class="coordinate" title="${esc(tip)}"><strong>${value}</strong><span>${label}</span></div>`).join("");
  const coveredIndustries = new Set(riskGroups.flatMap((group) => group.industries));
  const uncoveredValue = [...marketByIndustry.entries()]
    .filter(([industry]) => !coveredIndustries.has(industry))
    .reduce((sum, [, value]) => sum + value, 0);
  const computedRiskRows = riskGroups
    .map((group) => ({
      name: group.name,
      value: group.industries.reduce((sum, industry) => sum + (marketByIndustry.get(industry) || 0), 0),
    }))
    .filter((group) => group.value > 0 || group.name !== "科技、制造与基建");
  if (uncoveredValue > 0) computedRiskRows.push({ name: "其他行业", value: uncoveredValue });
  $("#risk-exposure-list").innerHTML = computedRiskRows.map((group) => {
    const weight = group.value / s.marketTotal * 100;
    return `<div class="risk-row"><span>${esc(group.name)}</span><div class="risk-track"><i style="width:${Math.min(weight / 35 * 100, 100)}%"></i></div><strong>${number(weight)}%</strong></div>`;
  }).join("");
  renderRecentTrades();
}

function renderRecentTrades() {
  const heldCodes = new Set(data.holdings.map((h) => h.code));
  const pool = state.recentMode === "stock"
    ? data.trades.filter((t) => (t.assetType || "股票") === "股票")
    : data.trades;
  // Merge same-day, same-side fills of the same security into one line.
  const grouped = [];
  for (const trade of pool) {
    const last = grouped.at(-1);
    if (last && last.date === trade.date && last.code === trade.code && last.side === trade.side && (last.reason || "") === (trade.reason || "")) {
      last.count += 1;
      last.shares += trade.shares;
      last.amount += trade.amount;
      last.fee += trade.fee;
      last.minPrice = Math.min(last.minPrice, trade.price);
      last.maxPrice = Math.max(last.maxPrice, trade.price);
    } else {
      grouped.push({ ...trade, count: 1, minPrice: trade.price, maxPrice: trade.price });
    }
    if (grouped.length > 5) break;
  }
  const items = grouped.slice(0, 5);
  $("#recent-trades").innerHTML = items.map((trade) => {
    const isFund = trade.assetType === "ETF" || trade.assetType === "REIT";
    const digits = isFund ? 4 : 2;
    const priceText = trade.minPrice === trade.maxPrice
      ? number(trade.minPrice, digits)
      : `${number(trade.minPrice, digits)}–${number(trade.maxPrice, digits)}`;
    const companyInner = `<strong>${esc(trade.name)}</strong><small>${trade.code}</small>`;
    const companyCell = heldCodes.has(trade.code)
      ? `<button type="button" class="recent-company recent-company-btn" data-open-holding="${esc(trade.code)}" aria-label="查看 ${esc(trade.name)} 持仓详情">${companyInner}</button>`
      : `<div class="recent-company">${companyInner}</div>`;
    const reason = splitReason(trade.reason);
    const reasonHtml = reason.text
      ? `<div class="recent-reason">${esc(reason.text)}${reason.note ? `<small class="reason-note">${esc(reason.note)}</small>` : ""}</div>`
      : "";
    return `<article class="recent-item">
      <time class="recent-date" datetime="${trade.date}">${trade.date}</time>
      ${companyCell}
      <div class="recent-side ${trade.side === "买入" ? "positive" : "negative"}">${trade.side}${trade.count > 1 ? ` <em>${trade.count} 笔</em>` : ""}<small>${trade.shares} ${isFund ? "份" : "股"} @ ${priceText}</small></div>
      <div class="recent-amount"><strong>${money(trade.amount)}</strong><small>费用 ${money(trade.fee)}</small></div>
      ${reasonHtml}
    </article>`;
  }).join("");
  $$("[data-open-holding]", $("#recent-trades")).forEach((btn) => {
    btn.addEventListener("click", () => openHolding(btn.dataset.openHolding));
  });
}

function renderPnlCalendar(performance, snapshotDate) {
  const root = $("#pnl-calendar");
  const entries = performance?.dailyPnlSeries || [];
  const latestMonth = snapshotDate.slice(0, 7);
  const earliestMonth = entries.length ? entries[0].date.slice(0, 7) : latestMonth;
  const month = state.calendarMonth || latestMonth;
  state.calendarMonth = month < earliestMonth ? earliestMonth : month > latestMonth ? latestMonth : month;
  if (state.calendarMonth !== month) return renderPnlCalendar(performance, snapshotDate);
  const monthEntries = entries.filter((entry) => entry.date.startsWith(month));
  const byDate = new Map(monthEntries.map((entry) => [entry.date, entry]));
  const monthlyTotal = monthEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const stockDays = monthEntries.filter((entry) => entry.stockIncluded).length;
  const mixedCoverage = stockDays > 0 && stockDays < monthEntries.length;
  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1));
  const firstWeekday = (firstDay.getUTCDay() + 6) % 7;
  const mondayOffset = firstWeekday < 5 ? firstWeekday : 0;
  $("#pnl-calendar-month").textContent = `${year} 年 ${monthNumber} 月`;
  $("#pnl-calendar-prev").disabled = month <= earliestMonth;
  $("#pnl-calendar-next").disabled = month >= latestMonth;
  const total = $("#pnl-calendar-total");
  const mode = state.calendarMode;
  const yearly = mode === "year";
  $("#pnl-calendar-prev").hidden = yearly;
  $("#pnl-calendar-next").hidden = yearly;
  $$('[data-calendar-mode]').forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.calendarMode === mode));
  });
  if (mode !== "day") {
    const earliestYear = Number(earliestMonth.slice(0, 4));
    const latestYear = Number(latestMonth.slice(0, 4));
    const scope = yearly ? entries : entries.filter((entry) => entry.date.startsWith(`${year}-`));
    const scopeTotal = scope.reduce((sum, entry) => sum + entry.amount, 0);
    const periods = yearly
      ? Array.from({ length: latestYear - earliestYear + 1 }, (_, index) => `${latestYear - index}`)
      : Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, "0")}`);
    $("#pnl-calendar-month").textContent = yearly ? "全部年份" : `${year} 年`;
    $("#pnl-calendar-prev").disabled = yearly || year <= earliestYear;
    $("#pnl-calendar-next").disabled = yearly || year >= latestYear;
    $("#pnl-calendar-prev").setAttribute("aria-label", "上一年");
    $("#pnl-calendar-next").setAttribute("aria-label", "下一年");
    $("#pnl-calendar-total-label").textContent = yearly ? "已记录合计" : "年累计";
    total.textContent = scope.length ? signedMoney(scopeTotal) : "—";
    total.className = scope.length ? pnlClass(scopeTotal) : "";
    $("#pnl-calendar-foot").textContent = `${yearly ? "点击年份查看每月盈亏" : "点击月份查看每日盈亏"} · 按已记录的每日盈亏累加，不含分红`;
    root.className = "pnl-year-calendar";
    root.removeAttribute("role");
    root.setAttribute("aria-label", yearly ? "各年累计盈亏" : `${year} 年十二个月盈亏`);
    root.innerHTML = periods.map((period, index) => {
      const recorded = scope.filter((entry) => entry.date.startsWith(period));
      const amount = recorded.reduce((sum, entry) => sum + entry.amount, 0);
      const label = yearly ? `${period} 年` : `${index + 1} 月`;
      return `<button type="button" class="pnl-year-month${recorded.length ? ` ${pnlClass(amount)}` : ""}" data-period="${period}" ${recorded.length ? "" : "disabled"}><span>${label}</span><strong>${recorded.length ? signedMoney(amount) : "—"}</strong></button>`;
    }).join("");
    $$("[data-period]:not(:disabled)", root).forEach((button) => button.addEventListener("click", () => {
      const period = button.dataset.period;
      if (!yearly || !month.startsWith(period)) state.calendarMonth = yearly ? `${period}-01` : period;
      state.calendarMode = yearly ? "month" : "day";
      renderPnlCalendar(performance, snapshotDate);
    }));
    return;
  }
  $("#pnl-calendar-prev").setAttribute("aria-label", "上个月");
  $("#pnl-calendar-next").setAttribute("aria-label", "下个月");
  $("#pnl-calendar-total-label").textContent = mixedCoverage ? "分口径月合计" : stockDays ? "股票与 ETF 月累计" : "ETF 月累计";
  total.textContent = byDate.size ? signedMoney(monthlyTotal) : "—";
  total.className = byDate.size ? pnlClass(monthlyTotal) : "";
  const coverage = mixedCoverage ? "本月前期仅 ETF，后期计入现持股票" : stockDays ? "现持股票与 ETF" : "仅 ETF";
  const focusDate = state.calendarSelectedDate && byDate.has(state.calendarSelectedDate)
    ? state.calendarSelectedDate
    : (byDate.has(snapshotDate) ? snapshotDate : monthEntries.at(-1)?.date);
  const focusEntry = focusDate ? byDate.get(focusDate) : null;
  const focusLabel = focusDate === snapshotDate ? `最新交易日（${focusDate}）` : `${focusDate} 明细`;
  const breakdown = focusEntry?.stockAmount !== undefined
    ? `${focusLabel}：股票 ${signedMoney(focusEntry.stockAmount)}，ETF ${signedMoney(focusEntry.etfAmount)}，合计 ${signedMoney(focusEntry.amount)}。`
    : focusEntry
      ? `${focusLabel}：${focusEntry.stockIncluded ? "现持股票与 ETF" : "仅 ETF"} ${signedMoney(focusEntry.amount)}。`
      : "";
  $("#pnl-calendar-foot").textContent = `${breakdown}${byDate.size} 天浮动记录 · ${coverage} · 点击日期可查看分项；按实际成交净额与前复权价格计算，不含分红`;

  const cells = Array.from({ length: mondayOffset }, () => '<div class="calendar-empty" aria-hidden="true"></div>');
  for (let day = 1; day <= daysInMonth; day += 1) {
    const weekday = new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const date = `${month}-${String(day).padStart(2, "0")}`;
    const isFuture = date > snapshotDate;
    const isLatest = date === snapshotDate;
    const isSelected = date === focusDate && state.calendarSelectedDate === date;
    const entry = byDate.get(date);
    const amount = entry?.amount;
    const amountLabel = amount === undefined ? "" : `<span class="${pnlClass(amount)}">${signedMoney(amount)}</span>`;
    const accessibleLabel = `${date}${isLatest ? "，最新收盘" : ""}${amount === undefined ? "" : `，${entry.stockIncluded ? "现持股票与 ETF" : "仅 ETF"}盈亏 ${signedMoney(amount)}`}`;
    const detail = entry?.stockAmount !== undefined ? `股票 ${signedMoney(entry.stockAmount)} · ETF ${signedMoney(entry.etfAmount)}` : "";
    const interactiveAttrs = amount !== undefined ? `data-cal-date="${date}" tabindex="0"` : "";
    cells.push(`<div role="gridcell" ${interactiveAttrs} class="${isFuture ? "calendar-future" : ""}${isLatest ? " calendar-latest" : ""}${isSelected ? " is-selected" : ""}" aria-label="${accessibleLabel}${detail ? `，${detail}` : ""}" title="${detail}"><time datetime="${date}">${day}</time>${amountLabel}</div>`);
  }
  while (cells.length % 5) cells.push('<div class="calendar-empty" aria-hidden="true"></div>');
  root.className = "pnl-calendar";
  root.setAttribute("role", "grid");
  root.setAttribute("aria-label", `${year} 年 ${monthNumber} 月盈亏日历，周一至周五`);
  const weekdays = ["一", "二", "三", "四", "五"]
    .map((day) => `<div class="calendar-weekday" role="columnheader">${day}</div>`);
  root.innerHTML = weekdays.join("") + cells.join("");
  $$("[data-cal-date]", root).forEach((cell) => {
    const select = () => {
      state.calendarSelectedDate = state.calendarSelectedDate === cell.dataset.calDate ? null : cell.dataset.calDate;
      renderPnlCalendar(performance, snapshotDate);
    };
    cell.addEventListener("click", select);
    cell.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
  });
}

function shiftPnlCalendar(offset) {
  const [year, month] = state.calendarMonth.split("-").map(Number);
  const byMonth = state.calendarMode === "day";
  state.calendarMonth = new Date(Date.UTC(year + (byMonth ? 0 : offset), month - 1 + (byMonth ? offset : 0), 1)).toISOString().slice(0, 7);
  renderPnlCalendar(window.LUMOS_PERFORMANCE, window.LUMOS_PERFORMANCE?.end || data.dataDate);
}

function returnWindow() {
  const performance = window.LUMOS_PERFORMANCE;
  if (!performance?.end) return null;
  const cutoff = new Date(`${performance.end}T00:00:00Z`);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETURN_WINDOW_MONTHS);
  const start = cutoff.toISOString().slice(0, 10);
  const index = (performance.indexSeries || []).filter((point) => point.d >= start);
  const benchBase = index[0]?.c;
  const bench = new Map(index.map((point) => [point.d,
    Number.isFinite(benchBase) && benchBase > 0 ? (point.c / benchBase - 1) * 100 : null]));
  const stockRaw = (performance.series || []).filter((point) => point.d >= start);
  const stockBase = stockRaw[0]?.r;
  const stockFirst = stockRaw[0]?.d;
  const etfRaw = (performance.etfSeries || []).filter((point) => point.d >= start);
  const etfBase = etfRaw[0]?.r;
  const rebase = (value, base) => Number.isFinite(value) && Number.isFinite(base)
    ? ((1 + value / 100) / (1 + base / 100) - 1) * 100 : null;
  const stock = new Map(stockRaw.map((point) => [point.d, rebase(point.r, stockBase)]));
  const etf = new Map(etfRaw.map((point) => [point.d, rebase(point.r, etfBase)]));
  const dates = [...new Set([...index.map((p) => p.d), ...stockRaw.map((p) => p.d),
    ...etfRaw.map((p) => p.d)])].sort();
  // Before the first stock trade the account held no shares, so its return is flat at 0.
  dates.forEach((date) => { if (stockFirst && date < stockFirst) stock.set(date, 0); });
  return { dates, start: dates[0], end: dates[dates.length - 1], stock, etf, bench };
}

function drawReturnChart() {
  const canvas = $("#return-chart");
  const window_ = returnWindow();
  if (!canvas || !window_ || $("#view-overview").hidden || !window_.dates.length) return;
  const { dates } = window_;
  const valueAt = (key, index) => {
    const map = key === "stock" ? window_.stock : key === "etf" ? window_.etf : window_.bench;
    const value = map.get(dates[index]);
    return Number.isFinite(value) ? value : null;
  };
  const wrap = canvas.parentElement;
  const width = wrap.clientWidth;
  const height = wrap.clientHeight || (width < 360 ? 140 : 190);
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  const pad = { left: 12, right: 42, top: 12, bottom: 22 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const all = [];
  dates.forEach((_, index) => RETURN_SERIES.forEach((item) => {
    const value = valueAt(item.key, index);
    if (Number.isFinite(value)) all.push(value);
  }));
  const span = Math.max(...all) - Math.min(...all);
  const step = span > 120 ? 50 : span > 60 ? 20 : span > 30 ? 10 : 5;
  const min = Math.min(0, Math.floor(Math.min(...all) / step) * step);
  const max = Math.max(step, Math.ceil(Math.max(...all) / step) * step);
  const x = (index) => pad.left + index / Math.max(1, dates.length - 1) * plotW;
  const y = (value) => pad.top + (max - value) / (max - min) * plotH;
  ctx.font = "10px Menlo, monospace";
  ctx.lineWidth = 1;
  for (let tick = min; tick <= max; tick += step) {
    const yy = y(tick);
    ctx.strokeStyle = tick === 0 ? "rgba(242,240,223,.3)" : "rgba(242,240,223,.12)";
    ctx.beginPath();
    ctx.moveTo(pad.left, yy);
    ctx.lineTo(width - pad.right, yy);
    ctx.stroke();
    ctx.fillStyle = "#9fb3a5";
    ctx.fillText(`${tick}%`, width - pad.right + 7, yy + 3);
  }
  const hoverIdx = chartState.returnHover !== null && dates[chartState.returnHover] ? chartState.returnHover : null;
  const activeIdx = hoverIdx ?? (dates.length - 1);
  if (hoverIdx !== null) {
    ctx.save();
    ctx.strokeStyle = "rgba(242,240,223,.38)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x(hoverIdx), pad.top);
    ctx.lineTo(x(hoverIdx), height - pad.bottom);
    ctx.stroke();
    ctx.restore();
  }
  RETURN_SERIES.forEach((item) => {
    ctx.strokeStyle = item.color;
    ctx.lineWidth = item.key === "benchmark" ? 1.3 : 1.7;
    ctx.setLineDash(item.dashed ? [4, 4] : []);
    ctx.beginPath();
    let started = false;
    dates.forEach((_, index) => {
      const value = valueAt(item.key, index);
      if (!Number.isFinite(value)) { started = false; return; }
      if (started) ctx.lineTo(x(index), y(value));
      else ctx.moveTo(x(index), y(value));
      started = true;
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const endValue = valueAt(item.key, activeIdx);
    if (Number.isFinite(endValue)) {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(x(activeIdx), y(endValue), hoverIdx !== null ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const tooltip = $("#return-tooltip");
  if (tooltip) {
    if (hoverIdx !== null) {
      const rows = RETURN_SERIES.map((item) => {
        const value = valueAt(item.key, activeIdx);
        return `<span${item.key === "benchmark" ? ' class="tt-alpha"' : ""}><i style="background:${item.color}"></i>${item.label} ${Number.isFinite(value) ? `${signed(value)}%` : "—"}</span>`;
      }).join("");
      tooltip.innerHTML = `<time>${esc(dates[hoverIdx])}</time>${rows}`;
      tooltip.hidden = false;
      const hx = x(hoverIdx);
      const tipW = tooltip.offsetWidth || 120;
      const left = hx + 14 + tipW > width - pad.right ? Math.max(8, hx - tipW - 12) : hx + 12;
      tooltip.style.left = `${Math.round(left)}px`;
    } else {
      tooltip.hidden = true;
    }
  }
  ctx.font = "10px Menlo, monospace";
  ctx.fillStyle = "#9fb3a5";
  const tickCount = width < 360 ? 3 : 5;
  for (let index = 0; index < tickCount; index++) {
    const pointIndex = Math.round(index / (tickCount - 1) * (dates.length - 1));
    ctx.textAlign = index === 0 ? "left" : index === tickCount - 1 ? "right" : "center";
    ctx.fillText(`${dates[pointIndex].slice(0, 4)}/${dates[pointIndex].slice(5, 7)}`, x(pointIndex), height - 8);
  }
  ctx.textAlign = "left";
}

function alignStructurePanels() {
  // Panels now size to their own content; kept as a no-op hook for resize listeners.
}

function filteredHoldings() {
  const query = $("#holding-search").value.trim().toLowerCase();
  const industry = $("#industry-filter").value;
  const sort = $("#holding-sort").value;
  const direction = $("#holding-sort-direction").value === "asc" ? 1 : -1;
  const sortValue = (holding) => {
    if (sort === "dailyPnl") {
      const day = window.LUMOS_PERFORMANCE?.holdingDailyPnl?.[holding.code];
      return day?.date && Number.isFinite(day.amount) ? day.amount : null;
    }
    if (sort === "pnlPct") return holding.pnlPct;
    if (sort === "shares") return holding.shares;
    return holding.shares * holding.closePrice;
  };
  return data.holdings
    .filter((holding) => !query || `${holding.name}${holding.code}`.toLowerCase().includes(query))
    .filter((holding) => industry === "all" || holding.industry === industry)
    .sort((a, b) => {
      const left = sortValue(a), right = sortValue(b);
      if (!Number.isFinite(left)) return Number.isFinite(right) ? 1 : 0;
      if (!Number.isFinite(right)) return -1;
      return direction * (left - right);
    });
}

function yieldHistory(stock, detailed = false) {
  const history = stock.historicalYield;
  const isCost = history?.basisType === "holdingCost";
  const basis = isCost
    ? `${stock.assetType === "ETF" ? "当前每份成本（成本总额÷份额）" : "当前摊薄单位成本"} ${number(history.basisValue, stock.assetType === "ETF" ? 6 : 3)} 元`
    : `${esc(stock.closeDate || "当前")} 收盘价 ${stock.closePrice == null ? "—" : number(stock.closePrice, 2)} 元`;
  const values = ["2023", "2024", "2025"].map((year) => {
    const value = history?.yieldPct?.[year];
    const dps = history?.dps?.[year];
    return `<span><b>${year}</b> ${value == null ? "—" : `${history?.partialHistory ? "≥" : ""}${number(value, 2)}%`}${detailed && dps != null ? `<small>每${stock.assetType === "ETF" ? "份" : "股"} ${number(dps, 5)} 元</small>` : ""}</span>`;
  }).join("");
  if (!detailed) return `<span class="yield-history yield-compact" aria-label="2023至2025年按${isCost ? "持仓成本" : "收盘价"}计算的税前股息率${history?.partialHistory ? "，ETF已核记录为下限" : ""}">${values}</span>`;
  return `<section class="yield-detail"><h3>过去三年股息率</h3><div class="yield-history">${values}</div>
    <p>按各归属年度已实施的税前派息 ÷ ${basis} 计算。${isCost ? "成本包含历史买卖与分红的摊薄影响，仅表示按当前成本看。" : ""}— 表示缺少已核实数据；0% 表示有明确未分红依据。${stock.assetType === "ETF" ? "ETF 仅展示已收集的派息，历史记录可能不完整。" : "历史分红不代表未来分红。"}</p>
    ${history?.source ? `<a href="${esc(history.source)}" target="_blank" rel="noopener noreferrer">查看派息数据来源 ↗</a>` : ""}
    ${history?.zeroSource ? ` · <a href="${esc(history.zeroSource)}" target="_blank" rel="noopener noreferrer">查看未分红依据 ↗</a>` : ""}</section>`;
}

function renderHoldings() {
  const daily = window.LUMOS_PERFORMANCE?.dailyPnl;
  const dailyPanel = $("#holding-daily-pnl");
  if (daily?.date && Number.isFinite(daily.amount)) {
    const value = (amount, included = true) => included && Number.isFinite(amount)
      ? `<strong class="${pnlClass(amount)}">${signedMoney(amount)}</strong>`
      : `<strong>—</strong>`;
    dailyPanel.innerHTML = `<div class="holding-daily-heading"><h2>最新交易日盈亏</h2><time datetime="${esc(daily.date)}">${esc(daily.date)}</time></div>
      <div class="holding-daily-values">
        <div><span>合计</span>${value(daily.amount)}</div>
        <div><span>股票</span>${value(daily.stockAmount, daily.stockIncluded)}</div>
        <div><span>ETF</span>${value(daily.etfAmount, daily.etfIncluded)}</div>
      </div>
      <p>全部持仓口径，不随筛选变化；与收益日历一致，计入当日成交费用，不另加到账分红。${daily.date !== data.dataDate ? "收益日期与行情日期不同，请以各自标注日期为准。" : ""}</p>`;
  } else {
    dailyPanel.innerHTML = `<div class="holding-daily-heading"><h2>最新交易日盈亏</h2></div><p>暂无可核算的交易日盈亏数据。</p>`;
  }
  const holdings = filteredHoldings();
  $("#holding-result-count").textContent = `显示 ${holdings.length} / ${data.holdings.length} 只持仓`;
  const holdingRow = (holding, index) => {
    const cost = holding.costTotal ?? holding.shares * holding.unitCost;
    const market = holding.shares * holding.closePrice;
    const isEtf = holding.assetType === "ETF";
    const day = window.LUMOS_PERFORMANCE?.holdingDailyPnl?.[holding.code];
    const hasDay = day?.date && Number.isFinite(day.amount);
    return `<button class="holding-row" data-code="${holding.code}" style="--i:${index}" aria-label="查看 ${esc(holding.name)} 持仓详情">
      <span class="holding-name"><i class="holding-monogram">${esc(shortName(holding.name))}</i><span><strong>${esc(holding.name)}</strong><small>${holding.code} · ${esc(holding.industry)}</small><small class="holding-price-mobile">现价 ${number(holding.closePrice, isEtf ? 3 : 2)} · 成本 ${number(holding.unitCost, 3)} · 市值 ${money(market, 0)}</small>${yieldHistory(holding)}</span></span>
      <span><span class="cell-label">持有</span><span class="cell-value">${holding.shares} ${isEtf ? "份" : "股"}</span><span class="cell-sub">${isEtf ? esc(holding.industryDetail) : `持有 ${holding.holdDays} 天`}</span></span>
      <span><span class="cell-label">成本 / 现价</span><span class="cell-value">${number(holding.unitCost, 3)} / ${number(holding.closePrice, isEtf ? 3 : 2)}</span><span class="cell-sub">${holding.closeDate} ${isEtf && !holding.klineDate ? "持仓截图" : "收盘"}</span></span>
      <span><span class="cell-label">持仓市值</span><span class="cell-value">${money(market)}</span><span class="cell-sub">成本 ${money(cost)}</span></span>
      <span class="${pnlClass(holding.pnl)}"><span class="cell-label">浮动盈亏</span><span class="cell-value">${signedMoney(holding.pnl)}</span><span class="cell-sub">${signed(holding.pnlPct)}%</span></span>
      <span class="holding-day-pnl ${hasDay ? pnlClass(day.amount) : ""}"><span class="cell-label">最新交易日盈亏</span><span class="cell-value">${hasDay ? signedMoney(day.amount) : "—"}</span><span class="cell-sub">${hasDay ? esc(day.date) : "暂无数据"}</span></span>
      <span class="holding-arrow" aria-hidden="true">↗</span>
    </button>`;
  };
  const tableHead = `<div class="holdings-table-head" aria-hidden="true"><span>标的 / 分类</span><span>持有</span><span>成本 / 现价</span><span>持仓市值</span><span>浮动盈亏</span><span>最新交易日盈亏</span><span></span></div>`;
  const groups = [
    { title: "股票", items: holdings.filter((holding) => holding.assetType !== "ETF") },
    { title: "ETF", items: holdings.filter((holding) => holding.assetType === "ETF") },
  ];
  $("#holdings-list").innerHTML = holdings.length ? groups.filter((group) => group.items.length).map((group) => `
    <section class="holding-group" aria-label="${group.title}持仓">
      <div class="holding-group-heading"><h2>${group.title}</h2><span>${group.items.length} 只</span></div>
      ${tableHead}
      ${group.items.map(holdingRow).join("")}
    </section>`).join("") : emptyState("没有匹配的持仓", "请调整名称、代码或行业筛选条件。");
  $$(".holding-row", $("#holdings-list")).forEach((row) => row.addEventListener("click", () => openHolding(row.dataset.code)));
}

function priceChart(stock) {
  const held = stock.assetType !== "ETF" && Array.isArray(stock.trades);
  const range = stock.klineStart ? `${stock.klineStart} — ${stock.klineDate}` : "暂无日线数据";
  return `<section class="price-chart" aria-label="${esc(stock.name)} 日 K 线">
    <div class="chart-heading"><h3>${held ? "日 K 与买卖点" : "日 K 线"}</h3><span id="chart-range">${range}</span></div>
    <div class="chart-wrap"><div class="chart-scroll" id="chart-scroll" tabindex="0" aria-label="日 K 线，可横向滚动或拖动"><canvas id="kline-chart" role="img" aria-label="${esc(stock.name)} 日 K 线${held ? "，橙色为买点，绿色为卖点，虚线为摊薄成本" : "，不复权"}"></canvas></div></div>
    <div class="chart-legend">${held ? '<span><i class="chart-marker buy"></i>买入</span><span><i class="chart-marker sell"></i>卖出</span><span><i class="chart-cost-line"></i>摊薄成本</span>' : ""}<span class="chart-hint">不复权 · 横向拖动查看更多</span></div>
  </section>`;
}

function openHolding(code, syncHash = true) {
  const holding = data.holdings.find((item) => item.code === code);
  if (!holding) return false;
  const route = `#holdings/${holding.code}`;
  if (syncHash && location.hash !== route) {
    location.hash = route;
    return true;
  }
  const isEtf = holding.assetType === "ETF";
  const marketVal = holding.shares * holding.closePrice;
  const weightPct = data.stats.marketTotal > 0 ? marketVal / data.stats.marketTotal * 100 : 0;
  const receivedNet = (data.cashFlow?.received || [])
    .filter((item) => item.code === holding.code)
    .reduce((sum, item) => sum + item.net, 0);
  const annualRow = (data.cashFlow?.annual || []).find((item) => item.code === holding.code);
  const divSummary = receivedNet > 0
    ? money(receivedNet)
    : (annualRow?.gross ? `预计 ${money(annualRow.gross)}` : "暂无记录");
  const divLabel = receivedNet > 0 ? "累计净收分红" : "年分红参考";
  $("#dialog-content").innerHTML = `
    <div class="dialog-hero"><p class="eyebrow">${esc(holding.industry)} · ${esc(holding.industryDetail)}</p><h2 id="dialog-title">${esc(holding.name)}<small>${holding.code}</small></h2><p>${isEtf ? `持仓快照 · ${esc(holding.closeDate)}` : `首次买入 ${esc(holding.firstBuy)} · 已持有 ${holding.holdDays} 天`} · 市值 ${money(marketVal)}</p></div>
    <dl class="dialog-metrics">
      <div><dt>持有${isEtf ? "份额" : "股数"}</dt><dd>${holding.shares} ${isEtf ? "份" : "股"}</dd></div>
      <div><dt>占持仓市值</dt><dd>${number(weightPct)}%</dd></div>
      <div><dt>${isEtf ? "截图单位成本" : "摊薄成本"}</dt><dd>${number(holding.unitCost, 3)}</dd></div>
      <div><dt>${isEtf && !holding.klineDate ? "截图价格" : "收盘价格"}</dt><dd>${number(holding.closePrice, isEtf ? 3 : 2)}</dd></div>
      <div><dt>浮动盈亏</dt><dd class="${pnlClass(holding.pnl)}">${signed(holding.pnlPct)}%</dd></div>
      <div><dt>${divLabel}</dt><dd>${divSummary}</dd></div>
    </dl>
    <div class="dialog-body">
      ${yieldHistory(holding, true)}
      ${isEtf ? `<p class="dialog-disclaimer etf-disclaimer">当前持仓成本以券商快照为准；历史买卖及到账分红已按对账单计入组合总盈亏。</p>${holding.klines.length ? priceChart(holding) : ""}` : `
      <h3>买入理由</h3><p class="dialog-reason">${esc(holding.reason || "未记录买入理由")}</p>
      <p class="dialog-profile">${esc(holding.profile || "尚未记录公司概况")}</p>
      ${priceChart(holding)}
      <h3>相关成交</h3><div class="dialog-trades">${holding.trades.slice().sort((a, b) => b.date.localeCompare(a.date)).map((trade) => `<div class="dialog-trade"><time>${trade.date}</time><span class="${trade.side === "买入" ? "positive" : "negative"}">${trade.side}</span><span>${trade.shares} ${trade.assetType === "ETF" || trade.assetType === "REIT" ? "份" : "股"} @ ${number(trade.price, trade.assetType === "ETF" || trade.assetType === "REIT" ? 4 : 2)}</span></div>`).join("")}</div>
      <p class="dialog-disclaimer">摊薄成本已受历史买卖与分红影响，浮动盈亏不代表持有至今的总收益。</p>`}
    </div>`;
  chartState.holding = holding;
  const dialog = $("#holding-dialog");
  if (!dialog.open) dialog.showModal();
  if (holding.klines.length) requestAnimationFrame(() => {
    drawKline();
    const scroll = $("#chart-scroll");
    scroll.scrollLeft = scroll.scrollWidth;
    drawKline();
  });
  return true;
}

function drawKline() {
  const holding = chartState.holding;
  const scroll = $("#chart-scroll");
  if (!holding || !scroll) return;
  const bars = holding.klines || [];
  const canvas = $("#kline-chart");
  const visibleWidth = scroll.clientWidth;
  const width = Math.max(visibleWidth, bars.length * 3.4 + 72);
  const height = window.innerWidth <= 620 ? 280 : 320;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const C = { ink: color("--ink"), muted: color("--muted"), line: color("--line"), orange: color("--orange"), green: color("--green"), paper: color("--paper-light") };
  if (!bars.length) {
    ctx.fillStyle = C.muted;
    ctx.font = "13px sans-serif";
    ctx.fillText("暂无日 K 数据", 20, 40);
    return;
  }

  const padL = 10, padR = 64, padT = 24, padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const trades = holding.trades || [];
  const prices = bars.flatMap((bar) => [bar.h, bar.l]).concat(trades.map((trade) => trade.price));
  if (holding.unitCost != null) prices.push(holding.unitCost);
  let minPrice = Math.min(...prices), maxPrice = Math.max(...prices);
  const margin = (maxPrice - minPrice) * 0.12 || 0.01;
  minPrice -= margin;
  maxPrice += margin;
  const step = plotW / bars.length;
  const candleWidth = Math.max(1.5, step * 0.62);
  const x = (index) => padL + step * (index + 0.5);
  const y = (price) => padT + (maxPrice - price) / (maxPrice - minPrice) * plotH;

  ctx.strokeStyle = C.line;
  ctx.fillStyle = C.muted;
  ctx.lineWidth = 1;
  ctx.font = "11px Menlo, monospace";
  for (let index = 0; index <= 4; index++) {
    const price = minPrice + (maxPrice - minPrice) * index / 4;
    const yy = y(price);
    ctx.beginPath();
    ctx.moveTo(padL, yy);
    ctx.lineTo(width - padR, yy);
    ctx.stroke();
    ctx.fillText(number(price), width - padR + 8, yy + 4);
  }

  const months = [];
  bars.forEach((bar, index) => {
    const label = bar.d.slice(0, 7);
    if (months.at(-1)?.label === label) months.at(-1).end = index;
    else months.push({ label, start: index, end: index });
  });
  const visibleLeft = scroll.scrollLeft + 8;
  const visibleRight = scroll.scrollLeft + visibleWidth - 8;
  let lastRight = visibleLeft - 12;
  ctx.textAlign = "center";
  months.forEach((month) => {
    const center = (x(month.start) + x(month.end)) / 2;
    const halfWidth = ctx.measureText(month.label).width / 2;
    if (center - halfWidth < Math.max(padL, visibleLeft, lastRight + 12)) return;
    if (center + halfWidth > Math.min(width - padR, visibleRight)) return;
    ctx.fillText(month.label, center, height - 10);
    lastRight = center + halfWidth;
  });
  ctx.textAlign = "left";

  bars.forEach((bar, index) => {
    const rising = bar.c >= bar.o;
    ctx.strokeStyle = ctx.fillStyle = rising ? C.orange : C.green;
    const xx = x(index);
    ctx.beginPath();
    ctx.moveTo(xx, y(bar.h));
    ctx.lineTo(xx, y(bar.l));
    ctx.stroke();
    const top = Math.min(y(bar.o), y(bar.c));
    ctx.fillRect(xx - candleWidth / 2, top, candleWidth, Math.max(1, Math.abs(y(bar.o) - y(bar.c))));
  });

  if (holding.unitCost != null) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = C.orange;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, y(holding.unitCost));
    ctx.lineTo(width - padR, y(holding.unitCost));
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = C.orange;
    ctx.font = "10px Menlo, monospace";
    ctx.fillText(`成本 ${number(holding.unitCost, 3)}`, Math.max(padL, scroll.scrollLeft) + 12, y(holding.unitCost) - 6);
  }

  const dateIndex = new Map(bars.map((bar, index) => [bar.d, index]));
  const labelEdges = { 买入: -Infinity, 卖出: -Infinity };
  const labelRows = { 买入: 0, 卖出: 0 };
  trades.forEach((trade) => {
    let index = dateIndex.get(trade.date);
    if (index === undefined) {
      index = bars.findIndex((bar) => bar.d >= trade.date);
      if (index === -1) index = bars.length - 1;
    }
    const xx = x(index), yy = y(trade.price);
    const isBuy = trade.side === "买入";
    const markerColor = isBuy ? C.orange : C.green;
    const tipY = yy + (isBuy ? 4 : -4);
    const baseY = tipY + (isBuy ? 12 : -12);
    ctx.fillStyle = markerColor;
    ctx.strokeStyle = C.paper;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xx, tipY);
    ctx.lineTo(xx - 4, baseY);
    ctx.lineTo(xx + 4, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const label = `${trade.date.slice(5)} ${isBuy ? "买" : "卖"}${trade.shares}`;
    ctx.font = "600 11px Menlo, monospace";
    const boxW = ctx.measureText(label).width + 12, boxH = 19;
    const boxX = Math.max(padL + 2, Math.min(width - padR - boxW - 2, xx - boxW / 2));
    labelRows[trade.side] = boxX < labelEdges[trade.side] + 5 ? labelRows[trade.side] + 1 : 0;
    labelEdges[trade.side] = boxX + boxW;
    const rowOffset = labelRows[trade.side] * (boxH + 4);
    const preferredY = isBuy ? baseY + 5 + rowOffset : baseY - 5 - boxH - rowOffset;
    const boxY = Math.max(padT + 2, Math.min(height - padB - boxH - 2, preferredY));
    ctx.fillStyle = markerColor;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = C.paper;
    ctx.textAlign = "center";
    ctx.fillText(label, boxX + boxW / 2, boxY + 13);
    ctx.textAlign = "left";
  });
}

function setupChartInteractions() {
  const returnCanvas = $("#return-chart");
  if (returnCanvas) {
    const updateHover = (clientX) => {
      const window_ = returnWindow();
      if (!window_?.dates.length) return;
      const rect = returnCanvas.getBoundingClientRect();
      const padLeft = 12, padRight = 42;
      const plotW = Math.max(1, rect.width - padLeft - padRight);
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left - padLeft) / plotW));
      const idx = Math.round(ratio * (window_.dates.length - 1));
      if (chartState.returnHover !== idx) {
        chartState.returnHover = idx;
        drawReturnChart();
      }
    };
    returnCanvas.addEventListener("pointermove", (event) => updateHover(event.clientX));
    returnCanvas.addEventListener("pointerdown", (event) => updateHover(event.clientX));
    returnCanvas.addEventListener("pointerleave", () => {
      if (chartState.returnHover !== null) {
        chartState.returnHover = null;
        drawReturnChart();
      }
    });
  }
  const dialog = $("#holding-dialog");
  dialog.addEventListener("close", () => {
    chartState.holding = null;
    chartState.drag = null;
    if (location.hash.startsWith("#holdings/")) {
      history.replaceState(null, "", "#holdings");
    }
  });
  dialog.addEventListener("scroll", (event) => {
    if (event.target.id !== "chart-scroll" || chartState.frame) return;
    chartState.frame = requestAnimationFrame(() => { chartState.frame = 0; drawKline(); });
  }, true);
  dialog.addEventListener("wheel", (event) => {
    const scroll = event.target.closest("#chart-scroll");
    if (!scroll || scroll.scrollWidth <= scroll.clientWidth || event.shiftKey) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    event.preventDefault();
    scroll.scrollLeft += delta;
  }, { passive: false });
  dialog.addEventListener("pointerdown", (event) => {
    const scroll = event.target.closest("#chart-scroll");
    if (!scroll || (event.pointerType === "mouse" && event.button !== 0)) return;
    chartState.drag = { scroll, x: event.clientX, left: scroll.scrollLeft };
    scroll.setPointerCapture(event.pointerId);
    scroll.classList.add("is-dragging");
  });
  dialog.addEventListener("pointermove", (event) => {
    if (chartState.drag) chartState.drag.scroll.scrollLeft = chartState.drag.left - (event.clientX - chartState.drag.x);
  });
  const release = () => {
    chartState.drag?.scroll.classList.remove("is-dragging");
    chartState.drag = null;
  };
  dialog.addEventListener("pointerup", release);
  dialog.addEventListener("pointercancel", release);
  window.addEventListener("resize", () => {
    drawReturnChart();
    if (!chartState.holding || !dialog.open) return;
    const scroll = $("#chart-scroll");
    const atEnd = scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 2;
    drawKline();
    if (atEnd) scroll.scrollLeft = scroll.scrollWidth;
  });
}

function renderTrades() {
  const query = $("#trade-search").value.trim().toLowerCase();
  const heldCodes = new Set(data.holdings.map((h) => h.code));
  const trades = data.trades.filter((trade) => {
    const asset = trade.assetType || "股票";
    if (state.tradeAsset === "股票" && asset !== "股票") return false;
    if (state.tradeAsset === "ETF" && asset === "股票") return false;
    if (state.side !== "全部" && trade.side !== state.side) return false;
    if (state.tradeReasonOnly && !(trade.reason || "").trim()) return false;
    if (query && !`${trade.name}${trade.code}${trade.reason || ""}`.toLowerCase().includes(query)) return false;
    return true;
  });
  const shown = trades.slice(0, state.tradeVisible);
  const totalAmount = trades.reduce((sum, item) => sum + item.amount, 0);
  $("#trade-result-count").textContent = `显示 ${shown.length} / ${trades.length} 笔 · 筛选成交额 ${money(totalAmount)}`;
  $("#trades-list").innerHTML = shown.length ? shown.map((trade) => {
    const isFund = trade.assetType === "ETF" || trade.assetType === "REIT";
    const companyInner = `${esc(trade.name)}<small>${trade.code}</small>`;
    const companyCell = heldCodes.has(trade.code)
      ? `<button type="button" class="company trade-company-btn" data-open-holding="${esc(trade.code)}">${companyInner}</button>`
      : `<div class="company">${companyInner}</div>`;
    const reason = splitReason(trade.reason);
    const qty = `${trade.shares} ${isFund ? "份" : "股"} @ ${number(trade.price, isFund ? 4 : 2)}`;
    return `<article class="trade-row">
      <time datetime="${trade.date}">${trade.date}</time>
      ${companyCell}
      <span class="trade-side ${trade.side === "买入" ? "positive" : "negative"}">${trade.side}<small class="trade-qty-mobile">${qty}</small></span>
      <span class="number">${trade.shares} ${isFund ? "份" : "股"}</span>
      <span class="number">${number(trade.price, isFund ? 4 : 2)}</span>
      <div><span class="number">${money(trade.amount)}</span><div class="fee">费用 ${money(trade.fee)}</div></div>
      <div class="trade-reason${reason.text ? "" : " is-empty"}"><span class="trade-reason-label">原因</span>${reason.text ? esc(reason.text) : "—"}${reason.note ? `<small class="reason-note">${esc(reason.note)}</small>` : ""}</div>
    </article>`;
  }).join("") : emptyState("没有匹配的交易", "请调整资产类别、交易方向或搜索条件。");
  const moreBtn = $("#trades-more");
  if (moreBtn) {
    moreBtn.hidden = trades.length <= state.tradeVisible;
    if (!moreBtn.hidden) {
      moreBtn.textContent = `显示更多交易（剩余 ${trades.length - state.tradeVisible} 笔）`;
    }
  }
  $$("[data-open-holding]", $("#trades-list")).forEach((btn) => {
    btn.addEventListener("click", () => openHolding(btn.dataset.openHolding));
  });
}

function renderNotes() {
  const posts = window.LUMOS_NOTES || [];
  const categories = ["全部", ...new Set(posts.map((post) => post.category).filter(Boolean))];
  const filterWrap = $("#note-category-filters");
  if (filterWrap && !filterWrap.children.length && categories.length > 1) {
    filterWrap.innerHTML = categories.map((cat) => `<button type="button" class="${cat === state.noteCategory ? "active" : ""}" data-note-cat="${esc(cat)}" aria-pressed="${cat === state.noteCategory}">${esc(cat)}</button>`).join("");
    $$("button", filterWrap).forEach((btn) => btn.addEventListener("click", () => {
      state.noteCategory = btn.dataset.noteCat;
      $$("button", filterWrap).forEach((item) => {
        const active = item === btn;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderNotes();
    }));
  }
  const filtered = state.noteCategory === "全部"
    ? posts
    : posts.filter((post) => post.category === state.noteCategory);
  const countEl = $("#notes-result-count");
  if (countEl) countEl.textContent = `共 ${filtered.length} 篇`;
  $("#notes-list").innerHTML = filtered.length ? filtered.map((post) => {
    const readMeta = post.readMinutes ? `<span>约 ${post.readMinutes} 分钟</span>` : "";
    return `<a class="note-card" href="#notes/${esc(post.id)}">
      <span class="note-card-meta"><span>${esc(post.category)}</span><span class="note-card-meta-right">${readMeta}<time datetime="${esc(post.date)}">${esc(post.date)}</time></span></span>
      <h2>${esc(post.title).replace(/——(.+)$/, '<span class="note-title-suffix">——$1</span>')}</h2>
      <p class="note-card-subtitle">${esc(post.subtitle || post.excerpt)}</p>
      <span class="note-read">阅读全文 <span aria-hidden="true">↗</span></span>
    </a>`;
  }).join("") : emptyState("暂无匹配的投资笔记", "请切换其他笔记分类查看。");
}

function renderCashFlow() {
  const flow = data.cashFlow;
  if (!flow) return;
  $("#cashflow-annual-total").textContent = money(flow.annualGross);
  const marketTotal = data.holdings.reduce((sum, holding) => sum + holding.shares * holding.closePrice, 0);
  const portfolioYield = marketTotal > 0
    ? `${number(flow.annualGross / marketTotal * 100)}%` : "—";
  $("#cashflow-annual-yield").textContent = `持仓股息率 ${portfolioYield}`;
  $("#cashflow-annual-basis").textContent = `股票 ${money(flow.stockAnnualGross)} · ETF ${money(flow.etfAnnualGross)}`;
  $("#cashflow-received-gross").textContent = money(flow.receivedGross);
  $("#cashflow-tax-total").textContent = money(flow.confirmedTax);
  $("#cashflow-net-total").textContent = money(flow.receivedNet);
  $("#cashflow-method").textContent = `股票按 ${flow.referenceYear} 年每股税前分红、ETF 按 ${flow.etfReferenceStart} 至 ${flow.etfReferenceEnd} 已公布的每份派息，均乘以当前持仓计算年参考额；${flow.etfNoHistoryCount} 只 ETF 近 12 个月无已核派息，暂按零计。持仓股息率以 ${data.dataDate} 股票与 ETF 收盘市值为分母。ETF 派息记录核对至 ${flow.etfDividendAsOf}；预计金额不代表未来分红承诺，实际到账及税款仍按流水计算。`;

  $("#cashflow-announced-caption").textContent = `${flow.announced.length} 笔（ETF ${flow.etfAnnouncedCount} 笔）· 按当前份额或股数估算 ${money(flow.announcedGrossIfHeld)} · ETF ${flow.etfHoldingsCount} 只核对至 ${flow.etfAnnouncementsAsOf}`;
  $("#cashflow-announced-list").innerHTML = flow.announced.length ? flow.announced.map((item) => `
    <article class="cashflow-announced-card">
      <div class="cashflow-card-top"><div><span class="eyebrow">${esc(item.period)}</span><h3>${esc(item.name)}</h3><small>${esc(item.code)}</small></div><strong>${money(item.grossIfHeld)}</strong></div>
      <p class="cashflow-card-formula">${number(item.shares, 0)} ${item.unit} × ${number(item.dps, 4)} 元/${item.unit} · 税前条件估算</p>
      <p class="cashflow-card-stage">${esc(item.stage)}</p>
      <div class="cashflow-card-dates"><span>公告 ${esc(item.announcedDate)}</span><span>登记 ${esc(item.recordDate || "待公布")}</span><span>除息 ${esc(item.exDate || "待公布")}</span><span>发放 ${esc(item.payDate || "待公布")}</span></div>
      <a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">查看公告来源 ↗</a>
    </article>`).join("") : emptyState("暂无待到账公告", "后续公布的分红会在核对后列入这里。");

  const maxAnnual = Math.max(...flow.annual.map((row) => row.gross), 1);
  $("#cashflow-annual-list").innerHTML = [
    { type: "股票", gross: flow.stockAnnualGross, note: `${flow.referenceYear} 年每股分红` },
    { type: "ETF", gross: flow.etfAnnualGross, note: `${flow.etfReferenceStart} 至 ${flow.etfReferenceEnd} 派息` },
  ].map((group) => `
    <div class="cashflow-annual-group">
      <div class="cashflow-annual-group-head"><h3>${group.type}</h3><span>${esc(group.note)} · ${money(group.gross)}</span></div>
      <div class="cashflow-annual-list">${flow.annual.filter((item) => item.assetType === group.type).map((item) => `
        <div class="cashflow-annual-row">
          <div class="cashflow-annual-name"><strong>${esc(item.name)}</strong><small>${esc(item.code)} · ${number(item.shares, 0)} ${item.unit} × ${number(item.dps, 4)} 元/${item.unit}${item.assetType === "ETF" ? ` · ${esc(item.reference)}` : ""}</small></div>
          <div class="cashflow-annual-track"><span style="width:${item.gross ? Math.max(item.gross / maxAnnual * 100, 2) : 0}%"></span></div>
          <strong class="cashflow-annual-amount">${item.gross ? money(item.gross) : "—"}</strong>
        </div>`).join("")}</div>
    </div>`).join("");

  $("#cashflow-received-caption").textContent = `${flow.received.length} 笔 · 毛额 ${money(flow.receivedGross)} − 已确认税 ${money(flow.confirmedTax)} = 净实收 ${money(flow.receivedNet)}`;
  const ledgerRow = (item, historical) => `
    <div class="cashflow-ledger-row">
      <div class="cashflow-ledger-date"><time>${esc(item.date)}</time>${item.dateNote ? `<small>${esc(item.dateNote)}</small>` : ""}</div>
      <div class="cashflow-ledger-company"><strong>${esc(item.name)}</strong><small>${esc(item.period)}${item.shares ? ` · ${number(item.shares, 0)} ${item.unit || "股"}` : ""}</small></div>
      <div class="cashflow-ledger-number"><span>分红毛额</span><strong>${money(item.gross)}</strong></div>
      <div class="cashflow-ledger-number cashflow-tax"><span>红利税</span><strong>${item.tax ? `−${money(item.tax)}` : "—"}</strong><small>${historical ? "依历史记录核算" : (item.taxDate ? `扣税 ${esc(item.taxDate)}` : esc(item.taxStatus))}</small></div>
      <div class="cashflow-ledger-number cashflow-net"><span>${historical ? "净额" : "净实收"}</span><strong>${money(item.net)}</strong></div>
    </div>`;
  $("#cashflow-received-list").innerHTML = flow.received.map((item) => ledgerRow(item, false)).join("");
  $("#cashflow-closed-note").textContent = `${flow.closed.length} 笔历史清仓分红：毛额 ${money(flow.closedGross)}，红利税 ${money(flow.closedEstimatedTax)}，净额 ${money(flow.closedNetEstimate)}。税款按持有期或券商汇总核算，与上方当前持仓到账分列。`;
  $("#cashflow-closed-list").innerHTML = flow.closed.map((item) => ledgerRow(item, true)).join("");
}

function setupNoteChart(figure) {
  const rows = JSON.parse(figure.dataset.rows);
  const slider = figure.querySelector('input');
  const buyIndex = Number(slider.defaultValue);
  const plot = figure.querySelector('.plot');
  const readout = figure.querySelector('.readout');
  function select(index) {
    index = Math.max(0, Math.min(rows.length - 1, index));
    slider.value = index;
    const [date, open, close, high, low, volume, average, j] = rows[index];
    const labels = [date, `开 ${open.toFixed(2)}`, `收 ${close.toFixed(2)}`, `高 ${high.toFixed(2)}`,
      `低 ${low.toFixed(2)}`, `量 ${(volume / 10000).toFixed(1)} 万手`,
      `均量 ${(average / 10000).toFixed(1)} 万手`, `J ${j.toFixed(1)}`];
    slider.setAttribute('aria-valuetext', labels.join(' '));
    readout.replaceChildren(...labels.map(text => {
      const field = document.createElement('span');
      field.textContent = text;
      return field;
    }));
    plot.querySelectorAll('svg').forEach(svg => {
      const cursor = svg.querySelector('.cursor');
      const x = 44 + (index + .5) * (svg.viewBox.baseVal.width - 56) / rows.length;
      cursor.setAttribute('transform', `translate(${x} 0)`);
      cursor.setAttribute('visibility', index === buyIndex ? 'hidden' : 'visible');
    });
  }
  function inspect(event) {
    const svg = event.target.closest('svg');
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const width = svg.viewBox.baseVal.width;
    const x = (event.clientX - box.left) * width / box.width;
    const index = Math.floor((x - 44) * rows.length / (width - 56));
    if (index !== Number(slider.value)) select(index);
  }
  plot.addEventListener('pointermove', inspect);
  plot.addEventListener('pointerdown', inspect);
  slider.addEventListener('input', () => select(Number(slider.value)));
  figure.querySelector('button').addEventListener('click', () => select(buyIndex));
  select(buyIndex);
}

function showNote(id) {
  const post = (window.LUMOS_NOTES || []).find((item) => item.id === id);
  if (!post) return false;
  $("#notes-list").hidden = true;
  const toolbar = $("#notes-toolbar");
  if (toolbar) toolbar.hidden = true;
  $("#note-reader").hidden = false;
  const readInfo = post.readMinutes ? ` · 约 ${post.readMinutes} 分钟阅读（${number(post.wordCount || 0, 0)} 字）` : "";
  $("#note-reader").innerHTML = `
    <a class="note-back" href="#notes">← 返回笔记列表</a>
    <header class="note-reader-head">
      <p class="eyebrow">${esc(post.category)} · ${esc(post.date)}${esc(readInfo)}</p>
      <h2>${esc(post.title)}</h2>
      ${post.subtitle ? `<p class="note-reader-subtitle">${esc(post.subtitle)}</p>` : ""}
    </header>
    ${post.attachment ? `<aside class="note-attachment"><div><span class="eyebrow">RESEARCH TOOL</span><strong>${esc(post.attachment.title)}</strong><p>${esc(post.attachment.description)}</p></div><a href="${esc(post.attachment.href)}" download="${esc(post.attachment.filename)}">下载 Markdown <span aria-hidden="true">↓</span></a></aside>` : ""}
    <div class="note-reader-body">${post.body}</div>`;
  $$("#note-reader .note-market[data-rows]").forEach(setupNoteChart);
  return true;
}

function setupLookthrough() {
  const exposure = data.lookthrough;
  if (!exposure) return;
  const weightDates = exposure.sources.map((item) => item.date).filter(Boolean).sort();
  const firstWeightDate = weightDates[0];
  const lastWeightDate = weightDates.at(-1);
  const weightRange = firstWeightDate === lastWeightDate ? firstWeightDate : `${firstWeightDate} 至 ${lastWeightDate}`;
  const dates = $("#lookthrough-dates");
  dates.textContent = `持仓收盘 ${data.dataDate}`;
  if (weightRange) dates.append(document.createElement("br"), `ETF 权重 ${weightRange}`);
  const pageSize = 40;
  let visible = pageSize;
  const share = (value) => exposure.total ? value / exposure.total * 100 : 0;
  const pct = (value) => `${number(share(value))}%`;
  const group = $("#exposure-group");
  const search = $("#exposure-search");
  const market = $("#exposure-market");
  const more = $("#exposure-more");
  const rows = $("#exposure-rows");

  $("#lookthrough-overview").innerHTML = [
    ["股票与 ETF 市值", money(exposure.total)],
    ["已识别底层标的", `${exposure.securities.length} 只`],
    ["ETF 间接敞口", `${money(exposure.etf - exposure.unallocated)} · ${pct(exposure.etf - exposure.unallocated)}`],
    ...(exposure.unallocated ? [["ETF 未拆分", `${money(exposure.unallocated)} · ${pct(exposure.unallocated)}`]] : []),
  ].map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("");

  function renderRows() {
    const query = search.value.trim().toLowerCase();
    const [field, label] = group.value.split("|", 2);
    const filtered = exposure.securities.filter((item) =>
      (!query || `${item.name} ${item.code}`.toLowerCase().includes(query)) &&
      (!market.value || market.value === item.market) &&
      (!field || item[field] === label)
    );
    rows.innerHTML = filtered.slice(0, visible).map((item) => {
      const name = `<strong>${esc(item.name)}</strong> <small>${esc(item.market)} · ${esc(item.code)}</small>`;
      const fundLines = item.funds.map((fund) =>
        `<li>${esc(fund.name)} <span>${money(fund.value)}</span></li>`).join("");
      return `<tr>
        <td>${fundLines ? `<details><summary>${name}</summary><ul>${fundLines}</ul></details>` : name}</td>
        <td>${esc(item.industry)}<small>${esc(item.risk)}</small></td>
        <td>${item.direct ? money(item.direct) : "—"}</td>
        <td>${item.indirect ? money(item.indirect) : "—"}</td>
        <td><strong>${money(item.value)}</strong></td><td>${pct(item.value)}</td>
      </tr>`;
    }).join("") || '<tr><td colspan="6">没有符合筛选条件的标的。</td></tr>';
    $("#exposure-count").textContent = `显示 ${Math.min(visible, filtered.length)} / ${filtered.length} 只 · 人民币`;
    more.hidden = filtered.length <= visible;
  }

  const reset = () => { visible = pageSize; renderRows(); };
  function renderBars(selector, entries, field, label) {
    const eligible = new Set(exposure.securities.map((item) => item[field]));
    const options = entries.filter((item) => eligible.has(item.name)).map((item) =>
      `<option value="${field}|${esc(item.name)}">${esc(item.name)}</option>`).join("");
    group.insertAdjacentHTML("beforeend", `<optgroup label="${label}">${options}</optgroup>`);
    const container = $(selector);
    container.innerHTML = entries.map((item) => {
      const contents = `<span>${esc(item.name)}</span><strong>${pct(item.value)}</strong>
        <span class="lookthrough-track" aria-hidden="true"><i style="width:${share(item.value)}%"></i></span>`;
      return eligible.has(item.name) ?
        `<button type="button" data-group="${field}|${esc(item.name)}" aria-label="查看${esc(item.name)}标的，占组合${pct(item.value)}">${contents}</button>` :
        `<div>${contents}</div>`;
    }).join("");
    container.addEventListener("click", (event) => {
      const button = event.target.closest("[data-group]");
      if (!button) return;
      group.value = button.dataset.group;
      search.value = "";
      market.value = "";
      reset();
      group.focus();
    });
  }

  renderBars("#lookthrough-industries", exposure.industries, "industry", "行业");
  renderBars("#lookthrough-risks", exposure.risks, "risk", "风险驱动");
  $("#lookthrough-sources").innerHTML = exposure.sources.map((item) => `<li>
    <strong>${esc(item.name)} <small>${esc(item.code)}</small></strong>
    ${item.date ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.label)}</a> · 权重 ${esc(item.date)} · ${item.count} 只` : "成分权重待补充"}
    ${item.closeDate ? ` · ETF 收盘 ${esc(item.closeDate)}` : ""}
    ${item.unallocated ? ` · 未拆分 ${money(item.unallocated)}` : ""}
    ${item.note ? `<span>${esc(item.note)}</span>` : ""}
  </li>`).join("");
  search.addEventListener("input", reset);
  market.addEventListener("change", reset);
  group.addEventListener("change", reset);
  more.addEventListener("click", () => { visible += pageSize; renderRows(); });
  renderRows();
}

function setRoute() {
  const [route, subId] = location.hash.slice(1).split("/");
  if (route === "watchlist") {
    location.replace("#lookthrough");
    return;
  }
  const selected = routes.includes(route) ? route : "overview";
  $$("[data-view]").forEach((view) => { view.hidden = view.dataset.view !== selected; });
  $$("[data-route]").forEach((link) => {
    if (link.dataset.route === selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  $("#current-section").textContent = routeNames[selected];
  document.title = `${routeNames[selected]} · Lumos`;
  if (selected === "notes" && subId && showNote(subId)) {
    const post = window.LUMOS_NOTES.find((item) => item.id === subId);
    document.title = `${post.title} · Lumos`;
  } else {
    $("#notes-list").hidden = false;
    const toolbar = $("#notes-toolbar");
    if (toolbar) toolbar.hidden = false;
    $("#note-reader").hidden = true;
  }
  const dialog = $("#holding-dialog");
  if (selected === "holdings" && subId) {
    if (openHolding(subId, false)) {
      const holding = data.holdings.find((item) => item.code === subId);
      if (holding) document.title = `${holding.name} · 持仓详情 · Lumos`;
    }
  } else if (dialog?.open) {
    dialog.close();
  }
  closeSidebar();
  if (!(selected === "holdings" && subId)) {
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (selected === "overview") {
    requestAnimationFrame(() => {
      if ($("#view-overview").hidden) return;
      drawReturnChart();
      alignStructurePanels();
    });
  }
}

function closeSidebar() {
  document.body.classList.remove("sidebar-open");
  $("#menu-button").setAttribute("aria-expanded", "false");
}

function setupEvents() {
  window.addEventListener("hashchange", setRoute);
  $("#pnl-calendar-prev").addEventListener("click", () => shiftPnlCalendar(-1));
  $("#pnl-calendar-next").addEventListener("click", () => shiftPnlCalendar(1));
  $$('[data-calendar-mode]').forEach((button) => button.addEventListener("click", () => {
    state.calendarMode = button.dataset.calendarMode;
    renderPnlCalendar(window.LUMOS_PERFORMANCE, window.LUMOS_PERFORMANCE?.end || data.dataDate);
  }));
  window.addEventListener("resize", alignStructurePanels);
  $("#menu-button").addEventListener("click", () => {
    const open = document.body.classList.toggle("sidebar-open");
    $("#menu-button").setAttribute("aria-expanded", String(open));
  });
  $("#sidebar-backdrop").addEventListener("click", closeSidebar);
  $("#holding-search").addEventListener("input", renderHoldings);
  $("#industry-filter").addEventListener("change", renderHoldings);
  $("#holding-sort").addEventListener("change", renderHoldings);
  $("#holding-sort-direction").addEventListener("change", renderHoldings);
  $("#trade-search").addEventListener("input", () => { state.tradeVisible = TRADE_PAGE_SIZE; renderTrades(); });
  $$("#trade-filters button").forEach((button) => button.addEventListener("click", () => {
    state.side = button.dataset.side;
    state.tradeVisible = TRADE_PAGE_SIZE;
    $$("#trade-filters button").forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderTrades();
  }));
  $$("#trade-asset-filters button").forEach((button) => button.addEventListener("click", () => {
    state.tradeAsset = button.dataset.asset;
    state.tradeVisible = TRADE_PAGE_SIZE;
    $$("#trade-asset-filters button").forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderTrades();
  }));
  const reasonOnlyBtn = $("#trade-reason-only");
  if (reasonOnlyBtn) {
    reasonOnlyBtn.addEventListener("click", () => {
      state.tradeReasonOnly = !state.tradeReasonOnly;
      state.tradeVisible = TRADE_PAGE_SIZE;
      reasonOnlyBtn.setAttribute("aria-pressed", String(state.tradeReasonOnly));
      renderTrades();
    });
  }
  const tradesMoreBtn = $("#trades-more");
  if (tradesMoreBtn) {
    tradesMoreBtn.addEventListener("click", () => {
      state.tradeVisible += TRADE_PAGE_SIZE;
      renderTrades();
    });
  }
  $$("#recent-filters button").forEach((button) => button.addEventListener("click", () => {
    state.recentMode = button.dataset.recent;
    $$("#recent-filters button").forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderRecentTrades();
  }));
  $("#dialog-close").addEventListener("click", () => $("#holding-dialog").close());
  $("#holding-dialog").addEventListener("click", (event) => {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
  });
}

function init() {
  if (!data) {
    $("#main-content").innerHTML = emptyState("数据没有载入", "请稍后刷新页面。");
    return;
  }
  renderHeader();
  renderOverview();
  [...new Set(data.holdings.map((holding) => holding.industry))].sort((a, b) => a.localeCompare(b, "zh-CN")).forEach((industry) => {
    $("#industry-filter").insertAdjacentHTML("beforeend", `<option value="${esc(industry)}">${esc(industry)}</option>`);
  });
  renderHoldings();
  renderTrades();
  renderCashFlow();
  setupLookthrough();
  renderNotes();
  setupHeroQuotes();
  setupEvents();
  window.addEventListener("popstate", setRoute);
  setupChartInteractions();
  setRoute();
}

init();
