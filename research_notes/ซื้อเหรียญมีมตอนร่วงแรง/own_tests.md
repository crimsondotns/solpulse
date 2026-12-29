# Our own exploration, 29 Dec 2026

EXPLORATION ONLY. Both histories were already used to build and test the rule, so nothing here is proof.
P1 = 1 Oct 2025 to 29 May 2026, 547 coins. P2 = 29 May to 25 Dec 2026, 755 coins (199 of unknown kind).
Solana, 5-minute closes filled one bar later, 1.7% round trip unless stated, unlimited slots, one open trade per coin.
Coins that vanished are missing. Live has a $100K liquidity check; the main runs here do not ("est. pool>=100K" estimates it).
"now" = fall 13% in 30 min, RSI7 < 25; sell at RSI14 >= 70 with +6%, -30% stop, 3 days.
"total stakes" = mean x trades. "no-best3" = without the 3 best coins. t is clustered by 3-day blocks.
"dead at -100%" replaces that share of trades by total losses. Many variants were compared, so the best looks better than it is.
After a sale at RSI 70, holding on (h1/h2 below): "sell at entry price" is a floor. Nearly all the gain sits in the best 1% of trades.

## P1 exits and entries
```
now RSI70 +6               n 2770 mean +3.95% t 6.2 no-best3 +3.49% win 72% avgwin +17.60% avgloss -30.45% stop 25% held 13h
RSI70 +10                  n 2720 mean +4.05% t 6.1 no-best3 +3.60% win 69% avgwin +19.69% avgloss -30.17% stop 27% held 15h
RSI70 +15                  n 2640 mean +4.09% t 5.7 no-best3 +3.63% win 64% avgwin +22.99% avgloss -29.35% stop 30% held 18h
RSI70 +20                  n 2547 mean +4.21% t 5.4 no-best3 +3.73% win 60% avgwin +26.64% avgloss -28.88% stop 33% held 21h
RSI70 +30                  n 2363 mean +4.36% t 5.3 no-best3 +3.84% win 52% avgwin +34.12% avgloss -28.11% stop 37% held 26h
RSI80 +6                   n 2174 mean +4.75% t 4.7 no-best3 +3.87% win 54% avgwin +33.77% avgloss -29.07% stop 37% held 27h
RSI70 +20 7d               n 2521 mean +4.06% t 5.1 no-best3 +3.55% win 61% avgwin +26.94% avgloss -31.39% stop 36% held 26h
TP +10                     n 3086 mean +2.68% t 6.5 no-best3 +2.42% win 77% avgwin +12.16% avgloss -29.24% stop 19% held 10h
TP +20                     n 2659 mean +3.46% t 5.1 no-best3 +3.04% win 63% avgwin +22.84% avgloss -28.85% stop 30% held 19h
TP +30                     n 2419 mean +3.96% t 5.1 no-best3 +3.49% win 54% avgwin +31.80% avgloss -28.24% stop 36% held 25h
TP +50                     n 2101 mean +4.41% t 4.4 no-best3 +3.69% win 43% avgwin +45.87% avgloss -27.15% stop 42% held 34h
TP +100                    n 1788 mean +3.80% t 2.8 no-best3 +2.98% win 35% avgwin +60.95% avgloss -26.47% stop 46% held 43h
trail10 after +10          n 3049 mean +1.29% t 1.8 no-best3 +0.52% win 55% avgwin +16.07% avgloss -16.64% stop 19% held 13h
trail15 after +20          n 2598 mean +1.03% t 1.0 no-best3 +0.01% win 56% avgwin +21.89% avgloss -25.08% stop 30% held 22h
after RSI sale, 24h later: mean +2.67% median -7.25% lower 61% median best +16.60%
fall 13 (now) 11.9/d       n 2770 mean +3.95% t 6.2 no-best3 +3.49% win 72% avgwin +17.60% avgloss -30.45% stop 25% held 13h
fall 10 17.6/d             n 4109 mean +3.07% t 5.8 no-best3 +2.74% win 72% avgwin +15.67% avgloss -28.84% stop 23% held 15h
fall 8 22.1/d              n 5139 mean +2.47% t 5.6 no-best3 +2.19% win 72% avgwin +14.24% avgloss -27.80% stop 21% held 17h
fall 5 29.3/d              n 6829 mean +1.42% t 3.5 no-best3 +1.19% win 71% avgwin +12.63% avgloss -25.63% stop 19% held 19h
fall 13 any RSI 26.6/d     n 6203 mean +1.68% t 3.5 no-best3 +1.36% win 67% avgwin +16.99% avgloss -29.44% stop 28% held 11h
fall 10 any RSI 36.6/d     n 8523 mean +1.06% t 2.9 no-best3 +0.82% win 68% avgwin +15.02% avgloss -28.48% stop 26% held 13h
fall 8 any RSI 43.6/d      n 10159 mean +0.62% t 1.9 no-best3 +0.40% win 68% avgwin +13.76% avgloss -27.62% stop 25% held 14h
fall 5 any RSI 54.1/d      n 12598 mean -0.10% t -0.3 no-best3 -0.27% win 67% avgwin +12.50% avgloss -26.18% stop 23% held 16h
fall 20 4.4/d              n 1015 mean +6.38% t 5.6 no-best3 +5.38% win 69% avgwin +23.00% avgloss -30.71% stop 28% held 12h
```

