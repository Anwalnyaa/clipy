import { describe, expect, it } from "vitest";
import { audioTrackArgs, NoAudioTrackError } from "../src/audio.js";

// These run without ffmpeg: audioTrackArgs only builds the argument list, so
// the track-picking rules are checked here even on a machine that cannot
// decode audio.

describe("audioTrackArgs", () => {
  it("takes one track, padded to the start of the recording, and maps it", () => {
    expect(audioTrackArgs("in.mp4", 1, 3)).toEqual([
      "-filter_complex",
      "[0:a:1]aresample=first_pts=0[a1]",
      "-map",
      "[a1]",
    ]);
  });

  it("treats \"mix\" over a single track as that track, with no amix", () => {
    expect(audioTrackArgs("in.mp4", "mix", 1)).toEqual(audioTrackArgs("in.mp4", 0, 1));
  });

  it("mixes every track at its own level and runs as long as the longest", () => {
    const [flag, graph, map, label] = audioTrackArgs("in.mp4", "mix", 3);
    expect(flag).toBe("-filter_complex");
    expect(map).toBe("-map");
    expect(label).toBe("[mix]");
    for (const i of [0, 1, 2]) expect(graph).toContain(`[0:a:${i}]aresample=first_pts=0[a${i}]`);
    expect(graph).toContain("[a0][a1][a2]amix=inputs=3:duration=longest:normalize=0[mix]");
  });

  it("accepts the last track and the first", () => {
    expect(audioTrackArgs("in.mp4", 0, 2)).toContain("[a0]");
    expect(audioTrackArgs("in.mp4", 1, 2)).toContain("[a1]");
  });

  it("names the file and the track count when the track does not exist", () => {
    expect(() => audioTrackArgs("in.mp4", 2, 2)).toThrow(
      "in.mp4 has 2 audio tracks, so there is no audio track 2 (tracks are numbered from 0)",
    );
  });

  it("says \"1 audio track\" in the singular", () => {
    expect(() => audioTrackArgs("in.mp4", 1, 1)).toThrow(/has 1 audio track, so there is no audio track 1/);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("refuses %s as a track", (track) => {
    expect(() => audioTrackArgs("in.mp4", track, 3)).toThrow(/whole number from 0/);
  });

  it("reports a file with no audio as NoAudioTrackError, for a number and for \"mix\"", () => {
    expect(() => audioTrackArgs("silent.mp4", 0, 0)).toThrow(NoAudioTrackError);
    expect(() => audioTrackArgs("silent.mp4", "mix", 0)).toThrow("silent.mp4 has no audio track to transcribe");
  });

  it("checks the track value before it counts the tracks", () => {
    // A bad track is the caller's mistake, so it wins over "no audio track".
    expect(() => audioTrackArgs("silent.mp4", -1, 0)).toThrow(/whole number from 0/);
  });
});
