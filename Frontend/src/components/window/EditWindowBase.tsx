import { useState, type JSX } from "react";
import React from "react";
import type IInputForEdit from "../../interface/input/IInputForEdit";
import type IWindowButton from "../../interface/window/IWindowButton";
import type IWindowDescription from "../../interface/window/IWindowDescription";
import type ResponseObject from "../../models/ResponseObject";
import LogTools from "../../tools/LogTools";
import Button from "../Button";
import Dialog from "../Dialog";
import InputBase from "../InputBase";
import QuestionDialog from "../QuestionDialog";

export default function EditWindowBase<T>(props: {
  windowDescription: IWindowDescription<T>;
  // Gets the answer's content. Its message is already shown
  onSuccess?: (content?: T) => void;
  // Opens over the page, with a close button
  isDialog?: boolean;
  // Also after a success. Whoever put the dialog on the page takes it off
  onClose?: () => void;
}): JSX.Element {
  const windowDescription = props.windowDescription;
  const title = windowDescription.getTitle();
  const lead = windowDescription.getLead?.();
  const buttonText = windowDescription.getButtonText?.() ?? "Submit";
  const inputArray = windowDescription.getInputArray();
  const extraButtons = windowDescription.getExtraButtons?.();
  const startValues = Object.fromEntries(inputArray.map((input) => [input.name, input.startValue ?? ""]));
  // As state, so the fields' callbacks see the values while typing
  const [editedItem, setEditedItem] = useState<Record<string, string>>(startValues);
  // Until the answer comes the buttons are off, so a double click doesn't send twice
  const [isSending, setIsSending] = useState<boolean>(false);
  // The extra button that was pressed, until its question is answered
  const [askedButton, setAskedButton] = useState<IWindowButton<T>>();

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

        props.onSuccess?.(response.content);
        props.onClose?.();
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
      <Button
        key={button.text}
        disabled={isSending}
        onClick={() => (button.warning ? setAskedButton(button) : sendRequest(button.serviceFunction()))}
      >
        {button.text}
      </Button>
    );
  }

  function renderWindow(): JSX.Element {
    return (
      <div className="editwindow-base">
        {props.isDialog ? null : <h1>{title}</h1>}
        {lead ? <p className="lead">{lead}</p> : null}
        <form onSubmit={submitHandler}>
          {inputArray.map((input, ind) => {
            return renderInput(input, ind);
          })}
          <Button type="submit" variant="glow" disabled={isSending}>
            {buttonText}
          </Button>
        </form>
        {extraButtons ? <footer>{extraButtons.map(renderExtraButton)}</footer> : null}
      </div>
    );
  }

  return (
    <>
      {props.isDialog ? (
        <Dialog label={title} onClose={() => props.onClose?.()}>
          {renderWindow()}
        </Dialog>
      ) : (
        renderWindow()
      )}
      {askedButton?.warning ? (
        <QuestionDialog
          action={askedButton.text}
          warning={askedButton.warning}
          onConfirm={() => {
            setAskedButton(undefined);
            sendRequest(askedButton.serviceFunction());
          }}
          onClose={() => setAskedButton(undefined)}
        />
      ) : null}
    </>
  );
}
