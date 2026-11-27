import { useState, type JSX } from "react";
import React from "react";
import type IEditWindowBaseProps from "../../interface/IEditWIndowBaseProps";
import type IInputForEdit from "../../interface/IInputForEdit";
import type IWindowDescription from "../../interface/IWindowDescription";
import ResponseObject from "../../models/ResponseObject";
import LogTools from "../../tools/LogTools";
import InputBase from "../input/InputBase";

export default function EditWindowBase<
  windowDescriptionType extends IWindowDescription,
>(props: IEditWindowBaseProps<windowDescriptionType>): JSX.Element {
  const windowDescription = new props.windowDescriptionClass();
  // What has been entered so far, by field name. State, so every change renders the fields again and their validation,
  // isHidden and isDisabled callbacks see the values as they are now
  const [editedItem, setEditedItem] = useState<Record<string, string>>({});

  function submitHandler(e: React.SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    LogTools.DebugLog("Edited Item:", formData);

    windowDescription
      .serviceFunction(formData)
      .then((res) => {
        // Only the backend's answer itself, not a model a service built from it (AccountService.Login gives a
        // UserData). BaseService has shown an error already, so only a success message is shown here, or that the
        // answer held nothing at all
        if (res instanceof ResponseObject) {
          if (res.message) {
            LogTools.setSuccessNotification(res.message);
          } else if (!res.error && (res.content === undefined || res.content === null)) {
            LogTools.setErrorNotification("Server error!");
          }
        }

        props.responseHandler(res);
      })
      .catch((error) => {
        LogTools.setErrorNotification(error?.message ?? error);
      });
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

  const classNames =
    "editwindow-base" +
    (windowDescription.className ? ` ${windowDescription.className}` : "");

  return (
    <div className={classNames}>
      <h1>{windowDescription.title}</h1>
      <form id={windowDescription.title} onSubmit={submitHandler}>
        {windowDescription.inputArray.map((input, ind) => {
          return renderInput(input, ind);
        })}
      </form>
      <button type="submit" form={windowDescription.title}>
        {windowDescription.buttonText ?? "Submit"}
      </button>
    </div>
  );
}
