import { useRef, useState, type ChangeEvent, type JSX } from "react";
import type IUploadButtonProps from "../../interface/files/IUploadButtonProps";
import FileService from "../../services/FileService";
import LogTools from "../../tools/LogTools";
import Button from "../Button";
import Icon from "../Icon";

// Picks files and uploads them to the file directory
export default function UploadButton(props: IUploadButtonProps): JSX.Element {
  const picker = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);

  function upload(e: ChangeEvent<HTMLInputElement>): void {
    const formData = new FormData();
    Array.from(e.target.files ?? []).forEach((file) => formData.append("file", file));
    // Otherwise picking the same files again, after a failed upload, changes nothing
    e.target.value = "";

    setIsUploading(true);
    FileService.Upload(formData, props.path)
      .then((response) => {
        if (response?.error) {
          LogTools.setErrorNotification(response.error);
        } else if (response?.message) {
          LogTools.setSuccessNotification(response.message);
        }

        props.onUploaded();
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error))
      .finally(() => setIsUploading(false));
  }

  return (
    <div className="hero-actions">
      <input ref={picker} type="file" multiple hidden aria-label="Files to upload" onChange={upload} />
      <Button variant="glow" disabled={isUploading} onClick={() => picker.current?.click()}>
        <Icon name="upload" />
        {isUploading ? "Uploading…" : "Upload"}
      </Button>
    </div>
  );
}
