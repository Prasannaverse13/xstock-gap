export const APP = {
  name: "xStock Gap",
  short: "Tokenized stocks while Wall Street sleeps",
  mark: "XG",
  track: "Analytics, Data & Media",
  headline: ["Stocks trade all weekend.", "See the gap before Monday."],
  tagline:
    "Tokenized stocks on Solana never close. xStock Gap shows how far each one moved since the last US market close, and how far apart its prices are across venues.",
  features: [
    { title: "Off hours moves", text: "Price change since the last US close for every tokenized stock on Solana, from CoinGecko hourly data." },
    { title: "Venue spread", text: "Compares the onchain DEX price, the aggregate price and the all issuer RWA price for the same stock." },
    { title: "Your exposure", text: "Reads the tokenized stocks in your Solana wallet onchain and shows what your tokenized stocks did while the market was shut." },
  ],
  nav: [
    { href: "/dashboard", label: "Gap board" },
    { href: "/dashboard/wallet", label: "My exposure" },
    { href: "/dashboard/brief", label: "Daily brief" },
    { href: "/dashboard/about", label: "Method" },
  ],
};
