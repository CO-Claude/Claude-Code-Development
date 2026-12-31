import { createElement } from "lwc";
import CustomerVisionDetails from "c/customerVisionDetails";

function render(props) {
  const element = createElement("c-customer-vision-details", {
    is: CustomerVisionDetails
  });
  Object.assign(element, props);
  document.body.appendChild(element);
  return element;
}

describe("c-customer-vision-details", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
  });

  it("prompts the user when no record is selected", () => {
    const element = render({});

    expect(element.shadowRoot.querySelector("dl")).toBeNull();
    expect(element.shadowRoot.querySelector("p").textContent).toContain(
      "Select a Customer Vision record"
    );
  });

  it("shows the selected record and its Account", () => {
    const element = render({
      accountName: "Coral",
      vision: {
        Customer_Name__c: "Ada",
        Description__c: "Reef tours",
        Email__c: "ada@example.com",
        Phone__c: "555-0100"
      }
    });

    const root = element.shadowRoot;
    const text = (field) =>
      root.querySelector(`[data-field="${field}"]`).textContent.trim();
    expect(text("customerName")).toBe("Ada");
    expect(text("description")).toBe("Reef tours");
    expect(text("account")).toBe("Coral");
    expect(root.querySelector("lightning-formatted-email").value).toBe(
      "ada@example.com"
    );
    expect(root.querySelector("lightning-formatted-phone").value).toBe(
      "555-0100"
    );
  });
});
