# Early features that predict failure or profit for new memecoins (first 72 hours)

Compiled 2026-12-28. Evidence grades used below:
- **A** = peer-reviewed or public data/code, with a time-ordered test.
- **B** = preprint with a large sample, but in-sample or descriptive only.
- **C** = small sample, single analyst, or vendor/blog.
- **X** = failed out of sample, or withdrawn by its author.

"Read in full text" means the paper's text was extracted and the relevant passages were read. Items seen only in a search-result summary are marked **[snippet only]**.

## What features are most predictive of failure or profit?

### Takeaway
Early on-chain data predicts *collapse* moderately well, but no source found shows a filter that makes an average buyer profitable. In the best reproducible test (MELT), the best model cut the average loss from about 61% to about 27% in the hour after migration: still a loss. Trading breadth (holders, buyers, sale duration) and bundle-adjusted concentration carry the most signal. Contract, LP and authority checks are necessary, but on Solana they can address only about a fifth of labelled rugs.

### Cited Findings

**MELT / MemeTrans: 41,470 Pump.fun launches that migrated, 1 Dec 2024 – 1 Mar 2025 (grade A-: preprint, public data, chronological 70/30 split; read in full text)**
- Base rate: 84.13% high-risk, 11.34% medium, 4.53% low. "High-risk" means the price fell below 0.3x the migration price within 20 minutes, or the chart was manually judged manipulated — [MELT](https://arxiv.org/abs/2602.13480)
- About 73% of migrated coins fell below 40% of their migration price within 20 minutes; 60.26% fell below 20% — [MELT](https://arxiv.org/abs/2602.13480)
- Simple rule: excluding coins with a launchpad sale shorter than 1 minute OR fewer than 100 holders removed 19,835 coins (47.8%), 95% of them high-risk — [MELT](https://arxiv.org/abs/2602.13480)
- The first 10 and first 20 buyers of high-risk coins held 17 and 19 percentage points more supply than those of low-risk coins — [MELT](https://arxiv.org/abs/2602.13480)
- On average 36.5% of supply at migration was held by bundled (same-entity) accounts. Merging bundles raised the median top-10 share by 24 points for high-risk coins, 9 for medium and 6 for low — [MELT](https://arxiv.org/abs/2602.13480)
- High-risk coins had shorter sales, fewer holders, fewer buy transactions and larger average buys — [MELT](https://arxiv.org/abs/2602.13480)
- Test results on the filtered set (74.18% high-risk): the MLP detected high-risk coins with precision 0.846 and recall 0.833 (random 0.741). For the "normal" class, precision was 0.545 and recall 0.570 (random 0.259) — [MELT](https://arxiv.org/abs/2602.13480)
- Ablation: AUPRC 0.5729 in full; removing market activity gave 0.5369, bundle statistics 0.5451, context (SOL price, time) 0.5567, raw holding concentration 0.5693. Market activity matters most; raw top-holder share adds little once bundles are known — [MELT](https://arxiv.org/abs/2602.13480)
- Trading simulation (buy at migration price, sell at random times in the next hour): average loss 60.71% without a model; for the top 100 picks, 34.06% with logistic regression and 26.64% with the MLP (80% of picks were not high-risk) — [MELT](https://arxiv.org/abs/2602.13480)

**Catching the Rug: 6.4M Pump.fun and Raydium tokens, 30 Nov 2024 – 30 Jun 2025 (grade A-: preprint, rolling time split; read in full text)**
- Uses the first 5 minutes of swaps to predict failure at 1 hour (99% TVL drop or idle over 80% of its life). Within one platform, MCC was about 0.29 (Raydium) and 0.36 (Pump.fun) for the tree models — [Catching the Rug](https://arxiv.org/abs/2608.20271)
- Models did not transfer between platforms: MCC was near zero or negative (Random Forest -0.04 Raydium to Pump.fun, -0.24 Pump.fun to Raydium) — [Catching the Rug](https://arxiv.org/abs/2608.20271)
- The authors say the results are "not yet sufficient for real-world deployment" — [Catching the Rug](https://arxiv.org/abs/2608.20271)

**Early Rug Pull Detection on Solana: 2,700 tokens, mostly 2024 (grade A-: public code, leakage-aware chronological split, pre-specified primary analysis; read in full text)**
- Validation looked excellent and testing did not: average precision fell from 0.82–0.91 to 0.45–0.63, and ROC-AUC from 0.84–0.91 to 0.65–0.73. The authors attribute this mainly to a shift in the token population over time — [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)
- A random split would have overstated ROC-AUC by 0.07–0.17 versus a chronological split — [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)
- After 12.5 minutes, rug tokens had MORE endpoints than non-rugs (median 145 vs 58.5), but sparser and more one-directional transfers. Non-rug activity was concentrated on a few receivers — [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)
- Missing data is itself associated with the outcome: complete cases had higher rug rates — [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)

**From Hype to Collapse: 100,063 tokens on Orca, Raydium and Meteora, H1 2025 (grade B; key passages read)**
- 76,469 tokens were labelled rug pulls: 60,402 pump-and-dump, 15,606 liquidity withdrawal, 461 freeze-authority abuse — [Chen et al.](https://arxiv.org/abs/2603.24625)
- Fraudsters may voluntarily renounce LP tokens and not use the freeze function in order to look fairly launched — [Chen et al.](https://arxiv.org/abs/2603.24625)
- Its rug-vs-legitimate comparison uses established survivors (median life 375 days, 41,026 holders vs 9). Those thresholds must not be used at entry — [Chen et al.](https://arxiv.org/abs/2603.24625)

**Graduation study: 655,770 Pump.fun tokens, September 2025 (grade B; key passages read)**
- Only 0.63% graduated. The speed of SOL accumulation (few trades to reach a given level) was "the single most informative predictor" of graduation — [Marino et al.](https://arxiv.org/abs/2602.14860)
- Effect of a non-bot trade share above 30%: graduation probability 11.2% vs 10.0% baseline at 50 virtual SOL, 43.6% vs 35.4% at 80, and 74.8% vs 63.8% at 100 — [Marino et al.](https://arxiv.org/abs/2602.14860)
- Presence of a top-100 past-profitable wallet: 10.4% vs 10.0% at 50 virtual SOL, and 42.7% vs 35.4% at 80. The authors call the effect "modest and nonmonotonic" — [Marino et al.](https://arxiv.org/abs/2602.14860)
- Top-100 past-successful creators: 7.3% vs 10.0% at 50 virtual SOL (worse), and 40.9% vs 35.4% at 80 with only 93 tokens — [Marino et al.](https://arxiv.org/abs/2602.14860)
- Every conditional curve stayed below the buy-and-hold breakeven over most of the range; only the non-bot curve approached it, near graduation — [Marino et al.](https://arxiv.org/abs/2602.14860)

**Meme Coin Factories: all 15.2M Pump.fun coins plus a 1% random transaction sample, Jan 2024 – Jan 2026 (grade B; key passages read)**
- Wash trades were at least 17% of transactions. Coins with 500+ wash trades graduated 9.64% of the time vs 0.90% with none; doubling wash trades raised the odds about 19% — [Szwajcok et al.](https://arxiv.org/abs/2609.10246)
- Wash trading was only 1.32% of SOL volume, so transaction COUNT is far easier to fake than SOL volume — [Szwajcok et al.](https://arxiv.org/abs/2609.10246)
- For coins with over 10,000 transactions, the wash share was 50.31% (only 27 coins) — [Szwajcok et al.](https://arxiv.org/abs/2609.10246)
- The top 1% of creator groups made 58.6% of all coins — [Szwajcok et al.](https://arxiv.org/abs/2609.10246)
- Copycat coins graduated 0.86% of the time; originals that were later copied 9.20% (baseline 1.02%). The second figure is look-ahead: at launch you do not know a coin will be copied — [Szwajcok et al.](https://arxiv.org/abs/2609.10246)
- In social channels that launch many coins, the first coin graduated significantly more often than later ones — [Szwajcok et al.](https://arxiv.org/abs/2609.10246)

**Ding, Luo, Xu: 6,000 Pump.fun projects, stratified around 17 Jan 2025 (grade B, conference/working paper; key passages read)**
- Same-block insider buying ("rat bot"): log dump duration -0.27 (about 24% shorter) and max log return +0.11, which the authors call partly mechanical — [Ding et al.](https://sbfc.sydney.edu.au/2025/papers/SBFC2025_4G3_P154.pdf)
- Sniper presence (buys in the first 5 blocks) had no significant effect on dump duration (+0.15, t=1.51) — [Ding et al.](https://sbfc.sydney.edu.au/2025/papers/SBFC2025_4G3_P154.pdf)
- Creators made the largest early sell after the peak in 48.33% of projects without rat bots and 62.10% with them — [Ding et al.](https://sbfc.sydney.edu.au/2025/papers/SBFC2025_4G3_P154.pdf)
- Average non-creator result was a loss of $5–6 per trader per project; creators averaged gains of $104–187 — [Ding et al.](https://sbfc.sydney.edu.au/2025/papers/SBFC2025_4G3_P154.pdf)
- Consistent winners joined fewer manipulated projects than losers (rat bots 20% vs 28%, wash trading 16% vs 28%), smaller projects, and were far more often creators themselves (19.2% vs 0.8%) — [Ding et al.](https://sbfc.sydney.edu.au/2025/papers/SBFC2025_4G3_P154.pdf)

**Copy-trading study (Luo et al.) (grade B; key passages read)**
- Bundles appeared in about a quarter of projects and were "weakly associated" with lower returns and shorter dumps; snipers were widespread with "minimal observable performance effect" — [Luo et al.](https://arxiv.org/abs/2601.08641)
- With market frictions, copiers of "smart money" lost money under all the statistical models, even when the wallets they copied made money. Only the authors' LLM system was positive (about 3% per coin) — [Luo et al.](https://arxiv.org/abs/2601.08641)

**Ethereum and BNB Chain**
- Uniswap V2, May 2020 – Sep 2021 (grade A-; key passages read): XGBoost on the first hour of data had precision 0.810, recall 0.714, F1 0.758; F1 was 0.821 at 24 hours — [Mazorra et al.](https://arxiv.org/abs/2201.07220)
- LP lock: 725 of 745 labelled tokens using the Unicrypt locker were malicious (97.3%) — [Mazorra et al.](https://arxiv.org/abs/2201.07220). Of all labelled tokens, 26,957 were scams and 631 non-malicious (97.7% scams) — [Mazorra et al.](https://arxiv.org/abs/2201.07220)
- 93% of rug pulls occurred in the first 24 hours after pool creation — [Mazorra et al.](https://arxiv.org/abs/2201.07220)
- To March 2022 (peer-reviewed, USENIX Security 2023): 272,349 one-day rug pulls on BSC and 21,742 on Ethereum; about 1% of addresses created over 20% of tokens — [Cernera et al.](https://arxiv.org/abs/2206.08202)
- BSC wash-trading warning model: PR-AUC 0.9185, but on only 7 tokens. Not usable evidence — [Cao et al.](https://arxiv.org/abs/2603.13830)

**Across Ethereum, BSC, Solana and Base**
- Of 707 tokens that gained over 100% in a three-month study, 82.8% showed signs of manipulation; in 50.78% the top holders controlled over 30% of supply — [Mongardini & Mei](https://arxiv.org/abs/2507.01963)
- Thin pools are trivially pumped: half of detected single-actor price inflations moved the price over 500%, with a median cost under $5 outside Ethereum. These targeted older tokens, not new launches — [Mongardini & Mei](https://arxiv.org/abs/2507.01963)

**Robinhood Chain (grade C: one pseudonymous analyst, partly checked by a newsroom)**
- 53 launches, mostly via Pons V2, were linked to one operation alleged to have extracted at least $18.43M. The Block did not replicate the total — [The Block](https://theblock.co/news/defi/2026-09-27-onchain-analyst-links-18-4-million-in-robinhood-chain-memecoin-extractions-to-single-rug-pull-operation-416960)
- Creators exempted 15–25 wallets from the 99% anti-snipe tax. Across nine launches The Block checked, creator plus exempt wallets held 82–86% of supply, and for DEED the funded wallets began selling one second after launch — [The Block](https://theblock.co/news/defi/2026-09-27-onchain-analyst-links-18-4-million-in-robinhood-chain-memecoin-extractions-to-single-rug-pull-operation-416960)

**What the scanners measure**
- GoPlus publishes sell tax, honeypot, LP lock, hidden owner and modifiable-tax fields, but gives no numeric risk cut-offs. Several fields return nothing when the contract is closed-source or a proxy, so an empty field is not a pass — [GoPlus docs](https://docs.gopluslabs.io/reference/response-details)

### Inferences

**Ranked rug / avoid filters.** Order is my judgement from evidence strength, effect size and usability; no source tested this list as a set.

| Rank | Filter | Starting threshold | Evidence | Known when buying? |
|---|---|---|---|---|
| 1 | Too few holders or an instant sale | Reject if under 100 holders, or launchpad sale under 1 minute | MELT: 95% of rejects high-risk vs 84.13% base. Derived: catches about 54% of all high-risk coins and wrongly rejects about 15% of the rest. Descriptive, not a separate test | Yes |
| 2 | Bundle-adjusted concentration | No tested cut-off. Compare top-10 share before and after merging same-funder, same-transaction and same-block wallets; a gap near 24 points looks like the high-risk group, near 6 like low-risk | MELT ablation, time-split | Yes, but needs funder tracing and Jito data |
| 3 | First-10 / first-20 buyer share | No tested cut-off; high-risk is 17–19 points higher | MELT, descriptive | Yes |
| 4 | Sellability: honeypot, sell tax, modifiable tax, hidden owner (EVM); freeze authority (Solana) | Reject any positive OR missing result; also simulate a sell | Mechanism is certain; no precision/recall found | Yes, but the owner may change it later |
| 5 | LP can be withdrawn | Reject if LP is neither burned nor locked | Removes one failure route only; a lock is not a positive signal (see below) | Yes |
| 6 | Same-block insider buys | Treat as a penalty rather than a veto | Ding: about 24% shorter dump; Luo: weak | Yes |
| 7 | Creator or funder with many past launches | No tested cut-off | Heavy concentration of creators; direct effect on buyer returns not measured | Yes, with funder tracing |
| 8 | Wash trading | Use SOL/USD volume and unique funded buyers, never raw transaction count | Wash trades raise graduation odds but are fake demand | Partly |

**Ranked entry (positive) signals.** All weaker than the avoid filters.

| Rank | Signal | Evidence | Problem |
|---|---|---|---|
| 1 | Broad participation: many holders, many small buys, a longer sale | MELT market-activity group is the strongest | Predicts "less bad", not profit; wallets can be faked |
| 2 | Non-bot trade share above 30% | Marino: +8 to +11 points graduation probability at 80–100 virtual SOL | In-sample; Pump.fun only; needs frontend-vs-direct-call data |
| 3 | Fast SOL accumulation | Best predictor of graduation (Marino) | Conflicts with MELT, where fast, thin sales mark coins that dump after migration |
| 4 | Known profitable wallet present | Small effect (Marino) | Copiers still lost after costs (Luo) |

- **Speed cuts both ways.** Graduation is not profit. A rule that rewards speed buys coins that graduate and then dump.
- **LP lock carries no positive information in Mazorra's sample.** The malicious rate with a lock (97.3%) is about the same as the overall labelled rate (97.7%). Old and Ethereum-only, but it is direct evidence against "LP locked = safe".
- **Freeze and LP checks address at most about 21% of Solana rugs** in Chen et al. ((15,606 + 461) / 76,469). The other 79% are insiders selling.
- **Derived arithmetic for rank 1:** high-risk coins fell from 34,890 to 16,048 after the filter (18,842 removed, 54%); other coins fell from 6,580 to 5,587 (993 removed, 15%).
- A filter tuned on one launchpad should not be assumed to work on another chain. The platform-transfer failure happened even within Solana.

### Gaps
- No reliable study with entry-time features and buyer returns was found for Base or Robinhood Chain; BNB evidence is old (to 2022) or tiny (7 tokens).
- No measured effect was found for Token-2022 extensions, mint authority on its own, liquidity size, or liquidity-to-market-cap ratio. Cut-offs in circulation for these are convention.
- No official RugCheck, Bubblemaps or Trench accuracy figures (precision, recall, false positives) were found. Third-party guides disagree on top-10 share: danger at over 15%, over 40% or over 50% **[snippet only]**.
- MELT covers only coins that migrated, in one hot market (the $TRUMP period), and used manual labels for some coins.

## When should a buyer enter, and is it momentum or mean reversion?

### Takeaway
No study found tests entry times against buyer returns. Indirect evidence argues against buying at migration, because most of the damage comes in the first 20 minutes. Waiting removes many fast rugs but leaves a large remaining risk, especially from liquidity withdrawal.

### Cited Findings
- About 73% of migrated Pump.fun coins fell below 40% of migration price within 20 minutes, and random exits within the first hour lost 60.71% on average — [MELT](https://arxiv.org/abs/2602.13480)
- Time from creation to fraud profit-taking on Solana: 25th percentile about 12.5 minutes, median 35.5, 75th percentile about 93 — [Chen et al.](https://arxiv.org/abs/2603.24625), quoted in minutes by [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)
- It depends on type: the 75th percentile is 0.049 days (about 70 minutes) for pump-and-dumps but 0.966 days (about 23 hours) for liquidity manipulation — [Chen et al.](https://arxiv.org/abs/2603.24625)
- Among tokens not yet rugged at each point, the share that still rugged within 24 hours was 39.0% at 12.5 minutes, 35.9% at 35.5 and 30.1% at 93 — [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)
- On a fixed set of tokens, watching longer did not improve prediction: XGBoost average precision was 0.464 at 12.5 minutes and 0.393 at 93 minutes. The test had limited statistical power — [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)
- On Ethereum, more history helped modestly: F1 0.758 at 1 hour, 0.806 at 4 hours, 0.821 at 24 hours — [Mazorra et al.](https://arxiv.org/abs/2201.07220)
- Before graduation, selling just before graduation pays more than selling the same tokens just after, which gives insiders a reason to dump early — [Marino et al.](https://arxiv.org/abs/2602.14860)
- Rule change in 2026: under Pump.fun's BOOST, about 20% of migration liquidity that used to stay locked is instead spent on automatic buy-and-burn in the first five minutes after migration — [The Block](https://theblock.co/news/defi/2026-07-29-pump-fun-token-graduation-rate-jumps-boost-changes-launch-incentives-409815)
- Graduation rates moved sharply around then: 2.5% the week before, 4.7% over the following four days, a 6.7% peak — [The Block](https://theblock.co/news/defi/2026-07-29-pump-fun-token-graduation-rate-jumps-boost-changes-launch-incentives-409815)
- 68.67% of 18.67M Pump.fun tokens had their last bonding-curve trade on launch day (CoinGecko); trades after moving to another DEX may be missed — [KuCoin news](https://www.kucoin.com/news/flash/coingecko-analysis-68-67-of-pump-fun-tokens-stop-trading-on-launch-day) **[snippet only]**

### Inferences
- **Seconds-after-launch entry does not fit a 5-minute-bar bot.** The first bar closes after same-block insiders have bought, and in the Robinhood Chain case after they have begun selling.
- **Reasonable test design:** compare entries at 30 minutes, 95 minutes, 6 hours and 24 hours after pool creation, using the same filters. The first two sit past MELT's 20-minute dump window and Chen's 75th percentile. These are hypotheses, not proven entry times.
- **Waiting is not enough for withdrawable LP.** A quarter of liquidity-manipulation cases took over about 23 hours, so the LP check must stay on throughout.
- **After BOOST, first-bar strength on Pump.fun is partly mechanical buying.** Pre-July-2026 data (all the Solana papers above) may not describe current post-migration behaviour. The first 5-minute bar should not be read as organic momentum.
- **Momentum vs mean reversion:** the evidence shows a strong average downward drift after migration. That is not evidence that buying dips works, since most dips continued.

### Gaps
- No study was found comparing returns for "first pullback", 1h, 6h or 24h entries, or measuring first-hour return autocorrelation. This must be measured on own data.
- No public figure was found for median return at 1h, 24h or 72h after migration under 2026 rules.

## What is the evidence on exits, and how do stops behave when liquidity is pulled?

### Takeaway
There is no credible out-of-sample evidence for any particular take-profit, trailing, time or scale-out rule on memecoins. A stop-loss cannot protect against a one-transaction liquidity pull, so position size has to assume a total loss.

### Cited Findings
- One blog sweep used about 220 pre-filtered tokens, only 30 minutes of 15-second candles, and hundreds of millions of settings. It chose +50% target, -25% stop, 6-minute timeout. It publishes no profit figures and does not describe fees or a holdout (grade C) — [ketchupjl](https://ketchupjl.github.io/backtesting)
- The same blog reports that tight exits gave win rates over 70% with low profitability, and that raising the buy/sell-ratio filter from 1.2 to 1.6 helped more than any exit change (claims without numbers) — [ketchupjl](https://ketchupjl.github.io/backtesting)
- A vendor-linked backtest shows +38 to +40 SOL over 1,034 trades with +30% / -30% / 120-second exits. It covers one hour of data, picks the best of 270 settings, models no latency or competition, and has no out-of-sample test. A +200% / -50% setting lost 10.97 SOL (grade C) — [dev.to](https://dev.to/gengengen/my-pumpfun-bot-makes-4000-a-day-here-are-the-4-numbers-51oa)
- That author puts round-trip break-even at 2.55% on a 0.5 SOL position, before latency — [dev.to](https://dev.to/gengengen/my-pumpfun-bot-makes-4000-a-day-here-are-the-4-numbers-51oa)
- On Solana, pump-and-dump dominates (60,402 of 76,469 labelled rugs), and liquidity withdrawal is about a fifth (15,606) — [Chen et al.](https://arxiv.org/abs/2603.24625)
- Coordinated dumps can be atomic: 4,402 cases in a 1% coin sample had several wallets' tokens gathered and sold within a single transaction — [Szwajcok et al.](https://arxiv.org/abs/2609.10246)

### Inferences
- **A price stop may not even trigger on a liquidity pull.** In a constant-product pool, withdrawing LP removes both assets in proportion, so the quoted price can stay the same while the depth disappears. The bot therefore needs a separate trigger on pool liquidity, checked more often than the 5-minute close. Even that cannot beat a single-transaction pull. (Mechanical reasoning, not from a tested source.)
- **Two failure modes need different treatment.** An insider dump leaves a pool to sell into, so a stop fills but far below its level. An LP pull leaves nothing, so the loss is about 100%.
- **Backtests must model this.** Fill stops at the price available after the gap, using actual pool reserves, and book pulled pools at -100%. Filling at the stop level will show a false profit.
- **Break-even arithmetic (illustrative):** if 10% of trades go to -100%, the other 90% must average about +11% after costs just to break even; at 30% it is about +43%. This is why the rug filter matters more than exit tuning.
- **Holding time:** a time stop is logical given the downward drift, but the right length is untested.

### Gaps
- No reproducible comparison of fixed target, trailing stop, time stop and scale-out was found that includes dead tokens and out-of-sample results.
- No measured distribution of realised stop slippage during memecoin rugs was found.

## Which popular filters or alpha claims have no evidence or fail out of sample?

### Takeaway
Several of the most repeated ideas fail or are unsupported: high-AUC launch models, LP lock as a safety signal, sniper presence as a decisive warning, copying smart money, and transaction count or "trending" as demand.

### Cited Findings
- **Launch-metadata model (social links, starting market cap, description length, hour, launch intensity) [X].** Pre-registered on 749,816 Pump.fun launches, May–June 2026: AUROC 0.8594 in development, 0.4642 in the next 14 days, i.e. no better than chance — [Kamat audit](https://arxiv.org/abs/2607.02823)
- The author attributes most of that drop to a frozen calendar term rather than a market change, so it does not prove each input is useless — [Brave New Coin](https://bravenewcoin.com/insights/what-auditing-832941-pump-fun-launches-taught-me-about-memecoin-success)
- **"Sniper cohorts lift first-hour buyers by 16.1%" [X].** Withdrawn by the author in October 2026: about 43% of checked "buy" rows were sells, and the data held only 23% of real buys — [Kamat cohorts, correction notice](https://arxiv.org/abs/2607.02795)
- **"LP locked means safe."** 97.3% of labelled Unicrypt-locked tokens were malicious — [Mazorra et al.](https://arxiv.org/abs/2201.07220)
- **"Snipers present means avoid."** No significant effect on dump duration in [Ding et al.](https://sbfc.sydney.edu.au/2025/papers/SBFC2025_4G3_P154.pdf), and minimal effect in [Luo et al.](https://arxiv.org/abs/2601.08641)
- **"Copy smart money."** Copier returns were negative for all the statistical models after frictions — [Luo et al.](https://arxiv.org/abs/2601.08641)
- **"High activity or comments means real demand."** Wash trading and comment bots drew roughly 98% and 116% more traders in a difference-in-differences test, so the signal is bought — [Ding et al.](https://sbfc.sydney.edu.au/2025/papers/SBFC2025_4G3_P154.pdf)
- **"Past successful creators are a buy signal."** Below baseline at 50 virtual SOL (7.3% vs 10.0%); too few tokens to judge later — [Marino et al.](https://arxiv.org/abs/2602.14860)
- **"More advanced AI finds rugs earlier."** Graph networks showed no statistically supported gain over XGBoost — [Heydaridoost et al.](https://arxiv.org/abs/2611.13342)
- **"73% of launches under $5,000 first-hour volume never recover."** Published without a method — [OpenLiquid](https://openliquid.pages.dev/blog/state-of-memecoin-launches-2026) **[snippet only]**

### Inferences
- **Bias summary by source:**

| Source | Survivorship / selection | Look-ahead |
|---|---|---|
| MELT | Only migrated coins (under 2% of launches) | Low: features stop at migration, time split |
| Catching the Rug | Drops tokens already rugged in the first 5 minutes | Low; idle label mixes "nobody cared" with fraud |
| Heydaridoost | Starts from a rug-focused dataset, so its 30–39% rug rates are not market rates | Low |
| Chen | "Legitimate" group is long-lived survivors | High if its thresholds are used at entry |
| Marino | One month; graduation, not profit | Low within curves; no separate test for most variables |
| Mazorra | 2020–21; 97.7% of labelled tokens are scams | Medium; the 24-hour version limits it |
| Mongardini | Listed tokens; mostly later-life events | Descriptive only |
| ketchupjl, dev.to | Pre-filtered or one hour of data | High: best of many settings |

- **Suggested bar before real money:** freeze the rule, log every eligible pool including dead ones, split by time, report each chain separately, and compare with a random entry at the same pool age. The recurring pattern here is a strong development score that disappears in the next period.
- **Best supported first version of a rule to paper-test:** reject on rank 1, 4 and 5; penalise on 2, 3 and 6; wait at least 30 minutes; size each trade for total loss. This is a hypothesis built from separate studies, and none of them showed it to be profitable.

### Gaps
- No open-source sniper bot was found that publishes complete live results including losses.
- The individual coefficients for social links in the Kamat model were not extracted, so no separate effect for social links is reported.
- Papers marked "key passages read" were searched for relevant passages and tables, not read line by line.
