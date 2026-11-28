// Measures sequential RPC latency through the shared keep-alive connection.
// Usage: npx tsx scripts/rpc-latency.ts
import { makeConnection } from "./lib";

async function main() {
  const conn = makeConnection();
  for (let i = 0; i < 6; i++) {
    const t = Date.now();
    await conn.getSlot();
    console.log(`getSlot #${i + 1}: ${Date.now() - t} ms`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
