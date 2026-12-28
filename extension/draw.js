// Runs inside DEX Screener's page, and only does something when that page is the chart in SolPulse.
// SolPulse says which lines belong on it (see chart-link.ts); this draws them with the chart's own tools.
(() => {
  const APP = /^http:\/\/(localhost|127\.0\.0\.1):8080$/;
  const COLORS = {
    entry: "#2962FF",
    stop: "#F23645",
    target: "#089981",
    wait: "#2962FF",
    ready: "#089981",
  };
  const RSI = [
    { length: 7, color: "#F7A600" },
    { length: 14, color: "#7E57C2" },
  ];
  if (window === window.top || window.parent !== window.top) return;

  let news = null; // the latest message
  let drawn = null; // { key, ids }
  let range = null; // the price range set here, so that a range the user chose is left alone
  let studied = null; // the chart that already has its RSIs: one the user removes stays away
  let widened = false; // pressed once: a user who turns Full off again keeps it off
  let busy = false;

  const finite = (...values) => values.every((v) => Number.isFinite(v) && v > 0);
  window.addEventListener("message", ({ source, origin, data }) => {
    if (source !== window.parent || !APP.test(origin) || data?.type !== "solpulse:lines") return;
    const { barAt, barClose, price } = data;
    if (!finite(barAt, barClose, price) || !Array.isArray(data.lines)) return;
    const lines = data.lines
      .filter((line) => finite(line?.price) && COLORS[line.kind])
      .slice(0, 12)
      .map(({ kind, price, label, far }) => ({
        kind,
        price,
        label: String(label).slice(0, 120),
        far: far === true,
      }));
    news = { barAt, barClose, price, lines };
  });

  /** Looked up every time: DEX Screener replaces the chart when it likes. */
  function find() {
    for (const frame of document.querySelectorAll("iframe")) {
      try {
        const chart = frame.contentWindow.tradingViewApi?.activeChart();
        if (typeof chart?.createShape === "function") return chart;
      } catch {
        /* not a chart, or not ready */
      }
    }
    return null;
  }

  /** Presses the chart's own Full button, which gives it the room of the trades under it. */
  function widen() {
    if (widened || new URLSearchParams(location.search).get("trades") === "0") return;
    for (const frame of document.querySelectorAll("iframe")) {
      let labels;
      try {
        if (!frame.contentWindow.tradingViewApi?.activeChart()) continue;
        labels = frame.contentDocument.querySelectorAll('[class*="customButton"]');
      } catch {
        continue; // not a chart, or not ready
      }
      const full = [...labels].find((e) => e.textContent.trim() === "Full");
      if (!full) continue;
      widened = true;
      // It is already on when DEX Screener has coloured it.
      if (/toolbar-button-text,/.test(full.style.color)) full.click();
    }
  }

  /** How many of the chart's units one dollar of price is: it can show market cap or another coin. */
  async function scale(chart) {
    const { schema, data } = await chart.exportData({ includeTime: true, includeSeries: true });
    const column = (name) => schema.findIndex((c) => c.type === name || c.plotTitle === name);
    const [time, close] = [column("time"), column("close")];
    const last = data[data.length - 1];
    if (time < 0 || close < 0 || !last) return null;
    const same = chart.resolution() === "5" && data.find((row) => row[time] === news.barAt);
    return same ? same[close] / news.barClose : last[close] / news.price;
  }

  const close = (a, b) => Math.abs(a / b - 1) < 0.001;

  /** The lines can be far from the candles, so the first view makes room for them. */
  function fit(chart, prices, units) {
    const axis = chart.getPanes()[0].getMainSourcePriceScale();
    const now = axis?.getVisiblePriceRange();
    if (!now || !prices.length) return;
    // Switched between price and market cap: the old range means nothing any more.
    const mine = range && range.chart === chart && Math.abs(Math.log(units / range.units)) < 0.5;
    if (mine && !(close(now.from, range.from) && close(now.to, range.to))) return;
    const candles = mine ? range.candles : now;
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    if (!mine && now.from < low && now.to > high) return;
    const from = Math.min(candles.from, low);
    const to = Math.max(candles.to, high);
    if (mine && close(from, range.low) && close(to, range.high)) return;
    // Room above for the names in the corner.
    axis.setVisiblePriceRange({ from: from - (to - from) * 0.1, to: to + (to - from) * 0.25 });
    range = { chart, units, candles, low: from, high: to, ...axis.getVisiblePriceRange() };
  }

  async function addRsi(chart) {
    studied = chart;
    let first = null;
    for (const { length, color } of RSI) {
      const id = await chart.createStudy(
        "Relative Strength Index",
        false,
        false,
        { length },
        { "plot.color": color },
        { disableUndo: true },
      );
      if (!id) continue;
      const study = chart.getStudyById(id);
      // Where the bot buys and sells, instead of the usual 30 and 70.
      study.applyOverrides({ "upperlimit.value": 70, "lowerlimit.value": 25 });
      if (first) {
        // One pane and one scale: the chart has little height, and the two are read together.
        study.mergeUp();
        study.changePriceScale(first);
      }
      first ??= id;
    }
  }

  function addLine(chart, { kind, price, label }, units) {
    const color = COLORS[kind];
    return chart.createShape(
      { time: news.barAt, price: price * units },
      {
        shape: "horizontal_line",
        text: label,
        lock: true,
        disableSelection: true,
        disableSave: true,
        disableUndo: true,
        zOrder: "top",
        overrides: {
          linecolor: color,
          linestyle: kind === "entry" ? 0 : 2,
          linewidth: 2,
          showPrice: true,
          showLabel: true,
          textcolor: color,
          fontsize: 13,
          horzLabelsAlign: "right",
          vertLabelsAlign: "middle",
          bold: true,
        },
      },
    );
  }

  async function draw() {
    const chart = news && find();
    if (!chart) return;
    const { lines, price } = news;
    const key = JSON.stringify([lines, chart.symbol(), chart.resolution()]);
    const shapes = new Set(chart.getAllShapes().map((shape) => shape.id));
    const here = drawn?.ids.filter((id) => shapes.has(id)) ?? [];
    if (drawn?.key === key && here.length === drawn.ids.length) return;
    const units = await scale(chart);
    if (!finite(units)) return;
    for (const id of here) chart.removeEntity(id, { disableUndo: true });
    drawn = { key: null, ids: [] }; // until all are there: a failure draws them again
    for (const line of lines) drawn.ids.push(await addLine(chart, line, units));
    drawn.key = key;
    if (studied !== chart && !studied) await addRsi(chart).catch(() => {});
    const near = lines.filter((line) => !line.far).map((line) => line.price);
    fit(
      chart,
      [...near, price].map((p) => p * units),
      units,
    );
  }

  window.setInterval(() => {
    widen();
    if (busy) return;
    busy = true;
    draw()
      .catch(() => {}) // the chart is loading or changing: the next round tries again
      .finally(() => (busy = false));
  }, 1000);
  // Asks for the lines, in case they were sent before this was listening.
  window.parent.postMessage({ type: "solpulse:ready" }, "*");
})();
