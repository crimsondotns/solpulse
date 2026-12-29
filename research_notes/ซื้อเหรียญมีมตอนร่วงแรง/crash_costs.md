# Real cost of swapping memecoins during and just after a sharp fall

Compiled 2026-12-29. Question tested: is a **1.7% round trip** realistic for $100 to $1,000 spot swaps, in pools of $100K or more, bought within about 5 minutes of a 13%+ fall and sold hours later?

**Short answer.** For $100 it is a fair average, but too low for thin or high-fee pools. For $1,000 in a $100K to $250K pool it is too low: expect about 3%, and 6% or more at the top of the range. Cost should depend on trade size and pool, not be one constant.

Tags:
- **[own quotes]**: live buy-then-sell price quotes I requested on 2026-12-29 (Jupiter on Solana, KyberSwap on the other chains). Prices only, no transaction. 49 coins, one calm moment.
- **[own recorder]**: read-only analysis of this project's `data/flow.db`, 25 to 29 Dec 2026, Solana part for quotes. Its `quotes` table holds $100 buy-then-sell quotes.
- **[own calc]**: my arithmetic. **[estimate]**: judgement on top of data.
- **[snippet]**: seen only in a search summary, page not opened. **[vendor]**: source sells a related product.
- "Earlier note" is `research_notes/กฎสไนป์เหรียญมีมใหม่/profit_and_costs.md`. Its fee and gas tables are not repeated here.

**What a quote includes:** pool fees, price impact on both legs, and (KyberSwap) token taxes. It leaves out network fees, price movement before the fill, sandwiching and failed sends.

## 1. What are current swap fees by venue, and do dynamic fees rise in volatile moments?

### Takeaway
Pool fees alone run from 0.5% to 2.5% per round trip, and the venue matters more than the chain. Some pools raise fees with volatility, up to a 10% cap per swap on Meteora DLMM and Raydium CLMM, but in our recorder the typical coin's quoted cost did not rise after falls.

### Cited Findings

