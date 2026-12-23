import { describe, expect, it } from "vitest";
import FileTypeEnum from "../../../src/enum/files/FileTypeEnum";
import FileTools from "../../../src/tools/files/FileTools";

describe("getType", () => {
  it.each([
    [".mp4", FileTypeEnum.Video],
    [".MKV", FileTypeEnum.Video],
    [".JPG", FileTypeEnum.Image],
    [".flac", FileTypeEnum.Audio],
    [".srt", FileTypeEnum.Text],
    [".zip", FileTypeEnum.Other],
    ["", FileTypeEnum.Other],
  ])("takes a file ending in '%s' for %s", (extension, type) => {
    expect(FileTools.getType(extension)).toBe(type);
  });
});

describe("decodeText", () => {
  const text = "Árvíztűrő\n";
  const utf8 = [...new TextEncoder().encode(text)];

  it.each([
    ["UTF-8", utf8],
    ["UTF-8 with its mark", [0xef, 0xbb, 0xbf, ...utf8]],
    ["UTF-16 with its mark", [0xff, 0xfe, ...Array.from(text).flatMap((letter) => [letter.charCodeAt(0) & 0xff, letter.charCodeAt(0) >> 8])]],
    ["the older Central European encoding", [0xc1, 0x72, 0x76, 0xed, 0x7a, 0x74, 0xfb, 0x72, 0xf5, 0x0a]],
  ])("reads %s", (_, bytes) => {
    expect(FileTools.decodeText(Uint8Array.from(bytes).buffer)).toBe(text);
  });

  // The preview ends after a number of bytes, not of letters
  it("leaves out a letter cut in half at the end", () => {
    expect(FileTools.decodeText(Uint8Array.from(utf8.slice(0, 8)).buffer)).toBe("Árvízt");
    expect(FileTools.decodeText(Uint8Array.from(utf8.slice(0, 9)).buffer)).toBe("Árvízt");
  });
});