## P1 age, time limit, trailing part
```
now                        n 2770 mean +3.95% t 6.2 no-best3 +3.49% win 72% avgwin +17.60% avgloss -30.45% stop 25% held 13h
limit 24h                  n 2822 mean +3.99% t 6.6 no-best3 +3.55% win 67% avgwin +17.94% avgloss -24.65% stop 19% held 10h
limit 12h                  n 2943 mean +3.70% t 6.9 no-best3 +3.31% win 61% avgwin +18.13% avgloss -18.47% stop 12% held 8h
age 3-7d                   n 466 mean +7.45% t 3.4 no-best3 +5.07% win 65% avgwin +28.04% avgloss -30.83% stop 33% held 8h
   coins 118 dead share that brings it to zero +6.94%
age 7-30d                  n 1038 mean +3.65% t 4.4 no-best3 +3.02% win 72% avgwin +17.68% avgloss -31.70% stop 27% held 12h
   coins 127 dead share that brings it to zero +3.52%
age 30-90d                 n 604 mean +4.25% t 3.8 no-best3 +3.42% win 76% avgwin +15.34% avgloss -30.55% stop 21% held 15h
   coins 88 dead share that brings it to zero +4.07%
age 90d+                   n 662 mean +1.68% t 2.1 no-best3 +1.00% win 72% avgwin +13.02% avgloss -28.01% stop 20% held 18h
   coins 127 dead share that brings it to zero +1.65%
RSI then trail 15 on 50%   n 2770 mean +2.57% t 3.4 no-best3 +1.93% win 62% avgwin +18.53% avgloss -23.47% stop 25% held 13h
   change per trade -1.38% t -4.6 no-best3 -1.71%
RSI then trail 15 on 100%  n 2770 mean +1.19% t 1.3 no-best3 +0.32% win 47% avgwin +24.46% avgloss -19.48% stop 25% held 13h
   change per trade -2.76% t -4.6 no-best3 -3.42%
RSI then trail 20 on 50%   n 2770 mean +2.29% t 2.9 no-best3 +1.63% win 58% avgwin +19.68% avgloss -21.84% stop 25% held 13h
   change per trade -1.65% t -4.8 no-best3 -2.00%
RSI then trail 20 on 100%  n 2770 mean +0.64% t 0.6 no-best3 -0.29% win 42% avgwin +28.50% avgloss -19.50% stop 25% held 13h
   change per trade -3.31% t -4.8 no-best3 -4.00%
```

