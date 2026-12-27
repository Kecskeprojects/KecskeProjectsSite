import type { MoviElement } from "movi-player/element/slim";
import { describe, expect, it, vi } from "vitest";
import MoviTools from "../../src/tools/MoviTools";

// Each of its seeks runs until the test ends it
class FakePlayer {
  started: Array<number> = [];
  ends: Array<(error?: Error) => void> = [];

  seek(seconds: number): Promise<void> {
    this.started.push(seconds);
    return new Promise((resolve, reject) => this.ends.push((error) => (error ? reject(error) : resolve())));
  }
}

function createPlayer(): FakePlayer {
  const player = new FakePlayer();
  const element = Object.assign(new EventTarget(), { player }) as unknown as MoviElement;
  MoviTools.keepSeeksApart(element);
  // Movi raises it many times, also for the same player
  element.dispatchEvent(new Event("statechange"));
  element.dispatchEvent(new Event("statechange"));
  return player;
}

describe("wakeSoundOnPlay", () => {
  it.each([
    ["playing", 1],
    ["buffering", 0],
    ["paused", 0],
  ])("for the state %s, wakes the sound %i times, whether it seems awake or not", (state, times) => {
    const audioContext = { state: "running", resume: vi.fn(() => Promise.resolve()) };
    const player = { getState: () => state, audioRenderer: { audioContext } };
    const element = Object.assign(new EventTarget(), { player }) as unknown as MoviElement;
    MoviTools.wakeSoundOnPlay(element);

    element.dispatchEvent(new Event("statechange"));

    expect(audioContext.resume).toHaveBeenCalledTimes(times);
  });
});

describe("keepSeeksApart", () => {
  it("starts a seek at once if none is running", () => {
    const player = createPlayer();

    void player.seek(10);

    expect(player.started).toEqual([10]);
  });

  it("starts only the last of the seeks asked for meanwhile, once the running one has ended", async () => {
    const player = createPlayer();
    void player.seek(10);
    const skipped = player.seek(20);
    void player.seek(30);
    expect(player.started).toEqual([10]);

    player.ends[0]();
    await skipped;

    await vi.waitFor(() => expect(player.started).toEqual([10, 30]));
  });

  it("goes on after a seek that failed, and gives its error to whoever asked for it", async () => {
    const player = createPlayer();
    const failed = player.seek(10);
    void player.seek(20);
    expect(player.started).toEqual([10]);

    player.ends[0](new Error("Demuxer not opened"));

    await expect(failed).rejects.toThrow("Demuxer not opened");
    await vi.waitFor(() => expect(player.started).toEqual([10, 20]));
  });
});
