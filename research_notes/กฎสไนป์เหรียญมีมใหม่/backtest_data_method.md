# Backtest data and method for a new-memecoin sniper (free sources, 5-minute bars, 5 chains)

Checked 28 Dec 2026. "Test request" marks something seen in a single live call that day to the documented public endpoint shown; it is not a guarantee of coverage.

## 1. Which free sources list every pool created in a past period, dead ones included, with 5-minute bars?

### Takeaway
No single free service does it all. The workable free chain is: creation events (complete, dead pools included) for the pool list, then GeckoTerminal for 5-minute bars. GeckoTerminal's free history ends 180 days back and rolls forward daily, so Robinhood Chain's first weeks (about 1-2 July 2026) are at the edge now. Dune's free tier is now view-only.

### Cited Findings

**Recommended path per chain**

| Chain | Complete pool list | 5-minute bars | Key? |
|---|---|---|---|
| Solana (Pump.fun to PumpSwap) | Hugging Face v2 dataset `create` + `graduate` (Aug-Oct 2026), or SQD Portal | GeckoTerminal, or built from the dataset's swaps | No |
| Robinhood (4663) | Public RPC `eth_getLogs` | GeckoTerminal | No |
| Base, BNB, Ethereum | SQD Portal; Etherscan API free tier for Ethereum only | GeckoTerminal | SQD public: no. Etherscan: yes |

