import { useState, type JSX } from "react";
import type IUploadButtonProps from "../../interface/upload/IUploadButtonProps";
import Button from "../Button";
import Icon from "../Icon";
import UploadDialog from "./UploadDialog";

// Opens the dialog for uploading to the file directory
export default function UploadButton(props: IUploadButtonProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  return (
    <>
      <Button variant="glow" onClick={() => setIsOpen(true)}>
        <Icon name="upload" />
        Upload
      </Button>
      {isOpen ? <UploadDialog path={props.path} onClose={() => setIsOpen(false)} /> : <></>}
    </>
  );
}
