// Runs inside DEX Screener's page, and only does something when that page is the chart in SolPulse.
// SolPulse says where the buy point is (see chart-link.ts); this draws it with the chart's own tools.
(() => {
  const APP = /^http:\/\/(localhost|127\.0\.0\.1):8080$/;
  const WAIT = "#2962FF";
  const READY = "#089981";
  const RSI = [
    { length: 7, color: "#F7A600" },
    { length: 14, color: "#7E57C2" },
  ];
  if (window === window.top || window.parent !== window.top) return;

  let buy = null; // the latest message
  let drawn = null; // { chart, key, id }
  let range = null; // the price range set here, so that a range the user chose is left alone
  let studied = null; // the chart that already has its RSIs: one the user removes stays away
  let busy = false;

  const finite = (...values) => values.every((v) => Number.isFinite(v) && v > 0);
  window.addEventListener("message", ({ source, origin, data }) => {
    if (source !== window.parent || !APP.test(origin) || data?.type !== "solpulse:buy") return;
    const { at, barAt, barClose, price, label, ready } = data;
    if (finite(at, barAt, barClose, price))
      buy = {
        at,
        barAt,
        barClose,
        price,
        label: String(label).slice(0, 40),
        ready: ready === true,
      };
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

  /** How many of the chart's units one dollar of price is: it can show market cap or another coin. */
  async function scale(chart) {
    const { schema, data } = await chart.exportData({ includeTime: true, includeSeries: true });
    const column = (name) => schema.findIndex((c) => c.type === name || c.plotTitle === name);
    const [time, close] = [column("time"), column("close")];
    const last = data[data.length - 1];
    if (time < 0 || close < 0 || !last) return null;
    const same = chart.resolution() === "5" && data.find((row) => row[time] === buy.barAt);
    return same ? same[close] / buy.barClose : last[close] / buy.price;
  }

  const close = (a, b) => Math.abs(a / b - 1) < 0.001;

  /** The line can be far under the candles, so the first view makes room for it. */
  function fit(chart, price, units) {
    const axis = chart.getPanes()[0].getMainSourcePriceScale();
    const now = axis?.getVisiblePriceRange();
    if (!now) return;
    // Switched between price and market cap: the old range means nothing any more.
    const mine = range && range.chart === chart && Math.abs(Math.log(units / range.units)) < 0.5;
    if (mine && !(close(now.from, range.from) && close(now.to, range.to))) return;
    if (now.from < price && now.to > price && !mine) return;
    // Room above for the names in the corner, unless this only follows the line down.
    const top = mine ? now.to : now.to + (now.to - price) * 0.3;
    const from = Math.min(mine ? Infinity : now.from, price) - (top - price) * 0.12;
    axis.setVisiblePriceRange({ from, to: top });
    range = { chart, units, ...axis.getVisiblePriceRange() };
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

  async function draw() {
    const chart = buy && find();
    if (!chart) return;
    const key = JSON.stringify([buy.at, buy.label, buy.ready, chart.symbol(), chart.resolution()]);
    const here = drawn && chart.getAllShapes().some((s) => s.id === drawn.id);
    if (here && drawn.key === key) return;
    const units = await scale(chart);
    if (!finite(units)) return;
    const price = buy.at * units;
    const color = buy.ready ? READY : WAIT;
    if (here) chart.removeEntity(drawn.id, { disableUndo: true });
    const id = await chart.createShape(
      { time: buy.barAt, price },
      {
        shape: "horizontal_line",
        text: buy.label,
        lock: true,
        disableSelection: true,
        disableSave: true,
        disableUndo: true,
        zOrder: "top",
        overrides: {
          linecolor: color,
          linestyle: 2,
          linewidth: 2,
          showPrice: true,
          showLabel: true,
          textcolor: color,
          fontsize: 13,
          horzLabelsAlign: "left",
          vertLabelsAlign: "bottom",
        },
      },
    );
    drawn = { key, id };
    if (studied !== chart && !studied) await addRsi(chart).catch(() => {});
    fit(chart, price, units);
  }

  window.setInterval(() => {
    if (busy) return;
    busy = true;
    draw()
      .catch(() => {}) // the chart is loading or changing: the next round tries again
      .finally(() => (busy = false));
  }, 1000);
  // Asks for the buy point, in case it was sent before this was listening.
  window.parent.postMessage({ type: "solpulse:ready" }, "*");
})();
