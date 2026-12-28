#!/bin/sh
# Everything a test needs, in order. PERIOD=2 for the second period.
set -e
node scripts/backtest/find.mjs
node scripts/backtest/daily.mjs | tail -1
npx tsx scripts/backtest/pick.mts
node scripts/backtest/clock.mjs
node scripts/backtest/bars.mjs | tail -3
node scripts/backtest/audit.mjs
