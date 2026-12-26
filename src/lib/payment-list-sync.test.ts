import { afterEach, describe, expect, it, vi } from "vitest";
import { startPaymentListSync } from "./payment-list-sync";

afterEach(() => vi.useRealTimers());

describe("paid list read-only synchronization", () => {
  it("keeps the initial list but never automatically refreshes while paused", async () => {
    vi.useFakeTimers();
    const events = new EventTarget();
    const read = vi.fn(async () => {});
    const sync = startPaymentListSync(read, 3000, events, () => true, false);
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    for (const event of ["online", "focus", "visibilitychange"]) events.dispatchEvent(new Event(event));
    await vi.advanceTimersByTimeAsync(60000);
    expect(read).toHaveBeenCalledTimes(1);
    sync.stop();
  });

  it("reads new simultaneous confirmations automatically without duplicate refreshes", async () => {
    vi.useFakeTimers();
    let records = ["existing"];
    let displayed: string[] = [];
    const read = vi.fn(async () => { displayed = [...records]; });
    const sync = startPaymentListSync(read, 3000, new EventTarget(), () => true);
    await vi.advanceTimersByTimeAsync(0);
    expect(displayed).toEqual(["existing"]);
    records = ["newest", "new", "existing"];
    await vi.advanceTimersByTimeAsync(3000);
    expect(displayed).toEqual(["newest", "new", "existing"]);
    expect(read).toHaveBeenCalledTimes(2);
    sync.stop();
  });

  it("coalesces reconnect signals and never overlaps reads", async () => {
    vi.useFakeTimers();
    const events = new EventTarget();
    let release!: () => void;
    const read = vi.fn(() => new Promise<void>((resolve) => { release = resolve; }));
    const sync = startPaymentListSync(read, 3000, events, () => true);
    for (const event of ["online", "focus", "visibilitychange"]) events.dispatchEvent(new Event(event));
    expect(read).toHaveBeenCalledTimes(1);
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(2);
    sync.stop();
    release();
    await vi.advanceTimersByTimeAsync(6000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("recovers a lost refresh after failure without changing stored records", async () => {
    vi.useFakeTimers();
    const stored = Object.freeze([{ id: "historical", amount: 9000, paidAt: "2026-12-01" }]);
    const before = JSON.stringify(stored);
    const read = vi.fn().mockRejectedValueOnce(new Error("disconnected")).mockResolvedValue(stored);
    const sync = startPaymentListSync(read, 3000, new EventTarget(), () => true);
    await vi.advanceTimersByTimeAsync(3000);
    expect(read).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(stored)).toBe(before);
    sync.stop();
  });

  it("resumes immediately after a hidden tab and removes listeners on exit", async () => {
    vi.useFakeTimers();
    const events = new EventTarget();
    let visible = true;
    const read = vi.fn(async () => {});
    const sync = startPaymentListSync(read, 3000, events, () => visible);
    await vi.advanceTimersByTimeAsync(0);
    visible = false;
    await vi.advanceTimersByTimeAsync(6000);
    expect(read).toHaveBeenCalledTimes(1);
    visible = true;
    events.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(2);
    sync.stop();
    events.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(6000);
    expect(read).toHaveBeenCalledTimes(2);
  });
});