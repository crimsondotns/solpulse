# Test of two changes to when the paper rule buys (28 Dec 2026)

Written before any bar of this period was scored with them. Both ideas were found by looking at the
data of PLAN_ABC.md (1 Oct 2025 to 29 May 2026) after its test, among about 40 cuts and moments.
There, D made +5.3% and +5.7% a trade in the two halves against +3.1% and +4.7% for the rule; E's buys
made +3.7% and +5.7%, the ones it drops +2.4% and +3.6%.

## Data
Solana memecoins from the same 510 word searches, 5-minute bars, 29 May to 25 Dec 2026, chosen and
checked as in PLAN_ABC.md. The present rule was built and tested on these dates, D and E were not:
R's own result here proves nothing new, the comparison with R does. It ends before the paper run began.
Only coins known to be memecoins count (CoinGecko's category or a launchpad address): the 261 of
unknown kind are mostly copies of large coins' names. The result with them is reported beside it.

## Rules
- R: the paper rule as it is, one open trade a coin.
- D: after a signal, buy only once a finished bar with trades closes at least 5% under the close of the
  signal bar, within 48 bars, and the coin still passes the checks on that bar; otherwise skip it. Signals of that coin during the wait are ignored.
- E: R's signals, only when the coin's 24-hour EMA of 5-minute closes is above its value 72 bars before.
Everything else, and how a trade is counted, is as in PLAN_ABC.md. No brakes. Cost 1.7% a round trip.

## Pass marks, D and E each alone
1. At least 100 trades from 20 coins.
2. Mean above 0, t of at least 2.24 over 3-day blocks (two tries), 95% interval by coin above 0.
3. Above 0 without the best 3 coins.
4. At least 2 points above random entries in the same coins and on the same days, sold by the same rule.
5. Better than R: D's mean against R's, and for E the buys of R it keeps against the ones it drops. The
   95% interval of the difference, resampled by coin, wholly above 0; above 0 without the 3 coins that
   help most; above 0 both before and after 26 Sep, because R was built on the dates after it.
D skips the coins that bounce at once, R's best trades, so a higher mean can come with a lower total.
Marks 2 to 4 are not clean, as D and E use R's signals. The data has almost no total losses: a pass says
nothing about rugs. A pass earns a paper book, nothing more.
Reported: total profit in stakes, the result with the live $100k pool limit (an estimate that knows the
future), a random bar with D's wait, without the best 10 trades, coins absent from the first period, the
two parts, the 95% interval of the difference by coin, total profit in ten slots and its
worst fall, coins that later lost 95%, 2 points more cost, total losses needed to reach zero.

One that passes goes on paper beside the present rule, counted from zero. If both pass, D and E run as
two separate books, never combined without a new test. Neither passes: the rule stays. Scored once.
