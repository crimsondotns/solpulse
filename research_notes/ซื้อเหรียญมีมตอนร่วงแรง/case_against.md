# The case against buying memecoin crashes, and what separates a rebound from a terminal fall

Compiled 2026-12-29. Rule under review: 5-minute bars, coin at least 3 days old, at least $100,000 liquidity, down 13%+ in 30 minutes, RSI(7) under 25; exit at RSI(14) 70 with +6%, at -30%, or after 3 days.

Labels: **Vendor** = publisher sells data or trading tools. **Preprint** = peer review not checked. **Snippet only** = seen in a search summary, page not opened. **Calc** = my arithmetic. Arrow Algo and the Riksbank paper were read from extracted PDF text; most other pages through an extraction tool. Coins under 72 hours are covered in the earlier notes and appear here only where no older-coin evidence exists.

## How often do coins 3+ days old with $100,000+ liquidity later collapse or lose their liquidity?

### Takeaway
No source measures exactly this group. The nearest data show a very large break around one week of age: coins under 7 days with $50,000+ liquidity fell a median 75% in the next week and 20% died, against 26% and 3.6% at 7-30 days, and 12% and 1.8% at 30-90 days. The rule's 3-day minimum therefore admits coins from the worst band.

### Cited Findings

**By age, tokens with $50,000+ liquidity (DegenPass, vendor, autumn 2026)**

| Age | Median price change, next 7 days | Died within 7 days |
|---|---|---|
| Under 7 days | -75% | 20% |
| 7-30 days | -26% | 3.6% |
| 30-90 days | -12% | 1.8% |

