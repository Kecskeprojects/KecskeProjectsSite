import { useState, type JSX } from "react";
import React from "react";
import type IInputForEdit from "../../interface/input/IInputForEdit";
import type IEditWindowBaseProps from "../../interface/window/IEditWindowBaseProps";
import type IWindowDescription from "../../interface/window/IWindowDescription";
import ResponseObject from "../../models/ResponseObject";
import LogTools from "../../tools/LogTools";
import StyleTools from "../../tools/StyleTools";
import Button from "../Button";
import InputBase from "../input/InputBase";

export default function EditWindowBase<
  windowDescriptionType extends IWindowDescription,
>(props: IEditWindowBaseProps<windowDescriptionType>): JSX.Element {
  const windowDescription = new props.windowDescriptionClass();
  // The values entered so far, as state, so the fields' callbacks see them while typing
  const [editedItem, setEditedItem] = useState<Record<string, string>>({});
  // Until the answer comes the button is off, so a double click doesn't send the form twice
  const [isSending, setIsSending] = useState<boolean>(false);

  function submitHandler(e: React.SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    LogTools.DebugLog("Edited Item:", formData);

    setIsSending(true);
    windowDescription
      .serviceFunction(formData)
      .then((res) => {
        // BaseService shows the errors, so only a success message, or an empty answer, is shown here
        if (res instanceof ResponseObject) {
          if (res.message) {
            LogTools.setSuccessNotification(res.message);
          } else if (!res.error && (res.content === undefined || res.content === null)) {
            LogTools.setErrorNotification("Server error!");
          }
        }

        props.responseHandler(res);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error))
      .finally(() => setIsSending(false));
  }

  function inputUpdatedHandler(key: string, value: string): void {
    setEditedItem((current) => ({ ...current, [key]: value }));
  }

  function renderInput(input: IInputForEdit, ind: number): JSX.Element {
    return (
      <InputBase
        {...input}
        updatedHandler={inputUpdatedHandler}
        editedItem={editedItem}
        key={ind}
      />
    );
  }

  return (
    <div className={StyleTools.joinClasses("editwindow-base", windowDescription.className)}>
      <h1>{windowDescription.title}</h1>
      {windowDescription.lead ? <p className="lead">{windowDescription.lead}</p> : <></>}
      <form onSubmit={submitHandler}>
        {windowDescription.inputArray.map((input, ind) => {
          return renderInput(input, ind);
        })}
        <Button type="submit" variant="glow" isWide disabled={isSending}>
          {windowDescription.buttonText ?? "Submit"}
        </Button>
      </form>
    </div>
  );
}
