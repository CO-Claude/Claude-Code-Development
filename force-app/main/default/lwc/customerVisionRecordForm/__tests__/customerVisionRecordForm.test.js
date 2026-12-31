import { createElement } from "lwc";
import CustomerVisionRecordForm from "c/customerVisionRecordForm";

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
};

function render() {
  const element = createElement("c-customer-vision-record-form", {
    is: CustomerVisionRecordForm
  });
  element.objectApiName = "Account";
  element.heading = "New Account";
  element.fields = [{ key: "Name", name: "Name", required: true }];
  document.body.appendChild(element);
  return element;
}

const find = (element, selector) => element.shadowRoot.querySelector(selector);

function submit(element, fields) {
  const form = find(element, "lightning-record-edit-form");
  form.submit = form.submit.mock ? form.submit : jest.fn();
  const event = new CustomEvent("submit", {
    cancelable: true,
    detail: { fields }
  });
  form.dispatchEvent(event);
  return { form, event };
}

describe("c-customer-vision-record-form", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("moves focus into the form when it opens", () => {
    const element = render();

    expect(element.shadowRoot.activeElement).toBe(find(element, "h3"));
  });

  it("saves once on a double click and disables both buttons", async () => {
    const element = render();

    const { form, event } = submit(element, { Name: "Reef" });
    submit(element, { Name: "Reef" });
    await flush();

    expect(event.defaultPrevented).toBe(true);
    expect(form.submit).toHaveBeenCalledTimes(1);
    expect(form.submit).toHaveBeenCalledWith({ Name: "Reef" });
    expect(find(element, ".save").disabled).toBe(true);
    expect(find(element, ".cancel").disabled).toBe(true);
  });

  it("reports the new record id and submitted values", () => {
    const element = render();
    const handler = jest.fn();
    element.addEventListener("saved", handler);

    const { form } = submit(element, { Name: "Reef" });
    form.dispatchEvent(
      new CustomEvent("success", { detail: { id: "001000000000009" } })
    );

    expect(handler.mock.calls[0][0].detail).toEqual({
      recordId: "001000000000009",
      values: { Name: "Reef" }
    });
  });

  it("shows server messages, not duplicate matches, and allows a retry", async () => {
    const element = render();
    const { form } = submit(element, { Name: "Reef" });

    form.dispatchEvent(
      new CustomEvent("error", {
        detail: {
          output: {
            errors: [
              {
                message: "This looks like a duplicate.",
                duplicateRecordError: {
                  matchResults: [{ name: "Hidden Account" }]
                }
              }
            ],
            fieldErrors: {
              Rating: [{ fieldLabel: "Rating", message: "Required." }]
            }
          }
        }
      })
    );
    await flush();

    const text = find(element, '[role="alert"]').textContent;
    expect(text).toContain("This looks like a duplicate.");
    expect(text).toContain("Rating: Required.");
    expect(text).not.toContain("Hidden Account");
    expect(find(element, ".save").disabled).toBe(false);
  });

  it("raises cancel without saving", () => {
    const element = render();
    const handler = jest.fn();
    element.addEventListener("cancel", handler);

    find(element, ".cancel").click();

    expect(handler).toHaveBeenCalled();
  });

  it("keeps the entered values when the save fails", async () => {
    const element = render();
    const input = find(element, "lightning-input-field");
    input.value = "Reef";
    const { form } = submit(element, { Name: "Reef" });

    form.dispatchEvent(
      new CustomEvent("error", { detail: { message: "Save failed." } })
    );
    await flush();

    expect(find(element, '[role="alert"]').textContent).toContain(
      "Save failed."
    );
    expect(find(element, "lightning-input-field")).toBe(input);
    expect(input.value).toBe("Reef");
  });
});
