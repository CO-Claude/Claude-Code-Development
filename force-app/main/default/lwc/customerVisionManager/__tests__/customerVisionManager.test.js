import { createElement } from "lwc";
import CustomerVisionManager from "c/customerVisionManager";
import getVisions from "@salesforce/apex/CustomerVisionController.getVisions";

jest.mock(
  "@salesforce/apex/CustomerVisionController.getVisions",
  () => ({ default: jest.fn() }),
  { virtual: true }
);
jest.mock(
  "@salesforce/apex/CustomerVisionController.searchAccounts",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

const VISION = {
  Id: "a01000000000001",
  Name: "0001",
  Customer_Name__c: "Ada",
  Description__c: "Reef tours"
};

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
};

function render() {
  const element = createElement("c-customer-vision-manager", {
    is: CustomerVisionManager
  });
  document.body.appendChild(element);
  return element;
}

function selectAccount(element, accountId, accountName) {
  element.shadowRoot
    .querySelector("c-customer-vision-account-search")
    .dispatchEvent(
      new CustomEvent("accountselect", { detail: { accountId, accountName } })
    );
}

describe("c-customer-vision-manager", () => {
  beforeEach(() => {
    getVisions.mockResolvedValue({
      hasAccess: true,
      hasMore: false,
      records: [VISION]
    });
  });

  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("shows the empty state until an Account is selected", () => {
    const element = render();

    expect(element.shadowRoot.querySelector(".empty")).not.toBeNull();
    expect(
      element.shadowRoot.querySelector("c-customer-vision-list")
    ).toBeNull();
  });

  it("clears the selected vision when the Account changes", async () => {
    const element = render();
    selectAccount(element, "001000000000001", "First");
    await flush();

    const list = element.shadowRoot.querySelector("c-customer-vision-list");
    list.dispatchEvent(
      new CustomEvent("visionselect", { detail: { vision: VISION } })
    );
    await flush();
    const details = element.shadowRoot.querySelector(
      "c-customer-vision-details"
    );
    expect(details.vision).toEqual(VISION);
    expect(details.accountName).toBe("First");
    expect(list.selectedId).toBe(VISION.Id);

    selectAccount(element, "001000000000002", "Second");
    await flush();

    expect(details.vision).toBeUndefined();
    expect(list.selectedId).toBeUndefined();
    expect(list.accountId).toBe("001000000000002");
  });
});
