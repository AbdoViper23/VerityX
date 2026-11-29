import "server-only";
// Listings + order mirror. Supabase (service role, server only) when configured.
// Local dev without Supabase falls back to a JSON file in app/.data/ (gitignored) so the
// on-chain flow can be exercised before the DB exists. Production requires Supabase.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { ListingView, OrderMirror, OrderStatus } from "@/lib/verityx";

type ListingRow = {
  id: string;
  seller_address: string;
  title: string;
  description: string | null;
  image_url: string | null;
  price_usd: number | string;
  delivery_fee_usd: number | string;
  courier_address: string | null;
  delivery_window_minutes: number;
  created_at: string;
};

type OrderRow = {
  id: string;
  listing_id: string;
  seller_address: string;
  buyer_address: string;
  order_pda: string;
  vault_ata: string;
  total_base: number | string;
  status: OrderStatus;
  deadline: string;
  create_sig: string | null;
  fund_sig: string | null;
  settle_sig: string | null;
  created_at: string;
  updated_at: string;
};

const toListing = (r: ListingRow): ListingView => ({
  id: r.id,
  sellerAddress: r.seller_address,
  title: r.title,
  description: r.description,
  imageUrl: r.image_url,
  priceUsd: Number(r.price_usd),
  deliveryFeeUsd: Number(r.delivery_fee_usd),
  courierAddress: r.courier_address,
  deliveryWindowMinutes: r.delivery_window_minutes,
  createdAt: r.created_at,
});

const toOrder = (r: OrderRow): OrderMirror => ({
  id: r.id,
  listingId: r.listing_id,
  sellerAddress: r.seller_address,
  buyerAddress: r.buyer_address,
  orderPda: r.order_pda,
  vaultAta: r.vault_ata,
  totalBase: String(r.total_base),
  status: r.status,
  deadline: r.deadline,
  createSig: r.create_sig,
  fundSig: r.fund_sig,
  settleSig: r.settle_sig,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export type NewListing = Omit<ListingRow, "id" | "created_at">;
export type NewOrder = Omit<OrderRow, "created_at" | "updated_at" | "fund_sig" | "settle_sig">;
export type OrderPatch = Partial<Pick<OrderRow, "status" | "fund_sig" | "settle_sig">>;

interface Store {
  insertListing(l: NewListing): Promise<ListingView>;
  getListing(id: string): Promise<ListingView | null>;
  listListingsBySeller(seller: string): Promise<ListingView[]>;
  insertOrder(o: NewOrder): Promise<void>;
  getOrder(id: string): Promise<OrderMirror | null>;
  updateOrder(id: string, patch: OrderPatch): Promise<void>;
  listOrdersBySeller(seller: string): Promise<OrderMirror[]>;
  listOrdersByBuyerForListing(buyer: string, listingId: string): Promise<OrderMirror[]>;
}

class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}
  private check<T>(res: { data: T; error: { message: string } | null }): T {
    if (res.error) throw new Error(`DB: ${res.error.message}`);
    return res.data;
  }
  async insertListing(l: NewListing) {
    return toListing(this.check(await this.db.from("listings").insert(l).select().single()) as ListingRow);
  }
  async getListing(id: string) {
    const r = this.check(await this.db.from("listings").select().eq("id", id).maybeSingle());
    return r ? toListing(r as ListingRow) : null;
  }
  async listListingsBySeller(seller: string) {
    const rows = this.check(
      await this.db.from("listings").select().eq("seller_address", seller).order("created_at", { ascending: false }),
    ) as ListingRow[];
    return rows.map(toListing);
  }
  async insertOrder(o: NewOrder) {
    this.check(await this.db.from("orders").insert(o));
  }
  async getOrder(id: string) {
    const r = this.check(await this.db.from("orders").select().eq("id", id).maybeSingle());
    return r ? toOrder(r as OrderRow) : null;
  }
  async updateOrder(id: string, patch: OrderPatch) {
    this.check(await this.db.from("orders").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
  }
  async listOrdersBySeller(seller: string) {
    const rows = this.check(
      await this.db.from("orders").select().eq("seller_address", seller).order("created_at", { ascending: false }).limit(50),
    ) as OrderRow[];
    return rows.map(toOrder);
  }
  async listOrdersByBuyerForListing(buyer: string, listingId: string) {
    const rows = this.check(
      await this.db
        .from("orders")
        .select()
        .eq("buyer_address", buyer)
        .eq("listing_id", listingId)
        .order("created_at", { ascending: false })
        .limit(20),
    ) as OrderRow[];
    return rows.map(toOrder);
  }
}

/** Dev-only fallback. Single-process, not for production. Lives outside the project so the dev watcher ignores it. */
class FileStore implements Store {
  private dir = process.env.DEV_DB_DIR || join(tmpdir(), "verityx-dev-db");
  private file = join(this.dir, "db.json");
  private read(): { listings: ListingRow[]; orders: OrderRow[] } {
    if (!existsSync(this.file)) return { listings: [], orders: [] };
    return JSON.parse(readFileSync(this.file, "utf8"));
  }
  private write(d: { listings: ListingRow[]; orders: OrderRow[] }) {
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(this.file, JSON.stringify(d, null, 2));
  }
  async insertListing(l: NewListing) {
    const d = this.read();
    const row: ListingRow = { ...l, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    d.listings.push(row);
    this.write(d);
    return toListing(row);
  }
  async getListing(id: string) {
    const r = this.read().listings.find((x) => x.id === id);
    return r ? toListing(r) : null;
  }
  async listListingsBySeller(seller: string) {
    return this.read().listings.filter((x) => x.seller_address === seller).reverse().map(toListing);
  }
  async insertOrder(o: NewOrder) {
    const d = this.read();
    const now = new Date().toISOString();
    d.orders.push({ ...o, fund_sig: null, settle_sig: null, created_at: now, updated_at: now });
    this.write(d);
  }
  async getOrder(id: string) {
    const r = this.read().orders.find((x) => x.id === id);
    return r ? toOrder(r) : null;
  }
  async updateOrder(id: string, patch: OrderPatch) {
    const d = this.read();
    const r = d.orders.find((x) => x.id === id);
    if (r) Object.assign(r, patch, { updated_at: new Date().toISOString() });
    this.write(d);
  }
  async listOrdersBySeller(seller: string) {
    return this.read().orders.filter((x) => x.seller_address === seller).reverse().map(toOrder);
  }
  async listOrdersByBuyerForListing(buyer: string, listingId: string) {
    return this.read()
      .orders.filter((x) => x.buyer_address === buyer && x.listing_id === listingId)
      .reverse()
      .map(toOrder);
  }
}

let _store: Store | null = null;
export function db(): Store {
  if (_store) return _store;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    _store = new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }));
  } else if (process.env.NODE_ENV !== "production") {
    console.warn("[db] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY not set — using a local JSON file store in the OS temp dir (dev only)");
    _store = new FileStore();
  } else {
    throw new Error("Supabase is not configured (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)");
  }
  return _store;
}
