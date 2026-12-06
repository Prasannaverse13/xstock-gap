/* eslint-disable @next/next/no-img-element */
export function TokenCell({ image, symbol, name }: { image?: string | null; symbol: string; name?: string }) {
  return (
    <div className="tk">
      {image ? <img src={image} alt="" /> : <span className="ph">{(symbol || "?").slice(0, 3).toUpperCase()}</span>}
      <div style={{ minWidth: 0 }}>
        <div className="sym">{symbol}</div>
        {name && <div className="nm">{name}</div>}
      </div>
    </div>
  );
}