## P2 age, time limit, trailing part
```
now                        n 2455 mean +4.02% t 5.2 no-best3 +3.15% win 68% avgwin +19.86% avgloss -29.51% stop 27% held 14h
limit 24h                  n 2491 mean +3.91% t 5.1 no-best3 +3.08% win 64% avgwin +20.39% avgloss -24.88% stop 22% held 10h
limit 12h                  n 2610 mean +3.44% t 4.9 no-best3 +2.67% win 57% avgwin +20.69% avgloss -19.04% stop 15% held 8h
age 3-7d                   n 597 mean +7.71% t 3.4 no-best3 +5.22% win 64% avgwin +30.48% avgloss -32.75% stop 35% held 8h
   coins 159 dead share that brings it to zero +7.16%
age 7-30d                  n 951 mean +2.84% t 2.7 no-best3 +1.80% win 68% avgwin +18.96% avgloss -30.65% stop 30% held 12h
   coins 146 dead share that brings it to zero +2.76%
age 30-90d                 n 429 mean +2.17% t 1.8 no-best3 +0.90% win 71% avgwin +14.26% avgloss -26.91% stop 21% held 18h
   coins 72 dead share that brings it to zero +2.12%
age 90d+                   n 478 mean +3.40% t 2.8 no-best3 +0.12% win 71% avgwin +14.63% avgloss -24.27% stop 17% held 22h
   coins 97 dead share that brings it to zero +3.29%
RSI then trail 15 on 50%   n 2455 mean +3.17% t 2.9 no-best3 +1.67% win 59% avgwin +22.18% avgloss -23.70% stop 27% held 14h
   change per trade -0.84% t -1.2 no-best3 -1.69%
RSI then trail 15 on 100%  n 2455 mean +2.33% t 1.4 no-best3 +0.08% win 45% avgwin +30.41% avgloss -20.23% stop 27% held 14h
   change per trade -1.68% t -1.2 no-best3 -3.38%
RSI then trail 20 on 50%   n 2455 mean +2.61% t 2.7 no-best3 +1.25% win 56% avgwin +22.69% avgloss -22.75% stop 27% held 14h
   change per trade -1.41% t -2.6 no-best3 -2.13%
RSI then trail 20 on 100%  n 2455 mean +1.20% t 0.9 no-best3 -0.74% win 40% avgwin +33.39% avgloss -20.44% stop 27% held 14h
   change per trade -2.82% t -2.6 no-best3 -4.27%
```

## P1 holding on after the sale
```
6h more no stop n 1998 mean -2.75% t -3.3 no-best3coins -3.57% no-best1% -4.94% median -5.82% up 36% +50% or more 4.1%
6h more sell at entry price n 1998 mean -3.77% t -4.6 no-best3coins -4.53% no-best1% -5.96% median -7.95% up 28% +50% or more 3.6%
24h more no stop n 1998 mean +3.96% t 1.5 no-best3coins +0.86% no-best1% -2.02% median -8.38% up 39% +50% or more 9.9%
24h more sell at entry price n 1998 mean -0.21% t -0.1 no-best3coins -2.83% no-best1% -5.84% median -11.22% up 22% +50% or more 6.8%
48h more no stop n 1998 mean +17.08% t 1.8 no-best3coins +4.03% no-best1% -1.38% median -13.81% up 35% +50% or more 13.0%
48h more sell at entry price n 1998 mean +4.79% t 1.1 no-best3coins -2.56% no-best1% -6.69% median -12.55% up 16% +50% or more 6.9%
```

## P2 holding on after the sale
```
6h more no stop n 1699 mean -0.57% t -0.3 no-best3coins -3.28% no-best1% -4.95% median -6.53% up 34% +50% or more 5.0%
6h more sell at entry price n 1699 mean -1.47% t -0.7 no-best3coins -4.17% no-best1% -5.77% median -8.11% up 26% +50% or more 4.5%
24h more no stop n 1699 mean +25.23% t 1.1 no-best3coins -0.31% no-best1% -3.26% median -10.16% up 35% +50% or more 10.4%
24h more sell at entry price n 1699 mean +21.75% t 1.0 no-best3coins -3.40% no-best1% -6.55% median -11.44% up 20% +50% or more 6.9%
48h more no stop n 1699 mean +33.06% t 1.2 no-best3coins -0.54% no-best1% -4.89% median -14.94% up 34% +50% or more 13.5%
48h more sell at entry price n 1699 mean +24.68% t 0.9 no-best3coins -6.37% no-best1% -10.42% median -13.25% up 15% +50% or more 6.8%
```

