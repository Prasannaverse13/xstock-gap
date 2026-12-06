# xStock Gap

> xStock Gap helps traders see the price gap between tokenized stocks on Solana and the real share price, using CoinGecko data.

We picked the Analytics track on purpose: most people use xStock Gap to read the board and the brief, so the board, stock detail and brief are public with no sign in.

**CoinGecko API x Superteam Earn Long Tail hackathon** | Track: **Analytics, Data and Media**  
**Built with:** CoinGecko API (onchain), Solana, MetaMask Connect Solana, Next.js

| | |
|---|---|
| Live app | [xstock-gap.vercel.app](https://xstock-gap.vercel.app) |
| Demo video (2 min) | [https://youtu.be/50RxqXXu_nM](https://youtu.be/50RxqXXu_nM) |
| Repo | [github.com/Prasannaverse13/xstock-gap](https://github.com/Prasannaverse13/xstock-gap) |

## Screenshots

![Gap board](docs/screens/board.png)
![Stock detail](docs/screens/stock-detail.png)
![Morning brief](docs/screens/brief.png)

## What it does

- **Board**: tokenized stocks on Solana with the gap between the onchain price and a reference price, 7 day sparkline and liquidity.
- **Market clock**: the board shows if the US market is open and the move since the last 16:00 New York close.
- **Thin pool rule**: pools under $100K liquidity are marked thin and never rank in gap lists or the brief (`src/lib/gap.ts`).
- **Exposure**: connect MetaMask and see the tokenized stocks your Solana wallet holds, read onchain, against each stock's gap.
- **Brief**: a short morning brief of the biggest gaps and movers. AI writes it if a key is set. Otherwise a rule based text is used. Signed in users can also send it to Telegram.
- **Method page** explains every number.

**Public, no sign in:** the gap board, stock detail, brief and method page. `GET /api/xstock/board` works without a wallet. The server builds the board once and shares it: 60 second server cache, CDN cache headers, the last good board if CoinGecko fails, and a per IP rate limit. Visitors do not multiply CoinGecko calls. CoinGecko attribution shows on the board and in the footer.

**Sign in needed, MetaMask only:** My exposure (and sending the brief to Telegram). MetaMask Connect Solana signs a Sign In With Solana message and the server checks it. Signed in users get a **Disconnect wallet** button.

## How Coingecko API is used

All CoinGecko calls run on the server in `src/lib/cg.ts`. The key never reaches the browser. The client has an in memory cache and merges duplicate requests. Pro, demo and keyless public base URLs are chosen by `COINGECKO_API_PLAN`.

The board is built from CoinGecko only (`src/lib/board.ts`):

| Endpoint | Used for |
|---|---|
| `/coins/markets` (categories `xstocks-ecosystem` and `tokenized-stock`) | reference price, volume and 7d sparkline |
| `/coins/list?include_platform=true` | find each coin's Solana mint |
| `/onchain/simple/networks/solana/token_price/{mints}` | DEX price and liquidity |
| `/rwas/markets` | issuer tokenized price for the same stock |
| `/onchain/networks/solana/tokens/{mint}`, `/info` and `/top_holders` | stock detail view |
| `/onchain/wallets/{address}/balances` | whole wallet value (context) and fallback if the Solana RPC fails |
| `/onchain/search/pools` and `/onchain/networks/solana/tokens/multi/{mints}` | ticker or mint search |
| `/simple/price` | aggregate SOL price, used when SOL is priced |

The gap, the since close move and the thin flag are this app's own math, shown with the numbers behind them.

Scores and verdicts shown in the app are this app's own calculation. They are not CoinGecko fields. CoinGecko attribution shows next to the data.

## How Solana is used

- **Wallet exposure is read onchain.** The server reads the signed in wallet's SPL Token and Token-2022 accounts from Solana RPC (`getParsedTokenAccountsByOwner`, `src/lib/rpc.ts`). Tokenized stocks (xStocks, Ondo) are Token-2022 mints. Each holding is matched by mint to the gap board and shown with its value, its move since the last US close and its DEX vs aggregate gap. If the RPC fails, the app falls back to CoinGecko wallet balances and says so on screen.
- Sign in with Sign In With Solana, checked on the server.
- Prices come from Solana DEX pools. Each stock is matched to its Solana mint.

## Architecture

```mermaid
flowchart LR
  U["Trader in browser"] -->|"Sign in with MetaMask"| W["MetaMask Solana wallet"]
  U --> API["Next.js server routes"]
  API --> BD["board.ts"]
  BD -->|"coins markets, coins list"| CG["CoinGecko API"]
  BD -->|"onchain prices and liquidity"| CG
  BD -->|"rwas markets"| CG
  BD --> GP["gap.ts thin pool rule"]
  GP --> API
  API -->|"board, exposure, brief"| U
  API -.->|"optional brief"| AI["AI model"]
  API -.->|"optional"| T["Telegram"]
```

## Integration details

| Integration | What it does here | Where in code |
|---|---|---|
| CoinGecko API | Reference price, DEX price, liquidity, RWA price, holders and search | `src/lib/cg.ts`, `src/lib/board.ts` |
| Solana RPC | Real tokenized stock holdings of the signed in wallet (SPL Token and Token-2022) | `src/lib/rpc.ts`, `src/app/api/xstock/wallet/route.ts` |
| MetaMask Connect Solana | Sign in. The wallet address drives the exposure page | `src/components/WalletProvider.tsx` |
| AI model (any OpenAI compatible API) | Writes the brief. Rule based text if no key | `src/lib/ai.ts`, `src/app/api/xstock/brief/route.ts` |
| Telegram Bot API | Optional brief delivery | `src/lib/telegram.ts`, `src/app/api/xstock/brief/route.ts` |
| US market clock | Open or closed and last 16:00 New York close | `src/lib/market.ts` |

## Proof it works
- Live app, open it in any browser with no wallet: https://xstock-gap.vercel.app. Checked on 6 Dec 2026.
- Demo video with the real product running on live CoinGecko data: https://youtu.be/50RxqXXu_nM. Checked on 6 Dec 2026.
- Public board API with no sign in: `GET /api/xstock/board` returns 200 with `cache-control: public, s-maxage=60`. Checked on 6 Dec 2026 against a local production build of this code. Re-check the live URL after deploying.
- Onchain exposure: the wallet route read real Token-2022 xStock holdings from Solana RPC for two top holder wallets of live xStock mints and priced them from the board. Checked on 6 Dec 2026 (local production build, session cookie signed locally for the test).
- Screenshots above are taken from the running app. Data on screen comes from the CoinGecko API, with no mocked data in the main flow.
- No real signed transaction is shown. This app does not send transactions.

## Judging criteria map

| Criterion | How this project meets it |
|---|---|
| Usefulness | Traders of tokenized stocks see when the Solana price drifts from the real stock, and when a pool is too thin to trust. |
| Coingecko data at work | The whole board is CoinGecko: markets, coin list, onchain prices, RWA markets and wallet balances. |
| Execution | Thin pools are excluded from rankings so the lists do not show fake gaps. |
| Solana integration | Solana mints, DEX pool prices and wallet token balances. |
| Design and demo | One board, one detail sheet, one brief. Demo video link above. |

## What we built during the hackathon

Built during the event window (1 to 15 Dec 2026), published to GitHub on 6 Dec 2026.

## Run it

Needs Node 20 or newer and a CoinGecko API key.

```bash
git clone https://github.com/Prasannaverse13/xstock-gap.git
cd xstock-gap
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

Open the app and sign in with MetaMask (the Solana account). Check types with `npm run typecheck`. Production: `npm run build && npm start`. It deploys to Vercel as a normal Next.js app. Set the same variables in the host.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`. The `.env.example` file has no real keys.

| Variable | Purpose |
|---|---|
| `COINGECKO_API_KEY` | CoinGecko API key (server only) |
| `COINGECKO_API_PLAN` | `pro` or `demo`. Empty means the public keyless API |
| `SESSION_SECRET` | Long random string that signs the session cookie. Make one with `openssl rand -hex 32` |
| `SOLANA_RPC_URL` | Optional. Solana RPC for wallet exposure. Empty uses the public mainnet endpoint, which is rate limited. A keyed RPC is better |
| `XSTOCK_CATEGORIES` | Default `xstocks-ecosystem,tokenized-stock` |
| `AI_API_KEY` | Optional. Any OpenAI compatible key. Empty means a rule based brief |
| `AI_BASE_URL` | Default `https://api.openai.com/v1` |
| `AI_MODEL` | Default `gpt-4o-mini` |
| `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` | Optional. Send the brief to Telegram |


## Known limits

- Spreads on thin pools can look huge. They are marked thin and left out of rankings.
- Holidays are not modelled in the market clock. Only Mon to Fri 9:30 to 16:00 New York time.
- The exposure route was tested with real holder wallets using a session cookie signed locally. The full MetaMask sign in click through (connect, sign, redirect) was not re run by hand for this change, so test it on the live app before judging.
- Wallet exposure uses the public Solana RPC unless `SOLANA_RPC_URL` is set. It can be rate limited, and then the app falls back to CoinGecko wallet balances.
- The public board cache and rate limiter live in server memory, so each serverless instance keeps its own copy. CDN cache headers cover most traffic.
- The whole wallet value shown on My exposure comes from CoinGecko and can be missing for very large wallets. Then it shows the tokenized stock total.

## Data and license

Data provided by [CoinGecko API](https://www.coingecko.com/en/api). MIT license, see `LICENSE`.

## Team

| | |
|---|---|
| Prasannaram | GitHub [Prasannaverse13](https://github.com/Prasannaverse13) · X [@_iamrpr_](https://x.com/_iamrpr_) |
