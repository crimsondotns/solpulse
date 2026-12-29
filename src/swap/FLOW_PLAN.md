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

**Combined rule, added 2026-12-25 at the user's request. On paper it replaces both rules above.**
The RSI and drop rules were stopped that evening after one closed trade (drop rule, -23.1%). Their
file was set aside as `data/paper5m-old-rules.db`. Both can still be scored later from `flow.db`.

- *Where it comes from:* EA-Sports' Flush Low entry and Kikuii's check that a coin is still alive,
  the best pair of the two repositories on bars of 26 Sep to 25 Dec 2026. The code is `rule.ts`.
- *Buy* on a finished 5-minute bar when all of this holds. Only bars with trades count.
  - The highest high of the 6 bars before is at least 1.15 times this bar's low (a fall of 13%).
  - The bar closed at least 30% of its own range above its low, and RSI 7 is under 25.
  - The price is at least half of what it was 3 days ago, and at most 25% of the 5-minute slots of
    those 3 days had no trades.
  - The coin is at least 3 days old and its pool traded $50k in 24 h. On top of the test, as
    before: liquidity of at least $100k and a real round trip of at most 3%.
- *Sell everything* on the first finished bar with one of these: the price 30% under the buy; RSI 14
  at 70 or more with the price at least 6% over the buy; 3 days gone. One open trade a coin.
- *Solana only.* On EVM coins it averaged -0.5% a trade (144 trades, 29 May to 15 November).
- *Its test, on bars nobody had looked at,* with the rule and seven marks frozen first: +5.6% a trade
  after costs (1,299 trades, 69% profitable), +3.9% without the best 3 coins, against -0.5% for
  random entries under the same checks and exits. But the 12 new coins of the last three months gave
  -5.5% (48 trades), so it missed two of the seven marks: **not proven**. Split over ten slots it was
  once down 31% of the starting money.
- *Bars* are DEX Screener's for the coin's deepest pool, as in the test. Exits compare the real quote
  now with the real quote at the buy.
- *Controls:* two random coins for each buy, on the same bar, that pass everything but the fall
  itself, sold by the same rule.
- *Averages* include open trades at what they would sell for, because winners are sold within hours
  while losers can be held for 3 days. A coin just sold is not bought again on that bar or the next.
- *Verdict:* once. The cutoff is the moment there are 100 closed trades from 20 coins and the trader
  has run for 30 days, counted in bars it really judged. Then wait until every trade opened before the
  cutoff has closed, and use exactly those trades, for the rule and the controls alike.
- *Marks,* the same as in the test: mean above 0 with t of at least 2 over 3-day blocks; above 0
  without the best 3 coins and without the best 3 days; at least 2 points above the controls bought on
  the same bars. The 95% interval of the mean is resampled by coin. If the mean is below 0, the rule
  goes.
- *Reported beside it:* signals that were not bought and why (no answer, no route, too costly, too
  late); the result with and without trades held over bars nobody judged; coins 3 to 7 days old on
  their own. No real money before the verdict.

**Started over on 2026-12-28 at the user's request.** The rule in `rule.ts` did not change; the count
towards the verdict begins again at zero. The first run is kept in `data/paper5m.db` and must be named
beside any verdict: 5 closed trades of the rule, +22.9, +7.9, -31.4, -44.2 and -56.4%, mean -20.2%, two of
them sold after the computer had been off for 19 hours. Starting over after losses flatters the new run.

- *Example portfolio:* 2% of its money in each trade instead of a tenth, still at most ten at once and
  three a bar. This makes losses and gains smaller; it does not make the rule better.
- *Brake:* at 10% under its best the portfolio buys nothing more and says so in Telegram. Closed losses
  count at once; with open trades it has to be that low on two bars. It stays stopped until the user
  starts another run. It is no cap: open trades, up to a fifth of the money, can go on falling.
- *It may well trip even if the rule works:* the worst falls at a tenth each were 84 and 58 points of the
  starting money in the two tests, very roughly 17 and 12 at 2%.
- *The verdict is untouched:* every signal is still recorded at the same $100, in the portfolio or not.
  Once the brake is on, trades outside the portfolio are not sent to Telegram.

**Unusual-volume marks, added 2026-12-28 at the user's request.** `surge.ts` marks a Solana coin when
volume comes in (5 times the usual five minutes, 60% buys, 20 traders, 10% organic) or looks made up (hardly
any organic volume, from under 10 traders or 6+ trades each). The limits come from how often they rang in
the first two recorded days, about 17 times a day for the first kind; nobody looked at what prices did
next. They are shown in the app only: the paper trader ignores them. To be scored after 2027-01-14 with the
rest, with these limits as they stand: does a coin rise 10% before falling 5% within 4 hours more often
after a mark than at random minutes of the same coins and days, and does buying then beat its costs?

**What a limit of one day would give, noted since 2026-12-29 at the user's request.** `rule.ts` did not
change and nothing is sold by this. Each trade of both files, controls too, also gets `day1Pct`: its result
if it had been sold after 24 hours at the latest, from the real quote of the first bar it could be sold on
after that. A trade sold earlier has the same result twice.

- *Where it comes from:* on the two used-up histories the average stayed the same (+3.99 and +3.91% against
  +3.95 and +4.02%) while the average loss went from about -30 to -25%. Many exits were compared, so this
  is an idea and no proof.
- *Compared* once, at the verdict, on exactly its trades. The limit is worth a run of its own if the mean
  of the difference, trade by trade, is above 0, also without the 3 coins that help it most. It never
  decides the verdict of the rule itself.
- *A new trade can start sooner* once a coin is sold sooner. That is not counted here.
- *Pools and dead coins:* `poolUsd` is the coin's liquidity at the buy and `poolLeftPct` the least of it
  that was left while held, corrected for the price. Coins that left the website have no value for it. A
  trade that ends at -90% or worse is counted as dead. The histories hold almost none, and 2 to 4 in 100
  would take the whole profit, so this count is reported beside any verdict.

**Every coin on the website, added 2026-12-28 at the user's request.** `wide.ts` reads all coins the pairs
page lists, on five chains, at each bar, after the main test has finished with that bar. Memecoins the
recorder does not follow are bought on paper with the same rule, quotes and exits, in `data/paper5m-wide.db`.
None of it reaches the main test, its portfolio, its verdict or Telegram.

- *What is already known:* the same rule averaged -0.5% a trade on EVM coins (144 trades). It may well fail.
- *Different numbers:* age and liquidity are those of the listed pool, not of the coin's first pool or of all
  its pools, so these trades are never added to the main ones, on Solana either.
- *Bought:* only coins CoinGecko or their launchpad call memecoins. Unknown ones are read and not bought.
- *Controls:* two random coins for each buy, on the same bar and the same chain.
- *A coin stays in the group it was bought in,* and is followed until it is sold even when it has left the
  website. The recorder never takes coins from this list.
- *Verdict, for each chain on its own:* 100 closed trades from 20 coins over 30 days that really ran, all
  the marks of the main test, but with t of at least 2.6 because five chains are five chances to be lucky.
  A chain that passes starts a fresh run before any of it goes into the portfolio.
- *Two questions to describe, not to decide,* written down before any result: trades of coins with more
  than 250 traders in 24 h against the rest, and falls of 16% or more against 13 to 16%, both with their
  quoted cost. A hundred trades are far too few to settle either.