## P1 costs and dead coins
```
13% 3d (now) cost 1.7000000000000002% n 2770 mean +3.95% t 6.2 no-best3 +3.49% win 72% avgwin +17.60% avgloss -30.45% stop 25% held 13h
13% 3d (now) cost 3%       n 2770 mean +2.60% t 4.2 no-best3 +2.15% win 71% avgwin +16.24% avgloss -30.62% stop 25% held 13h
13% 3d (now) cost 5%       n 2770 mean +0.57% t 0.9 no-best3 +0.12% win 68% avgwin +14.59% avgloss -29.05% stop 25% held 13h
13% 3d (now) est. pool>=100K n 1953 mean +2.73% t 4.3 no-best3 +2.26% win 72% avgwin +15.11% avgloss -29.74% stop 23% held 14h
   total stakes 109 | dead at -100%: 1% +2.91% 2% +1.87% 4% -0.21%
13% 1d cost 1.7000000000000002% n 2822 mean +3.99% t 6.6 no-best3 +3.55% win 67% avgwin +17.94% avgloss -24.65% stop 19% held 10h
13% 1d cost 3%             n 2822 mean +2.65% t 4.4 no-best3 +2.21% win 66% avgwin +16.65% avgloss -24.94% stop 19% held 10h
13% 1d cost 5%             n 2822 mean +0.62% t 1.1 no-best3 +0.18% win 64% avgwin +14.94% avgloss -24.62% stop 19% held 10h
13% 1d est. pool>=100K     n 1997 mean +2.69% t 4.6 no-best3 +2.23% win 67% avgwin +15.43% avgloss -23.31% stop 17% held 11h
   total stakes 113 | dead at -100%: 1% +2.95% 2% +1.91% 4% -0.17%
10% 3d cost 1.7000000000000002% n 4109 mean +3.07% t 5.8 no-best3 +2.74% win 72% avgwin +15.67% avgloss -28.84% stop 23% held 15h
10% 3d cost 3%             n 4109 mean +1.74% t 3.3 no-best3 +1.41% win 71% avgwin +14.35% avgloss -28.88% stop 23% held 15h
10% 3d cost 5%             n 4109 mean -0.28% t -0.5 no-best3 -0.60% win 68% avgwin +12.70% avgloss -27.34% stop 23% held 15h
10% 3d est. pool>=100K     n 3092 mean +1.91% t 4.0 no-best3 +1.52% win 72% avgwin +13.42% avgloss -28.02% stop 22% held 16h
   total stakes 126 | dead at -100%: 1% +2.04% 2% +1.01% 4% -1.05%
10% 1d cost 1.7000000000000002% n 4276 mean +3.08% t 6.2 no-best3 +2.77% win 66% avgwin +16.16% avgloss -22.00% stop 16% held 11h
10% 1d cost 3%             n 4276 mean +1.74% t 3.6 no-best3 +1.43% win 65% avgwin +14.86% avgloss -22.44% stop 16% held 11h
10% 1d cost 5%             n 4276 mean -0.27% t -0.6 no-best3 -0.58% win 62% avgwin +13.15% avgloss -22.37% stop 16% held 11h
10% 1d est. pool>=100K     n 3243 mean +1.95% t 4.4 no-best3 +1.60% win 65% avgwin +13.93% avgloss -20.54% stop 14% held 11h
   total stakes 132 | dead at -100%: 1% +2.04% 2% +1.01% 4% -1.05%
only 10-13% falls, 1d      n 2023 mean +1.85% t 3.3 no-best3 +1.51% win 65% avgwin +13.19% avgloss -19.21% stop 12% held 12h
same, cost 3%              n 2023 mean +0.53% t 1.0 no-best3 +0.18% win 64% avgwin +11.89% avgloss -19.76% stop 12% held 12h
```

