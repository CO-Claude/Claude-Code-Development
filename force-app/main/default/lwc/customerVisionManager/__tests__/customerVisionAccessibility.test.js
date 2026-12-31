import { createElement } from "lwc";
import CustomerVisionManager from "c/customerVisionManager";
import { getRecord } from "lightning/uiRecordApi";
import { getObjectInfo } from "lightning/uiObjectInfoApi";
import getVisions from "@salesforce/apex/CustomerVisionController.getVisions";
import searchAccounts from "@salesforce/apex/CustomerVisionController.searchAccounts";
import { registerSa11yMatcher } from "@sa11y/jest";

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

registerSa11yMatcher();

// Base components are Jest stubs, so this checks the markup of this feature
// only. WEB-14 checks the published page with a keyboard and a screen reader.
const ACCOUNT_ID = "001000000000001AAA";
const VISION = {
  Id: "a01000000000001",
  Name: "0001",
  Customer_Name__c: "Ada",
  Description__c: "Reef tours",
  Email__c: "ada@example.com",
  Phone__c: "555-0100"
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

const child = (element, name) => element.shadowRoot.querySelector(name);

async function selectAccount(element) {
  child(element, "c-customer-vision-account-search").dispatchEvent(
    new CustomEvent("accountselect", {
      detail: { accountId: ACCOUNT_ID, accountName: "Coral" }
    })
  );
  await flush();
  getRecord.emit({ id: ACCOUNT_ID, fields: { Name: { value: "Coral" } } });
  await flush();
}

async function openForm(element, type) {
  getObjectInfo.emit({ createable: true });
  await flush();
  element.shadowRoot.querySelector(`[data-action="${type}"]`).click();
  await flush();
}

describe("c-customer-vision-manager accessibility", () => {
  beforeEach(() => {
    getVisions.mockResolvedValue({
      hasAccess: true,
      hasMore: true,
      records: [VISION]
    });
  });

  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.clearAllMocks();
  });

  it("has no violations in the empty state", async () => {
    const element = render();
    await flush();

    await expect(element).toBeAccessible();
  });

  it("has no violations with search results", async () => {
    jest.useFakeTimers();
    searchAccounts.mockResolvedValue({
      hasAccess: true,
      accounts: [{ Id: ACCOUNT_ID, Name: "Coral" }]
    });
    const element = render();
    const search = child(element, "c-customer-vision-account-search");
    const input = search.shadowRoot.querySelector("lightning-input");
    input.value = "co";
    input.dispatchEvent(new CustomEvent("change"));
    jest.runAllTimers();
    await flush();
    jest.useRealTimers();

    expect(search.shadowRoot.querySelector(".result")).not.toBeNull();
    await expect(element).toBeAccessible();
  });

  it("has no violations with an Account and a record selected", async () => {
    const element = render();
    await selectAccount(element);
    child(element, "c-customer-vision-list")
      .shadowRoot.querySelector(".record")
      .click();
    await flush();

    expect(
      child(element, "c-customer-vision-details").shadowRoot.querySelector("dl")
    ).not.toBeNull();
    await expect(element).toBeAccessible();
  });

  it.each(["account", "vision"])(
    "has no violations with the %s form open",
    async (type) => {
      const element = render();
      await openForm(element, type);

      expect(child(element, "c-customer-vision-record-form")).not.toBeNull();
      await expect(element).toBeAccessible();
    }
  );

  it("has no violations when a save fails", async () => {
    const element = render();
    await openForm(element, "vision");
    child(element, "c-customer-vision-record-form")
      .shadowRoot.querySelector("lightning-record-edit-form")
      .dispatchEvent(
        new CustomEvent("error", { detail: { message: "Save failed." } })
      );
    await flush();

    await expect(element).toBeAccessible();
  });
});
