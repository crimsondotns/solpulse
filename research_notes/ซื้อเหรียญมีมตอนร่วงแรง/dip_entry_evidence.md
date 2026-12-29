# Does buying sharp short-term falls make money in memecoins and small, illiquid tokens?

Compiled 29 December 2026. Evidence labels: **[A]** paper, full text or tables read; **[A-abs]** paper, only the abstract or an index page read; **[V]** vendor or data-seller research; **[W]** weak (blog, no checkable method); **[P]** this project's own backtests, unpublished. Rule under challenge: 5-minute bars, token age ≥3 days, fall ≥13% from the high of the previous 30 minutes, RSI(7) < 25, close off the low. Spot buys only.

## 1. Reversal versus momentum in crypto, especially small and illiquid tokens

### Takeaway
Daily and weekly reversal is real in small, illiquid coins, while the largest coins show momentum. But the published profits are mostly long-short. The buy-the-loser side alone earned about 0.9% a day before costs in one top-100 sample, and no study found covers DEX memecoins.

### Cited Findings

**Daily and weekly, centralised prices**
- [A-abs] Over 3,600 coins, daily prices: coins with low returns yesterday significantly beat coins with high returns. The authors attribute this mainly to illiquidity; the few largest and most tradeable coins show daily momentum instead. No effect size or cost treatment on the page read — [Zaremba et al. 2021](https://ideas.repec.org/a/eee/finana/v78y2021ics1057521921002349.html)
- [A-abs] Weekly reversal occurs only in small, illiquid coins (t = -7.31); large, liquid coins show weekly momentum (t = 2.33). Low trading volume is the main driver of the small-coin reversal. Costs not mentioned on the page read — [Fičura 2023](https://ideas.repec.org/p/prg/jnlwps/v5y2023id5.003.html)
- [A-abs] Same paper: distance of last week's close from its 1-week high predicts returns negatively in small coins (t = -9.03) and positively in large ones (t = 4.93). This is the closest published relative of "distance below a recent high", but weekly rather than 30 minutes — [Fičura 2023](https://ideas.repec.org/p/prg/jnlwps/v5y2023id5.003.html)
- [A] Top 100 most liquid pairs each month, March 2017 to March 2022, 179,023 pair-days. Daily long-short reversal, gross: 2.2% a day equal-weighted, 0.6% value-weighted — [Bianchi, Babiak, Dickerson 2022](https://www.riksbank.se/globalassets/media/rapporter/working-papers/2022/no.-413-trading-volume-and-liquidity-provision-in-cryptocurreny-markets.pdf)
- [A] **Long side only** (worst tenth of yesterday's performers, Table 2): +0.908% a day equal-weighted, +0.297% value-weighted, gross. The larger equal-weighted contribution is the short side: the best tenth lost 1.28% — [same paper](https://www.riksbank.se/globalassets/media/rapporter/working-papers/2022/no.-413-trading-volume-and-liquidity-provision-in-cryptocurreny-markets.pdf)
- [A] After assumed costs, equal-weighted long-short reversal is 1.68% a day; no value-weighted version is positive and significant. The text says costs are 30/40 basis points (long/short), while the Table 5 note says 20/30, an inconsistency in the paper — [same paper](https://www.riksbank.se/globalassets/media/rapporter/working-papers/2022/no.-413-trading-volume-and-liquidity-provision-in-cryptocurreny-markets.pdf)

**Intraday, centralised spot (liquid pairs, not memecoin-specific)**
- [A, preprint] 183 high-volume Binance USDT pairs, 15-minute bars, January 2025 to February 2026, plus a February-August 2026 holdout. 90% of pairs show statistically significant reversal, but the gross edge peaks near **1.3 basis points a trade** against a cheapest round-trip cost of 5. None of the 183 pairs clears costs — [Kitron and Wengrowicz 2026](https://arxiv.org/html/2608.21888)
- [A, preprint] At 5-minute bars the gross edge is only 0.15 basis points. The reversal signal is gone by four hours. The apparent advantage of thin pairs is an artefact of flat bars. The authors run a related trading system (disclosed) — [same paper](https://arxiv.org/html/2608.21888)

**DEX-traded tokens**
- [A] 14 established Ethereum tokens (including SHIB), 2.77 million swaps on Uniswap and SushiSwap. After the largest 1% of sells, 12 of 14 tokens had significant negative abnormal returns over the next 15 swaps, 5 after 50 swaps, 4 after 100 and 2 after 500 — [Ante 2022](https://www.blockchainresearchlab.org/wp-content/uploads/2020/05/BRL-Working-Paper-26-Liquidity-shocks-token-returns-and-market-capitalization-in-DeFi-markets.pdf)
- [A] By 500 swaps some tokens were clearly higher (SAND +4.48%, SPELL +10.43%) and others not (SHIB -0.09%, not significant). Windows are counted in swaps, not hours — [Ante 2022](https://www.blockchainresearchlab.org/wp-content/uploads/2020/05/BRL-Working-Paper-26-Liquidity-shocks-token-returns-and-market-capitalization-in-DeFi-markets.pdf)

### Inferences
- The gross long-side edge in small centralised-exchange coins (0.9% a day) is below the 1.7% round-trip cost this project assumes for memecoins. A memecoin rule therefore needs a much bigger rebound than the literature documents; it cannot borrow credibility from it.
- The literature explains reversal as pay for supplying liquidity. A swap buyer on a DEX takes liquidity and pays the fee and price impact, so is not the party being paid.
- The DEX study suggests selling pressure continues briefly after a large sell. Entering on the very next trade is not obviously best, but 14 large tokens in 2021-22 are a poor proxy for memecoins.

### Gaps
- No cross-sectional reversal or momentum paper on DEX-only small tokens was found.
- Wen et al. 2022, "Intraday return predictability in the cryptocurrency markets: Momentum, reversal, or both", could not be opened, so its findings are not reported.

## 2. What happens 1 hour to 3 days after a large fall or liquidation cascade?

### Takeaway
Evidence is split and mostly covers Bitcoin and other large coins: one hourly Bitcoin study finds rebounds 6-24 hours later, another finds the fall usually continues that day and into the next morning. Nothing found measures the 1-hour to 3-day path for memecoins.

### Cited Findings
- [A-abs] Bitcoin, hourly shocks: clear overreaction after negative shocks, growing with time and most important 6-24 hours later. The authors say buying after negative shocks could be profitable. Effect sizes and costs were not visible — [Miralles-Quirós 2022](https://ideas.repec.org/a/taf/recsxx/v25y2022i1p1294-1313.html)
- [A] **Contradicting:** Bitcoin, Ethereum and Litecoin, January 2015 to September 2019. On abnormal negative days prices kept falling until the end of the day in all three. Next day, Bitcoin kept falling until about 11:00 and Litecoin until about 10:00; Ethereum rebounded — [Caporale and Plastun 2020](https://bura.brunel.ac.uk/bitstream/2438/20686/6/FullText.pdf)
- [A] The only buyable (long) case there, Ethereum the day after: 57 trades, 66.7% winners, +3.96% a trade, before costs and in-sample. The authors state transaction costs are not included — [same paper](https://bura.brunel.ac.uk/bitstream/2438/20686/6/FullText.pdf)
- [A, cited second-hand] Days with extremely negative Bitcoin returns are likely to be followed by more negative returns (Chevapatrakul and Mascia 2019), while XRP and EOS reverted after abnormal returns (Qing et al. 2019); the review says there is no consensus — [Caporale and Plastun 2020](https://bura.brunel.ac.uk/bitstream/2438/20686/6/FullText.pdf)
- [W, university project page] Six large coins, 2019-2023, falls of 5% or more within one minute: about 50% recovered fully, and smaller crashes recovered more often. A strategy made a cumulative 25%, with no fees, trade count or holdout reported — [Stevens Institute](https://fsc.stevens.edu/trading-and-arbitrage-opportunities-in-cryptocurrencies/)
- [V] 10 October 2025 cascade: more than $19 billion liquidated in about a day, and Bitcoin top-of-book depth fell more than 90% on key venues. The page gives no altcoin rebound figures — [FTI Consulting](https://www.fticonsulting.com/uk/insights/articles/crypto-crash-october-2025-leverage-met-liquidity)
- [A-abs, seen only in a search summary] After that crash, spreads on five Hyperliquid perpetuals returned to within 1.2 times normal over 23 days, while depth on four of five stayed at 66-79% of its earlier level. Prices can recover before liquidity does — [Lim 2026](https://journals.lincoln.ac.nz/index.php/JFDA/article/view/1395)

### Inferences
- If the 6-24 hour Bitcoin result carried over, an exit within a few hours would leave too early; a hold of up to 3 days is at least compatible with it. That transfer is untested.
- Cascade rebounds come from forced selling of leveraged positions. Many memecoins have no perpetual market, so a memecoin fall is more likely to be holders or insiders choosing to sell. The rebound mechanism may be absent.

### Gaps
- No event study with 1-hour, 6-hour, 24-hour and 72-hour returns after intraday falls was found for altcoins or memecoins.

## 3. Does the size of the fall, volume, order flow, market-wide movement or liquidity separate rebounds from collapses?

### Takeaway
Volume is the best-supported separator: reversal is strong after quiet falls and weak or absent after heavy-volume falls. No source supports 13% as a special threshold, and nothing found tests market-wide against coin-only falls.

### Cited Findings

**Size of the fall**
- [A, preprint] On liquid Binance pairs, the chance that the next 15-minute bar reverses rises steadily with the size of the previous move, but only from 50.2% to 53.0% across tenths — [Kitron and Wengrowicz 2026](https://arxiv.org/html/2608.21888)
- [A-abs] Bitcoin overreaction is stronger after larger negative shocks (seen in a search summary of the abstract) — [Miralles-Quirós 2022](https://doaj.org/article/889af1e55ca44d83bcb079580903b1b0)
- [W] **Pointing the other way:** the Stevens project found smaller crashes recovered more often — [Stevens Institute](https://fsc.stevens.edu/trading-and-arbitrage-opportunities-in-cryptocurrencies/)
- [W, vendor] A Solana scanner seller says its backtests found deeper retracements were the most likely to keep falling. No sample, dates or numbers — [Sindex](https://sindex.io/learn/solana-memecoin-trading-guide)

**Volume**
- [A] Yesterday's losers, next-day gross return, by volume against its own trend: **low volume +0.722%, middle +0.367%, high volume +0.127% (not significant)**, equal-weighted. Value-weighted: +0.298%, +0.14%, -0.088% — [Bianchi et al. 2022, Table 3](https://www.riksbank.se/globalassets/media/rapporter/working-papers/2022/no.-413-trading-volume-and-liquidity-provision-in-cryptocurreny-markets.pdf)
- [A] Reversal returns are higher in smaller, less liquid and more volatile coins, which the authors link to inventory risk and adverse selection — [same paper](https://www.riksbank.se/globalassets/media/rapporter/working-papers/2022/no.-413-trading-volume-and-liquidity-provision-in-cryptocurreny-markets.pdf)

**Order flow and depth**
- [A, preprint] Reversal is concentrated after moves pushed by aggressive traders in the same direction (flip rate +2.1 points; AUC 0.540 against 0.519). Order-book depth consumed made no difference (-0.2 points, not significant). Adding order flow to past price signs did not improve prediction — [Kitron and Wengrowicz 2026](https://arxiv.org/html/2608.21888)

**Liquidity removal**
- [A-abs] One Solana rug-pull prediction paper defines a rug by a drawdown in pool value or prolonged idleness, but reports no price path afterwards (seen in a search summary) — [Catching the Rug 2026](https://arxiv.org/html/2608.20271v1)

### Inferences
- The rule has no volume condition. Sharp memecoin falls usually come with heavy volume, the group where daily reversal was weakest. Splitting existing signals by volume relative to the coin's own trend is the most evidence-based challenge, but must be fixed in advance and judged on forward data.
- "Close off the low" has no published support that was found. It may lower the chance of buying mid-fall, or simply raise the entry price.
- 13% should be treated as a chosen parameter. Neighbouring values (10%, 16%, 20%) should give similar results if the effect is real.
- A fall caused by liquidity being pulled is not temporary selling pressure. Checking pool liquidity before and after the fall is logical, though no study found measures its value.

### Gaps
- No study compared 5%, 10%, 13% and 20% falls directly.
- No study separated market-wide from coin-only falls.
- No study quantified how pool liquidity changes predict rebound against collapse.

## 4. Is there out-of-sample evidence for RSI or oversold entries on short timeframes?

### Takeaway
No credible positive out-of-sample evidence was found for RSI oversold buys on 5-minute crypto bars. The RSI and dip-buying results found are negative after costs, though they come mainly from vendors.

### Cited Findings
- [V] Six years, "10+ major pairs", parameters chosen on training data and graded only on unseen data after fees and slippage. RSI mean reversion: **-19.8 basis points a trade** (4,629 trades, 37.8% winners). "Quiet dip buyer": **-28.3** (1,439 trades, 36.3%). Connors RSI-2: -3.7 (12,141 trades), positive before costs. Pairs, bar size and fee rates are not disclosed; the publisher sells a strategy grader — [Tessen](https://dev.to/tessen/we-graded-13-famous-trading-strategies-on-6-years-of-data-all-13-failed-26o4)
- [V] RSI(14) recovery from below 30 on SOL, 4-hour bars, February-June 2026: -18.75%, but only 4 trades, no holdout and a vendor's own engine. Too small to prove anything — [CoinQuant](https://www.coinquant.ai/blog/solana-strategy-backtest-rsi-recovery-after-the-2026-tvl-crash)
- [A, related, not RSI] Moving-average rules on Bitcoin, Ethereum and BNB did badly on short bars: mean training Sharpe -2.84 at 5 minutes and -0.98 at 15 minutes, against +0.79 at 60 minutes, with 0.1% cost per transaction — [arXiv 2602.10785](https://arxiv.org/html/2602.10785v1)
- [A-abs, seen in a search summary] **Partly positive:** a test of nearly 15,000 technical rules with data-snooping corrections found predictive power in crypto, but none for Bitcoin out of sample; other coins kept some. RSI-specific results were not visible — [Annals of Operations Research 2019](https://link.springer.com/article/10.1007/s10479-019-03357-1)
- [Thesis, seen in a search summary] 3,312 intraday rules on 5-minute Bitcoin data: many survived costs and snooping corrections, but profits were highly unstable and declined over time — [Erasmus thesis 2017](https://thesis.eur.nl/pub/41546/)
- [W] Buying falls of more than 4 standard deviations over 2 hours and selling 2 hours later: correlation of -0.21 between the jump and the next return, 2021 only, with no profit, cost or holdout figures — [Dubach](https://philippdubach.com/posts/crypto-mean-reversion-trading/index.md)

### Inferences
- After a 13% fall in 30 minutes, RSI(7) on 5-minute bars will often be low anyway. The RSI condition may add little information; this can be checked by counting how many signals it removes and what they earned.

### Gaps
- No peer-reviewed test of RSI(7) < 25 on 5-minute crypto bars was found.

## 5. Is there evidence specific to memecoins older than a few days?

### Takeaway
No independent study tests dip buying in memecoins at least 3 days old. Outside evidence shows a strong long-run downward drift, and the project's own backtests are the only direct test: positive on older Solana coins, negative or flat on new coins and EVM chains, and nearly blind to rugs.

### Cited Findings

**Older or established memecoins**
- [V] 150 Solana-era memecoins since December 2023, all with a centralised-exchange price: median peak 17.2 days after first trade, and a quarter peaked within 1.6 days. 81% fell at least 90% from their peak; only 5 regained it — [Talos](https://www.talos.com/insights/the-death-and-life-of-the-average-memecoin)
- [V] Median time from peak to a 95% fall: about 370 days. About two-thirds peaked once and never came close again. After 300 days a majority were worth about 10% of their initial value. Talos says the sample overstates typical survival — [Talos](https://www.talos.com/insights/the-death-and-life-of-the-average-memecoin)

**New memecoins (wrong age group for this rule, shown for contrast)**
- [V] 1,411 tradable Solana pools bought on paper 30 minutes after launch, 17-26 October 2026: mean -61.8% at 6 hours, after costs. None of 416 strategies, including buy-the-dip rules, had a significantly positive mean. No separate dip figures on the page — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/)
- [V, seen only in a search summary of the full PDF] Buying 60 minutes in after a fall of 50% or more: +9.0% on 61 trades, interval about -59% to +53%. After a fall of 70% or more: -85.1% on 20 trades. Both too small to conclude — [Arrow Algo PDF](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf)
- [W, seen only in a search summary; page would not open] Over 100 rule-based Solana memecoin strategies with slippage: none reliably profitable, best +0.3% a trade on a tiny sample — [SwapHunt](https://medium.com/@swaphunt/we-tested-100-solana-memecoin-strategies-zero-worked-b09b33af0c95)
- [A-abs, preprint] 190 paper trades on Solana, March-April 2026: mean +0.62% a trade, but removing the best three makes the total a loss. Entry type, token age and costs are not on the page read — [arXiv 2606.08232](https://arxiv.org/abs/2606.08232)

**This project's own backtests [P] (not independent; no public URL)**
- The paper rule (this entry plus an "alive" filter and its exits), October 2025 to May 2026, 547 coins with enough bars, 1.7% round-trip cost: +3.93% a trade over 2,795 trades, +3.49% without the best 3 coins, random entries -0.85% — `scripts/backtest/RESULT_ABC.md`
- 29 May to 25 December 2026: +3.54% over 2,311 trades, falling from +4.50% before 26 September to +1.84% after. These dates were used to build the rule, so they are not new proof — `scripts/backtest/RESULT_DE.md`
- Failures recorded in the project's notes: new coins, 26 September to 25 December 2026, **-5.5%** a trade (48 trades, 12 coins); EVM coins **-0.5%** (144 trades) — project memory note `repo-rules-comparison.md`
- Rug blindness: no trade in the May-December sample lost everything. 82 total losses, 3.5% of trades, would bring the average to zero; in the October-May sample, 110 would. Coins that vanished completely are missing and fills are bar closes, not real quotes — `RESULT_DE.md`, `RESULT_ABC.md`

### Inferences
- The project's result is far larger than anything published for liquid coins. That could be a real illiquidity premium, or survivorship, optimistic fills and regime. The outside evidence cannot tell these apart, so it neither confirms nor refutes the rule.
- With coins that trend down over months, a dip rule can only work as a short trade. Holding losers in hope of a new high is contradicted by the Talos data.
- The decline after September 2026 and the losses on new coins and EVM chains are the strongest warnings, because they come from the rule itself.

### Gaps
- No independent evidence was found on rebounds in memecoins aged 3 days or more, on how often such coins rug after a sharp fall, or on real execution cost in the minutes after one.
- Evidence that would settle it: forward trades with real quotes that keep every dead coin, compared with random entries in the same coins and split in advance by volume, liquidity change and market-wide movement.