**GeckoTerminal / CoinGecko on-chain API: the source for bars, not for the list**
- Minute bars come in 1, 5 and 15; up to 1,000 per call; page back with `before_timestamp`. Intervals with no swaps are skipped by default; `include_empty_intervals=true` fills them with the previous close and zero volume — [CoinGecko OHLCV docs](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)
- Older data is refused without a key: "You can only access data from the past 180 days with Public API" (HTTP 401, test request) — [GeckoTerminal endpoint](https://api.geckoterminal.com/api/v2/networks/base/pools/0xd0b53d9277642d899df5c87a3966a349a798f224/ohlcv/minute?aggregate=5&limit=5&before_timestamp=1780000000)
- Test request, Solana: a PumpSwap pool created 1 Jul 2026 00:01:04 UTC returned 5-minute bars from the 00:00 bar on — [endpoint](https://api.geckoterminal.com/api/v2/networks/solana/pools/2pcBimRfLVUkLgb394XMMfrcB82BU7UtLuPhS8WBw6VZ/ohlcv/minute?aggregate=5&limit=1000&before_timestamp=1782865200)
- Test request, Robinhood: a pool created 2 Jul 2026 14:43 UTC returned 5-minute bars from 14:40 — [endpoint](https://api.geckoterminal.com/api/v2/networks/robinhood/pools/0x14a08e6949fb14a1b555932784238327b1e5c7e7/ohlcv/minute?aggregate=5&limit=1000&before_timestamp=1783010000)
- `new_pools` covers only the last 48 hours, 20 per page, 10 pages without a paid plan — [New pools docs](https://docs.coingecko.com/reference/latest-pools-network.md). It works for `robinhood`: a test page of 20 pools spanned about 40 minutes and included V2, V3, V4 and `pons-v3` pools — [endpoint](https://api.geckoterminal.com/api/v2/networks/robinhood/new_pools?page=1)
- Demo plan (free, account and key needed): 10,000 credits a month, 100 calls a minute, 6 months of minute bars, attribution required; the commercial licence is listed from the Basic plan up — [CoinGecko pricing](https://www.coingecko.com/en/api/pricing)
- Keyless is limited per IP with no published number; failed calls count too — [Rate limits](https://docs.coingecko.com/docs/errors-and-rate-limits.md). One of the first test calls got a 429.

**SQD Portal: creation events for four of the five chains, no key**
- `solana-mainnet`, `base-mainnet`, `binance-mainnet` and `ethereum-mainnet` all report `start_block: 0` (test request) — [example metadata](https://portal.sqd.dev/datasets/solana-mainnet/metadata). None of the 106 listed datasets has Robinhood in its name — [dataset list](https://portal.sqd.dev/datasets)
- Public plan: free, about 0.1 MB/s and about 50 MB a month, for development and evaluation, not commercial use — [SQD pricing](https://docs.sqd.dev/en/portal/pricing.md)
- Test requests worked for V2 `PairCreated` + V3 `PoolCreated` on Base (2,000 blocks from block 30,000,000, 46 KB) and for PumpSwap `create_pool` on Solana (it returned the 1 July pool above). One of three calls failed with HTTP 529 (overloaded) and worked on retry — [Portal docs](https://docs.sqd.dev/en/portal/overview.md)

**Public RPCs**
- Robinhood Chain: id 4663, RPC `https://rpc.mainnet.chain.robinhood.com`, "rate-limited and not recommended for production"; the docs send historical reads to archive providers — [Robinhood Chain docs](https://docs.robinhood.com/chain/connecting/)
- Test request: that RPC still served `eth_getLogs` for October blocks. Without an address filter one call may span 30,000 blocks at most. 10,000 blocks from 100,000,000 (28 Oct 2026) held 56 V2/V3/V4 creation events. Past **state** was refused ("historical state ... is not available"), and calls close together got 429 — [endpoint](https://rpc.mainnet.chain.robinhood.com)
- Old logs were refused elsewhere: PublicNode (Ethereum, BNB) wants a personal token for archive requests; `bsc-dataseed.bnbchain.org` answered "limit exceeded"; `mainnet.base.org` answered "request limit reached" (one test request each) — [PublicNode](https://www.allnodes.com/publicnode)
- Etherscan API: free tier covers Ethereum, but BNB, Base and Robinhood need a paid plan — [supported chains](https://docs.etherscan.io/supported-chains.md). Free limits: 3 calls a second, 100,000 a day — [rate limits](https://docs.etherscan.io/resources/rate-limits.md)
- Robinhood's Blockscout API answered a scripted request with a Cloudflare challenge page, so it is not usable from a script as tested — [Blockscout](https://robinhoodchain.blockscout.com)

**Other services**

| Source | Free terms | Verdict |
|---|---|---|
| Dune | Free is view-only after a trial, no exports ([billing](https://dune.com/docs/api-reference/overview/billing)), no API ([limits](https://dune.com/docs/api-reference/overview/rate-limits)); 7-day trial of paid features ([pricing](https://dune.com/pricing)) | Not free for this now; older advice is out of date. It does index Robinhood ([docs](https://docs.dune.com/data-catalog/evm/robinhood/overview)) |
| DexPaprika | Keyless 10K credits per IP, 15/min, first search page only. Free key: 7 days of bars, 10m and longer. 5m needs Pro, $99/month ([pricing](https://dexpaprika.com/pricing)) | No free 5m bars. Search by creation date works keyless and includes Robinhood and pools with zero trades today ([test](https://api.dexpaprika.com/networks/solana/pools/search?limit=3&order_by=created_at&sort=asc&created_after=1782864000&created_before=1782950400&txns_24h_max=0)): useful as a cross-check of the list |
| Bitquery | Free Robinhood sample is 50 blocks, about 5 seconds; full data is sold ([docs](https://docs.bitquery.io/docs/cloud/robinhood/)) | Not enough |
| Codex | Free key: 10,000 requests a month; bars from 1 second ([Codex](https://docs.codex.io/migrations/birdeye)) | Seen only in search results; history depth and Robinhood support not confirmed |
| Birdeye | Free key: 30K compute units a month, 1 request/s, per a competitor's page ([MadeOnSol](https://madeonsol.com/compare-data-apis)); V3 pair bars listed for sol, eth, bsc, base ([Birdeye](https://docs.birdeye.so/docs/data-accessibility-by-packages)) | Too small; Robinhood not listed there |
| Moralis | Sources conflict: no paid tier and 300 requests/min ([MadeOnSol](https://madeonsol.com/compare-data-apis)) against $49/$199 plans ([2025 article](https://coinpaprika.com/education/best-base-token-price-apis-in-2025-dexpaprika-coingecko-moralis-and-more)) | Not verified |

### Inferences
- **Robinhood cost:** the chain makes about 0.8 million blocks a day (block 100,000,000 on 28 Oct, about 148.3 million on 28 Dec), so one day is about 27 log calls at 30,000 blocks each, and the full history about 5,000 calls. That is slow but feasible. The one window sampled scales to roughly 4,400 creations a day; treat that as an order of magnitude only.
- **Base cost:** 46 KB per 2,000 blocks is about 1 MB a day, so a month of V2 + V3 creations uses a large part of SQD's 50 MB. Take a few randomly chosen days a month, not whole months.
- **Bars are the bottleneck.** With 10,000 credits a month and one call per pool (1,000 bars = 3.5 days), a random sample of a few thousand pools a month is realistic; every pool is not. Draw the sample at random from the creation list **before** looking at any price.
- Creation events are complete only for the contracts queried. V2/V3/V4 topics miss launchpads and forks with their own events (such as `pons-v3`), so each launchpad has to be added and the total compared with GeckoTerminal's 48-hour list. V4 `Initialize` also fires for pools that never get liquidity; keep them in the count and mark them "never tradable".
- The project's present sample, built from DEX Screener word searches (`/Users/Kakachi/solpulse/scripts/backtest/find.mjs`), is not a complete list. Its own report says no trade lost everything and "the data says nothing about rugs" (`RESULT_DE.md`). It must not be reused to test a sniper.

### Gaps
- Not tested: whether GeckoTerminal has bars for every rugged pool. Measure it: ask for a random 200 from the creation list and report the share missing. A missing pool is not a random gap; book it as a loss or show the result both ways.
- Public RPC log access for Base, BNB and Ethereum was tried on one or two hosts per chain only.
- The GeckoTerminal, SQD and DexPaprika terms of service were not read in full.
- DEX Screener was not queried, as instructed.
- Flipside was not checked.

## 2. Which public datasets already exist?

### Takeaway
The best free one is `Slinky21/Pumpfun_v2_dataset` on Hugging Face: raw Pump.fun creations, curve trades, graduations and PumpSwap swaps, roughly 10 Aug to 8 Oct 2026, failed coins included. Nothing comparable was found for BNB, Base, Ethereum or Robinhood.

### Cited Findings

| Dataset | Period and size | Includes failures? | Licence / access |
|---|---|---|---|
| [Slinky21/Pumpfun_v2_dataset](https://huggingface.co/datasets/Slinky21/Pumpfun_v2_dataset) | Card: Aug-Oct 2026, 1.3M+ creations, about 3% graduated. Files are dated 10 Aug to 8 Oct. About 363 GB in all: `swap` 277 GB, `trade` 36 GB, `create` 0.6 GB, `graduate` under 0.05 GB | Yes: every creation captured, graduated or not | CC BY 4.0, open |
| [Slinky21/Pumpfun_Memecoin_Corpus](https://huggingface.co/datasets/Slinky21/Pumpfun_Memecoin_Corpus) | 5 Jun-14 Jul 2026; 798,430 launches, 33.6M trades, 5,689 graduated (0.71%); snapshots after graduation with price and liquidity | Yes | Tag says MIT, card text says CC BY 4.0; open, 9.3 GB |
| [pumpdatafun/pump-fun-trades-sample](https://huggingface.co/datasets/pumpdatafun/pump-fun-trades-sample) | One day, 15 Oct 2026; 42.2M rows, **failed transactions kept**, exact reserves and fees | Yes | CC BY 4.0, open. Full history is sold: $5 a day, $100 for 30 days |
| [Tr4m0ryp/trenches-pumpfun-forward-2026-08](https://huggingface.co/datasets/Tr4m0ryp/trenches-pumpfun-forward-2026-08) | Aug 2026, 84,584 Pump.fun mints with final chain state | Feed is weighted to launches near completion; 69-hour gap | "other" |
| [MemeTrans](https://arxiv.org/html/2602.13480) ([files](https://github.com/git-disl/MELT)) | 1 Dec 2024-1 Mar 2025; 41,470 launches, 218.5M transactions | **Migrated coins only** | Paper CC BY-NC-SA 4.0; data licence not stated |
| [MemeChain](https://arxiv.org/html/2601.22185v1) ([Zenodo](https://zenodo.org/records/18246856)) | Oct 2024, followed to Jan 2025; 34,988 coins on Ethereum, BNB, Solana, Base | Found through aggregator listings, not creation events; no OHLCV | CC BY 4.0 |
| [Ashxr/solana-memecoin-lifecycle-v0](https://huggingface.co/datasets/Ashxr/solana-memecoin-lifecycle-v0) | Nov 2025; 1,764 coins in 5 launch windows, 48 h of trades each | Yes | Unknown |
| [loopholetape/pumpfun-launches](https://huggingface.co/datasets/loopholetape/pumpfun-launches) | 1-10M rows, updated 28 Dec 2026 | Not checked | CC BY 4.0, but needs a login to open |

- Traps in the Corpus: 1 day missing (3 Jul), 3.4% of trades with inconsistent SOL amounts, 7.0% with no price, and a non-trader address in 19.9% of trades — [KNOWN_ISSUES.md](https://huggingface.co/datasets/Slinky21/Pumpfun_Memecoin_Corpus/blob/main/KNOWN_ISSUES.md)
- Trap in v2: `is_buy` is true for buys and NULL, not false, for sells — [card](https://huggingface.co/datasets/Slinky21/Pumpfun_v2_dataset)
- Baseline from MemeTrans: buying migrated coins at random lost over 60% of capital in its simulation; its best model cut the loss to about 26.6%, still a loss — [MemeTrans](https://arxiv.org/html/2602.13480)

### Inferences
- **Cheapest good first test:** download only `create` and `graduate` from v2 (under 1 GB). `graduate` is close to a full list of PumpSwap pools born from Pump.fun, dead ones included. Draw a random sample and fetch 5-minute bars from GeckoTerminal; Aug-Oct is inside the 180-day window until February 2027. No need for the 277 GB of swaps.
- Use `swap` for a few days only, to check GeckoTerminal's bars and to measure what a real order would have been filled at.
- The two Slinky21 sets disagree on the graduation rate (about 3% against 0.71%). Periods differ, but the gap is big enough to recount from the chain before relying on either.

### Gaps
- No files were downloaded, so the row counts and dates are the authors' claims, except file names and sizes.
- No public dataset found for new pools on BNB, Base, Ethereum or Robinhood in 2026. Kaggle was not searched directly.

## 3. Which free APIs give safety data, and is any of it available as of a past time?

### Takeaway
RugCheck, GoPlus and Honeypot.is answer for now only, as far as could be seen. A backtest that uses today's answer for a coin bought in August is look-ahead. Past values must be rebuilt from chain events, or recorded forward from today.

### Cited Findings
- RugCheck, no key, Solana: returns mint and freeze authority, top 20 holders, LP lockers, insider networks, `rugged` and a risk score — [example report](https://api.rugcheck.xyz/v1/tokens/GAefbsZef5zGjacXf65ioie8gzHEnS9xzSWNZsxFpump/report). In the test, a coin born on 30 June was described with its present liquidity ($2,042) and present holders.
- GoPlus, no key: its chain list includes Ethereum, BNB, Base, Solana **and Robinhood (4663)** — [supported chains](https://api.gopluslabs.io/api/v1/supported_chains)
- Honeypot.is, no key: simulates a buy and a sell on Ethereum and returns taxes; chain 4663 is answered "Invalid chain" — [endpoint](https://api.honeypot.is/v2/IsHoneypot?address=0x6982508145454Ce325dDbE47a25d4ec3d2311933&chainID=4663)
- Robinhood's public RPC refused past state (section 1), so an old honeypot simulation there needs an archive node — [Robinhood Chain docs](https://docs.robinhood.com/chain/connecting/)

**What can be rebuilt as of the entry time**

| Field | From past events? | How |
|---|---|---|
| Creator, creation time, first liquidity | Yes | Creation event |
| Curve reserves, early buyers, same-slot buys (bundles) | Yes, Solana | v2 `create`/`trade` have reserves, slot, tx index and wallet ([card](https://huggingface.co/datasets/Slinky21/Pumpfun_v2_dataset)) |
| Holder concentration | Yes, with work | Sum all transfers up to the entry time |
| LP burned or locked | Yes, with work | LP token transfers to a burn or locker address before entry |
| Mint/freeze authority, ownership given up | Yes, with work | Authority-change instructions, `OwnershipTransferred` events |
| Honeypot, sell tax | Only with an archive node | Proxy: had several unrelated wallets already sold before entry? |
| Vendor score, "insider" labels | No | Record forward only |

### Inferences
- Features fall in two classes. **Rebuildable** ones may be backtested. **Snapshot-only** ones (vendor scores, labels, social counts) may only be tested on data recorded forward.
- `rugged`, outcome labels and "dead" flags are results, never inputs.
- Start a forward recorder now: for every new pool, store the raw answers at first sight, +5, +15 and +60 minutes with the time received. Store the pools the rule rejected as well, and store failed calls as "unknown", not as "safe".
- A practical proxy available on all five chains from swaps alone: number of distinct sellers before entry. It is known at that time and needs no vendor.

### Gaps
- GoPlus's documentation page came back empty, so its rate limit and field list are not confirmed; no Robinhood token was looked up successfully.
- RugCheck's and Honeypot.is's rate limits and terms were not checked. No statement was found that any of them offers past values; that is absence of evidence.

## 4. Which statistical method suits this, and how is a drained pool booked?

### Takeaway
Freeze the rule, test it once on later launch days, treat the launch day as the unit of evidence, and require the result to survive without its best coins. With about 90% losers, 100 trades prove nothing; plan for thousands.

### Cited Findings
- The Deflated Sharpe Ratio corrects for the number of variants tried and for non-normal returns — [Bailey & Lopez de Prado](https://papers.ssrn.com/abstract=2460551)
- Simple hold-out tends to be unreliable for investment backtests when many variants are tried; the authors propose CSCV to estimate the probability of overfitting — [Bailey et al.](https://papers.ssrn.com/abstract=2326253)
- Purging drops training cases whose outcome window overlaps the test period; an embargo adds a further gap after it — [Purged cross-validation](https://en.wikipedia.org/wiki/Purged_cross-validation)
- With infinite variance the ordinary bootstrap of the mean is invalid — [Athreya 1987](https://projecteuclid.org/euclid.aos/1176350371). Subsampling still works without knowing the tail — [Romano & Wolf](https://uzh.ch/cmsssl/econ/dam/jcr:ffffffff-935a-b0d6-ffff-ffffa6145f2d/metrika.pdf)
- Leaving dead coins out inflated equal-weighted crypto returns by 62.19% a year, against 0.93% value-weighted (3,904 coins, 2014-2021) — [Ammann et al.](https://diffform.netlify.app/publication/2022_liebi_survivorship). A sniper that puts the same stake in each coin is the equal-weighted case.
- A 2026 Pump.fun study used time splits with a 600-second embargo and bootstraps by group and token. Following early-buyer groups lost money out of sample in all 32 settings, about -4% to -7% a trade under the lower cost model, and random entry lost too — [Gafarov 2026](https://arxiv.org/html/2610.39458)

### Inferences

**Own simulation (made-up distribution, not market data).** 60% of trades lose 50%, 30% lose 97%, 10% win with a power-law tail capped at 100x, 3 points of cost. The ranges cover tail exponents 1.2 to 2.0.

| True mean per trade | Trades for 80% power | Chance that 100 trades show a loss though the rule is good | Chance that 500 trades stay positive without the best 3 |
|---|---|---|---|
| +10% | about 9,000-19,000 | 44-50% | 8-26% |
| +30% | about 1,500-2,800 | 25-39% | 33-73% |

- These counts assume independent trades. Coins launched on the same day move together, so the real need is higher.
- "Positive without the best 3 coins" is a strict test: a truly good fat-tailed rule often fails it at 500 trades. Keep it as protection against luck, but read a failure on a small sample as "not proven", not "disproved".

**Plan**
1. Unit: one coin, one first entry, timed from pool creation (event time). Group by UTC launch day.
2. Split by launch day: oldest 60% to explore, next 20% to choose, last 20% sealed. Leave a gap at least as long as the longest holding time. Open the sealed part once.
3. Write down every variant tried, including dropped ones, and use that count in the correction.
4. Primary figure: mean net return per equal stake, with a 95% interval resampled by launch day. Check with resampling by coin and by creator, and with subsampling.
5. Always show beside it: median, share of total losses, result without the best 1, 3 and 10 coins, winners capped at 5x and 10x, and the result per chain.
6. Compare with random entries in the same pools at the same age, under the same exit rule and costs.
7. Require the sign to hold in at least two separate periods, then paper-trade forward.

**Booking a drained pool**
- Value every exit from the pool's reserves, for the actual position size, never from the last price.
- Liquidity removed, honeypot or no executable sell: **-100% plus buy costs**. Do not drop the trade and do not mark it "open".
- No swaps after entry but reserves still there: book what the reserves would pay, after impact and fees.
- No data at all: count it as -100% in the main result, and show the result without it as a second figure.
- If no total loss was seen in N trades, the true rate can still be up to about 3/N (95%, rule of three).

### Gaps
- No published tail exponent for sniper returns was found, so the simulation's shape is an assumption. Re-run it with the first real sample.
- The Deflated Sharpe and overfitting papers were read as abstracts and summaries, not in full. The Sharpe ratio itself is a weak yardstick when variance may be infinite, so treat it as secondary.

## 5. What errors are documented in memecoin backtests?

### Takeaway
The worst error is the exit that could not have happened. In one 2026 study, the same signals went from +8.2% to -4.9% a trade once exits were priced from reserves with the trader's own position included.

### Cited Findings
- **Exits with no buyer, own position ignored.** Requiring a later observed quote left 88% of training exits unresolved and showed +8.2% mean on 43 closed trades. Pricing from reserves gave +4.5% on 40 trades (60% unresolved). Adding the trader's own position resolved all but 3%: 327 closed trades, mean **-4.9%**, capital down to 0.504 of the start — [Gafarov 2026](https://arxiv.org/html/2610.39458)
- **Label leak.** The same paper shows apparent profits from a label leak, and warns to check that the signal comes before the event it predicts. Its return fell about one point per extra second of latency — [Gafarov 2026](https://arxiv.org/html/2610.39458)
- **Artificial volume and price.** About 83% of high-return meme coins (over 100%) showed signs of artificial growth, by wash trading or by small buys that lift the price of a thin pool — [Mongardini et al.](https://arxiv.org/abs/2507.01963v2)
- **Failed transactions.** On 15 Oct 2026, 20.4M of 42.2M Pump.fun and PumpSwap trade attempts failed on chain (48%) — [pumpdata.fun sample](https://huggingface.co/datasets/pumpdatafun/pump-fun-trades-sample)
- **Same-bar order.** Freqtrade evaluates the stop before the profit target within one candle, but fills orders at the requested price with no slippage, and stops exactly at the stop price even if the low was lower — [Freqtrade docs](https://www.freqtrade.io/en/stable/backtesting/)
- **Stale price.** Empty intervals can be filled with the previous close at zero volume, so a dead pool looks flat instead of dead — [CoinGecko OHLCV docs](https://docs.coingecko.com/reference/pool-ohlcv-contract-address)
- **Sample made of survivors.** MemeTrans covers migrated coins only, and its detection test also drops 47.8% of them (sale under one minute, or under 100 holders) — [MemeTrans](https://arxiv.org/html/2602.13480)

### Inferences

| Error | Rule for this backtest |
|---|---|
| Wick that cannot be filled | Decide on a closed 5-minute bar, buy no earlier than the next bar's open, plus impact. A profit target counts only if the bar **closes** beyond it, or swaps show enough volume there |
| Stop filled at the stop price | Fill at the worse of the stop and the next executable price from reserves. In a rug that is about zero |
| Stop and target in one bar | Stop first. Report how many trades this decides; if over 5%, use 1-minute bars or swaps for those trades |
| First bar | It holds the snipers' own jump and starts before the pool existed. Never buy at its open or low |
| Wash volume | Count distinct wallets and distinct sellers instead of volume |
| Stale price | Mark the bar "no trade"; no entry or exit on it |
| Wrong pool | Use the pool that existed at entry, not today's most liquid pool |
| Costs | Pool fee, launchpad fee, priority fee or tip, price impact both ways, and failed transactions |

- A 5-minute bar cannot test a first-seconds snipe. It can test buying from about 5-10 minutes after the pool opens. That fits the project's 5-minute rule, but the strategy is then "early entry after a check", not a block-zero snipe.

### Suggested order of work
1. **Now:** start the forward recorder (section 3), and save Robinhood 5-minute bars from July first, since they drop out of the free 180 days one day at a time.
2. Build the pool list: v2 `create`/`graduate` for Solana, RPC logs for Robinhood, SQD for a random set of days on Base, BNB and Ethereum.
3. Fetch bars for a random 200 pools; report missing bars, share drained and median life. Stop here if over about 10% are missing without a reason.
4. Write the frozen plan (rules, costs, booking, pass marks), then sample thousands of pools and score once.
5. A pass earns a paper run on newly launched pools, nothing more.

### Gaps
- The 88-hour study is one window on Pump.fun's curve, not on DEX pools after graduation, and is a preprint; its numbers may not carry over to the other chains.
- No comparable study of backtest errors on Robinhood Chain, Base or BNB was found.
- The 5% and 10% limits above are working choices, not published standards.
