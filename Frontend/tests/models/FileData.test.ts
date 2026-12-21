import { describe, expect, it } from "vitest";
import FileTypeEnum from "../../src/enum/files/FileTypeEnum";
import FileData from "../../src/models/FileData";
import { backendUrl, setUpFakeBackend } from "../common/FakeBackend";
import { file } from "../common/Library";

setUpFakeBackend();

describe("constructor", () => {
  it("copies the backend's camelCase fields, turns the creation time into a Date in UTC, and finds the type", () => {
    const data = new FileData({
      name: "Trip.MP4",
      extension: ".MP4",
      sizeInBytes: 2048,
      createdAtUtc: "2026-11-27T12:00:00Z",
      identifier: "abc123",
      fileDirectoryPath: "Videos/2024",
      hasThumbnail: true,
    });

    expect(data).toMatchObject({
      Name: "Trip.MP4",
      Extension: ".MP4",
      Type: FileTypeEnum.Video,
      SizeInBytes: 2048,
      CreatedAtUtc: new Date(Date.UTC(2026, 10, 27, 12, 0, 0)),
      Identifier: "abc123",
      FileDirectoryPath: "Videos/2024",
      HasThumbnail: true,
    });
  });
});

describe("in a list", () => {
  const song = new FileData(file("Music/Live", "song.mp3", 5 * 1024 ** 2));

  it("shows in a row its type, size and date, with the download", () => {
    expect(song.getRow()).toEqual({
      details: ["Audio", "5.0 MB", "2 Dec 2026"],
      detailsTitle: expect.stringMatching(/^Added 2 Dec 2026, /) as string,
      icon: "audio",
      iconCaption: ".mp3",
      downloadAddress: `${backendUrl}/File/GetSingle/Music/Live/id-of-song.mp3`,
    });
  });

  it("shows its thumbnail when the backend may have one", () => {
    const video = new FileData({ ...file("Videos/2024", "trip.mp4"), hasThumbnail: true });

    expect(video.getRow().pictureAddress).toBe(`${backendUrl}/File/GetThumbnail/Videos/2024/id-of-trip.mp4`);
    expect(video.getCard().pictureAddress).toBe(video.getRow().pictureAddress);
  });

  it("shows the same on a card, without the type", () => {
    expect(song.getCard()).toEqual({ ...song.getRow(), details: ["5.0 MB", "2 Dec 2026"] });
  });

  it.each([
    ["covers.zip", "ZIP"],
    ["README", "File"],
    ["dot.", "File"],
  ])("calls %s of no known type %s", (name, typeName) => {
    expect(new FileData(file("Music", name)).getRow().details[0]).toBe(typeName);
  });
});