- "Died" = all pools closed, trading disabled, or liquidity under $1,000. It is a strict test: a coin down 95% with $2,000 left is not counted as dead — [Cryptonomist](https://en.cryptonomist.ch/2026/11/19/meme-token-market-autumn-2026/). The original DegenPass report was not found; sample sizes per band and chain split are not given.
- 500 tokens above $1M market cap in mid-August 2026, three months later: median -32%; 37% lost at least half; 8% lost at least 90%; 23% finished higher; 4% doubled or better — [Cryptonomist](https://en.cryptonomist.ch/2026/11/19/meme-token-market-autumn-2026/). These are "broader tokens", not stated to be all memecoins.
- Only 175 of 128,090 tokens launched 17 Aug-31 Oct 2026 (0.14%) had $50,000+ liquidity and $10,000+ daily volume on 18 Nov — [Cryptonomist](https://en.cryptonomist.ch/2026/11/19/meme-token-market-autumn-2026/)

**Solana, by market cap (CryptoPriceRanks, vendor, 1,167 migrated tokens found at $500K+ market cap and $50K+ liquidity, 15 Aug-11 Dec 2026)**
- Kaplan-Meier survival: 36% at 24h, 19% (CI 16-21%) at 3 days, 12% (CI 10-14%) at 7 days. Death = liquidity under $10,000, market cap down 90%+, pool drained, or delisted. Clock starts at first reading, within 24h of pool opening — [CryptoPriceRanks](https://cryptopriceranks.com/research/memecoin-survival)
- 3-day survival by market cap: $500K-1M 17%, $1M-3M 20%, $3M+ 31%. For $1M-3M coins, liquidity $100K-250K gave 47% at 24h and 24% at 3 days, against 38% at 24h for $50K-100K — [CryptoPriceRanks](https://cryptopriceranks.com/research/memecoin-survival). Intervals overlap (37-56% vs 28-47%), so a liquidity benefit is not proven.

**Larger, older coins**
- 150 Solana-era coins priced on a centralized exchange: 81% fell 90%+ from their high; 5 (3.3%) ever regained it; median 370 days from peak to a 95% drawdown. The authors say this sample overstates a typical coin's lifespan — [Talos](https://www.talos.com/insights/the-death-and-life-of-the-average-memecoin)

**By chain**
- Robinhood Chain: among coins that traded, 29.4% survived 3 days and 21.3% survived 7 days, 17 days of data. **Snippet only**, definition not verified — [AltStreet](https://altstreet.investments/categories/tokenized-rwa/robinhood-chain-memecoin-market-structure)
- Ethereum, Solana, Base and BNB, curated list of 31,797 coins, to January 2025: 5.66% stopped within 24h and "nearly half" had no recent activity at cutoff. A curated list understates deaths — [Crypto Turf on MemeChain](https://www.cryptoturf.com/meme-coins-die-fast-what-34988-tokens-reveal-about-survival-in-the-trenches/)

### Inferences
- Calc: CryptoPriceRanks implies 12/19 = 63% of coins alive at day 3 are alive at day 7, so about 37% die in those four days, or roughly 29% per 3-day hold at a constant rate. This is Solana, $50K+ at first sight, and does NOT condition on still having $100K at day 3, so the rule's true figure should be lower.
- Calc: DegenPass weekly death rates convert to about 9% (under 7 days), 1.6% (7-30 days) and 0.8% (30-90 days) per 3-day hold. A coin that has just crashed is probably worse than average for its band; nobody has measured by how much.
- Calc: chaining the 7-30 and 30-90 day rates gives about a 24% chance of dying between day 7 and day 90. Rough, since the rates apply only to coins still above $50K.
- The drift is against the buyer. Converting the median weekly changes gives about -45%, -12% and -5% per 3 days by band. A +4% mean must come from beating that drift, or from a few large winners.
- **Most useful next cut: split existing trades by age (3-7, 7-30, 30-90, 90+ days).** If the profit sits in the 3-7 day band, it sits where missing dead coins do the most damage.

### Gaps
- No survival figure for "3+ days AND $100,000+ liquidity" on any chain. No age-by-liquidity table for BNB, Base, Ethereum or Robinhood Chain.
- No source measures deaths conditional on a 13% fall in 30 minutes.

## Which signals separate insider dumps, liquidity removal and terminal decline from temporary selling?

### Takeaway
No study measures how well any signal separates these cases for coins older than 3 days. The best-supported idea is indirect: reversals pay more after falls on LOW volume than on HIGH volume. Published rug classifiers cover the first hours of life, and even there reach only about 0.65-0.73 ROC-AUC out of sample.

### Cited Findings

**Fall on low or high volume (centralized exchanges, daily, Mar 2017-Mar 2022)**
- Equal-weighted reversal portfolios earned 1.26% a day after low-volume moves and 0.54% after high-volume moves. Value-weighted: 0.65% (p=0.002) and -0.19% (p=0.251), i.e. nothing after high volume — [Bianchi, Babiak and Dickerson, Riksbank WP 413](https://www.riksbank.se/globalassets/media/rapporter/working-papers/2022/no.-413-trading-volume-and-liquidity-provision-in-cryptocurreny-markets.pdf)
- The effect is stronger in smaller, more volatile, less liquid pairs, which the authors link to inventory risk and adverse selection. They report it survives linear transaction costs — [same paper](https://www.riksbank.se/globalassets/media/rapporter/working-papers/2022/no.-413-trading-volume-and-liquidity-provision-in-cryptocurreny-markets.pdf)
- **Conflicting result:** on 183 Binance pairs at 15 minutes, reversal concentrates after moves driven by aggressive one-sided trading and strengthens with that flow. Gross edge peaks near 1.3 basis points against an assumed 5 bp round trip — [arXiv 2608.21888](https://arxiv.org/abs/2608.21888), preprint

**Reversal in general**
- 3,600+ coins, daily: low prior-day returns beat high ones. The authors attribute this to illiquidity; the largest, most tradable coins show momentum instead — [Zaremba et al. 2021](https://ideas.repec.org/a/eee/finana/v78y2021ics1057521921002349.html)

**Liquidity and trust measures (DegenPass, vendor)**
- 7-day death rate by its trust score: 7.3% below 50, 3.2% at 50-69, 1% at 70+. Score contents not disclosed — [Cryptonomist](https://en.cryptonomist.ch/2026/11/19/meme-token-market-autumn-2026/)
- A sudden liquidity RISE is not reassuring: Solana coins with $100,000+ whose pools grew 20%+ in a day then fell a median 24% in a week, against 10% for a same-date comparison group — [Cryptonomist](https://en.cryptonomist.ch/2026/11/19/meme-token-market-autumn-2026/)

**Classifier accuracy (young coins only)**
- Rug = liquidity down over 80%, price down over 90%, and depletion persisting 30 minutes, all within 24h of creation. Test average precision 0.45-0.63, ROC-AUC 0.65-0.73. Inputs included sell-volume change, wallet counts and liquidity; no feature importance is reported. A crash without a liquidity drain is NOT labelled a rug — [arXiv 2611.13342](https://arxiv.org/html/2611.13342), preprint
- In Arrow's exploratory work, terciles of liquidity, valuation, holders and flow gave no consistent ranking between development and held-out periods — [Arrow Algo PDF](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf), vendor
- Its classifiers found future movers well (AUC 0.87-0.95), yet their top picks lost 25-72% at 6 hours — [same PDF](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf). High accuracy is not profit.
- The Memecoin Ecosystem Fragility Framework scores whale dominance, volatility and sentiment, but its abstract reports rankings, not crash-prediction accuracy — [arXiv 2512.00377](https://arxiv.org/abs/2512.00377)

### Inferences

**Signals worth recording at each trigger.** The order is my judgement; none has measured accuracy on this rule.

| Signal at the trigger bar | Points to temporary selling | Points to terminal fall | Evidence |
|---|---|---|---|
| Volume vs the coin's own norm | Low or normal | Extreme | Riksbank paper supports; Binance preprint conflicts |
| Pool token and quote reserves (not USD liquidity) | LP units unchanged | LP units withdrawn | Mechanical, near-certain for LP removal |
| Largest seller's share of net selling | Many small sellers | One wallet or linked group | Plausible, unmeasured |
| Developer or top-10 balance change | Flat | Falling | Plausible, unmeasured |
| Whole-market move in the same 30 minutes | Coins fell together | Only this coin fell | Plausible, unmeasured |
| Social activity | Unknown | Unknown | No usable evidence found |

- **USD liquidity misleads here.** In a constant-product pool, a 13% price fall lowers USD liquidity by about 6.7% with no withdrawal at all (Calc: 1 - sqrt(0.87)). Track LP units or both reserves, otherwise an ordinary dip looks like a partial pull.
- A reversal premium is payment for buying from people who may know more. The premium and the rug risk come from the same place, so a filter that removes the risk may also remove the profit.
- The academic portfolios buy losers AND short winners. This rule can only buy, so their returns do not carry over.

### Gaps
- No precision, recall or lift found for holder concentration, developer selling, unique sellers, net flow or social activity in coins older than 3 days.
- No study classifies crashes in established memecoins into rebound and terminal.

## How large are survivorship, look-ahead, wash-trading and overfitting biases, and which corrections apply?

### Takeaway
Survivorship is the largest threat to this rule: a small-coin crypto portfolio can be overstated by about 62% a year, and here just 3.9% of missing trades at -100% would erase the +4%. The closest published dip-buying test on memecoins also failed exactly this way: a large backtest profit that rested on one unfillable price spike and vanished on later data.

### Cited Findings

**Direct precedent: dip rules on Solana memecoins (Arrow Algo, vendor, 17-26 Oct 2026, $5,000+ liquidity, young coins, about 5% round-trip cost)**

| Rule | Development mean (n) | Held-out mean (n, 95% CI) |
|---|---|---|
| Dip -50% within 6h, hold 24h | +85.2% (64) | -81.2% (27, -94.7 to -58.0) |
| Dip -50%, +100/-35, max 6h | +84.6% (195) | -8.3% (83, -26.7 to +10.7) |
| Dip -30%, +100/-35, max 6h | +48.5% (257) | -9.6% (110, -25.3 to +6.2) |
| Dip -30%, hold 24h | +22.7% (113) | -67.1% (48, -94.3 to -20.5) |

- Source: [Arrow Algo PDF, sections 8.3-8.4](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf)
- The best dip rule averaged +56.8% overall with a median of -44.4%. Removing one trade turned the mean to -14.1%. That trade was a fill at about 197x, a price spike while the pool drained from about $37K to $10K; eight minutes later liquidity was $0.03 — [same PDF](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf)
- White's reality check over the search gave p = 0.35. None of 400 strategies had a significantly positive mean even before correction, and 182 of the 311 with 30+ trades were significantly negative after Bonferroni — [same PDF](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf)
- Limits: about 53 of 215 hours observed, one regime, coins mostly hours old. It is a warning about method, not a test of this rule. Momentum did worse than dips (+25% within 6h: -31.2%).

**Size of each bias**
- Survivorship: 3,904 coins, 2014-2021, annualized bias 0.93% value-weighted and **62.19% equal-weighted** — [Liebi and Stöckl](https://diffform.netlify.app/publication/2022_liebi_survivorship). Equal-weighting small coins is closest to this rule's sizing.
- Look-ahead: a random instead of time-ordered split overstated ROC-AUC by 0.07-0.17 in a Solana rug study — [arXiv 2611.13342](https://arxiv.org/abs/2611.13342)
- Wash trading: about 17% of sampled Pump.fun transactions but only 1.32% of SOL volume — [arXiv 2609.10246](https://arxiv.org/html/2609.10246v1). A vendor blog says about 80% of 500 top Solana memecoins show wash signatures in their first month (snippet only, own heuristic) — [cryptotradesignals.ai](https://cryptotradesignals.ai/blog/why-80-percent-solana-memecoins-wash-traded). No estimate found for BNB, Base or Robinhood Chain.

**Corrections**
- Deflated Sharpe ratio: adjusts for the number of trials and for non-normal returns — [Bailey and López de Prado](https://papers.ssrn.com/abstract=2460551) (abstract via search summary)
- Expected best result among k useless independent strategies, in standard errors: (1-γ)·Φ⁻¹(1-1/k) + γ·Φ⁻¹(1-1/(k·e)), γ = 0.5772 — [arXiv 2606.01650](https://arxiv.org/html/2606.01650). The same paper finds simply subtracting this performs poorly as an estimator and prefers James-Stein shrinkage; with highly correlated variants the uncorrected figure is close to unbiased.
- Probability of backtest overfitting (CSCV) estimates how likely the chosen variant is overfit — [Bailey et al.](https://papers.ssrn.com/abstract=2326253) (snippet only)
- White's reality check tests the best of a searched set; Hansen's SPA has more power and is less affected by poor candidates — [arXiv 2603.09219](https://arxiv.org/html/2603.09219) (snippet only)
- A new finding should clear t > 3.0, not 2.0 — [Harvey, Liu and Zhu](https://nber.org/papers/w20592); reaffirmed in a 2026 paper — [NBER w34898](https://www.nber.org/papers/w34898) (both snippet only)

### Inferences

**How many missing dead trades erase the edge?** Calc: share p of all trades where p = m / (m + L).

| Mean in the data | Missing trades lose 100% | Missing trades lose 60% | Missing trades lose 30% (stop works) |
|---|---|---|---|
| +4% | 3.9% | 6.3% | 11.8% |
| +2.5% | 2.4% | 4.0% | 7.7% |
| +2% | 2.0% | 3.2% | 6.3% |
| +1% | 1.0% | 1.6% | 3.2% |

- Compare with estimated deaths per 3-day hold: about 9% under 7 days, 1.6% at 7-30 days, 0.8% at 30-90 days. The under-7-day band could wipe out +4% by itself; older bands probably could not alone.

**What the best of several useless variants looks like.** Calc, 30% standard deviation, independent trades and variants:

| Variants tried | Best variant, 100 trades | 300 trades | 700 trades |
|---|---|---|---|
| 5 | +3.6% | +2.1% | +1.4% |
| 10 | +4.7% | +2.7% | +1.8% |
| 20 | +5.7% | +3.3% | +2.2% |
| 50 | +6.8% | +3.9% | +2.6% |

- So +4% is what luck alone would give with about 7 variants on 100 trades, or about 50 on 300. Correlated variants give less, so this is an upper bound. The full number of variants ever tried must be counted, including abandoned ones.
- **Recommended order:** (1) recover dead coins, or run the -100% stress test; (2) drop the best 1 and best 3 trades and report the median; (3) reality check or SPA using a block bootstrap by day across ALL variants; (4) deflated Sharpe with the true trial count; (5) purged, embargoed splits with an embargo of at least 3 days, the maximum hold. None of these restores dates already used. Only new data after a frozen rule does that.
- **Bar-close fills are doubtful in both directions.** Reject any profitable exit where reserves fell sharply in the same bar, and fill stops at the next bar's reserve-based price, not at -30%.

### Gaps
- No study measures survivorship bias in DEX memecoins specifically; the 62% figure is for listed coins to 2021.
- No neutral comparison of these corrections on crypto trading rules was found.

## How many independent trades are needed, and what does same-day clustering change?

### Takeaway
With a 30% standard deviation, about 440 independent trades are needed to detect +4%, 1,130 for +2.5%, 1,770 for +2% and 7,060 for +1%. Same-day clustering can raise these by 1.4 to 2.8 times. A 100-trade paper test has only about a 27% chance of confirming a true +4%.

### Cited Findings
- The t-statistic of a strategy is its Sharpe ratio times the square root of the number of observations, assuming independent returns — [Harvey and Liu, Backtesting](https://people.duke.edu/~charvey/Research/Published_Papers/P120_Backtesting.PDF) (snippet only)
- A real memecoin study with about 300 trades could not detect any edge smaller than 12.6% per trade — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/), vendor. Its returns were far more dispersed than 30%.

### Inferences

**Arithmetic (all Calc).** n = ((z_a + z_b) × SD / mean)². For 5% two-sided and 80% power, z = 1.96 + 0.84 = 2.80. For +4%: (2.80 × 30 / 4)² = 21.0² = about 442.

| True mean | 80% power | 90% power | One-sided, 80% power | Observed t = 3 needs |
|---|---|---|---|---|
| +4% | 442 | 592 | 348 | 507 |
| +2.5% | 1,131 | 1,514 | 891 | 1,296 |
| +2% | 1,766 | 2,365 | 1,392 | 2,025 |
| +1% | 7,064 | 9,457 | 5,565 | 8,100 |

**Clustering.** Multiply by 1 + (k - 1) × r, where k = trades per day and r = correlation between same-day trades.

| Trades a day, correlation | Multiplier | Needed for +4% | +2.5% | +1% |
|---|---|---|---|---|
| 3, 0.1 | 1.2 | 530 | 1,357 | 8,477 |
| 5, 0.1 | 1.4 | 619 | 1,583 | 9,890 |
| 5, 0.2 | 1.8 | 795 | 2,035 | 12,716 |
| 10, 0.2 | 2.8 | 1,237 | 3,165 | 19,780 |

- The correlation values are illustrations. The project should measure its own; crashes bunch on market-wide sell-offs, so it may be high.
- Simulation (4,000 runs, 60 days × 5 trades, correlation 0.2): an ordinary t-test called a zero-edge rule significant 14.9% of the time instead of 5%. Averaging by day first gave 5.0%. With a true +4%, power on those 300 trades was 39%.
- Trades can last 3 days, so neighbouring days overlap too. Use day-level averages plus a 3-day or weekly block bootstrap.
- **What 100 trades can say:** the 95% interval is about ±5.9 points before clustering. Chance of confirming a true edge: +4% 27%, +2.5% 13%, +2% 10%. A result of +4% after 100 trades would be about -2% to +10%. It can catch a disaster, not prove an edge.
- **Break-even win rate:** if every win were +6% and every loss -30% after costs, 30/36 = 83.3% of trades must win. Real wins can exceed +6% and time exits fall between, so compare the actual figures, but a high win rate alone means little.
- Fat tails make these counts optimistic, because the average depends on rare extremes.

### Gaps
- No published intra-day correlation or per-trade standard deviation for crash-buying in established memecoins. The 30% input is the project's own.

## Do profitable public traders or bots on older memecoins buy crashes?

### Takeaway
I found no on-chain evidence that they do. No wallet study found tests crash-buying, and studies of memecoin wallets mostly show losses, with gains going to insiders, sandwich bots and a very small minority. This is absence of evidence, not proof that nobody profits.

### Cited Findings
- About 74% of ordinary Solana buyers of new launchpad coins had less SOL two weeks later (70-79% in every one of 10 launch weeks, Nov 2025-Aug 2026). The top 1% took 56% of gains. Coins first bought more than a day after launch were sold at a profit 28% of the time, against 34% for first-minute buys, so waiting a day did not help. Buying after falls and persistence of winners were not covered — [Bitquery](https://bitquery.io/investigations/solana-memecoin-traders-lose-money), vendor
- Of $752.5M in gains across 3,170 large wallet-token positions, only 26% passed checks for ordinary trading; 51% involved token transfers and 13% possible coordination. Original report not found — [KuCoin News on Bitquery](https://www.kucoin.com/news/flash/bitquery-study-reveals-74-of-pump-fun-gains-cannot-be-replicated-by-copy-traders), snippet only. Leaderboard profit is therefore weak evidence of a trading strategy.
- White Whale Labs recorded 384M swaps from 7.7M wallets since late August 2026 and reported "no monetizable advantage". Taking profit at +100% with a 40% stop lost about 19% a trade. New coins, self-published, unverified — [ChainCatcher](https://www.chaincatcher.com/en/article/2297445)
- 304,161 Solana DEX traders over 90 days: 19,003 finished in profit; median loss $120. Snippet only — [BigGo Finance](https://finance.biggo.com/news/cfad9098-b79e-48bb-bc08-7411c46821fc)
- Conflict: CoinGecko reported 73% of Pump.fun wallets in profit for April 2026; Bitquery could not reproduce it and got 27% on the same month — [Bitquery](https://bitquery.io/investigations/solana-memecoin-traders-lose-money)
- Bots shown to profit used a different edge: sandwich bots were ahead in all 10 launch weeks, making about $13M — [Bitquery](https://bitquery.io/investigations/solana-memecoin-traders-lose-money)

### Inferences
- A wallet query could settle this: take wallets whose first buy of a coin 3+ days old comes within 30 minutes of a 13%+ fall, rank them on one period, then measure them on the next. Exclude transfers in, developers and bundles.

### Gaps
- No study of trader profit on memecoins older than 3 days, on any chain.
- No verified public bot or wallet with a complete on-chain record of buying memecoin crashes. A few search queries were run, so a niche report could have been missed.

**What to test next (my ranking, from all sections)**
1. Re-score with dead coins restored, or book 1%, 2%, 4% and 9% of trades at -100%. If +4% does not survive the rate for its age band, stop there.
2. Split by age: 3-7, 7-30, 30-90, 90+ days. Hypothesis: a 7-day minimum removes most of the hidden death risk.
3. Remove the best 1 and best 3 trades; report the median, and list any winner whose reserves fell in the exit bar.
4. Compare with random entries in the same coins and dates, and with "any 13% fall" without RSI, to see whether the trigger adds anything.
5. One pre-registered filter only: low versus high volume at the fall. It has the best outside evidence, though that evidence conflicts.
6. Log LP units, largest seller share and top-holder changes on every trigger now. No public accuracy figures exist, so the project has to create its own.
7. Freeze the rule and plan for at least 450-800 new trades, not 100, before calling +4% real.
