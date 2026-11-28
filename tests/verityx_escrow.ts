import * as anchor from "@anchor-lang/core";
import { BN, Program } from "@anchor-lang/core";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createMint,
  getAccount,
  getAssociatedTokenAddressSync,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  transfer,
} from "@solana/spl-token";
import { randomBytes } from "crypto";
import { assert } from "chai";
import { VerityxEscrow } from "../target/types/verityx_escrow";

// Run with `npm test` (builds with the `short-deadline` feature: MIN_DEADLINE_SECS = 2).

const USDC = (n: number) => Math.round(n * 1_000_000);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function expectError(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    const s = String(e) + JSON.stringify((e as { logs?: string[] }).logs ?? []);
    assert.include(s, code, `expected ${code}, got: ${s.slice(0, 400)}`);
    return;
  }
  assert.fail(`expected error ${code}, but the call succeeded`);
}

describe("verityx_escrow", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.verityxEscrow as Program<VerityxEscrow>;
  const conn = provider.connection;
  const authority = (provider.wallet as anchor.Wallet).payer; // relayer = admin in tests

  const treasury = Keypair.generate();
  const seller = Keypair.generate();
  const buyer = Keypair.generate();
  const courier = Keypair.generate();
  const stranger = Keypair.generate();
  let mint: PublicKey;
  let otherMint: PublicKey;
  let buyerAta: PublicKey;

  const [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);
  const orderPda = (id: Buffer) =>
    PublicKey.findProgramAddressSync([Buffer.from("order"), id], program.programId)[0];
  const profilePda = (s: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from("seller"), s.toBuffer()], program.programId)[0];
  const ata = (owner: PublicKey, m = mint) => getAssociatedTokenAddressSync(m, owner, true);
  const balance = async (owner: PublicKey) => {
    try {
      return Number((await getAccount(conn, ata(owner))).amount);
    } catch {
      return 0;
    }
  };
  const now = () => Math.floor(Date.now() / 1000);

  type Made = { id: Buffer; order: PublicKey; vault: PublicKey; deliveryKey: Keypair; total: number };

  async function createOrder(opts: {
    price?: number;
    courierFee?: number;
    deadlineIn?: number;
    withCourier?: boolean;
    signer?: Keypair;
    mintOverride?: PublicKey;
  } = {}): Promise<Made> {
    const price = opts.price ?? USDC(40);
    const courierFee = opts.courierFee ?? USDC(3);
    const id = randomBytes(16);
    const order = orderPda(id);
    const m = opts.mintOverride ?? mint;
    const vault = getAssociatedTokenAddressSync(m, order, true);
    const deliveryKey = Keypair.generate();
    const signer = opts.signer ?? authority;
    await program.methods
      .createOrder(
        Array.from(id),
        new BN(price),
        new BN(courierFee),
        new BN(now() + (opts.deadlineIn ?? 3600)),
        deliveryKey.publicKey,
        opts.withCourier === false ? null : courier.publicKey,
      )
      .accountsPartial({
        authority: signer.publicKey,
        config: configPda,
        seller: seller.publicKey,
        buyer: buyer.publicKey,
        mint: m,
        order,
        vault,
        sellerProfile: profilePda(seller.publicKey),
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers(signer === authority ? [] : [signer])
      .rpc();
    return { id, order, vault, deliveryKey, total: price + courierFee };
  }

  async function deposit(o: Made, amount = o.total) {
    await transfer(conn, authority, buyerAta, o.vault, buyer, amount);
  }

  const markFunded = (o: Made) =>
    program.methods
      .markFunded()
      .accountsPartial({ payer: authority.publicKey, order: o.order, mint, vault: o.vault, tokenProgram: TOKEN_PROGRAM_ID })
      .rpc();

  function confirm(
    o: Made,
    opts: { signer?: Keypair; withCourier?: boolean; sellerOwner?: PublicKey } = {},
  ) {
    const withCourier = opts.withCourier ?? true;
    const sellerOwner = opts.sellerOwner ?? seller.publicKey;
    const signer = opts.signer ?? o.deliveryKey;
    return program.methods
      .confirmDelivery()
      .accountsPartial({
        payer: authority.publicKey,
        deliverySigner: signer.publicKey,
        config: configPda,
        order: o.order,
        mint,
        vault: o.vault,
        sellerOwner,
        treasuryOwner: treasury.publicKey,
        buyerOwner: buyer.publicKey,
        courierOwner: withCourier ? courier.publicKey : null,
        sellerToken: ata(sellerOwner),
        treasuryToken: ata(treasury.publicKey),
        buyerToken: ata(buyer.publicKey),
        courierToken: withCourier ? ata(courier.publicKey) : null,
        sellerProfile: profilePda(seller.publicKey),
        authorityReceiver: authority.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([signer])
      .rpc();
  }

  const refund = (o: Made) =>
    program.methods
      .refund()
      .accountsPartial({
        payer: authority.publicKey,
        config: configPda,
        order: o.order,
        mint,
        vault: o.vault,
        buyerOwner: buyer.publicKey,
        buyerToken: ata(buyer.publicKey),
        sellerProfile: profilePda(seller.publicKey),
        authorityReceiver: authority.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

  const cancel = (o: Made, signer = authority) =>
    program.methods
      .cancelOrder()
      .accountsPartial({
        authority: signer.publicKey,
        config: configPda,
        order: o.order,
        mint,
        vault: o.vault,
        buyerOwner: buyer.publicKey,
        buyerToken: ata(buyer.publicKey),
        sellerProfile: profilePda(seller.publicKey),
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers(signer === authority ? [] : [signer])
      .rpc();

  const profile = () => program.account.sellerProfile.fetch(profilePda(seller.publicKey));
  const status = async (o: Made) => Object.keys((await program.account.order.fetch(o.order)).status)[0];

  before(async () => {
    const sig = await conn.requestAirdrop(stranger.publicKey, LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
    mint = await createMint(conn, authority, authority.publicKey, null, 6);
    otherMint = await createMint(conn, authority, authority.publicKey, null, 6);
    buyerAta = (await getOrCreateAssociatedTokenAccount(conn, authority, mint, buyer.publicKey)).address;
    await mintTo(conn, authority, mint, buyerAta, authority, USDC(10_000));

    await expectError(
      program.methods
        .initializeConfig(1_001)
        .accountsPartial({ admin: authority.publicKey, config: configPda, authority: authority.publicKey, treasury: treasury.publicKey, mint })
        .rpc(),
      "FeeTooHigh",
    );
    await program.methods
      .initializeConfig(150)
      .accountsPartial({ admin: authority.publicKey, config: configPda, authority: authority.publicKey, treasury: treasury.publicKey, mint })
      .rpc();
  });

  it("config: stores values; only admin can update; fee cap enforced", async () => {
    const cfg = await program.account.config.fetch(configPda);
    assert.equal(cfg.feeBps, 150);
    assert.ok(cfg.authority.equals(authority.publicKey));
    assert.ok(cfg.treasury.equals(treasury.publicKey));
    assert.ok(cfg.mint.equals(mint));
    await expectError(
      program.methods.updateConfig(null, null, 200).accountsPartial({ admin: stranger.publicKey, config: configPda }).signers([stranger]).rpc(),
      "Unauthorized",
    );
    await expectError(
      program.methods.updateConfig(null, null, 5_000).accountsPartial({ admin: authority.publicKey, config: configPda }).rpc(),
      "FeeTooHigh",
    );
  });

  it("happy path with courier: atomic split, reputation, vault closed", async () => {
    const o = await createOrder();
    const ord = await program.account.order.fetch(o.order);
    assert.equal(ord.platformFee.toNumber(), USDC(0.6));
    assert.equal(ord.total.toNumber(), USDC(43));
    assert.equal(await status(o), "created");

    await deposit(o);
    await markFunded(o);
    assert.equal(await status(o), "funded");

    const before = await profile();
    await confirm(o);
    assert.equal(await balance(seller.publicKey), USDC(39.4));
    assert.equal(await balance(courier.publicKey), USDC(3));
    assert.equal(await balance(treasury.publicKey), USDC(0.6));
    assert.isNull(await conn.getAccountInfo(o.vault), "vault should be closed");
    assert.equal(await status(o), "delivered");
    const after = await profile();
    assert.equal(after.deliveredCount, before.deliveredCount + 1);
    assert.equal(after.volume.toNumber(), before.volume.toNumber() + USDC(40));

    // invariant 4: no instruction works twice
    await expectError(confirm(o), "");
  });

  it("no courier: courier fee goes to seller; overpayment returns to buyer", async () => {
    const sellerBefore = await balance(seller.publicKey);
    const buyerBefore = await balance(buyer.publicKey);
    const o = await createOrder({ withCourier: false });
    await deposit(o, o.total + USDC(1)); // overpay by 1 USDC
    await markFunded(o);
    await expectError(confirm(o, { withCourier: true }), "WrongCourier");
    await confirm(o, { withCourier: false });
    assert.equal((await balance(seller.publicKey)) - sellerBefore, USDC(39.4 + 3));
    assert.equal(buyerBefore - (await balance(buyer.publicKey)), o.total);
  });

  it("confirm fails without the delivery key signature", async () => {
    const o = await createOrder();
    await deposit(o);
    await markFunded(o);
    await expectError(confirm(o, { signer: Keypair.generate() }), "WrongDeliveryKey");
  });

  it("order with courier requires courier accounts", async () => {
    const o = await createOrder();
    await deposit(o);
    await markFunded(o);
    await expectError(confirm(o, { withCourier: false }), "WrongCourier");
  });

  it("relayer cannot redirect seller payout to another owner", async () => {
    const o = await createOrder();
    await deposit(o);
    await markFunded(o);
    await expectError(confirm(o, { sellerOwner: stranger.publicKey }), "ConstraintAddress");
  });

  it("mark_funded fails on partial deposit, then works; can't be repeated", async () => {
    const o = await createOrder();
    await deposit(o, o.total - 1);
    await expectError(markFunded(o), "InsufficientDeposit");
    await deposit(o, 1);
    await markFunded(o);
    await expectError(markFunded(o), "InvalidStatus");
  });

  it("confirm before funding fails", async () => {
    const o = await createOrder();
    await deposit(o);
    await expectError(confirm(o), "InvalidStatus");
  });

  it("refund: fails before deadline; after deadline returns everything; final", async () => {
    const buyerBefore = await balance(buyer.publicKey);
    const before = await profile();
    const o = await createOrder({ deadlineIn: 4 });
    await deposit(o);
    await markFunded(o);
    await expectError(refund(o), "DeadlineNotReached");
    await sleep(6_000);
    await refund(o);
    assert.equal(await balance(buyer.publicKey), buyerBefore);
    assert.isNull(await conn.getAccountInfo(o.vault));
    assert.equal(await status(o), "refunded");
    assert.equal((await profile()).refundedCount, before.refundedCount + 1);
    await expectError(confirm(o), "");
    await expectError(refund(o), "");
  });

  it("refund of an unfunded expired order doesn't hurt reputation", async () => {
    const before = await profile();
    const o = await createOrder({ deadlineIn: 3 });
    await sleep(5_000);
    await refund(o);
    assert.equal(await status(o), "refunded");
    assert.equal((await profile()).refundedCount, before.refundedCount);
  });

  it("cancel: non-authority rejected; authority refunds buyer any time", async () => {
    const buyerBefore = await balance(buyer.publicKey);
    const before = await profile();
    const o = await createOrder();
    await deposit(o);
    await markFunded(o);
    await expectError(cancel(o, stranger), "Unauthorized");
    await cancel(o);
    assert.equal(await balance(buyer.publicKey), buyerBefore);
    assert.equal(await status(o), "cancelled");
    assert.equal((await profile()).cancelledCount, before.cancelledCount + 1);
    await expectError(confirm(o), "");
  });

  it("create_order validation", async () => {
    await expectError(createOrder({ signer: stranger }), "Unauthorized");
    await expectError(createOrder({ mintOverride: otherMint }), "WrongMint");
    await expectError(createOrder({ price: 0 }), "InvalidAmount");
    await expectError(createOrder({ deadlineIn: 0 }), "InvalidDeadline");
    await expectError(createOrder({ deadlineIn: 31 * 24 * 3600 }), "InvalidDeadline");
  });
});
