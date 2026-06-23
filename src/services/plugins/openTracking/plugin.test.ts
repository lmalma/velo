import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./config", () => ({ getTrackingBaseUrl: vi.fn() }));
vi.mock("./db", () => ({ recordTrackingPixel: vi.fn(async () => {}) }));

import { openTrackingPlugin } from "./plugin";
import { getTrackingBaseUrl } from "./config";
import { recordTrackingPixel } from "./db";

const baseCtx = { html: "<p>hi</p>", to: ["a@b.com"], subject: "S", accountId: "acc" };

const mockedBaseUrl = vi.mocked(getTrackingBaseUrl);
const mockedRecord = vi.mocked(recordTrackingPixel);

describe("openTrackingPlugin", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is a no-op when no base URL is configured", async () => {
    mockedBaseUrl.mockResolvedValue(null);
    const out = await openTrackingPlugin.transformOutgoingHtml!(baseCtx);
    expect(out).toBe(baseCtx.html);
    expect(mockedRecord).not.toHaveBeenCalled();
  });

  it("appends a pixel and records the mapping when configured", async () => {
    mockedBaseUrl.mockResolvedValue("https://t.example.com");
    const out = await openTrackingPlugin.transformOutgoingHtml!(baseCtx);
    expect(out.startsWith(baseCtx.html)).toBe(true);
    expect(out).toContain("/p/");
    expect(out).toContain(".gif");
    expect(mockedRecord).toHaveBeenCalledOnce();
  });

  it("uses the provided messageRef as the token", async () => {
    mockedBaseUrl.mockResolvedValue("https://t.example.com");
    await openTrackingPlugin.transformOutgoingHtml!({ ...baseCtx, messageRef: "tok123" });
    expect(mockedRecord).toHaveBeenCalledWith(expect.objectContaining({ token: "tok123" }));
  });

  it("ships disabled by default", () => {
    expect(openTrackingPlugin.defaultEnabled).toBe(false);
  });
});
