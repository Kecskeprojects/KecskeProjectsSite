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
      fileDirectoryPath: "Videos/2024",
      hasThumbnail: true,
      lengthInSeconds: 3933.9,
      width: 1920,
      height: 1080,
    });

    expect(data).toMatchObject({
      Name: "Trip.MP4",
      Extension: ".MP4",
      Type: FileTypeEnum.Video,
      SizeInBytes: 2048,
      CreatedAtUtc: new Date(Date.UTC(2026, 10, 27, 12, 0, 0)),
      FileDirectoryPath: "Videos/2024",
      HasThumbnail: true,
      LengthInSeconds: 3933.9,
      Width: 1920,
      Height: 1080,
    });
  });
});

describe("in a list", () => {
  const song = new FileData(file("Music/Live", "song.mp3", 5 * 1024 ** 2));

  it("shows in a row its type, size and date, opens in the viewer, and has the download", () => {
    expect(song.getRow()).toEqual({
      details: ["Audio", "5.0 MB", "2 Dec 2026"],
      detailsTitle: expect.stringMatching(/^Added 2 Dec 2026, /) as string,
      icon: "audio",
      iconCaption: ".mp3",
      address: "/files/Music/Live?file=song.mp3",
      downloadAddress: `${backendUrl}/File/GetSingle/Music/Live?fileName=song.mp3`,
    });
  });

  it("shows its thumbnail when the backend may have one", () => {
    const video = new FileData({ ...file("Videos/2024", "trip.mp4"), hasThumbnail: true });

    expect(video.getRow().pictureAddress).toBe(`${backendUrl}/File/GetThumbnail/Videos/2024?fileName=trip.mp4`);
    expect(video.getCard().pictureAddress).toBe(video.getRow().pictureAddress);
  });

  it("shows a video's length once the backend knows it", () => {
    const video = new FileData({ ...file("Videos", "trip.mp4", 5 * 1024 ** 2), lengthInSeconds: 3933.9, width: 1920, height: 1080 });

    expect(video.getRow().details).toEqual(["Video", "1:05:34", "5.0 MB", "2 Dec 2026"]);
    expect(video.getCard().details).toEqual(["1:05:34", "5.0 MB", "2 Dec 2026"]);
  });

  it("shows a picture's size once the backend knows it", () => {
    const picture = new FileData({ ...file("Photos", "beach.jpg", 5 * 1024 ** 2), width: 4032, height: 3024 });

    expect(picture.getRow().details).toEqual(["Image", "4032 × 3024", "5.0 MB", "2 Dec 2026"]);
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
