import FileTypeEnum from "../../enum/files/FileTypeEnum";
import FileTypes from "../../enum/files/FileTypes";
import EnvironmentTools from "../EnvironmentTools";

export default class FileTools {
  // One of FileTypeEnum. Phones and cameras often name files in upper case (".MP4", ".JPG")
  static getType(extension: string): string {
    const type = Object.keys(FileTypes).find((key) => FileTypes[key].includes(extension.toLowerCase()));
    return type ?? FileTypeEnum.Other;
  }

  // UTF-8, UTF-16 with its mark, or the Central European encoding Windows used before them. The last letter may be cut
  static decodeText(bytes: ArrayBuffer): string {
    const [first, second] = new Uint8Array(bytes);
    if (first === 0xff && second === 0xfe) {
      return new TextDecoder("utf-16le").decode(bytes, { stream: true });
    }

    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes, { stream: true });
    } catch {
      return new TextDecoder("windows-1250").decode(bytes);
    }
  }

  static getBlobChunksByLimit(file: File): Array<Blob> {
    const gbLimit = EnvironmentTools.getFileSizeLimit();
    const byteLimit = FileTools.getGBInBytes(gbLimit);

    const blobs = new Array<Blob>();
    const chunkCount = Math.ceil(file.size / byteLimit);

    // An empty file has no chunks, but is still sent once
    if (chunkCount <= 1) {
      return [file];
    }

    const size = file.size;
    for (let i = 0; i < chunkCount; i++) {
      const start = i * byteLimit;
      const end = (i + 1) * byteLimit;

      const realEnd = size < end ? size : end;

      blobs.push(file.slice(start, realEnd, file.type));
    }

    return blobs;
  }

  static getGBInBytes(gb: number): number {
    return gb * 1024.0 * 1024.0 * 1024.0;
  }

  static getFileData(formData: FormData): Array<File> | undefined {
    const files = [];
    for (const data of formData) {
      if (data[1] instanceof File) {
        files.push(data[1]);
      }
    }
    return files;
  }

  static getFileUploadData(formData: FormData, file: File): FormData {
    const newFormData = new FormData();
    newFormData.append("fileName", file.name);

    for (const data of formData) {
      if (data[1] instanceof File) {
        continue;
      }
      newFormData.append(data[0], data[1]);
    }

    return newFormData;
  }
}
