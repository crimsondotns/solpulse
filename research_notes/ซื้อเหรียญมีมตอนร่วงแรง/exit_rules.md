# Exit rules for short trades bought after a sharp fall (as of 29 December 2026)

Rule under challenge: sell everything when RSI(14) on 5-minute bars is ≥70 and the trade is ≥+6%, or at -30%, or after 3 days.

Evidence labels: **[A]** journal or established working paper; **[B]** preprint, not peer reviewed; **[C]** vendor, blog or influencer, weak; **[calc]** own arithmetic, not a source. "Abstract only" or "secondary" means the original full text was not read.

## What do studies say about stop losses and trailing stops for mean-reversion versus momentum trades? When do stops lower returns?

### Takeaway
Stops help when losses tend to continue (momentum) and hurt when prices tend to bounce (mean reversion). The rule here buys a bounce, so theory and the one detailed measured test found both say a tighter stop should reduce profit. No study tests this on memecoins.

### Cited Findings
**Theory**
- Under a random walk, simple stop rules always lower expected return; with momentum they can add value [A, abstract only] — [Kaminski & Lo, 2008 working paper](https://ideas.repec.org/p/hhs/sifrwp/0063.html)
- That version tested US stocks, moving to bonds when stopped, monthly 1950-2004: some rules added 0.5-1.0 percentage points a month *during stopped-out periods* (not in every month) — [Kaminski & Lo 2008](https://ideas.repec.org/p/hhs/sifrwp/0063.html)
- The published version uses daily index futures and finds certain stops raise return and cut volatility at *longer* sampling frequencies [A, abstract only] — [Kaminski & Lo, J. Financial Markets 2014](https://econpapers.repec.org/RePEc:eee:finmar:v:18:y:2014:i:c:p:234-254)
- For a mean-reverting price: with strong mispricing the best plan is to wait until the trade expires, with no stop and no target. With weaker mispricing, stops are still not optimal, but taking profit early may be. The authors still recommend a stop, because the model may be wrong, and say it needs highly reliable parameter estimates [B] — [Lipton & Lopez de Prado](https://arxiv.org/abs/2003.10502)
- In another mean-reverting model with costs, a higher (tighter) stop always implies a lower best profit target: stop and target cannot be tuned separately [A/B, search summary only] — [Leung & Li](https://arxiv.org/abs/1411.5062)
- When the drift is uncertain, stops (fixed or moving) can be worthwhile [A, search summary only] — [Imkeller & Rogers](https://www.repository.cam.ac.uk/bitstream/1810/246539/1/130911706.pdf)

**Measured: mean-reversion trades**
- SPY dip-buying system, 2000-2026, costs included. Adding a 5% stop cut annual return from 8.22% to 1.05%, win rate from 66.7% to 49.1% and profit factor from 2.04 to 1.08, while maximum drawdown *worsened* from -18.6% to -41.8%. The stop cut 911 trades. The other 11 stop levels and the out-of-sample split are behind a paywall [C; stocks, not crypto] — [SetupAlpha](https://setup4alpha.substack.com/p/stop-loss-mean-reversion-backtest)
- StockCharts reports that Connors' RSI(2) tests found stops hurt performance [C, search summary only] — [StockCharts](https://chartschool.stockcharts.com/table-of-contents/trading-strategies-and-models/trading-strategies/rsi-2)

**Measured: momentum trades**
- US stock momentum, 1926-2011: a 10% stop raised mean monthly return from 1.01% to 1.73%, and cut the worst month from -49.79% to about -11.3% [A, read through a secondary source; long-short, costs not reported there] — [summary of Han, Zhou & Zhu](https://www.quant-investing.com/blog/truths-about-stop-losses-that-nobody-wants-to-believe)
- 147 cryptocurrencies, Jan 2015-Jun 2022: a momentum strategy with stops beat plain momentum on return, Sharpe and alpha [A, abstract only; stop size and costs not seen] — [Sadaqat & Butt 2023](https://ideas.repec.org/a/eee/beexfi/v39y2023ics2214635023000473.html)
- 150+ crypto perpetuals, 6-hour bars, 2022-2024 out-of-sample: removing the volatility-based trailing stop cut Sharpe from 2.41 to 1.68 and deepened drawdown from -12.7% to -22.4% [B; long-short trend following on liquid futures, so not transferable as is] — [arXiv 2602.11708](https://arxiv.org/html/2602.11708v1)

**Trailing versus fixed stop**
- Stockholm OMX30 stocks, 1998-2009, bought each quarter. Trailing beat fixed at 15% and wider, and lost to fixed at 5% and 10%. Mean quarterly return at 20%: 1.71% trailing, 1.30% fixed, 0.80% buy-and-hold [secondary source; costs not reported; not a dip-buying rule] — [summary of Snorrason & Yusupov](https://www.quant-investing.com/blog/truths-about-stop-losses-that-nobody-wants-to-believe)

### Inferences
- The -30% stop is best seen as insurance against a coin that is dying, not as a source of profit. Moving it to -15% or -20% should be expected to lose money on average unless tests show otherwise.
- A trailing stop used from the entry is a tight stop on a noisy bounce, the setting where the evidence is worst. If used at all, the logical place is *after* the bounce has happened (for example after RSI 70), when the bet has turned into a momentum bet.
- This project's own exploration agrees: quicker exits and tighter stops did worse. It was exploration only, not a frozen test (from the project's memory notes; a word search of the result files in `scripts/backtest` did not find the underlying numbers).

### Gaps
- Kaminski & Lo's full text could not be opened, so their exact mean-reversion condition is not quoted. A secondary result gave an inequality; it is left out as unverified.
- No study found compares stop widths on dip-buying in altcoins or memecoins.

## Fixed profit targets versus holding for fat-tailed winners in crypto; is there evidence for taking profit in parts?

### Takeaway
Crypto profits do depend on a few very large winners, which argues against a hard cap. But no source shows that holding longer after a *bounce* pays. Selling in parts mostly blends two exits: it smooths results and does not create extra profit.

### Cited Findings
**A few winners decide the result**
- Solana memecoins, 190 paper trades, 29 Mar-12 Apr 2026, tiered exit (target, trailing stop, time stop): win rate 40.5%, mean +0.62%, median -3.58%. Removing the best 3 trades turned the summed result from +117.7% to -50.6%. Simulated fills; exit settings not disclosed; no comparison of exits [B] — [Kamat 2026](https://arxiv.org/abs/2606.08232)
- Weekly crypto momentum, 2016-2023: tail exponents imply the variance is statistically undefined, and volatility management did not significantly change tail risk [A, search summary only] — [Springer FMPM 2025](https://link.springer.com/article/10.1007/s11408-025-00474-9)
- Across 7,000+ cryptocurrencies, large rises are more frequent than large falls in most coins [A/B, search summary only] — [arXiv 2302.12319](https://arxiv.org/abs/2302.12319)

**Fixed targets**
- Low-cap Solana token sweep: tight targets (about 20%) gave win rates above 70% but weak profit, while loose ones (about 200%) caught rare big moves with poor expectancy. No return figures or holdout [C] — [ketchupjl](https://ketchupjl.github.io/backtesting)

**Selling in parts**
- Gold, 56,724 trades with no entry signal, after costs, 2021-2026. Average per trade in units of risk (R): full exit at 3R -0.022; half at 1R and rest at 3R -0.031; half at 1R then stop to entry -0.032; full exit at 1R -0.040. The partial version landed between the two full exits, and moving the stop to break-even raised the win rate (39.1% to 49.6%) but not the profit [C; not crypto] — [MQL5 blog](https://www.mql5.com/en/blogs/post/785405)
- Same test: result spread fell from 1.40R to about 1.04-1.09R with partial exits, so results are smoother (search summary) — [MQL5 blog](https://www.mql5.com/en/blogs/post/785405)
- Australian stock breakout system, 1,432 trades: every partial-profit setting lowered return (base 21.6% a year). Drawdown fell too, but return per unit of drawdown was equal or worse in all but one setting. Period and costs not stated [C; trend following] — [Enlightened Stock Trading](https://enlightenedstocktrading.com/trend-following-profit-targets-do-they-work)
- Replay of 900+ closed crypto trades: best setting used a 10% stop, 48-hour limit and selling 75% at the first target; Sharpe 0.525 versus 0.419 for the baseline. Best of 8,960 settings, no costs reported; an earlier chronological split gave test Sharpe as low as about -5, and the authors then used a random split. Treat as in-sample [B] — [arXiv 2604.27150](https://arxiv.org/html/2604.27150)

### Inferences
- Mean profit of a half-and-half exit is exactly the average of the two exits [calc], ignoring fixed fees. So it can only beat "sell all at RSI 70" if holding the second half past RSI 70 is itself profitable after costs. That is the single question to test.
- RSI 70 is not a fixed cap. A fast jump can close far above +6% before the sale, so the present rule already keeps part of the fat tail. It gives up only what comes *after* the first qualifying close.
- "Bigger wins" and "same win rate" cannot both be assumed. A wider target normally lowers the win rate. What must rise is average profit per trade, or profit per day of money in use.

### Gaps
- No study found tests RSI 70 as an exit on crypto 5-minute bars, or measures returns after RSI crosses 70 following a crash.
- No peer-reviewed test of selling in parts was found for any crypto asset.

## How long does a rebound after a sharp fall last in crypto (half-life, best holding time)?

### Takeaway
No half-life for memecoins or DEX tokens was found. The nearest evidence points to hours up to about a day: strongest near 2 hours for Bitcoin, and a one-day effect in small, illiquid coins. Nothing supports 3 days specifically.

### Cited Findings
- Bitcoin, Mar 2015-Jun 2018: returns over 1, 2 and 4 hours reverse, and bigger moves reverse more [A] — [De Nicola, Ledger 2021](https://ledger.pitt.edu/ojs/ledger/article/view/213)
- Same paper, betting against a jump of at least 4 standard deviations and holding for one equal period, average per trade before fees: 0.14% (5 min), 0.34% (1 h), 0.74% (2 h), 0.18% (4 h). At 6 standard deviations, 2 h gives 1.81%. Long and short trades are pooled, so the bounce after falls alone is not shown. The table was read from PDF text and its columns rebuilt — [De Nicola](https://ledger.pitt.edu/ojs/ledger/article/download/213/212/1232)
- Same paper: on short timeframes, fees and spread would probably turn the small gains into a loss — [De Nicola](https://ledger.pitt.edu/ojs/ledger/article/download/213/212/1232)
- 3,600+ coins, daily prices: a daily reversal exists because most coins are illiquid, while the few largest, most traded coins show daily *momentum* [A, abstract only] — [Zaremba et al. 2021](https://ideas.repec.org/a/eee/finana/v78y2021ics1057521921002349.html)
- Centralised-exchange pairs, Mar 2017-Mar 2022, one-day long-short reversal: 1.26% a day in unusually low volume versus 0.54% in high volume, before costs, equal-weighted [B] — [Bianchi, Babiak & Dickerson](https://www.cerge-ei.cz/pdf/wp/Wp730.pdf)
- Same study after costs of only 0.2-0.4% a side: 0.73% a day in low volume and 0.04% (not significant) in high volume. With value weights, the plain reversal was not significant and the high-volume version lost 0.69% a day — [Bianchi et al.](https://www.cerge-ei.cz/pdf/wp/Wp730.pdf)
- Contrary evidence: after days with abnormal returns, prices mostly kept moving the *same* way that day and the next; an earlier paper found trading against overreactions not profitable [A, search summary only] — [Caporale & Plastun 2020](https://link.springer.com/article/10.1007/s11408-020-00357-1), [2018 paper](https://www.brunel.ac.uk/economics-finance-and-accounting/research/pdf/1801-Jan-GMC-Price-Overreactions-In-The-Cryptocurrency-Market.pdf)
- October 2025 crash: many altcoins were still 20-30% below pre-crash prices after bouncing [C, search summary only; article not identified separately] — [Insights4VC](https://insights4vc.substack.com/p/inside-the-19b-flash-crash)

### Inferences
- If the bounce fades within hours to a day, trades still open after 24 hours are probably a different bet: hoping for recovery without the original reason. A shorter time limit is a sensible challenger, but the cited data cover other assets, so it must be tested, not adopted.
- Useful own-data chart: average return after entry at 1, 2, 4, 8, 24, 48 and 72 hours against random entries in the same coins. The point where the gap stops growing is the natural time limit.
- A crash on very high volume may be information (an insider leaving), not overreaction. The volume result above fits that, but at a daily horizon and on centralised exchanges.

### Gaps
- No minute-level recovery study for altcoins, DEX tokens or memecoins was found after several searches.
- The reversal studies use long-short portfolios. This project can only buy, so their returns are not reachable.

## Are there published tests of exits on memecoins or DEX tokens, with costs and out-of-sample results?

### Takeaway
Only one published test was found with memecoins, costs and held-out data together, and every exit failed there. No published test covers dip-buying in memecoins that survived three or more days.

### Cited Findings
- **Failure, with holdout.** New Solana memecoins, about 5% round-trip cost, 416 strategies including target/stop grids and trailing stops: none had a significantly positive mean. The best in development (+85.2%) made -81.2% on held-out data [C, vendor, but it reports against its own interest] — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/)
- Same study: +100% / -35% exits averaged -10.8%, or -25.8% without one price spike that could not really have been sold. Doing nothing for 6 hours averaged -61.8%. So exits cut the loss but did not create an edge — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/)
- Same study's limits: 53 of 215 hours observed, one market regime, snapshots 5-10 minutes apart, simulated fills — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/)
- **In-sample only.** Pump.fun coins from selected teams, 8 windows, start 1 SOL, geometric mean end value: baseline 3.82; sell all at the end of the hour 5.65; stop at half the entry reserve 4.18; exit when reserves fall 50% from the peak 4.39. The stop beat the baseline in only 3 of 8 windows. Exit levels were chosen with hindsight [B] — [Gafarov 2026](https://arxiv.org/html/2611.11436)
- Same paper: adding the reserve-collapse exit to the hour-end sale made it worse (4.88 versus 5.65), and holding limits of 5-60 minutes did not beat it either — [Gafarov 2026](https://arxiv.org/html/2611.11436)
- Same paper, without the starter tokens the results shrink to 1.59-1.86 SOL across those rules, so the ranking is weak — [Gafarov 2026](https://arxiv.org/html/2611.11436)
- **Live-quote paper trading.** 190 trades, mean +0.62%, wholly dependent on 3 trades (above) [B] — [Kamat 2026](https://arxiv.org/abs/2606.08232)
- **Weak claims.** The ketchupjl sweep picked +50% / -25% / 6 minutes and says trailing stops smoothed results but were not always best alone; no return figures or holdout [C] — [ketchupjl](https://ketchupjl.github.io/backtesting)

### Inferences
- The pattern is consistent: the *entry* decides whether there is an edge; exits shape how it is collected. Expect small gains from exit tuning, and suspect any large one.
- These samples are mostly coins hours old. This project's coins are at least 3 days old, so the loss figures should not be copied across, but the overfitting warning applies fully.

### Gaps
- No published result, positive or negative, for buying a sharp fall in an established memecoin with any named exit.
- Nothing was found for BNB Chain, Base, Ethereum or Robinhood Chain exits.

## How well do stops fill on DEX pools when price gaps or liquidity is pulled?

### Takeaway
A stop on a DEX is a request to sell, not a guaranteed price. No fill-rate statistics were found. Losses beyond -30% must be assumed, and a pulled pool means about -100%.

### Cited Findings
- Jupiter states its stop loss is not guaranteed: if price falls past the trigger by more than the slippage tolerance, the order does not execute — [Jupiter risks page](https://docs.jup.ag/user-docs/trade/swap/risks)
- Jupiter sets stop-loss slippage at 20% by default because getting out matters more than price, and warns that a lower setting may not fill in volatile conditions — [Jupiter best practices](https://developers.jup.ag/docs/trigger/best-practices)
- Jupiter trailing stops follow the highest price seen; the trail decides when to sell, not the price received, and too tight a slippage buffer can leave the order unfilled. No execution statistics given — [Jupiter blog](https://developers.jup.ag/blog/lov2-trailing-stop)
- If a creator removes the liquidity, the token becomes untradable and effectively worthless — [Jupiter risks page](https://docs.jup.ag/user-docs/trade/swap/risks)
- Solana rugs in one labelled set: 60,402 pump-and-dumps and 15,606 liquidity withdrawals out of 76,469 (figures taken from this project's earlier notes, not re-read today) — [Chen et al.](https://arxiv.org/abs/2603.24625)
- Backtest trap: Freqtrade fills a stop exactly at the stop price even if the bar's low was lower (from earlier notes) — [Freqtrade docs](https://www.freqtrade.io/en/stable/backtesting/)

### Inferences
- With a -30% trigger and 20% slippage allowance, the worst accepted fill is about 0.70 x 0.80 = 0.56 of entry, a loss near -44% before fees [calc].
- A rule read only at 5-minute closes adds up to 5 minutes of delay on top.
- A liquidity pull can leave the quoted price unchanged while depth disappears, so a price stop may never trigger. A separate alarm on pool liquidity is needed; even that cannot beat a one-transaction pull.
- These gaps make wide stops slightly less bad relative to tight ones: a tight stop does not protect from a gap, but it does sell more normal dips.

### Gaps
- No measured distribution of stop slippage or stop failure on memecoins. The project's own quote log at each stop is the best available source.

## What position sizing or portfolio limits fit a win rate near 70%, wins near +18% and losses near -30%?

### Takeaway
The margin is thin: break-even is a 62.5% win rate. Small bets (about 1-2% of capital per trade) with a limit on simultaneous trades are justified; the large bet size the Kelly formula suggests is not, because it collapses with a few rugs or slightly worse stop fills.

### Cited Findings
- Bet-size formulas are extremely sensitive to errors in the assumed average profit, so estimates must be accurate and bets should be reduced to be safe [A] — [MacLean, Thorp & Ziemba](https://www.stat.berkeley.edu/~aldous/157/Papers/Good_Bad_Kelly.pdf)
- Betting double the full Kelly amount cuts long-run growth to the risk-free rate — [MacLean, Thorp & Ziemba](https://www.stat.berkeley.edu/~aldous/157/Papers/Good_Bad_Kelly.pdf)
- Even with a real 14% edge on each of 700 bets, full Kelly can turn $1,000 into $18, and half Kelly can turn it into $145 — [MacLean, Thorp & Ziemba](https://www.stat.berkeley.edu/~aldous/157/Papers/Good_Bad_Kelly.pdf)
- A 190-trade memecoin paper sample had a losing streak of 12 (win rate 40.5%, so lower than here) [B] — [Kamat 2026](https://arxiv.org/abs/2606.08232)

### Inferences
All figures here are [calc], from the stated win and loss sizes treated as net of cost.

| Case | Average per trade | Full Kelly bet |
|---|---|---|
| 70% win +18%, 30% lose -30% | +3.6% | 67% of capital |
| Win rate 65% | +1.2% | 22% |
| Win rate 60% | -1.2% | none |
| 70% win, 2% of trades go to -100% | +2.2% | 28% |
| 70% win, 5% of trades go to -100% | +0.1% | 1% |
| 70% win, stops really fill at -40% | +0.6% | 8% |
| 70% win, stops really fill at -45% | -0.9% | none |

- After 100 trades the win rate is still uncertain by about ±9 points (95% range), wider than the 7.5-point cushion. About 150 independent trades are needed for the average to reach t = 2 if +3.6% is the true value; trades that fall together need more.
- **What bigger wins must deliver**, with losses kept at -30%, to match +3.6%:

| Average win | Win rate to break even | Win rate to match +3.6% |
|---|---|---|
| +15% | 66.7% | 74.7% |
| +18% | 62.5% | 70.0% |
| +20% | 60.0% | 67.2% |
| +25% | 54.5% | 61.1% |
| +30% | 50.0% | 56.0% |
| +40% | 42.9% | 48.0% |

  So a change that lifts the average win to +25% is worthwhile only if the win rate stays above about 61%.
- **Drawdown simulation**, 100 trades at 70% / +18% / -30%, no rugs. "Grouped" means 5 trades open together that share one outcome half the time:

| Capital per trade | Median drawdown, separate | 95th percentile, separate | 95th percentile, grouped |
|---|---|---|---|
| 1% | 1.5% | 2.9% | 5.7% |
| 2% | 3.0% | 5.7% | 11.6% |
| 5% | 7.3% | 13.6% | 27.2% |
| 10% | 14.1% | 25.8% | 49.3% |

- At 2% a trade, grouped trades pass a 10% drawdown in about 9% of runs *even when the edge is real*. A 10% brake therefore fits 2% bets but will sometimes stop a good rule. Rugs would make it worse.
- Limits on trades open at once, and per chain, matter as much as bet size because memecoins fall together.
- Raising profit by betting more raises losses in the same proportion, so it does not meet the user's request.

**Suggested challengers for the exit rule** (ideas to test, none is proven):
1. *Half and trail:* sell half at the present signal; trail the rest about 15-20% below its high. Tests whether money is left after RSI 70.
2. *Full trail after the signal:* the same, with the whole position.
3. *Shorter time limit:* 24 hours instead of 3 days, other rules unchanged.
4. *Liquidity alarm:* sell when pool depth falls sharply, as an addition, not a replacement.

Fair test: score the challengers in shadow on the *same* entries as the running paper test, with real sell quotes and no change to the live rule. Compare trade by trade, fix the pass mark first, and allow for having tried several. Report results without the best 3 trades. Do not test tighter stops first: that is where the evidence is most negative.

### Gaps
- No study found gives a position size for memecoins at this win and loss profile.
- The 70% / +18% / -30% inputs come from the assignment and were not checked here.
- The simulation leaves out rugs, gaps and changing markets, so real drawdowns should be expected to be larger.
