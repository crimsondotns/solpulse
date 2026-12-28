# Base rates for newly launched memecoins (first 72 hours): survival, rugs, price outcomes

Compiled 2026-12-28. "Vendor" = the publisher sells data or trading tools. "Preprint" = arXiv, peer review not checked. Lines marked "Calc" are my arithmetic on the cited numbers. Pages were read through an extraction tool; figures seen only in a search-result summary are marked "snippet only".

## 1. What share of launchpad tokens graduate, and what share survive 1h, 24h, 72h and 7 days?

### Takeaway
Roughly 0.6-3% of Pump.fun launches graduate, 0.8-1.6% on Pons (Robinhood Chain), about 0.5% on Flap (BNB) and under 0.1% on Four.meme (BNB, one week in December 2026). Graduation is not safety: of Pump.fun graduates in Sep-Dec 2026, only 25.5% were at or above graduation market cap after 1h, 8.4% after 24h and 4.1% after 7 days. No source gives a 72h figure.

### Cited Findings

**Pump.fun graduation rate (sources conflict by window and method)**
- 0.63% (4,338 of 655,770 tokens), created 1 Sep-1 Oct 2025. Median time to graduate about 4.4 minutes. Threshold is 85 real SOL, about $69k market cap. Preprint — [Marino et al., arXiv 2602.14860](https://arxiv.org/html/2602.14860v1)
- 1 in 58 (1.7%), launches Nov 2025 to 7 Oct 2026. Rate within 30 days by launch month: Nov 1 in 144, Dec 1 in 143, Jan 1 in 135, Feb 1 in 102, Mar 1 in 63, Apr 1 in 108, May 1 in 127, Jun 1 in 107, Jul 1 in 37, Aug 1 in 32. Vendor — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)
- 3.17% (7,803 of 246,544), launched 20-26 Sep 2026, checked 3 Oct. Wallets that made one coin that week: 9.51%; wallets that made 100+: 1.22%. Vendor with a competing launch product — [Alchemii](https://www.alchemii.io/blog/how-many-meme-coins-are-created-every-day)
- 1.6% (4 of 246; 95% CI 0.6-4.1%), random launches of 23-24 Oct 2026; only 0.8% graduated "organically" (CI 0.2-2.9%). Tiny sample. Vendor — [MemeFees](https://memefees.com/research/pump-fun-graduations-2026)
- 5,295 graduations against at least 416,113 launches, 21-27 Dec 2026 — [MemeFees survival](https://memefees.com/research/memecoin-survival-2026). Calc: at most about 1.27%, not a matched cohort.
- 0.198% (1,651 of 832,941), 8 May-10 Jun 2026. DO NOT use as a 24h rate: the author's correction says the collector only saw about the first six minutes after launch, so it is a lower bound — [Kamat, arXiv 2607.02823v3](https://arxiv.org/html/2607.02823v3)

**Who is behind graduations**
- Of 138 Pump.fun graduations (23-24 Oct 2026), 42% (CI 34-50%) graduated within 2 blocks and 29.7% were funded by the creator buying 50%+ of supply. Graduations that were not immediate took a median 8 minutes. 93.4% (114 of 122) of creators who bought at launch held 10% or less of that buy when checked (moved tokens count as gone) — [MemeFees](https://memefees.com/research/pump-fun-graduations-2026)
- Graduations needing three curve trades or fewer rose from 2% (Nov 2025) to 33% (Sep 2026) — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)

**Other launchpads**

| Launchpad | Graduation rate | Sample and date | Source |
|---|---|---|---|
| Pons v2 (Robinhood) | 1.55% (3,228 of 207,893) | 3 Aug-3 Sep 2026 | [Bitquery](https://bitquery.io/investigations/pons-launchpad) |
| Pons v2 (Robinhood) | about 0.8% (0.79-0.88%) | two 60-minute cohorts, Sep 2026 | [Alchemii](https://www.alchemii.io/blog/how-many-meme-coins-are-created-every-day) |
| Flap (BNB) | 0.54% of 98,124 | 20-26 Sep 2026 | [Alchemii](https://www.alchemii.io/blog/how-many-meme-coins-are-created-every-day) |
| Four.meme (BNB) | 0.066% (13 of 19,719), median 25 min | launches 8-14 Dec 2026, checked to 22 Dec | [Bitquery](https://bitquery.io/blog/fourmeme-pancakeswap-new-token-listener) |
| Four.meme (BNB) | 1.34% of 384,000+ | 2025; snippet only, primary source not traced | [DropsTab](https://dropstab.com/research/crypto/bnb-ecosystem-in-2025) |
| Meteora DBC (Solana) | 75%, with 35% on a single trade | Nov 2025-Oct 2026 | [Bitquery](https://bitquery.io/investigations/solana-launchpad-year) |
| Virtuals on Solana | 8.3% (13 of 156) | first day only, 12 Feb 2025; snippet only | [PANews](https://www.panewslab.com/en/articles/auxpvo7q) |
| Clanker (Base) | Not applicable: no bonding curve | | [Meme Central](https://memecentral.fun/guides/memecoin-graduation-rates-by-launchpad) |

- Four.meme: 93.5% of launches never traded with a second wallet; 19 creators made 22.6% of launches — [Bitquery](https://bitquery.io/blog/fourmeme-pancakeswap-new-token-listener)
- Pons: graduation is a fixed 4.2 ETH reserve. Median 4 minutes, 83.6% within an hour, 1,059 in under a minute. Of all launches, 79.58% traded at least once, 38.63% had 5+ buyers, 8.24% turned over $10,000+ — [Bitquery](https://bitquery.io/investigations/pons-launchpad)
- Conflict: another Bitquery piece puts graduations at about 1 in 16 curve launches on Robinhood and 1 in 9 on Solana (Aug 2026), far above Bitquery's own cohort counts. It divides weekly graduations by weekly curve launches after filtering — [Bitquery](https://bitquery.io/investigations/robinhood-vs-solana-memecoins). Prefer the cohort counts.

**Survival from creation (trading activity, not price)**
- Pump.fun launches 1 Nov 2025-6 Sep 2026, time of LAST trade: 35% within 1 minute, 57% within 5 minutes, 72% within 1 hour, 83% within 1 day; median about 3 minutes — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year). Calc: 28% still trade after 1h, 17% after 24h.
- Any swap in the week starting day 1 / day 7 / day 30: Pump.fun 16.4% / 4.7% / 1.5%; Raydium LaunchLab 18.9% / 6.3% / 1.3%; Meteora DBC 47.7% / 24.7% / 1.9%. Ten or more trades in the day-30 week: Pump.fun 0.2% — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)
- 43% of graduated Pump.fun tokens still had a trade in week 5, against 1% of the rest. This counts any trade, bots included — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)

**Survival after graduation (price: at or above graduation market cap), graduations from 3 Sep 2026 to late Dec 2026**

| Launchpad | 1h (median multiple, n) | 24h | 7 days |
|---|---|---|---|
| Pump.fun | 25.5% (0.14x, 71,077) | 8.4% (0.04x, 70,499) | 4.1% (0.05x, 22,539) |
| Raydium LaunchLab | 28.5% (0.60x, 1,325) | 16.9% (0.22x, 1,300) | 9.4% (0.10x, 802) |
| LetsBonk | 14.6% (0.39x, 164) | 3.7% (0.14x, 163) | 3.6% (0.09x, 83) |
| Bags | 24.4% (0.63x, 82) | 8.6% (0.19x, 81) | 3.2% (0.07x, 63) |

- Source for the table: [MemeFees](https://memefees.com/research/memecoin-survival-2026), vendor, from DexScreener market caps. LaunchLab and LetsBonk come from partial feeds. The 7-day row is biased upward: 80,374 Pump.fun checks found no pool and were left out. Calc: if all of those failed, 7-day survival is about 0.9%.
- Separate tracker, 1,634 graduates over two days in mid-November (year not visible): about 47% had a market cap under $100 at 24-48h. Snippet only — [Coinmonks](https://medium.com/coinmonks/what-happens-after-a-pump-fun-coin-graduates-we-tracked-1-634-of-them-61efab687f1b)

### Inferences
- "Survival" means different things here (any trade, or price above graduation). A coin can still trade while down 95%, so price survival is the useful prior for a trader.
- Because graduation can now be bought in one block, graduation alone has weakened as a quality signal through 2026.
- 72h price survival for Pump.fun graduates probably lies between the 24h and 7-day figures. This is interpolation, not a measurement.

### Gaps
- No 72h figure from any source.
- No reliable survival-by-hour figures for Four.meme, Flap, Clanker, Virtuals, or any Ethereum launchpad. MemeFees had zero usable Four.meme graduates.
- LetsBonk graduation rate not found. A BingX claim that 95%+ of Clanker tokens lose liquidity within 48h has no stated method (snippet only) — [BingX](https://bingx.com/en/learn/article/what-is-tokenbot-clanker-ai-agent-launchpad-on-base-how-to-buy); do not use as a prior.

## 2. What share of new pools are rug pulls, honeypots or soft rugs, by chain?

### Takeaway
There is no single rug rate: published figures run from 0.16% to 99% because definitions differ. The most useful split is by pool type. Solana pools opened directly by a developer were emptied 99% of the time (median 12 minutes to the first withdrawal), while 98% of graduation pools never had liquidity removed, so the danger after graduation is holders selling rather than LP removal.

### Cited Findings

**Solana**
- 451,402 PumpSwap pools opened directly for brand-new coins without a curve (30 Oct 2025-5 Jul 2026): 99% later emptied, almost always by the dev. First withdrawal: median 12 minutes, 12% within 1 minute, 45% within 10 minutes, 87% within 1 hour. The dev left with a median 40 SOL more than put in. In 160 traced pools, wallets tied to the dev supplied 95% of the SOL left by buyers, so much of that "profit" is the dev's own money — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)
- Pump.fun graduation pools: 98% had nothing taken out by July 2026 — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)
- 93% of 388,000 Raydium V4 pools (about 361,000) showed a soft rug (LP burn removing 90%+ of liquidity). Median size $2,832, 25% under $732, largest $1.9M. Published May 2025, period not stated. Vendor — [Solidus Labs](https://www.soliduslabs.com/reports/solana-rug-pulls-pump-dumps-crypto-compliance)
- 98.6% of 7M+ Pump.fun tokens (5+ trades, Jan 2024-Mar 2025) called pump-and-dumps. The test was only whether liquidity stayed above $1,000, and tokens that graduated to Raydium were excluded. This is a death rate, not a fraud rate — [Solidus Labs](https://www.soliduslabs.com/reports/solana-rug-pulls-pump-dumps-crypto-compliance). Pump.fun disputed it — [CoinDesk](https://www.coindesk.com/business/2025/05/07/98-of-tokens-on-pump-fun-have-been-rug-pulls-or-an-act-of-fraud-new-report-says)
- 6.4M Solana memecoins, 30 Nov 2024-30 Jun 2025: over 80% labelled rug (liquidity down about 99% OR long idle), a "vast majority" within one hour. Test-set shares read as about 82% Raydium and 61% Pump.fun, but that table was garbled when extracted. The label also catches abandoned coins. Preprint — [arXiv 2608.20271](https://arxiv.org/html/2608.20271)
- Strict definition of a coordinated dump (sharp price collapse with concentrated selling by one wallet group in the first hour): 0.53 to 4.60 per 1,000 launches across nine windows, Apr 2024-Dec 2025; highest in Feb 2025, 0.76 in Dec 2025. Median peak 1.6-7 minutes after launch, collapse 8-84 seconds later. Windows are hand-picked. Preprint — [arXiv 2610.41597](https://arxiv.org/html/2610.41597). Calc: 679 of about 414,000, or 0.16%.
- 84% of 41,470 migrated memecoins (Dec 2024-Mar 2025) labelled high-risk; the text of the same paper says 82.44%. Bundled wallets held 36.5% of supply. Preprint — [MemeTrans, arXiv 2602.13480](https://arxiv.org/html/2602.13480v1)

**Ethereum and BNB Chain**
- One-day rug pulls (single mint, then 99%+ of LP burned, all within a day), DEX launch to July 2024: Uniswap V2 161,339 pools (paper says 47%), PancakeSwap V2 470,712 pools (27.78%). Preprint — [arXiv 2412.10993](https://arxiv.org/html/2412.10993v1). Calc: 161,339 of 356,295 pools is 45%; 47% matches the token count.
- BNB factory: one wallet launched 79 tokens (30 Sep-28 Oct 2026); 76 dumped, a median 8 hours after first trade (24 minutes to 30 hours). About 99.99% of the $6.04B volume was its own bots, and pools had PinkLock liquidity locks. The dump came from minting new supply — [Bitquery](https://bitquery.io/investigations/bnb-chain-7777-rug-factory)

**Base**
- 1,000 new tokens, 19-25 Mar 2024: 16.9% suspected malicious (121 possible honeypots, 48 with sales tax up to 100%), 90.5% had unlocked liquidity. Automated scan; old — [Cointelegraph Magazine](https://cointelegraph.com/magazine/base-meme-coins-scams-vulnerabilities-honeypot)

**Honeypot counts (GoPlus, vendor; snippet only, original page not reachable)**
- Q4 2024: about 67,000 in total, 54,000 on Base and 12,000 on BNB — [GoPlus](https://goplussecurity.medium.com/major-chains-detected-67-000-honeypot-tokens-in-q4-with-rugpull-incidents-leading-to-losses-of-up-75fe3e66c8d7)
- October 2025: 2,189 (BNB 1,780, Ethereum about 216, Base 131), against at least 40,000 in June 2025 — [crypto.news](https://crypto.news/goplus-web3-incidents-in-october-saw-over-45-8m-loss/). These are counts, not shares of launches.

**Multi-chain**
- 2024: 74,037 of 2,063,519 launched tokens (3.59%) were suspected pump-and-dumps (65%+ of liquidity removed worth $1,000+, pool dead 30 days, 100+ trades). About 94% rugged by the pool deployer. Median time from launch to rug 0 days, 75th percentile 0, 90th percentile 8 days. Vendor — [Chainalysis](https://www.chainalysis.com/blog/crypto-market-manipulation-wash-trading-pump-and-dump-2025/)

### Inferences
- Calc: 3.59% is of all launches; against the 873,957 that reached a DEX it is about 8.5%. The 100-trade filter leaves out most small rugs.
- A liquidity lock is not enough on EVM chains: the BNB factory rugged by minting with the LP locked. Mint authority and a sell simulation matter as well.
- For Solana, "did this pool come from a graduation?" separates two very different rug mechanisms and can be checked before entry.

### Gaps
- No honeypot SHARE by chain for 2025-2026.
- No 2025-2026 rug rate for all new pools on BNB, Base or Ethereum.
- I found no Bubblemaps or Galaxy base rate; I did not search for them individually.

## 3. What is the distribution of returns, and how soon do peak and collapse occur?

### Takeaway
The median outcome is a near-total loss within hours, and most peaks come within minutes. Buying every tradable Solana launch at 30 minutes returned a mean of -61.8% and a median of -100% at 6h, and only 1.3% doubled after costs.

### Cited Findings
- **Solana, bought 30 minutes after launch.** 1,411 tokens with $5,000+ liquidity and 20+ hourly transactions, 17-26 Oct 2026, simulated $25 buys, about 5% round-trip cost:

| Horizon | n | Mean net (95% CI) | Median | Dead |
|---|---|---|---|---|
| 1h | 1,293 | -31.4% (-37.1 to -24.9) | -81.4% | 49% |
| 6h | 1,187 | -61.8% (-68.0 to -53.4) | -100% | 67% |
| 24h | 760 | -55.7% (-68.4 to -38.9) | -100% | 69% |

  "Dead" = liquidity under $500 or price at 10% of entry or less, scored as -100%. Vendor — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/)
- Same study: with zero costs the 6h mean was still -59.4%. None of 416 strategies had a significantly positive mean; the best in development (+85.2%) made -81.2% on held-out data. Exiting at +100% / -35% cut the mean loss to -10.8%, or -25.8% without one outlier. Limits: only about 53 of 215 hours observed, one market regime, simulated fills — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/)
- Same study, 10x tokens: 143 of 67,734 (calc: 0.21%; the denominator is not explained). Median 10x token peaked 86 minutes after launch and stayed near its high for 5-7 minutes. At 30 minutes only 51 of 59,007 still had a 10x ahead (calc: 0.09%) — [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/)
- **Pump.fun after graduation, Sep-Dec 2026:** median 0.14x graduation market cap at 1h and 0.04x at 24h — [MemeFees](https://memefees.com/research/memecoin-survival-2026)
- **Solana after migration, Dec 2024-Mar 2025** (41,470 tokens): lowest price within 20 minutes was under 20% of migration price for 60.3% and under 40% for 73.0%; only 5.2% never dipped below it — [MemeTrans](https://arxiv.org/html/2602.13480v1)
- **Pons (Robinhood) after graduation, Aug-3 Sep 2026** (2,339 coins with 3+ hours of trading): median about 85% below first-hour price. Down over 90%: 753; down 75-90%: 930; down 50-75%: 328; down under 50%: 130; up to 3x: 114; above 3x: 84 — [Bitquery](https://bitquery.io/investigations/pons-launchpad). Calc: 72% down 75%+, 8.5% up, 3.6% above 3x. Holding period varies by coin.
- Pump.fun, Sep 2025: 92.22% of 184,282 tokens with 30+ swaps had at least one detected dump. Buying and holding on curve progress alone was below breakeven — [arXiv 2602.14860](https://arxiv.org/html/2602.14860v1)
- Pons traders: 66.8% of 314,736 wallets had a net loss (unsold coins valued at zero) — [Bitquery](https://bitquery.io/investigations/pons-launchpad)
- NOT a new-launch prior: Coin Metrics' 150 coins took a median 17.2 days to their high, but only coins priced on a centralized exchange were included, and the authors say this overstates a launchpad coin's lifespan — [Coin Metrics](https://coinmetrics.substack.com/p/state-of-the-network-issue-384)

### Inferences
- Speed decides exits: with peaks in minutes to about 1.5 hours and collapses in seconds, a rule evaluated only on closed 5-minute bars will often see the crash after it happened.
- Mean returns depend on a few outliers (Arrow's 6h mean falls to -68.1% without its ten best trades), so a small sample can look profitable by luck.

### Gaps
- No source gives the share above 2x from pool creation for all launches. The nearest are 1.3% (Arrow, bought at 30 minutes, held 6h) and 3.6% above 3x (Pons graduates).
- No comparable return distribution for new BNB, Base or Ethereum pools.

## 4. How do rates differ by chain, how have they changed in 2025-2026, and what is known about Robinhood Chain?

### Takeaway
Pump.fun's graduation rate rose about 4.5 times between Nov 2025 and Aug 2026, but partly through instant, self-funded graduations. Robinhood Chain looks like Solana (about 1-1.6% graduate, median graduate down 85%), with well-documented organised rug crews. Cross-chain comparisons are weak because no study applies one method to 2026 launches on all five chains.

### Cited Findings

**Trend**
- Pump.fun 30-day graduation: 1 in 144 (Nov 2025) to 1 in 32 (Aug 2026); three-trades-or-fewer graduations rose from 2% to 33% by September — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)
- Developer-opened (no curve) PumpSwap pools fell to about a third of their Feb-Mar 2026 level in Jul-Sep 2026 — [Bitquery](https://bitquery.io/investigations/solana-launchpad-year)
- Failed tokens on GeckoTerminal: 1,382,010 (2024) and 11,564,909 (2025); 53.2% of all listed tokens since mid-2021 had failed by 31 Dec 2025. Only graduated Pump.fun tokens are counted. The page's own totals are inconsistent (25.2M and 20.2M) — [CoinGecko](https://www.coingecko.com/research/publications/how-many-cryptocurrencies-failed)

**By chain (older coins, one method)**

| Chain | Tokens | Inactive by 15 Dec 2024 | Stopped trading within 24h |
|---|---|---|---|
| BNB | 15,455 | 80.96% | 10.35% |
| Ethereum | 3,720 | 37.32% | 3.47% |
| Base | 827 | 16.20% | 7.62% |
| Solana | 11,809 | 9.09% | 0.09% |

- Table source: [MemeChain, arXiv 2601.22185](https://arxiv.org/html/2601.22185). The sample is a curated list of known memecoins collected in Oct 2024, not all launches, so it greatly understates death rates. The Solana figure of 0.09% against 83% in Bitquery's full count shows the size of the bias.
- Of 20,692 of those coins, 333 (1.61%) were still trading in Nov 2026 ($100+ daily volume and $1,000+ liquidity). Informal personal project — [GitHub aarishk](https://github.com/aarishk/memecoin-survival)
- Coins with a 100%+ gain over three months (Oct 2024-Jan 2025) and no manipulation signs: Base 1.14%, Solana 0.77%, Ethereum 0.62%, BNB 0.30%. Among 707 coins that gained 100%+, 82.8% showed manipulation or suspicious ownership — [arXiv 2507.01963](https://arxiv.org/html/2507.01963)

**Robinhood Chain**
- It is Robinhood's own layer-2 on Ethereum, built with Arbitrum. One crew ran 56 launches from 10 Jul to 23 Sep 2026 and took $15.5M ($12.4M on the strictest count). Half of its coins peaked within 15 minutes of launch, and the median fall from peak was 99% — [Bitquery](https://bitquery.io/investigations/robinhood-chain-rug-pull-crew)
- Analyst Wazz put the same case at 53 launches and $18.43M; The Block did not independently replicate the total — [Amplified tracker](https://amplified.trading/reports/robinhood-chain-rug-pulls)
- Beyond that crew: 467 other groups on Pons with 709 launches and $11.6M combined (3 Aug-27 Sep 2026). In about 10,000 coins that graduated from Pons in Aug-Sep, roughly 1 in 10 had five or more tax-exempt wallets buy at least half the supply before graduation — [Bitquery](https://bitquery.io/investigations/robinhood-chain-rug-pull-crew)
- Share of created tokens that reached 3 traders and $100 volume (4 Aug-2 Sep 2026): Pons 63%, direct Uniswap v4 62%, direct Uniswap v3 17%, Flap 0.9%; Pump.fun 60% for comparison. One bot cluster made 182,000 Uniswap v3 tokens in 8 days — [Bitquery](https://bitquery.io/investigations/robinhood-vs-solana-memecoins)
- Graduated Pons coins have a median of 74 real holders, and the ten largest hold about four fifths of supply — [Bitquery](https://bitquery.io/investigations/pons-launchpad)
- The early leading launchpad Noxa (60,000+ tokens) halted new launches in July 2026. Snippet only — [KuCoin News](https://www.kucoin.com/news/flash/robinhood-chain-meme-coin-ecosystem-shifts-as-noxa-halts-new-token-issuance)

### Inferences
- Pons figures from August-September 2026 describe a boom phase and may not hold in December 2026.
- About 10,000 Pons graduates in Aug-Sep against 3,228 by 3 Sep implies most came in September. Alchemii's roughly 0.8% for late September suggests the rate had fallen, but its sample is two hours.

### Gaps
- No chain-wide rug or honeypot percentage for Robinhood Chain; only case studies and one insider-buying ratio.
- No Robinhood Chain figures after early October 2026, and its mainnet launch date was not confirmed.
- Base and Ethereum have no 2026 launch-cohort study that I could find. Treat priors for these chains as unknown rather than borrowing Solana's.
- Two Medium pages and one TechFlow article could not be opened; nothing here relies on TechFlow.
