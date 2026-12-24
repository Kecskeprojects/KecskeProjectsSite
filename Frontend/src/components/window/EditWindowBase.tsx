import { useState, type JSX } from "react";
import React from "react";
import type IInputForEdit from "../../interface/input/IInputForEdit";
import type IEditWindowBaseProps from "../../interface/window/IEditWindowBaseProps";
import type IWindowButton from "../../interface/window/IWindowButton";
import ResponseObject from "../../models/ResponseObject";
import LogTools from "../../tools/LogTools";
import StyleTools from "../../tools/StyleTools";
import Button from "../Button";
import Dialog from "../Dialog";
import IconButton from "../IconButton";
import InputBase from "../input/InputBase";

export default function EditWindowBase(props: IEditWindowBaseProps): JSX.Element {
  const windowDescription = props.windowDescription;
  // As state, so the fields' callbacks see the values while typing
  const [editedItem, setEditedItem] = useState<Record<string, string>>(() =>
    Object.fromEntries(windowDescription.inputArray.map((input) => [input.name, input.startValue ?? ""])),
  );
  // Until the answer comes the buttons are off, so a double click doesn't send twice
  const [isSending, setIsSending] = useState<boolean>(false);

  function submitHandler(e: React.SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    LogTools.DebugLog("Edited Item:", formData);

    handleAnswer(windowDescription.serviceFunction(formData));
  }

  function handleAnswer(request: Promise<unknown>): void {
    setIsSending(true);
    request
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
    return <InputBase {...input} updatedHandler={inputUpdatedHandler} editedItem={editedItem} key={ind} />;
  }

  function renderExtraButton(button: IWindowButton): JSX.Element {
    return (
      <Button key={button.text} disabled={isSending} onClick={() => handleAnswer(button.serviceFunction())}>
        {button.text}
      </Button>
    );
  }

  function renderWindow(): JSX.Element {
    return (
      <div className={StyleTools.joinClasses("editwindow-base", windowDescription.className)}>
        <header>
          <h1>{windowDescription.title}</h1>
          {props.isDialog ? <IconButton icon="close" label="Close" onClick={props.onClose} /> : <></>}
        </header>
        {windowDescription.lead ? <p className="lead">{windowDescription.lead}</p> : <></>}
        {props.children}
        <form onSubmit={submitHandler}>
          {windowDescription.inputArray.map((input, ind) => {
            return renderInput(input, ind);
          })}
          <Button type="submit" variant="glow" isWide disabled={isSending}>
            {windowDescription.buttonText ?? "Submit"}
          </Button>
        </form>
        {windowDescription.extraButtons ? (
          <footer>{windowDescription.extraButtons.map(renderExtraButton)}</footer>
        ) : (
          <></>
        )}
      </div>
    );
  }

  return props.isDialog ? (
    <Dialog label={windowDescription.title} onClose={() => props.onClose?.()}>
      <div className="dialog-box">{renderWindow()}</div>
    </Dialog>
  ) : (
    renderWindow()
  );
}