## P2 costs and dead coins
```
13% 3d (now) cost 1.7000000000000002% n 2455 mean +4.02% t 5.2 no-best3 +3.15% win 68% avgwin +19.86% avgloss -29.51% stop 27% held 14h
13% 3d (now) cost 3%       n 2455 mean +2.67% t 3.5 no-best3 +1.82% win 67% avgwin +18.55% avgloss -29.68% stop 27% held 14h
13% 3d (now) cost 5%       n 2455 mean +0.64% t 0.8 no-best3 -0.20% win 64% avgwin +16.97% avgloss -28.64% stop 27% held 14h
13% 3d (now) est. pool>=100K n 1422 mean +3.15% t 3.0 no-best3 +2.01% win 69% avgwin +17.17% avgloss -27.94% stop 24% held 16h
   total stakes 99 | dead at -100%: 1% +2.98% 2% +1.94% 4% -0.14%
13% 1d cost 1.7000000000000002% n 2491 mean +3.91% t 5.1 no-best3 +3.08% win 64% avgwin +20.39% avgloss -24.88% stop 22% held 10h
13% 1d cost 3%             n 2491 mean +2.56% t 3.4 no-best3 +1.75% win 62% avgwin +19.19% avgloss -25.07% stop 22% held 10h
13% 1d cost 5%             n 2491 mean +0.53% t 0.7 no-best3 -0.27% win 60% avgwin +17.58% avgloss -24.94% stop 22% held 10h
13% 1d est. pool>=100K     n 1446 mean +2.75% t 2.6 no-best3 +1.69% win 63% avgwin +17.52% avgloss -22.92% stop 19% held 11h
   total stakes 97 | dead at -100%: 1% +2.87% 2% +1.83% 4% -0.25%
10% 3d cost 1.7000000000000002% n 3477 mean +3.56% t 6.5 no-best3 +2.95% win 70% avgwin +17.55% avgloss -29.07% stop 25% held 15h
10% 3d cost 3%             n 3477 mean +2.22% t 4.1 no-best3 +1.62% win 69% avgwin +16.24% avgloss -29.14% stop 25% held 15h
10% 3d cost 5%             n 3477 mean +0.20% t 0.4 no-best3 -0.40% win 66% avgwin +14.61% avgloss -27.93% stop 25% held 15h
10% 3d est. pool>=100K     n 2178 mean +2.86% t 4.2 no-best3 +2.12% win 72% avgwin +14.80% avgloss -27.51% stop 21% held 17h
   total stakes 124 | dead at -100%: 1% +2.53% 2% +1.49% 4% -0.58%
10% 1d cost 1.7000000000000002% n 3606 mean +3.29% t 6.4 no-best3 +2.72% win 64% avgwin +18.07% avgloss -23.18% stop 18% held 11h
10% 1d cost 3%             n 3606 mean +1.96% t 3.9 no-best3 +1.40% win 63% avgwin +16.84% avgloss -23.49% stop 18% held 11h
10% 1d cost 5%             n 3606 mean -0.06% t -0.1 no-best3 -0.61% win 60% avgwin +15.21% avgloss -23.38% stop 18% held 11h
10% 1d est. pool>=100K     n 2282 mean +2.38% t 3.6 no-best3 +1.71% win 65% avgwin +15.20% avgloss -20.92% stop 15% held 12h
   total stakes 119 | dead at -100%: 1% +2.26% 2% +1.23% 4% -0.84%
only 10-13% falls, 1d      n 1565 mean +2.01% t 4.1 no-best3 +1.70% win 66% avgwin +13.90% avgloss -20.64% stop 14% held 12h
same, cost 3%              n 1565 mean +0.69% t 1.4 no-best3 +0.37% win 64% avgwin +12.65% avgloss -21.02% stop 14% held 12h
```

