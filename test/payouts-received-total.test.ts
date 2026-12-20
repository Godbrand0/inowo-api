import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openIndexerDb, type IndexerDb } from "../src/indexer/store";
import { RECIPIENT } from "./indexer/fixtures";

vi.mock("../src/lib/stellar", () => ({
  simulateContractCall: vi.fn(),
  rpcCacheStats: () => ({ hits: 0, misses: 0, size: 0, ttlMs: 0 }),
}));

let indexerDb: IndexerDb;
const { getIndexerDb } = vi.hoisted(() => ({ getIndexerDb: vi.fn() }));
vi.mock("../src/lib/indexerDb", () => ({ getIndexerDb: () => getIndexerDb() }));

import { createApp } from "../src/app";

const app = createApp();

function insertPayout(
  db: IndexerDb,
  row: { id: string; eventId: number; recipient: string; amount: string }
) {
  db.raw
    .prepare(
      `INSERT INTO funds_released
         (id, ledger, ledger_closed_at, tx_hash, event_id, recipient, payout_id, line_id, amount, memo)
       VALUES (@id, 1000, '2026-01-01T00:00:00Z', @tx, @event_id, @recipient, 0, 0, @amount, 'Payout')`
    )
    .run({
      id: row.id,
      tx: `tx-${row.id}`,
      event_id: row.eventId,
      recipient: row.recipient,
      amount: row.amount,
    });
}

beforeEach(() => {
  indexerDb = openIndexerDb(":memory:");
  getIndexerDb.mockReturnValue(indexerDb);
});

describe("GET /api/addresses/:address/payouts-received-total", () => {
  it("400s for an address that isn't a valid Stellar public key", async () => {
    const res = await request(app).get("/api/addresses/not-an-address/payouts-received-total");

    expect(res.status).toBe(400);
  });

  it("returns zero for an address that has received no payouts", async () => {
    const res = await request(app).get(`/api/addresses/${RECIPIENT}/payouts-received-total`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ address: RECIPIENT, total_received: "0" });
  });

  it("sums payouts received across multiple events and ignores other recipients", async () => {
    insertPayout(indexerDb, {
      id: "f1",
      eventId: 0,
      recipient: RECIPIENT,
      amount: "25000000",
    });
    insertPayout(indexerDb, {
      id: "f2",
      eventId: 1,
      recipient: RECIPIENT,
      amount: "15000000",
    });
    insertPayout(indexerDb, {
      id: "f3",
      eventId: 2,
      recipient: "GOTHER",
      amount: "99000000",
    });

    const res = await request(app).get(`/api/addresses/${RECIPIENT}/payouts-received-total`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ address: RECIPIENT, total_received: "40000000" });
  });
});
