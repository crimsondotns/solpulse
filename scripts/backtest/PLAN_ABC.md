# Test of three changes to the paper rule (28 Dec 2026)

Written before any 5-minute bar of the exam period was scored. Known at the time: the rule's first
5 closed paper trades averaged -20.2%, all in coins under $2M, and those losses are why A and B exist.

## Data
Solana memecoins from 510 word searches on DEX Screener, born before 26 May 2026, with a day of $50k+
traded in the period. 5-minute bars of the coin's deepest pool today, 1 Oct 2025 to 29 May 2026. No
earlier test opened these dates: the rule was built on 26 Sep to 25 Dec 2026 and tested on 29 May to
26 Sep 2026.

## Rules compared
- R: the paper rule as it is (`src/swap/rule.ts`). R+: R with the brakes below.
- A: R+ and only coins at least 14 days old with a market cap of at least $2M. Live it would also ask
  for a pool of $250k, which cannot be known for the past.
- B: R+ and once a finished bar closed at +8% or more, sell all on a finished bar at +2% or less.
- C: A and B together.
- Brakes: at most 2 buys in any 4 hours; a coin sold at the stop rests 24 hours.

## How a trade is counted
Decided on a finished bar, filled at the close of the next one, which must have trades. A sale with no
trade in the 2 hours after its signal is a total loss. Cost 1.7% a round trip for every rule. Signals on
the same bar are taken in an order fixed by the coin's address. No entries in the last 3 days.
Market cap then = supply today x price then. Pool size then = pool today x square root of the change
in price (in SOL and dollars). That estimate knows about money taken out later, so it is only reported
beside the result (R from $100k, A and C from $250k) and decides nothing. Prices are cleaned by the
trader's own `tidy`. A coin whose bars miss over half the volume of a day of $50k+ is left out.
If bars end while a trade is open it counts at the last price, or as a total loss when nobody traded
in the last 2 hours.

## Pass marks, each of A, B and C alone
1. At least 100 trades from 20 coins; fewer is no verdict.
2. Mean after costs above 0 with t of at least 2.4 over 3-day blocks (three variants get a try), and the
   95% interval, resampled by coin, wholly above 0.
3. Above 0 without the best 3 coins.
4. At least 2 points above random entries that pass the same coin conditions, with the same sale rule
   and cost, both in the same coins and on the same days.
5. Better than without the change. B: the lock adds to R+'s own buys, also without the 3 coins it helps
   most. A: of R's buys, the ones A keeps beat the ones it drops. C: both, the lock measured on A's buys.
Reported beside them: how many more total losses bring the mean to zero, both halves of the period, without the best 3 days, 2 points
more cost, a ten-slot book and its worst fall, coins that later lost 95%.

If several pass, only one goes to paper: A or B before C, and of A and B the one with the higher t.
The one that passes goes on paper beside the present rule and counts from zero. None passes: no fourth
variant on this data. Scored once.

## Limits
Coins that vanished completely are missing from the search, so results lean optimistic, A's most of all.
