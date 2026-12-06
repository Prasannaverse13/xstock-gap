# xStock Gap

> xStock Gap helps traders see the price gap between tokenized stocks on Solana and the real share price, using CoinGecko data.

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
- **Exposure**: see how much of your wallet is tokenized stocks.
- **Brief**: a short morning brief of the biggest gaps and movers. AI writes it if a key is set. Otherwise a rule based text is used. The brief can go to Telegram.
- **Method page** explains every number.

Sign in is MetaMask only (MetaMask Connect Solana). The wallet signs a Sign In With Solana message and the server checks it. Every dashboard has a **Disconnect wallet** button.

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
| `/onchain/wallets/{address}/balances` | wallet exposure |
| `/onchain/search/pools` and `/onchain/networks/solana/tokens/multi/{mints}` | ticker or mint search |
| `/simple/price` | aggregate SOL price, used when SOL is priced |

The gap, the since close move and the thin flag are this app's own math, shown with the numbers behind them.

Scores and verdicts shown in the app are this app's own calculation. They are not CoinGecko fields. CoinGecko attribution shows next to the data.

## How Solana is used

- Sign in with Sign In With Solana, checked on the server.
- Prices come from Solana DEX pools. Each stock is matched to its Solana mint.
- Wallet exposure reads the signed in wallet's Solana token balances through CoinGecko onchain data.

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
| CoinGecko API | Reference price, DEX price, liquidity, RWA price, holders, wallet balances and search | `src/lib/cg.ts`, `src/lib/board.ts` |
| MetaMask Connect Solana | Sign in. The wallet address drives the exposure page | `src/components/WalletProvider.tsx` |
| AI model (any OpenAI compatible API) | Writes the brief. Rule based text if no key | `src/lib/ai.ts`, `src/app/api/xstock/brief/route.ts` |
| Telegram Bot API | Optional brief delivery | `src/lib/telegram.ts`, `src/app/api/xstock/brief/route.ts` |
| US market clock | Open or closed and last 16:00 New York close | `src/lib/market.ts` |

## Proof it works
- Live app, open it in any browser: https://xstock-gap.vercel.app
- Demo video with the real product running on live CoinGecko data: https://youtu.be/50RxqXXu_nM
- Screenshots above are taken from the running app. Data on screen comes from the CoinGecko API, with no mocked data in the main flow.
- No real signed transaction is shown yet. See Known limits.

## Judging criteria map

| Criterion | How this project meets it |
|---|---|
| Usefulness | Traders of tokenized stocks see when the Solana price drifts from the real stock, and when a pool is too thin to trust. |
| Coingecko data at work | The whole board is CoinGecko: markets, coin list, onchain prices, RWA markets and wallet balances. |
| Execution | Thin pools are excluded from rankings so the lists do not show fake gaps. |
| Solana integration | Solana mints, DEX pool prices and wallet token balances. |
| Design and demo | One board, one detail sheet, one brief. Demo video link above. |

## What we built during the hackathon

This project was started on 1 Dec 2026 inside the hackathon window. All code in this repo was written from that date.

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
| `XSTOCK_CATEGORIES` | Default `xstocks-ecosystem,tokenized-stock` |
| `AI_API_KEY` | Optional. Any OpenAI compatible key. Empty means a rule based brief |
| `AI_BASE_URL` | Default `https://api.openai.com/v1` |
| `AI_MODEL` | Default `gpt-4o-mini` |
| `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` | Optional. Send the brief to Telegram |


## Known limits

- Spreads on thin pools can look huge. They are marked thin and left out of rankings.
- Holidays are not modelled in the market clock. Only Mon to Fri 9:30 to 16:00 New York time.
- The wallet exposure bar was not tested with a wallet that holds tokenized stocks yet.
- MetaMask sign in was not tested by hand on this app yet.

## Data and license

Data provided by [CoinGecko API](https://www.coingecko.com/en/api). MIT license, see `LICENSE`.
