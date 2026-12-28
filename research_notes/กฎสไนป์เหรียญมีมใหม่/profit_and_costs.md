# Profitability and real cost of sniping new memecoins (~$100 spot swaps, five chains)

Notes compiled 2026-12-28. Tags used below:
- **[own sample]**: I measured it on 2026-12-28 from public RPCs. Small, single-moment samples.
- **[own calc]**: my arithmetic, not a published figure.
- **[snippet]**: I saw it only in a search summary, because the page was blocked or not opened. Treat as weaker.
- **[vendor]**: from a party with something to sell.

## 1. Who ends in profit, how concentrated is it, and what sets the winners apart?

### Takeaway
Published "share profitable" figures run from about 6% to 73% because they measure different things. Measured per wallet after fees, with unsold bags valued, the best 2026 cohort (829,539 wallets) shows about 10% in profit. The large, repeatable money goes to developers and bundlers, at least $579M against $31.5M for sniper bots, not to outside buyers.

### Cited Findings

**Share of wallets in profit**

| Population and period | In profit | What it measures | Source |
|---|---|---|---|
| Wallets buying through the FOMO app on Solana, 13 Jan to 7 Oct 2026, n=829,539 | 15% before app fees, **10% after** (9–12% under other assumptions) | Whole wallet, unsold tokens valued | Bitquery via [CryptoSlate](https://cryptoslate.com/fomo-fees-erased-gains-for-32-of-its-pre-fee-winning-solana-wallets/) [snippet]; the 10% is also in [BitRSS](https://bitrss.com/only-10-of-fomo-app-s-solana-wallets-were-profitable-after-fees-266336) |
| Pump.fun + PumpSwap, Apr 2026, n=3,142,559 | 73.28% (low was 30.08% in Jun 2025) | **Realized only**. Leaves out holders who never sold; bots and wash trades not removed | [CoinGecko](https://www.coingecko.com/research/publications/pump-fun-traders-are-making-a-comeback) |
| Pump.fun tokens, Mar 2026, ~1.4M wallets | 49–50.6% lost; ~96% lost or made under $500 | Dune dashboard by a pseudonymous analyst; method not explained | [crypto.news](https://crypto.news/pump-fun-data-shows-49-of-march-traders-in-the-red-as-platform-locks-fees/) |
| Robinhood Chain memecoins, to ~20 Jul 2026, n=164,538 | ~37% (102,929 lost) | Realized; origin is an unnamed screenshot from X | [AMBCrypto](https://ambcrypto.com/why-robinhood-chains-memecoin-boom-has-63-of-traders-losing-money/) |
| Pons launchpad (Robinhood Chain), ~32 days to 3 Sep 2026 | About one third | Fees included | [Bitquery](https://bitquery.io/investigations/pons-launchpad-three-months-later) |

- FOMO cohort medians: $130 spent, about $4 in app fees, $25 overall loss. App fees explained only about 10% of aggregate losses; bad token trades explained the rest. — [CryptoSlate](https://cryptoslate.com/fomo-fees-erased-gains-for-32-of-its-pre-fee-winning-solana-wallets/) [snippet]
- A separate 90-day Dune analysis of the same app found 6.16% profitable (18,033 of 292,531) and a median loss of about $120. The window and method differ, so do not merge the two. — reported alongside the [CryptoSlate coverage](https://cryptoslate.com/fomo-fees-erased-gains-for-32-of-its-pre-fee-winning-solana-wallets/) [snippet]

**How small and how concentrated**
- CoinGecko, April 2026: 65.14% of all wallets made $1–$500, 2.77% made $500–$1K, and 5.37% made over $1K. 25.23% lost $1–$500 and 0.78% lost over $1K. — [CoinGecko](https://www.coingecko.com/research/publications/pump-fun-traders-are-making-a-comeback)
- Robinhood Chain, July 2026: realized gains $164.3M against realized losses $162.4M, so net only $1.87M. 46 wallets made over $1M. — [AMBCrypto](https://ambcrypto.com/why-robinhood-chains-memecoin-boom-has-63-of-traders-losing-money/)

**Insiders, bundles and same-block buying**
- Developers and bundling wallets netted **at least $579M** after fees from sold positions (launches through June 2026). Sniper bots netted **$31.5M**. The coverage does not explain how wallets were classified. — Bitquery via [CoinStats](https://coinstats.app/news/e65c9b320b047c3b6a5aaf3031eabc31602e28f39b33734cde6767cf9cf0aa97_Pumpfuns-antisniping-fee-coincides-with-41-less-launchblock-spending/) and [Cryptonomist, 17 Dec 2026](https://en.cryptonomist.ch/2026/12/17/pump-fun-anti-sniping-fee/)
- Snipers funded by the deployer: 87% of snipes profitable, over 15,000 SOL net in a month, over 55% fully exited within one minute and nearly 85% within five. Sample: 15,000+ tokens, 4,600+ wallets, about 1.75% of launches; Mar–Apr 2025. — [Pine Analytics](https://pineanalytics.substack.com/p/exit-liquidity-machines)
- Large "wins" are often not trades. Of $752.5M in wallet-token gains of $100K or more (3,170 positions, Oct 2025–Aug 2026), 51% came from tokens transferred in, 13% from possible coordinated trading and 10% was unclassified. Only **26% passed normal-trading checks**. Bitquery did not measure what copy traders actually earned. — [KuCoin summary of Bitquery](https://www.kucoin.com/news/flash/bitquery-study-reveals-74-of-pump-fun-gains-cannot-be-replicated-by-copy-traders)
- Outside wallets bought in the first block of 42% of new Pump.fun coins, up from 32% as Solana's blocks got faster. The share bought within about 1.3 seconds was flat at 52–53%. Data ends 7 Oct 2026. — Bitquery via [CryptoSlate](https://cryptoslate.com/solana-study-finds-rapid-pump-fun-buying-persisted-as-blocks-sped-up/) [snippet]
- Pump.fun added a 1% "Block0 Fee" on 4 Dec 2026. Non-creator spending in block 0 then fell 41% (354,942 to 209,383 SOL), but Pump.fun's co-founder said many deployers are moving bundles to block 1. — [Cryptonomist](https://en.cryptonomist.ch/2026/12/17/pump-fun-anti-sniping-fee/)
- Robinhood Chain: Bitquery tied 56 Pons launches to one group with an estimated take of ~$15.5M. Creators can exempt chosen wallets from the anti-snipe tax, and those wallets then buy the curve first. Bitquery says it verified 467 other clusters using the same approach. — [edgeX News](https://pro.edgex.exchange/en-US/news/article/robinhood-chain-rug-pull-56-launches), [Cryptopolitan](https://cryptopolitan.com/bitquery-pegs-robinhood-chain-rug-pull-crew-at-56-launches-15-5m-take) [snippet]

**Copy trading**
- One paper (6,000+ Pump.fun projects, WWW '26) reports a 14% average return on identified "smart money" trades but only about **3% per trade for the copier** after modelled frictions. Its simpler statistical models gave copiers *negative* returns. The friction details were in a part I could not read. — [arXiv 2601.08641](https://arxiv.org/html/2601.08641v2)

**Do not cite**
- "Coordinated Sniper Cohorts on Pump.fun" (arXiv 2607.02795): the author **withdrew all numerical results** in v4 on 5 Oct 2026. — [arXiv](https://arxiv.org/abs/2607.02795)

### Inferences
- The rise in "profitable" share to 73% should not be read as easier money. The metric drops everyone still holding a dead coin. CoinGecko itself says it understates losses.
- What sets the winners apart is mostly **position before the public** (creator, bundled, tax-exempt or first-block wallets), then speed. A 5-minute bot has neither.
- About 3% per copied trade is smaller than the modelled round-trip cost of many thin pools (section 4), so small cost errors decide the sign.

### Gaps
- No wallet-profit study found for BNB Chain, Base or Ethereum memecoins in 2026.
- No study found that isolates the profit of *outside* sniper bots per trade after failed-transaction costs.
- CryptoSlate pages returned 403, and I did not find the matching reports in the one page of Bitquery's index I opened.

## 2. Can a bot on 5-minute bars, minutes to hours after launch, compete?

### Takeaway
It cannot compete in the launch race, which is over in seconds. I found no credible after-cost evidence that a later-entry rule on new memecoins makes money. The honest prior is "unproven, probably negative"; the most defensible use of a slower bot is as a filter that avoids the worst launches.

### Cited Findings
- Buy-and-hold to graduation loses in expectation when conditioned only on how full the curve is: the graduation probability lies below break-even, even with fees ignored. Sample: 655,770 tokens, Sep 2025; 0.63% graduated. The authors say dynamic strategies *might* do better but did not test any. — [arXiv 2602.14860](https://arxiv.org/html/2602.14860v1)
- In the same paper, a low bot share, reaching a level in fewer trades, and the presence of historically successful traders each raise graduation odds, but mostly not above break-even. — [arXiv 2602.14860](https://arxiv.org/html/2602.14860v1)
- Closest thing to a non-latency backtest: following serial token-creation teams over ten windows (Apr 2024–Sep 2026), starting with 1 SOL.
  - With **hindsight** exits, 8 of 8 qualifying windows ended above 1 SOL (1.10–11.32), but free cash exceeded 1 SOL in only 5.
  - The author calls these "not executable profits", and 9 of 19 teams became identifiable only after their last launch. — [arXiv 2611.11436](https://arxiv.org/abs/2611.11436)
  - At 2% fee plus 5% slippage per side, results fell to 0.77–8.93 SOL, with free cash as low as 0.09. Cost and delay moved results the most among the settings listed. In one window, entry delays of up to 30 seconds barely mattered because a few big winners decided it. — [full text](https://arxiv.org/pdf/2611.11436)
  - Exit rules (hindsight thresholds): selling everything at the end of the hour gave a geometric mean of 5.65 SOL, a stop at half the entry reserve 4.18, and the base case 3.82. Holding limits of 5–60 minutes did not beat selling at the hour end. — [full text](https://arxiv.org/pdf/2611.11436)
- Survival: 79% of 8,984,141 tracked Pump.fun tokens had no trade after launch day, and 1.5% traded in their fifth week (Nov 2025–Oct 2026). — Bitquery via [crypto.news](https://crypto.news/pump-fun-memecoin-trader-fatigue-token-survival/) [snippet]
- Half of the Pons coins that reached Uniswap did so within four minutes (Sep 2026 study). — [Bitquery](https://bitquery.io/investigations/pons-launchpad-three-months-later)

### Inferences
- A 5-minute bar is hundreds of blocks on fast chains. By its first close, most deployer-funded snipers in the Pine sample had already sold (nearly 85% within five minutes). The bot therefore buys *after* them, which avoids being their exit in the first minute but gives no edge by itself.
- Slower entry does have real cost advantages: it misses launch-window taxes (section 3), and it can require observed survival, liquidity and holder data.
- Returns are driven by a few large winners, so a small sample will mislead. Report the result with the top 1–3 trades removed.
- **Break-even win rate** [own calc]: with target T, stop S and round-trip cost c, all in %, p = (S + c) / (T + S). For T=50, S=25: 33.3% at zero cost, 37.3% at c=3, 44.0% at c=8. This assumes the stop fills at its level, which is optimistic when a pool collapses inside one bar.

### Gaps
- No peer-reviewed or replicated test of momentum, pullback or volume rules on 5-minute bars for new memecoins, on any chain.
- No published return-by-entry-time curve (for example, first minute against first hour).

## 3. Current fees by chain

### Takeaway
Pool and creator fees dominate, not gas. Expect 0.25–1.25% per side on Solana, 0.25–1% plus any token tax on BNB Chain, 0.3–1.3% on Base, 0.3–1% on Ethereum and 0.3–1% on Robinhood Chain. Launch taxes reach 80–99% but, on the Clanker, Pons and Pump.fun mechanisms I could check, last from one block to two minutes. Some Meteora pools can stay expensive for up to two hours.

### Cited Findings

**Pool, creator and launch fees (per swap, each side)**

| Venue | Fee | Launch-window extra | Source and date |
|---|---|---|---|
| Pump.fun curve | 1.25% (0.95% protocol + 0.30% creator) | +1% in the creation block only | [pump.fun/docs/fees](https://www.pump.fun/docs/fees), Dec 2026 |
| PumpSwap, graduated pool, market cap <420 SOL | 1.25% | none | same |
| PumpSwap, 420–1,470 SOL | 1.20% | none | same |
| PumpSwap, rising to ≥98,240 SOL | steps down to 0.30% | none | same |
| PumpSwap, non-canonical pool | 0.30% | none | same |
| Pump.fun web/mobile app trades | extra 0.45% (since 17 Oct 2026) | none | same |
| Raydium AMM v4 | 0.25% fixed | none | [Raydium docs](https://docs.raydium.io/reference/fee-comparison), Dec 2026 |
| Raydium CPMM / CLMM | 0.25% default; up to 4% (CLMM up to 10% with dynamic fee) | none | same |
| Raydium LaunchLab curve | ~1.05% in the SOL example | none | same |
| Meteora DAMM v2 | pool-specific, 0.01% to 99% | front-end default starts at **50%** and decays to 0.25% over **120 min** | range: [Raydium docs](https://docs.raydium.io/reference/fee-comparison); schedule: [Meteora docs](https://docs.meteora.ag/meteoras-anti-sniper-suite-a.s.s./meteoras-anti-sniper-suite/fee-scheduler) [snippet, may be dated] |
| PancakeSwap v2 | 0.25% | none | [PancakeSwap docs](https://docs.pancake.xyz/trade/pancakeswap-exchange/trade) |
| PancakeSwap v3 | 0.01 / 0.05 / 0.25 / 1% | none | same |
| Four.meme curve | 1%, minimum 0.001 BNB | optional; reports say 100% in block 0, falling over the first blocks or minutes | [Four.meme docs](https://four-meme.gitbook.io/four.meme/guide/how-it-works); [Cryptopolitan](https://www.cryptopolitan.com/four-meme-tools-to-slow-bot-activity/) [snippet] |
| Four.meme "tax tokens" (since 2 Feb 2026) | pool fee **plus** a creator-set tax after graduation; the rate cannot be changed later | optional anti-snipe switch | [KuCoin](https://www.kucoin.com/news/flash/four-meme-launches-tax-token-mode-with-on-chain-transaction-tax-mechanism) (allowed rates not given) |
| Uniswap v2 | 0.30% (protocol's 0.05% is inside it) | none | [Uniswap docs](https://developers.uniswap.org/docs/protocols/protocol-fee/concepts/fees) |
| Uniswap v3 | 0.01 / 0.05 / 0.30 / 1%; protocol cut is inside it | none | same, and [RareSkills](https://rareskills.io/post/uniswap-v3-tick-spacing) |
| Uniswap v4 | LP fee **plus** a protocol fee on top, in enabled pool families: 30 bps pays +5, 100 bps pays +10 | hook-dependent | [Uniswap docs](https://developers.uniswap.org/docs/protocols/protocol-fee/concepts/fees); live since 27 Jul 2026 on seven networks including all four EVM chains here ([crypto.news](https://crypto.news/uniswap-v4-fees-leave-lp-rates-unchanged-adams-says/) [snippet]) |
| Clanker v4 (Base) | static default 1%, or dynamic 0.5% base up to 5%; Clanker takes about 20% of the LP fee on top | up to **80%**, decaying within at most 2 min; recommended 80% to 5% in 30 s | [Clanker MEV module](https://clanker.gitbook.io/documentation/references/core-contracts/v4/mev-modules/clankermevdescendingfees); defaults from [Clanker docs](https://clanker.gitbook.io/clanker-documentation/developers/api/deploy-a-token/v4.0.0-standard-deployment) [snippet] |
| Aerodrome basic pools (Base) | volatile 0.30% default, configurable to a reported 3% | none | [MetaLamp](https://metalamp.io/magazine/article/aerodrome-protocol-how-a-metadex-on-base-blends-uniswap-curve-and-convex), [wikidocs](https://wikidocs.net/323089) [snippet, secondary] |

**Clanker decay formula:** `fee = endingFee + feeRange × (timeDecay / timeToDecay)²` — [Clanker docs](https://clanker.gitbook.io/documentation/references/core-contracts/v4/mev-modules/clankermevdescendingfees)

**Aggregator fees**

| Aggregator | Fee | Source |
|---|---|---|
| Jupiter Swap V2 `/order` | **0.50%** if the token is under 24 h old, 0.10% otherwise, 0.02% SOL–stable | [Jupiter docs](https://developers.jup.ag/docs/swap/v2/fees.md) |
| KyberSwap same-chain | none, though it may keep positive slippage | [KyberSwap docs](https://docs.kyberswap.com/getting-started/fee-schedule) |
| 0x Standard plan | 0.15% on "select token pairs" | [0x pricing](https://0x.org/pricing) |
| 1inch | no explicit swap fee, per a third party; 1inch refers to its "standard fee structure" without a number | [Spark](https://www.spark.money/tools/dex-aggregator-comparison) [snippet]; [1inch help](https://help.1inch.com/en/articles/16799830-robinhood-chain-on-1inch-what-s-supported-today) |

**Network cost per successful swap**

| Chain | Typical now | Stress case |
|---|---|---|
| Solana | Successful PumpSwap transactions paid a median 5,149 lamports (~$0.0003), 90th percentile 11,000, n=1,261 before removing failures [own sample] | Jito landed tip on 28 Dec: median 0.000001 SOL, 95th percentile 0.00017 SOL (~$0.01) ([Jito tip floor](https://bundles.jito.wtf/api/v1/bundles/tip_floor)) |
| BNB Chain | gas price 0.05 gwei; median single-swap tx $0.005, p90 $0.022 (n=155) [own sample] | not found |
| Base | median $0.004, p90 $0.022 (n=35) [own sample]; $0.0022 network median on 13 Dec ([blockchainreporter](https://blockchainreporter.net/ethereum-gas-fees/)) | not found |
| Ethereum | median $0.017, p90 $0.20 (n=223) at a very quiet moment [own sample]; $0.124 median on 13 Dec ([blockchainreporter](https://blockchainreporter.net/ethereum-gas-fees/)) | daily average reached 8.32 gwei on 4 Dec against 0.97 for 2026 ([same](https://blockchainreporter.net/ethereum-gas-fees/)); about **$1.91** per 150K-gas swap [own calc] |
| Robinhood Chain | median $0.008, p90 $0.016 (n=32) [own sample]; base-fee floor 0.02 gwei ([docs](https://docs.robinhood.com/chain/priority-gas-auction)) | median router swap **$0.48** on 3 Sep 2026, up from $0.012 on 22 Aug ([Bitquery](https://bitquery.io/investigations/robinhood-chain-gas-price-25x)) |

- Median gas used per single-pool swap was 149K (Ethereum), 183K (BNB), 168K (Base) and 153K (Robinhood) [own sample]. Prices used: ETH $1,531, SOL $58.48, BNB $454 ([Coinbase spot](https://api.coinbase.com/v2/prices/ETH-USD/spot), 28 Dec 2026).
- Solana also locks a rent deposit for each new token account: 754,475 lamports (~$0.04) for a standard 165-byte account [own sample, `getMinimumBalanceForRentExemption`].

### Inferences
- Waiting at least 5 minutes sidesteps the Clanker, Pons and Pump.fun launch windows. It does **not** sidestep a 120-minute Meteora schedule or a permanent token tax, so read the live fee or simulate a sell before entry.
- On Solana, routing a coin under 24 h old through Jupiter `/order` adds about 1.0% per round trip compared with swapping directly on the pool.
- Rent is recoverable if the bot closes the token account after selling, so treat it as a cost only if it does not.
- EVM sells usually need a one-time token approval. I assumed about 46K gas: roughly $0.07 on Ethereum at 0.97 gwei and $0.59 at 8.32 gwei [own calc].

### Gaps
- The full 25-tier PumpSwap table was not transcribed; load it from the official page.
- Not found: the exact current Four.meme anti-snipe schedule and tax-rate limits, PancakeSwap Infinity memecoin fees, official Aerodrome/Slipstream fees and the 1inch rate.

## 4. Price impact, slippage, failed transactions and sandwich losses

### Takeaway
For $100 in a full-range pool, impact alone costs about 3.9% per round trip at $10K of liquidity, 2.0% at $20K, 0.8% at $50K and 0.4% at $100K. Add fees and the all-in total is roughly 1–7%. Sandwich losses average cents per swap at sane slippage settings, so slippage limits and rug risk matter more.

### Cited Findings

**Formulas**
- Constant product with fee γ: `Δy_net = y_in × (1 − γ)`, then `x_end = x·y / (y + Δy_net)`. — [Uniswap v3 whitepaper, eqs. 6.11–6.12](https://app.uniswap.org/whitepaper-v3.pdf)
- Concentrated liquidity: within a tick range, virtual reserves are `x = L/√P` and `y = L·√P`, and a swap moves price by `Δ√P = Δy / L` (or `Δ(1/√P) = Δx / L`). If the move would pass the next initialized tick, stop there, update L, and continue with the remainder. — [Uniswap v3 whitepaper, eqs. 6.5–6.6 and 6.13–6.16](https://app.uniswap.org/whitepaper-v3.pdf)

**Sandwich attacks**
- Solana, 30 Oct 2025–7 Oct 2026: about 6.85M attacks and $29.7M gross. 2,154,994 victim wallets, and 39% of the SOL taken came from rival bots. About 96% was on Pump.fun venues. The article is internally inconsistent (6.57M and $29.8M also appear). — Bitquery via [AMBCrypto](https://ambcrypto.com/pump-fun-drops-12-can-pump-recover-amid-29-7m-sandwich-bot-findings/)
- Victims per 10,000 Jupiter swaps through Pump.fun/PumpSwap, by slippage setting: — Bitquery via [CryptoSlate](https://cryptoslate.com/solana-sandwich-bots-took-29-7-million-before-costs-bitquery-estimates/) [snippet; observational]

| Exact quote | <0.5% | 0.5–1% | 1–3% | 3–10% | 10–20% | 20–50% | ≥50% |
|---|---|---|---|---|---|---|---|
| 36 | 27 | 17 | **8** | 44 | 87 | **148** | 33 |

- Peer-reviewed, Feb–Jun 2025: 521,903 sandwiches in Jito bundles, at least $7.7M lost, **median loss about $5** per victim. Attacks fell from ~15,000 to ~1,000 a day over the period. — [Gerzon et al., IMC '25](https://cnitarot.github.io/papers/imc26_solana.pdf)
- Base and other rollups, Jan–Sep 2025: sandwiching is rare and unprofitable where the mempool is private. Over 95% of flagged patterns failed economic checks, and the median net result on Base was about −$2.23. — [arXiv 2601.19570](https://arxiv.org/html/2601.19570v1)
- BNB Chain: the chain says daily attacks fell from 140K to under 1K after validators adopted filtering (July 2025). This is **self-reported**. — [BNB Chain blog](https://www.bnbchain.org/en/blog/how-the-goodwill-alliance-slashed-sandwich-attacks-by-95). A later DefiLlama piece says the share has started rising again. — [DefiLlama Research](https://defillama.com/research/spotlight/sandwich-attacks-private-routing-thorchain-does-differently) [snippet]
- Ethereum: private routing is not complete protection. 2,932 private sandwiches caused about $409K of losses in Nov–Dec 2024. — [arXiv 2512.17602](https://arxiv.org/abs/2512.17602v1) [snippet]

**Failed transactions**
- Solana, 28 Dec 2026, eight blocks [own sample]: 41.5% of transactions touching PumpSwap failed (n=1,261), as did 55.4% on the Pump.fun curve (n=1,111) and 17.8% through Jupiter (n=45). This counts everyone, including spam bots.
- Older research found bots fail 58.43% of the time on Solana (2024 data). — [ISSTA 2025 paper](https://arxiv.org/abs/2504.18055) [snippet]
- EVM, 28 Dec 2026, transactions using over 60K gas [own sample]: Ethereum 1.7% failed (n=1,092), BNB 2.9% (n=827), Base 2.1% (n=94), Robinhood 2.0% (n=50). An earlier Base sample minutes before showed 9.8% (n=132), so treat small samples as noisy.
- Robinhood Chain's failure rate was about one in five on 21 Aug 2026 and one in ten on 3 Sep. Failed transactions pay full gas. — [Bitquery](https://bitquery.io/investigations/robinhood-chain-gas-price-25x)

### Inferences

**Backtest cost model** [own calc from the whitepaper formulas]

Let L be displayed total liquidity in USD, R = L/2 the quote-side reserve, f the all-in pool fee including tax, a the aggregator fee, g gas per swap, and m the exit price divided by the entry price.

```
q       = (100 - g_buy) * (1 - a - f_buy)
tokens  = q / (1 + q / R)              # valued at entry mid price
v       = tokens * m
R_exit  = R * sqrt(m)                  # full-range pool, liquidity unchanged
cash    = v / (1 + v / R_exit) * (1 - f_sell - a) - g_sell
```

If the data records liquidity at exit, use half of that instead of `R * sqrt(m)`. That also captures liquidity being pulled.

**All-in round-trip cost of $100, in %, at an unchanged price** [own calc]

| Scenario (fee per side) | $10K | $20K | $30K | $50K | $100K |
|---|---|---|---|---|---|
| Price impact only | 3.85 | 1.96 | 1.32 | 0.79 | 0.40 |
| Solana PumpSwap, 1.25% | 6.2 | 4.4 | 3.8 | 3.3 | 2.9 |
| Solana PumpSwap 1.20% + Jupiter 0.5% (<24 h) | 7.0 | 5.2 | 4.6 | 4.1 | 3.8 |
| Solana Raydium 0.25% + Jupiter 0.1% | 4.5 | 2.7 | 2.0 | 1.5 | 1.1 |
| BNB PancakeSwap v2, 0.25% | 4.3 | 2.5 | 1.8 | 1.3 | 0.9 |
| BNB v2 + a 3% token tax (illustrative) | 9.9 | 8.2 | 7.6 | 7.1 | 6.8 |
| Base Uniswap v3, 1% | 5.7 | 3.9 | 3.3 | 2.8 | 2.4 |
| Base Clanker v4, ~1.3% (1% + 0.2% + 0.1%; stacking assumed) | 6.3 | 4.5 | 3.9 | 3.4 | 3.0 |
| Ethereum v2, 0.3%, gas at the 2026 average (0.97 gwei) | 4.9 | 3.1 | 2.4 | 1.9 | 1.5 |
| Ethereum v2, 0.3%, gas at 8.32 gwei | 8.6 | 6.9 | 6.2 | 5.7 | 5.4 |
| Robinhood v4, 0.25% + 0.05% | 4.4 | 2.6 | 1.9 | 1.4 | 1.0 |
| Robinhood 1% pool | 5.7 | 3.9 | 3.3 | 2.8 | 2.4 |
| Robinhood 1% pool, gas at the 3 Sep peak | 6.9 | 5.1 | 4.4 | 3.9 | 3.6 |

Gas inputs were rounded up to be conservative. The table excludes slippage between signal and fill, failed attempts, sandwiching and rug losses.

- **This table is the conservative reading.** It assumes the pool returns to the market price after the bot's buy, so impact is paid on both sides. If nobody else trades in between, the bot's own sell unwinds its own impact and only fees remain. Real cost lies between the two; use the conservative one.
- **Winners cost more to exit.** Sell impact grows with √m. In a $20K pool it is about 1.0% at an unchanged price, 2.2% at 5x and 3.1% at 10x [own calc].
- **Concentrated pools:** use `R = L·√P` from the pool's live `liquidity()` and `slot0`, not displayed liquidity. A pool whose liquidity is mostly the launch token on one side can show a healthy dollar figure while little quote currency sits below the price to sell into. The best check is a sell quote at the trade size.
- **Expected sandwich cost:** about $4.3 gross per attack ($29.7M / 6.85M). At 8 to 148 victims per 10,000 swaps, that is about $0.003 to $0.06 per swap. A $100 order is probably an unattractive target, so a 1–3% limit is the better default *if* fills still succeed.
- **Suggested extra allowances (judgement, not sourced):** 0.5% per side for signal-to-fill drift in the base case, and 2% and 5% per side as stress cases. The 5% matches the stress used in arXiv 2611.11436. Replace these with the bot's own quoted-versus-filled data once available.
- **Failures:** the cost of a failed swap is mostly the missed or late exit, not the fee. Simulate a retry at the next price, especially for stops.

### Gaps
- No measured distribution of realized slippage for ~$100 trades in $10K–$100K pools in 2026.
- No failure rate for ordinary, non-spam retail swaps on Solana.
- No 2026 sandwich-loss figures for BNB Chain memecoins, and none found for Robinhood Chain after its December ordering change.

## 5. Robinhood Chain: costs, DEXs and aggregators

### Takeaway
It is a cheap Arbitrum-based chain where Uniswap dominates and 1inch and KyberSwap both route. It is also the least settled of the five: gas rose about 25-fold within two weeks in 2026, transaction ordering changed on 17 December, and launchpad activity has collapsed since September.

### Cited Findings
- Chain ID 4663; Arbitrum-based; ETH for gas; blocks every 100 ms. — [1inch help](https://help.1inch.com/en/articles/16799830-robinhood-chain-on-1inch-what-s-supported-today), [Robinhood docs](https://docs.robinhood.com/chain/), [PGA docs](https://docs.robinhood.com/chain/priority-gas-auction)
- **Ordering changed on 17 Dec 2026** from first-come-first-served to highest tip first, within each 100 ms block. The mempool is private. Failed transactions still pay the tip, and one not included in 12 seconds is dropped with an error. — [PGA docs](https://docs.robinhood.com/chain/priority-gas-auction)
- Two other official pages still describe first-come-first-served ordering, which appears out of date. — [overview](https://docs.robinhood.com/chain/), [differences from Ethereum](https://docs.robinhood.com/chain/differences-from-ethereum)
- Set `maxPriorityFeePerGas` to 0 unless priority is wanted; a default tip is charged. The base fee never goes below 0.02 gwei and can rise up to 33.5% per second. — [gas docs](https://docs.robinhood.com/chain/gas-and-fees), [PGA docs](https://docs.robinhood.com/chain/priority-gas-auction)
- Congestion: gas price went from 0.020 to 0.511 gwei between 22 Aug and 3 Sep 2026. More than 15,000 swaps on 3 Sep paid more in gas than they were worth. — [Bitquery](https://bitquery.io/investigations/robinhood-chain-gas-price-25x)
- The launch-period gas subsidy covered Robinhood Wallet only and was due to end around 29 Sep–1 Oct 2026. — [crypto.news](https://crypto.news/robinhood-chain-flipped-solana-revenue-gas-subsidy-expires/)
- **DEXs:** Uniswap v2, v3 and v4 were reported live from the July 2026 launch ([KuCoin](https://www.kucoin.com/blog/robinhood-chain-uniswap-v4-pools-trade-launch) and other launch coverage [snippet; exact article not opened]). The official ecosystem list also names Rialto, a proprietary-market-maker venue and aggregator. — [Robinhood docs](https://docs.robinhood.com/chain/)
- **Aggregators:** KyberSwap supports it ([API docs](https://docs.kyberswap.com/developer-guide/aggregator-api/aggregator-api-specification/evm-swaps) [snippet]), and so does 1inch. 1inch warns that many tokens have "very little liquidity" and that some Uniswap v4 hook pools are **not routed**. — [1inch help](https://help.1inch.com/en/articles/16799830-robinhood-chain-on-1inch-what-s-supported-today). 0x support was not confirmed on its [pricing page](https://0x.org/pricing).
- Robinhood Wallet's own swap fee is 0.80% on same-chain swaps. — [Robinhood support](https://robinhood.com/support/articles/send-receive-and-swap-crypto) [snippet]

**Launchpads**
- pools.trade (Uniswap Labs, 5 Aug 2026): v4 pool with a 0.25% LP fee, no separate launchpad fee, and liquidity the creator cannot remove. — [Uniswap blog](https://blog.uniswap.org/pools-trade-a-new-way-to-launch-on-robinhood-chain)
- Pons: about 1% per trade, plus an optional creator tax. — [Decrypt](https://decrypt.co/resources/what-is-pons-the-robinhood-chain-meme-coin-launchpad-explained) and others [snippet]
- Pons anti-snipe tax on buys: 99% in the launch second, 6.18% in the next, 0.19% in the third, then only the 1% fee. Up to 32 named wallets can be exempted on curve launches. — [Smithii](https://smithii.io/en/pons-anti-snipe-tax/) [**vendor** of a Pons bundling tool]. News coverage describes about five seconds instead, and older tokens keep 5- or 15-second windows.
- Activity has shrunk: Pons curve volume fell from $23.0M a day (32 days to 3 Sep) to $2.5M a day in November, and launches from 24,964 on 3 Sep to about 596 a day in late November. — [Bitquery](https://bitquery.io/investigations/pons-launchpad-three-months-later)
- Memecoins were 79.2% of the chain's DEX volume on 27 July 2026. — [CoinGecko](https://www.coingecko.com/learn/robinhood-chain-built-for-rwa-loved-for-memes)

### Inferences
- Model gas here as a variable, not a constant: about $0.01 per swap normally, with a $0.50 stress case.
- Results recorded before 17 December may not carry over, because untipped orders now queue behind tipped ones. For a 5-minute bot, a delay of up to seconds should matter little on entry but could matter on a stop-loss exit.
- Check that a quote exists for the specific pool before counting a coin as tradable, given the unrouted v4 hook pools.

### Gaps
- No December 2026 network-wide average fee found; my sample is only 32 swaps.
- Sources conflict on what the ~$4.5M of daily fees on 2–3 September was. Bitquery measures it as gas paid by users; crypto.news attributes it to application fees. I rate Bitquery higher because it is direct on-chain measurement.
- Pons' graduated-pool fee is described inconsistently (0%, 0.25% and 1%), and its official docs were not reached.
