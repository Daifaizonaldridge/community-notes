import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
}));

vi.mock("../src/config/upstash.js", () => ({
  default: { limit: mocks.limit },
}));

import rateLimiter from "../src/middleware/rateLimiter.js";

function mockRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("rateLimiter middleware", () => {
  it("calls next() when the request is within the limit", async () => {
    mocks.limit.mockResolvedValue({ success: true });
    const next = vi.fn();

    await rateLimiter({}, mockRes(), next);

    expect(mocks.limit).toHaveBeenCalledWith("my-rate-limit");
    expect(next).toHaveBeenCalledWith();
  });

  it("returns 429 when the limit is exceeded", async () => {
    mocks.limit.mockResolvedValue({ success: false });
    const res = mockRes();
    const next = vi.fn();

    await rateLimiter({}, res, next);

    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith({
      message: "Too many requests, please try again later.",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("forwards limiter errors to the error handler", async () => {
    const error = new Error("redis unavailable");
    mocks.limit.mockRejectedValue(error);
    const next = vi.fn();

    await rateLimiter({}, mockRes(), next);

    expect(next).toHaveBeenCalledWith(error);
  });
});
