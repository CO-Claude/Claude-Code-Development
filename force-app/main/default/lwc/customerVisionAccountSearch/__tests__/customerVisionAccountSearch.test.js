import { createElement } from "lwc";
import CustomerVisionAccountSearch from "c/customerVisionAccountSearch";
import searchAccounts from "@salesforce/apex/CustomerVisionController.searchAccounts";

jest.mock(
  "@salesforce/apex/CustomerVisionController.searchAccounts",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
};

function type(element, value) {
  const input = element.shadowRoot.querySelector("lightning-input");
  input.value = value;
  input.dispatchEvent(new CustomEvent("change"));
}

function render() {
  const element = createElement("c-customer-vision-account-search", {
    is: CustomerVisionAccountSearch
  });
  document.body.appendChild(element);
  return element;
}

describe("c-customer-vision-account-search", () => {
  beforeEach(() => jest.useFakeTimers());

  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it("does not search for one character", () => {
    const element = render();

    type(element, "a");
    jest.runAllTimers();

    expect(searchAccounts).not.toHaveBeenCalled();
  });

  it("sends one search after typing stops and reports the selection", async () => {
    searchAccounts.mockResolvedValue({
      hasAccess: true,
      accounts: [{ Id: "001", Name: "Coral" }]
    });
    const element = render();
    const handler = jest.fn();
    element.addEventListener("accountselect", handler);

    type(element, "co");
    type(element, "cor");
    jest.runAllTimers();
    await flush();
    element.shadowRoot.querySelector(".result").click();
    await flush();

    expect(searchAccounts).toHaveBeenCalledTimes(1);
    expect(searchAccounts).toHaveBeenCalledWith({ searchTerm: "cor" });
    expect(handler.mock.calls[0][0].detail).toEqual({
      accountId: "001",
      accountName: "Coral"
    });
    expect(element.shadowRoot.querySelector(".result")).toBeNull();
  });

  it("shows a no access message", async () => {
    searchAccounts.mockResolvedValue({ hasAccess: false, accounts: [] });
    const element = render();

    type(element, "co");
    jest.runAllTimers();
    await flush();

    expect(element.shadowRoot.querySelector(".error").textContent).toContain(
      "do not have access"
    );
  });
});
