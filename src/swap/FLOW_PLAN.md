# Flow data: how it will be judged. Written 2026-12-25, before any data.

Goal: does anything outside the price chart move before a pump?

**Data:** `pnpm flow` -> `data/flow.db`. A coin counts only from its `coins.addedAt`.
Coins from the trending list were chosen for current activity, so the first 24 h after
`addedAt` are reported separately. SOL is a reference, not a candidate.

**Split, fixed now:** discovery = 2026-12-25 to 2027-01-04. Holdout = 2027-01-05 to 2027-01-14.
The holdout is looked at once.

**Pump (used to label, never as an input):** +50% within 24 h without first falling 15%.
Every minute is scored as it would have looked live, then a 4 h cooldown per coin.

**Features and thresholds to try, nothing else:**
- buyers/sellers: numBuys / numSells > 1.5, > 2
- numNetBuyers in the top 10% and 5% of that coin's last 24 h
- buyOrganicVolume / sellOrganicVolume > 1.5
- holderChange > 0.5%, > 2%
- liquidityChange > 5%, > 15%
- volumeChange > 100%, > 300%
- at most two of the above together

**Pass, on the holdout:** at least 30 signals from 15 coins; mean result (+30 / -15 / 24 h,
cost from `quotes` where available, otherwise 4%) above 0 without the best 3; better than
random minutes of the same coins and days; 95% lower bound above 0, resampled by coin and day.

**Known limits:** one snapshot a minute misses wicks; survivors and trending coins are
over-represented; 5-minute figures overlap, so neighbouring rows are not independent.

**Also to score (added 2026-12-25, before any flow data was looked at):** the current price rule.
RSI14 on 5-minute closes crosses back above 30 while price is at least 1% above 60 minutes earlier;
exit +30 / -15 / 24 h. Compare with random entries under the same 1 h condition. Same split and pass
marks. On older 5-minute candles it averaged +1.4% at 2% cost and -0.6% at 4% (123 trades, 53 coins,
29 days); without the coin SI, +0.2% and -1.8%.
**Live paper run (`pnpm paper`):** the same rule on the recorder's prices, with real $100 quotes.
RSI needs 100 continuous bars. Target and stop are price moves; the recorded result includes costs.
No verdict before 100 closed rule trades, resampled by coin and day.


**Warm-up added 2026-12-25, before the first trade:** bars the recorder does not have come from
GeckoTerminal 5-minute candles, scaled by the median price ratio over at least 6 shared bars; not
used when that ratio is off by more than 3% or spreads more than 1%. The last 13 bars are always
the recorder's, so the 1 h change and the RSI cross never use a candle. Entries are only on live
bars. Coins can now signal soon after they are added: each trade keeps `warmBars`, and the first
24 h after `addedAt` are still reported separately.

**Age filter added 2026-12-25 (the user's rule), before the first trade:** a coin is bought, or used
as a random comparison, only when its first pool is at least 3 days old; unknown age does not pass.

**All chains and a second rule, added 2026-12-25 at the user's request.** Three paper trades had
been opened, none closed.

- *Coins:* the 5-minute trending list was added to the 6-hour one, on Solana, BNB Chain, Base,
  Ethereum and Robinhood Chain. Coins up 1,000% or more in 24 h are left out of the lists. Coins
  CoinGecko lists outside its Meme category are not traded, unless a memecoin launchpad made them
  or the user picked them.
- *This study's sample does not change:* only Solana coins with source `picked`, `signals` or
  `trending` count. Source `trending5m` and every id with a chain prefix (`bsc:0x...`) are left out.
  The same day a bug that dropped about half of the 6-hour list was fixed, so more Solana coins
  carry the source `trending` from then on.
- *Drop rule (group DROP):* buy when the 5-minute close is at least 16% below the close 48 bars
  earlier, liquidity is at least $100k, 24 h volume at least $50k, age at least 3 days and the
  real round trip costs at most 3%. Exit +20 / -20 / 24 h. It has no 1 h filter; the user agreed.
- *It failed its own final test* (one-bar delay, after costs): +2.89% a trade on today's list
  (276 trades), +1.62% on older coins but -0.41% without the best 3 coins, which is the failure,
  and +0.77% on 149 fresh coins with an assumed cost. On EVM coins it averaged -0.04% against
  +1.04% for random entries (505 trades, 69 coins). It runs because the user wants it measured.
- *Verdict:* Solana first, on 100 closed DROP trades, resampled by day, against DROP_RANDOM. Every
  other chain needs its own 100. All chains together is only a description, and the best-looking
  chain is never picked afterwards.
- *Controls:* two random coins of the same chain on the same bar, under the same checks.
- *Example portfolio (`book`):* ten slots, at most 3 new trades a bar, chosen at random.
- *Prices:* a single broken price between two good ones is removed, as in the backtest.

