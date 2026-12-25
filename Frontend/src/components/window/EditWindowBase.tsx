import { useState, type JSX } from "react";
import React from "react";
import type IInputForEdit from "../../interface/input/IInputForEdit";
import type IEditWindowBaseProps from "../../interface/window/IEditWindowBaseProps";
import type IWindowButton from "../../interface/window/IWindowButton";
import type ResponseObject from "../../models/ResponseObject";
import LogTools from "../../tools/LogTools";
import StyleTools from "../../tools/StyleTools";
import Button from "../Button";
import Dialog from "../Dialog";
import IconButton from "../IconButton";
import InputBase from "../input/InputBase";

export default function EditWindowBase<T>(props: IEditWindowBaseProps<T>): JSX.Element {
  const windowDescription = props.windowDescription;
  const startValues = Object.fromEntries(
    windowDescription.inputArray.map((input) => [input.name, input.startValue ?? ""]),
  );
  // As state, so the fields' callbacks see the values while typing
  const [editedItem, setEditedItem] = useState<Record<string, string>>(startValues);
  // Until the answer comes the buttons are off, so a double click doesn't send twice
  const [isSending, setIsSending] = useState<boolean>(false);

  function submitHandler(e: React.SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    LogTools.DebugLog("Edited Item:", formData);

    sendRequest(windowDescription.serviceFunction(formData), form);
  }

  function sendRequest(request: Promise<ResponseObject<T>>, form?: HTMLFormElement): void {
    setIsSending(true);
    request
      .then((response) => {
        // BaseService has shown it
        if (response.error) {
          return;
        }

        if (response.message) {
          LogTools.setSuccessNotification(response.message);
        } else if (response.content === undefined || response.content === null) {
          LogTools.setErrorNotification("Server error!");
          return;
        }

        // A dialog closes instead, and would show its old values until then
        if (form && !props.isDialog) {
          form.reset();
          setEditedItem(startValues);
        }

        props.onSuccess?.(response);
      })
      .catch((error: unknown) => LogTools.setCaughtErrorNotification(error))
      .finally(() => setIsSending(false));
  }

  function inputUpdatedHandler(key: string, value: string): void {
    setEditedItem((current) => ({ ...current, [key]: value }));
  }

  function renderInput(input: IInputForEdit, ind: number): JSX.Element {
    return <InputBase {...input} onUpdate={inputUpdatedHandler} editedItem={editedItem} key={ind} />;
  }

  function renderExtraButton(button: IWindowButton<T>): JSX.Element {
    return (
      <Button key={button.text} disabled={isSending} onClick={() => sendRequest(button.serviceFunction())}>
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
