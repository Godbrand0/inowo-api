import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "../src/lib/logger";
import { requestLogger } from "../src/middleware/requestLogger";

// A bare app with only the logger mounted, so nothing else can change what
// gets logged for these requests.
function appWithLogger() {
  const app = express();
  app.use(requestLogger);
  app.get("/echo", (_req, res) => {
    res.json({ ok: true });
  });
  return app;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("requestLogger", () => {
  it("logs method, URL, status and elapsed time once the response finishes", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});

    await request(appWithLogger()).get("/echo");

    await vi.waitFor(() => expect(info).toHaveBeenCalledTimes(1));
    expect(info.mock.calls[0][0]).toMatch(/^GET \/echo 200 — \d+\.\d+ms$/);
  });

  // Documents what the logger writes today: the log line uses the full
  // originalUrl, so the query string is logged verbatim with no redaction.
  // No query parameter is sensitive at present. If one ever is, redact it in
  // requestLogger first and update this expectation to match.
  it("logs the query string verbatim, with no redaction", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});

    await request(appWithLogger()).get("/echo?owner=GABC&apiKey=secret");

    await vi.waitFor(() => expect(info).toHaveBeenCalledTimes(1));
    expect(info.mock.calls[0][0]).toMatch(
      /^GET \/echo\?owner=GABC&apiKey=secret 200 — \d+\.\d+ms$/
    );
  });
});