## P2 exits and entries
```
now RSI70 +6               n 2455 mean +4.02% t 5.2 no-best3 +3.15% win 68% avgwin +19.86% avgloss -29.51% stop 27% held 14h
RSI70 +10                  n 2396 mean +3.94% t 4.9 no-best3 +3.10% win 65% avgwin +21.96% avgloss -29.69% stop 29% held 15h
RSI70 +15                  n 2315 mean +4.03% t 4.9 no-best3 +3.17% win 61% avgwin +25.35% avgloss -29.13% stop 32% held 18h
RSI70 +20                  n 2227 mean +3.75% t 4.0 no-best3 +2.82% win 56% avgwin +29.46% avgloss -29.07% stop 35% held 21h
RSI70 +30                  n 2074 mean +3.83% t 3.7 no-best3 +2.84% win 49% avgwin +37.67% avgloss -28.79% stop 40% held 25h
RSI80 +6                   n 1897 mean +5.17% t 4.1 no-best3 +3.77% win 49% avgwin +40.62% avgloss -29.36% stop 41% held 27h
RSI70 +20 7d               n 2201 mean +3.63% t 3.8 no-best3 +2.67% win 57% avgwin +29.81% avgloss -31.16% stop 39% held 27h
TP +10                     n 2771 mean +2.77% t 6.3 no-best3 +2.43% win 77% avgwin +12.59% avgloss -29.34% stop 19% held 10h
TP +20                     n 2372 mean +2.98% t 4.4 no-best3 +2.50% win 61% avgwin +23.56% avgloss -28.92% stop 31% held 19h
TP +30                     n 2141 mean +3.52% t 4.4 no-best3 +2.85% win 51% avgwin +33.95% avgloss -28.70% stop 38% held 24h
TP +50                     n 1904 mean +4.10% t 3.7 no-best3 +3.22% win 42% avgwin +49.33% avgloss -28.45% stop 45% held 31h
TP +100                    n 1612 mean +3.97% t 2.6 no-best3 +2.80% win 34% avgwin +66.33% avgloss -27.96% stop 49% held 40h
trail10 after +10          n 2737 mean +2.09% t 1.7 no-best3 +0.70% win 55% avgwin +18.00% avgloss -17.04% stop 20% held 12h
trail15 after +20          n 2325 mean +2.39% t 1.3 no-best3 +0.18% win 54% avgwin +26.03% avgloss -25.19% stop 31% held 21h
after RSI sale, 24h later: mean +7.63% median -8.95% lower 65% median best +16.57%
fall 13 (now) 12.1/d       n 2455 mean +4.02% t 5.2 no-best3 +3.15% win 68% avgwin +19.86% avgloss -29.51% stop 27% held 14h
fall 10 17.1/d             n 3477 mean +3.56% t 6.5 no-best3 +2.95% win 70% avgwin +17.55% avgloss -29.07% stop 25% held 15h
fall 8 20.9/d              n 4231 mean +3.19% t 6.1 no-best3 +2.69% win 71% avgwin +16.36% avgloss -28.34% stop 23% held 16h
fall 5 26.1/d              n 5304 mean +2.70% t 6.3 no-best3 +2.29% win 71% avgwin +14.85% avgloss -26.60% stop 20% held 18h
fall 13 any RSI 27.9/d     n 5655 mean +1.13% t 2.7 no-best3 +0.76% win 64% avgwin +18.29% avgloss -29.49% stop 31% held 11h
fall 10 any RSI 36.0/d     n 7301 mean +0.64% t 1.9 no-best3 +0.36% win 65% avgwin +16.44% avgloss -28.82% stop 29% held 13h
fall 8 any RSI 41.8/d      n 8479 mean +0.49% t 1.6 no-best3 +0.23% win 66% avgwin +15.47% avgloss -28.28% stop 28% held 13h
fall 5 any RSI 49.5/d      n 10048 mean -0.14% t -0.5 no-best3 -0.36% win 65% avgwin +14.25% avgloss -27.15% stop 26% held 15h
fall 20 4.8/d              n 975 mean +5.96% t 4.3 no-best3 +4.04% win 65% avgwin +26.19% avgloss -31.48% stop 32% held 11h
```