**PumpSwap canonical pools, fee per swap (page updated 7 Dec 2026)** — [pump.fun fees](https://www.pump.fun/docs/fees)

| Market cap (SOL) | Creator | Protocol | LP | Total | Round trip [own calc] |
|---|---|---|---|---|---|
| 0–420 | 0.30% | 0.93% | 0.02% | 1.25% | 2.50% |
| 420–1,470 | 0.95% | 0.05% | 0.20% | 1.20% | 2.40% |
| 1,470–2,460 | 0.90% | 0.05% | 0.20% | 1.15% | 2.30% |
| 4,420–9,820 | 0.75% | 0.05% | 0.20% | 1.00% | 2.00% |
| 9,820–14,740 | 0.70% | 0.05% | 0.20% | 0.95% | 1.90% |
| 19,650–24,560 | 0.60% | 0.05% | 0.20% | 0.85% | 1.70% |
| 39,300–44,210 | 0.40% | 0.05% | 0.20% | 0.65% | 1.30% |
| 58,940–63,860 | 0.25% | 0.05% | 0.20% | 0.50% | 1.00% |
| 98,240 and up | 0.05% | 0.05% | 0.20% | 0.30% | 0.60% |

- Tiers in between fall in steps of 0.05 points, then 0.025 points from 54,030 SOL. Non-canonical pools charge 0.30%. Custom-pair coins charge 0.30% on PumpSwap, but "Holder Rewards" creators can set a flat rate up to 3%. — [pump.fun fees](https://www.pump.fun/docs/fees)
- The tier follows market cap, so a price fall can move a coin into a **higher** fee tier. One step is only 0.05 points per swap. [own calc]

**Other venues**

| Venue | Base fee per swap | Rises with volatility? | Cap | Source |
|---|---|---|---|---|
| Raydium AMM v4 | 0.25% | No | none | earlier note |
| Raydium CLMM | by tier | Optional, set when the pool is created; quadratic in price movement | 10% total | [Raydium docs](https://docs.raydium.io/products/clmm/fees.md) |
| Meteora DLMM | by pool | Yes; quadratic in bins crossed | 10% total | [Meteora docs](https://docs.meteora.ag/overview/products/dlmm/dlmm-fee-calculation.md) |
| Meteora DAMM v2 | by pool | Optional; quadratic | A cap exists, value not on the page | [Meteora docs](https://docs.meteora.ag/overview/products/damm-v2/damm-v2-fee-calculation) |
| Orca Whirlpools | by tier | Only in "adaptive fee" pools | Not found | [Orca docs](https://docs.orca.so/reference/educational-documents/adaptive-fee-pools) [snippet; page returned 404] |
| PancakeSwap v2 / v3 | 0.25% / 0.01–1% | None found | none | earlier note |
| Uniswap v2 / v3 | 0.30% / 0.01–1% | No, fixed | none | earlier note |
| Uniswap v4 | LP fee plus protocol fee | Only if a hook does so | hook-dependent | earlier note |
| Aerodrome volatile (vAMM) | 0.30% default, custom per pool | None found | see gaps | [DefiLlama](https://defillama.com/protocol/3450) [snippet] |
| Aerodrome Slipstream | by pool | Yes, per trade press | not confirmed | [edgeX News](https://pro.edgex.exchange/en-US/news/article/aerodrome-slipstream-mev-auction) [snippet] |
| Robinhood Chain | Uniswap v2/v3/v4 fees | v4 hook-dependent | hook-dependent | earlier note |

- **How big can a surcharge get?** Raydium's worked example: a 0.25% pool with config 2 can add up to 5.0011 points, for 5.2511% per swap. A 1% pool with config 3 can reach the 10% cap. — [Raydium docs](https://docs.raydium.io/products/clmm/fees.md)
- **How long does it last?** On the four Raydium templates, volatility resets after 300 to 900 seconds. The clock is checked only when someone swaps, and price movement within the filter window still counts. — [Raydium docs](https://docs.raydium.io/products/clmm/fees.md)
- The Slipstream dynamic-fee design on sister protocol Velodrome is `fee = min(base + K × |tick − average tick|, cap)`. The per-pool cap must be below 5%, the base at most 3%, and the module's own ceiling is 10%. It is linear in the distance from the recent average price, so a sharp fall raises it directly. By default the scaling factor was to be 0 (surcharge off). — [ChainSecurity audit, Jan 2025](https://reports.chainsecurity.com/Velodrome/ChainSecurity_Velodrome_SlipstreamDynamicFee_Audit.pdf)

**Did costs rise after falls in our data?** [own recorder, Solana, $100, liquidity ≥$100K, 24 h volume ≥$50K]
- Same coin, median quoted cost when more than 5% below its 35-minute high, minus its calm median: **−0.01 points** at the median (33 coins). 10th to 90th percentile: −0.55 to +0.19.

### Inferences
- A router usually avoids a pool whose fee has spiked, if the coin has another pool. A coin whose only deep pool is dynamic has no such escape.
- A 5-minute wait falls inside or at the edge of Raydium's reset window, so a surcharge can still apply at entry. It should be gone by an exit hours later, unless the exit is itself a crash.

### Gaps
- No published measurement of the average dynamic fee actually paid during memecoin falls, on any venue.
- Live Aerodrome parameters, Orca's maximum, and Meteora DAMM v2's numeric cap were not found.
- No PancakeSwap Infinity memecoin fee data found.

## 2. What do price impact, slippage, priority fees, gas, failed transactions and aggregator fees add?

### Takeaway
Price impact is the term that breaks a flat 1.7%: in a $100K pool it adds about 0.4% for $100 but about 3.9% for $1,000. Gas and tips are cents. Failed sells are rare with good retry logic but can be near-total losses.

### Cited Findings

**Live quotes, round trip %** [own quotes, 29 Dec 2026, gas excluded; coins with liquidity ≥$100K and volume ≥$50K]

| Chain | Coins | $100 median (range) | $1,000 median (range) | Over 1.7% at $100 | Over 1.7% at $1,000 |
|---|---|---|---|---|---|
| Solana | 24 of 50 eligible | 0.56 (0.07–2.84) | 0.95 (0.21–7.70) | 3 | 8 |
| BNB Chain | 12 of 27 | 0.54 (0.05–2.76) | 0.97 (0.28–4.95) | 1 | 3 |
| Base | all 3 | 0.73 (0.35–1.70) | 1.96 (1.94–2.35) | 0 | 3 |
| Ethereum | all 4 | 0.57 (0.20–0.61) | 0.71 (0.28–1.06) | 0 | 0 |
| Robinhood Chain | all 6 | 1.32 (0.16–2.33) | 2.42 (0.21–3.89) | 3 | 4 |
| **All** | **49** | **0.56 (mean 0.80)** | **0.97 (mean 1.74)** | **7** | **18** |

| Same quotes by pool size | Coins | $100 median | $1,000 median | Over 1.7% at $100 / $1,000 |
|---|---|---|---|---|
| $100K–$250K | 11 | **1.39** | **2.85** | 3 / **9** |
| Over $250K | 38 | 0.53 | 0.86 | 4 / 9 |

- Coins were sampled evenly across the liquidity range, so the medians describe that sample, not the bot's actual trades. The Base, Ethereum and Robinhood samples are tiny.
- High liquidity does not guarantee low cost: one Solana coin with about $1.0M cost 2.14% at $100 and 7.70% at $1,000.
- Gas for both legs from the same quotes: BNB $0.02–0.06, Base $0.01–0.04, Ethereum $0.10–0.29, Robinhood $0.04–0.20.

**Larger $100 sample over four days** [own recorder, Solana, volume ≥$50K, one median per coin]

| Liquidity | Coins | Median cost | 75th pct | 90th pct | Coins over 1.7% |
|---|---|---|---|---|---|
| $100K–$150K | 30 | **1.87%** | 2.27% | 4.71% | **67%** |
| $150K–$250K | 29 | 1.82% | 2.14% | 6.53% | 59% |
| $250K–$500K | 38 | 0.69% | 2.41% | 6.51% | 37% |
| $500K–$1M | 40 | 0.63% | 1.48% | 4.48% | 20% |
| Over $1M | 45 | 0.52% | 0.60% | 2.03% | 16% |
| All ≥$100K | 156 | 0.67% | 1.95% | 4.02% | 33% |

- The mean across all 156 coins is 3.46%, pulled up by a few coins that are almost unsellable. Dropping the 18 coins above 3% (the paper trader's own limit) gives a **mean of 0.97%**, a median of 0.63% and a 90th percentile of 2.05%.

**Real fills against quotes**
- One developer's live test, Oct 2026: 0.1 SOL round trips on pump.fun coins, mostly under two minutes after graduation. Median all-in cost was **2.29%** through Jupiter (20 trades) and **2.20%** through Jito only (18), against an estimated pool fee of about 2.3%. Median buy shortfall against the quote was 0.1 bps; coins 40 s old or younger filled 13 bps worse. — [Solana_fill_spike](https://github.com/bnskaggs/Solana_fill_spike) (self-published, not peer-reviewed, tiny size, no pool sizes given)
- Same test: with one basic send, about half never landed, and **two failed sells on dumping coins became near-total losses**. With estimated priority fees and resends, 38 of 39 legs landed; Jito-only landed 36 of 36. Median landing time was 1.4 s and 2.9 s. — [same](https://github.com/bnskaggs/Solana_fill_spike)
- Its median costs per leg: Jito tip 1,598 lamports; priority fee about 95,000 lamports. — [same](https://github.com/bnskaggs/Solana_fill_spike). At the earlier note's SOL price of $58.48 the priority fee is about $0.006. [own calc]

**Aggregator fees:** Jupiter's `/order` route adds 0.10% per swap for coins over 24 h old, so 0.2% per round trip (earlier note). The Jupiter endpoint used for our quotes was `swap/v1/quote`, so that fee is not in the figures above.

### Inferences

**Impact arithmetic** [own calc, full-range pool, both legs pay impact, unchanged price; formula in the earlier note]

Round trip ≈ 2 × fee + 4 × size ÷ liquidity.

| Fee per swap | $100 / $100K pool | $1,000 / $100K | $1,000 / $250K | $1,000 / $500K | $1,000 / $1M |
|---|---|---|---|---|---|
| Impact only | 0.40% | **3.85%** | 1.57% | 0.79% | 0.40% |
| 0.25% | 0.89% | 4.32% | 2.06% | 1.29% | 0.89% |
| 0.30% | 0.99% | 4.41% | 2.16% | 1.39% | 0.99% |
| 1.00% | 2.38% | 5.72% | 3.52% | 2.76% | 2.38% |
| 1.25% | 2.87% | 6.19% | 4.00% | 3.25% | 2.87% |

- At $1,000 in a $100K full-range pool, 1.7% cannot be met at any fee under this model.
- Live $1,000 quotes in $100K–$250K pools (1.50% to 4.95%) mostly sit below the model, because routers split across pools and concentrated liquidity.
- Paying impact on both legs is the conservative reading. Hours later the pool has normally been re-priced by others, so it is also the right one here.

### Gaps
- No published distribution of realized slippage by trade size for memecoins in 2026.
- No failure rate for ordinary retail swaps during falls. The earlier note's block samples include spam bots.
- I took no live quotes at the moment of a crash at $1,000.

## 3. What do studies measure for MEV and sandwich losses in 2025-2026, by trade size?

### Takeaway
No study I found breaks losses down by trade size for memecoins. The expected cost per trade is well under 0.1% at sane settings, but a trade that is hit can lose several percent, and Solana attacks rose about 15-fold during 2026.

### Cited Findings

| Chain | Finding | Period | Source |
|---|---|---|---|
| Solana | About 3,400 sandwiches a day in late 2025, **about 51,900 a day in Sep 2026** | Oct 2025–Oct 2026 | [Bitquery](https://bitquery.io/investigations/solana-sandwich-attacks) [vendor] |
| Solana | Bot's median take $2.33; one in ten took over $12. Victims lost about 1.3x the bot's take on PumpSwap | same | [Bitquery](https://bitquery.io/investigations/solana-sandwich-attacks) [vendor] |
| Solana | 62% on PumpSwap, 34% pump.fun curve, 3.1% Meteora, 1.0% Raydium | same | [Bitquery](https://bitquery.io/investigations/solana-sandwich-attacks) [vendor] |
| Solana | One example: a ~$240 buy received 6% fewer coins | same | [Bitquery](https://bitquery.io/investigations/solana-sandwich-attacks) [vendor] |
| Solana | Median victim loss about $5 in Jito bundles | Feb–Jun 2025 | earlier note (IMC '25 paper) |
| Base | 50,952 *candidate* sandwiches; median "victim" swap $1,224 (middle half $399–$2,999). Most judged not genuine | Jan–Sep 2025 | [CAAW '26 paper](https://caaw.io/2026/papers/CAAW26_paper_9.pdf) |
| Base and other rollups | An attack needs a victim swap of roughly **$1,500–$3,000 or more** to pay, given $50K–$300K active liquidity | model | [same](https://caaw.io/2026/papers/CAAW26_paper_9.pdf) |
| Ethereum | Private-route sandwiches: median loss $26.85, mean $137.47, middle half $12.09–$69.16 | Nov–Dec 2024 | [arXiv 2512.17602](https://arxiv.org/pdf/2512.17602) [snippet] |
| BNB Chain | No 2026 loss figure found. The chain claims a >95% fall in 2025; later coverage says the share is rising again | 2025 | earlier note; [DefiLlama Research](https://defillama.com/research/spotlight/sandwich-attacks-private-routing-thorchain-does-differently) [snippet] |
| Robinhood Chain | Nothing found | | |

- Hit rate by slippage limit (per 10,000 Jupiter swaps into Pump.fun coins): 8 at a 1–3% limit, 44 at 3–10%, 87 at 10–20%, 148 at 20–50%. — [Bitquery](https://bitquery.io/investigations/solana-sandwich-attacks) [vendor]

### Inferences
- **Expected cost** [own calc]: at a 1–3% limit, 8 in 10,000 × a loss capped near 3% ≈ 0.002% per swap. At a 20–50% limit, 148 in 10,000 × an assumed 6% loss ≈ 0.09%.
- These rates average the whole period. September's daily count was far above the average, so doubling or tripling them is prudent, and still small.
- A $100 trade is a poor target on Base by the paper's model. $1,000 approaches the lower bound.
- The trade-off in a crash is between two risks: a tight limit causes failed sells, a wide one invites sandwiches. Failed sells are the costlier mistake in the evidence above.

### Gaps
- No loss-by-trade-size table for any chain, and none specific to falling markets.

## 4. Does liquidity leave pools during sharp falls?

### Takeaway
No published measurement for memecoins was found. In our own four-day sample, displayed liquidity fell about 7% when price fell about 15%, which is what the pool formula predicts without anyone withdrawing. The danger is the rare full drain, not a general exit.

### Cited Findings

**Own measurement** [own recorder: 68 falls of 13%+ within 30 minutes, 41 coins, liquidity ≥$100K before the fall, non-memecoins removed where known; includes EVM coins; events at least 6 h apart per coin]

| When | Events | Median liquidity change since the high | Worst 10% | Change beyond the pool formula, median | Lost over 50% beyond the formula |
|---|---|---|---|---|---|
| At the 13% trigger | 68 | −7.2% | −13.4% or worse | +0.1% | 0% |
| +5 min | 67 | −6.0% | −16.1% or worse | +0.1% | 1% |
| +1 h | 66 | −5.7% | −14.0% or worse | +0.3% | 3% (about 2 events) |
| +4 h | 56 | −6.4% | −18.3% or worse | +0.1% | 4% (about 2 events) |

- "Pool formula" means a full-range pool's dollar value moves with the square root of price. A 14.6% fall predicts −7.6%. [own calc]

**Published evidence**
- UST collapse, May 2022, Uniswap v3: three positions holding **three-fourths** of one UST-USDC pool's liquidity left before the worst of the fall. In general, though, providers moved too slowly: more than half the positions were still active days later, and over 99% of liquidity in both UST pools shown stayed at the old price range. — [arXiv 2208.09642](https://arxiv.org/pdf/2208.09642) (a stablecoin, not a memecoin)
- That second effect matters for concentrated pools: money can remain in the pool but sit away from the new price, so depth disappears while displayed liquidity looks fine. — inference from [the same paper](https://arxiv.org/pdf/2208.09642)
- Uniswap v3 providers widen their ranges in volatile regimes, which lowers depth near the current price. — [arXiv 2509.05013](https://arxiv.org/html/2509.05013v1) [snippet]
- Deliberate drains: 818,094 of 1,015,687 Meteora DAMM v2 pools opened 30 Oct 2025–5 Jul 2026 (81%) were later emptied of over 99% of their SOL; the median took seven minutes. — Bitquery via [Crypto Watch Desk](https://cryptowatchdesk.com/news/bitquery-meteora-81-percent-pools-drained-solana-630-million)
- One lab recorded a pool draining from about $37K to $10K between 5-minute snapshots, then to $0.03 eight minutes later, while the price printed a false spike of about 197x. — [Solana Memecoin Lab, Oct 2026](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf) (self-published)

### Inferences
- The Meteora figure is mostly brand-new pools. A minimum age of days and $100K of liquidity should exclude most of them, but not the risk itself.
- A fall by itself raises impact only slightly: 14% off the price cuts a $100K pool to about $93K, taking $1,000 impact from 3.85% to about 4.1%. [own calc]
- Model drains as a separate total-loss probability, not as a higher average cost.

### Gaps
- Four days, 41 coins, a trending-coin universe. This cannot give a reliable drain rate.
- Displayed liquidity does not show depth near the current price in concentrated pools.

## 5. How far do real fills differ from 5-minute bar closes, and what happens once real fills are used?

### Takeaway
No formal study of close-to-fill error on memecoins was found. After a 13% fall our recorder shows price moving about 2% within five minutes (13% or more in the worst tenth), against almost nothing at random moments. The few live-versus-paper records found look worse live, but they are small and self-published.

### Cited Findings

**Price movement after a 13%+ fall** [own recorder, same events; one price a minute]

| Delay | Events | Median absolute move | 75th pct | 90th pct | Median signed move |
|---|---|---|---|---|---|
| 1 min | 66 | 1.11% | 2.68% | 7.80% | 0.00% |
| 2 min | 66 | 1.39% | 4.68% | 8.91% | +0.22% |
| 5 min | 67 | **1.99%** | 6.15% | **12.72%** | **+0.94%** |
| 5 min, random moments | 3,099 | 0.00% | not computed | 0.34% | not computed |

- Buying five minutes late therefore cost a median 0.94% more. Price was higher in 64% of cases.

**Paper against live**
- One bot's log, Sep 2026: a momentum rule made +3.3% per trade over 1,387 paper closes, then **−5.3% per unit over 65 live buys**. The author blames slippage on thin pairs and says stops drawn on 30-second to 5-minute data "don't exist on-chain". Units may not match exactly, and it is not a dip-buying rule. — [memecoin-monitor](https://github.com/niallsemple/memecoin-monitor) (self-published)
- A study of 1,411 new tokens assumed 1.25% fee + 1% slippage per leg + $0.10 per transaction, about **5.3%** per $25 round trip. It had **no real fills**, and its authors call the model "probably optimistic" for fast rugs, sandwiches and failed sends. — [Solana Memecoin Lab](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf)
- In that study trade size mattered more than fees: the 1-hour mean was −32.6% at $25, −33.1% at $100 and −39.9% at $1,000, while removing all costs only improved it to −28.7%. — [same](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf)
- Its best in-sample dip rules failed on held-out data: "down 50%, hold 24 h" went from +85.2% (n=64) to −81.2% (n=27), and the in-sample mean rested on one false fill in a draining pool. These were new tokens, not coins days old. — [same](https://arrowalgo.com/wp-content/uploads/2026/10/solana-memecoin-lab-study-oct-2026.pdf)
- Another tool's author warns that a candle close is "an audit reference, not a fair-value oracle", and that thin pools give extreme readings when the reference lags a fast move. — [slippage-audit](https://github.com/neugi-lab/slippage-audit)

### Inferences
- **Our backtest already handles most of the delay.** `scripts/backtest/PLAN_ABC.md` fills at the close of the *next* bar, not the signal bar, so the +0.94% should not be added again as an average. The spread around it is still real risk.
- If any test or report fills at the **signal bar's own close**, add roughly 1% to entry cost. [estimate]
- A bar close is the last trade, which after a fall is often a sell. A buyer pays the other side, so the pool fee must be charged in full on top of the close.
- Stops are the weak point: a −30% stop judged on 5-minute closes can fill far lower. No figure was found for how much lower.

### Gaps
- No peer-reviewed comparison of 5-minute closes with executable prices for memecoins.
- 67 events from four days; overlapping market-wide falls make them less independent than they look.

## 6. What round-trip range per chain is reasonable for $100 and $1,000?

### Takeaway
A flat 1.7% is acceptable for $100, provided expensive coins are rejected by a live quote first. It is not acceptable for $1,000 in pools under about $250K. Use a formula, and stress-test at 3% for $100 and 4% to 6% for $1,000.

### Cited Findings
- All inputs are from sections 1 to 5 and the earlier note. No published per-chain round-trip range for memecoins after a fall was found.

### Inferences

**Method** [estimate]
```
round trip % = 2 x pool fee + 4 x size / liquidity + 100 x gas for both legs / size
             + 0.2 if routed through Jupiter /order
```

**Reasonable ranges for pools of $100K to $250K** [estimate]

| Chain | $100: low – high | $100 central | $1,000: low – high | $1,000 central | Stress case |
|---|---|---|---|---|---|
| Solana | 0.7 – 3.1% | **1.8%** | 1.9 – 6.5% | **3%** | failed sell |
| BNB Chain | 0.6 – 2.8% | 0.7% | 1.5 – 5.0% | 2.5% | token tax: add the rate per swap |
| Base | 0.7 – 2.4% | 1.7% | 2.0 – 5.7% | 2.5% | not found |
| Ethereum | 0.8 – 2.6% | 1.1% | 2.1 – 5.7% | 3% | gas at 8.32 gwei: +4.4% at $100, +0.4% at $1,000 |
| Robinhood Chain | 1.4 – 2.4% | 2.0% | 2.7 – 5.7% | 3% | gas at the 3 Sep peak: +1.0% at $100, +0.1% at $1,000 |

- **How the ends were set:** the low end is the cheapest live quote in that size band, or the formula at the chain's low standard fee. The high end is the formula at the chain's high standard fee in a $100K pool, or the worst live quote. Token taxes are excluded.
- **How the centres were set:** Solana $100 uses the recorder's 59 coins in this band. The others lean on very few quotes (BNB 4, Robinhood 2, Base 1, Ethereum 0), so treat them as weak.

**Worked examples** [own calc, summed with the formula]

| Case | Fees | Impact | Gas and other | Total |
|---|---|---|---|---|
| Solana, PumpSwap 0.95% tier, $150K pool, $100 | 1.90 | 0.27 | 0.2 Jupiter + ~0.01 | **2.4%** |
| Same, $1,000 | 1.90 | 2.67 | 0.2 | **4.8%** |
| Solana, Raydium 0.25%, $150K pool, $100 | 0.50 | 0.27 | 0.2 + ~0.01 | **1.0%** |
| BNB, PancakeSwap v2 0.25%, $150K pool, $1,000 | 0.50 | 2.67 | under 0.01 | **3.2%** |
| Ethereum, Uniswap v2 0.30%, $150K pool, $100 | 0.60 | 0.27 | $0.13 = 0.13 | **1.0%** |
| Robinhood, 1% pool, $150K pool, $100 | 2.00 | 0.27 | $0.05 = 0.05 | **2.3%** |

**Verdict on 1.7%**

| Situation | Is 1.7% realistic? |
|---|---|
| $100, pool over $250K | Yes, conservative for most coins (recorder medians 0.5–0.7%) |
| $100, pool $100K–$250K, Solana | About the middle: roughly 60% of coins cost more |
| $100, with a live-quote check that rejects over 3% | Yes, conservative on average (mean 0.97% over 138 Solana coins) |
| $1,000, pool over $250K | Fair on average, too low for about a quarter (9 of 38) |
| $1,000, pool $100K–$250K | **No.** 9 of 11 live quotes were above it; median 2.85% |

**Suggestions for the test** [estimate]
1. Replace the constant with the formula, using each coin's own fee tier and liquidity.
2. Report results at 1.7%, 3% and 5%. A rule that is only profitable at 1.7% has no safety margin.
3. The backtest applies 1.7% to every coin, but the paper trader rejects coins above 3%. Either apply the same rejection in both or accept that they measure different things.
4. If trading $1,000, require about $500K of liquidity: impact then stays near 0.8% per round trip.
5. Charge pool drains and failed sells separately, as occasional near-total losses.

### Gaps
- No quotes were taken at $1,000 during a fall. Only 9 recorder quotes (8 coins) fell within a 13%+ drop: median 2.86%, range 0.65% to 26%. Far too few to conclude from, but the upper tail is a warning.
- Quotes are not fills. The best check remains the bot's own log of quoted against received amounts.
- All own data covers one holiday week (25 to 29 Dec 2026), when activity may be unusual.
