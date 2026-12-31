import { createElement } from "lwc";
import CustomerVisionAccountDetails from "c/customerVisionAccountDetails";
import { getRecord } from "lightning/uiRecordApi";

const ACCOUNT_ID = "001000000000001AAA";

function render() {
  const element = createElement("c-customer-vision-account-details", {
    is: CustomerVisionAccountDetails
  });
  element.recordId = ACCOUNT_ID;
  document.body.appendChild(element);
  return element;
}

describe("c-customer-vision-account-details", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("shows the Account fields", async () => {
    const element = render();

    getRecord.emit({
      id: ACCOUNT_ID,
      fields: {
        Name: { value: "Coral" },
        Phone: { value: "555-0100" },
        Industry: { value: "Hospitality" },
        BillingCity: { value: "Cairns" }
      }
    });
    await Promise.resolve();

    const root = element.shadowRoot;
    expect(root.querySelector('[data-field="name"]').textContent).toBe("Coral");
    expect(root.querySelector('[data-field="industry"]').textContent).toBe(
      "Hospitality"
    );
    expect(root.querySelector("lightning-formatted-phone").value).toBe(
      "555-0100"
    );
    expect(root.querySelector("lightning-formatted-address").city).toBe(
      "Cairns"
    );
  });

  it("shows a message when the Account cannot be read", async () => {
    const element = render();

    getRecord.error();
    await Promise.resolve();

    expect(element.shadowRoot.querySelector(".error").textContent).toContain(
      "do not have access"
    );
  });
});
