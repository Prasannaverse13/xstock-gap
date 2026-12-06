// Sign In With Solana message, in the same shape as the SIWS / EIP-4361 text format.
// Built on the client, checked field by field on the server.

export type SiwsFields = {
  domain: string;
  address: string;
  statement: string;
  uri: string;
  nonce: string;
  issuedAt: string;
  chainId: string;
};

export function buildSiwsMessage(f: SiwsFields) {
  return [
    `${f.domain} wants you to sign in with your Solana account:`,
    f.address,
    "",
    f.statement,
    "",
    `URI: ${f.uri}`,
    "Version: 1",
    `Chain ID: ${f.chainId}`,
    `Nonce: ${f.nonce}`,
    `Issued At: ${f.issuedAt}`,
  ].join("\n");
}

export function parseSiwsMessage(message: string): Partial<SiwsFields> {
  const lines = message.split("\n");
  const out: Partial<SiwsFields> = {};
  const head = lines[0] || "";
  const m = head.match(/^(.+) wants you to sign in with your Solana account:$/);
  if (m) out.domain = m[1];
  out.address = (lines[1] || "").trim();
  for (const line of lines) {
    const [k, ...rest] = line.split(": ");
    const v = rest.join(": ");
    if (k === "URI") out.uri = v;
    if (k === "Nonce") out.nonce = v;
    if (k === "Issued At") out.issuedAt = v;
    if (k === "Chain ID") out.chainId = v;
  }
  return out;
}
