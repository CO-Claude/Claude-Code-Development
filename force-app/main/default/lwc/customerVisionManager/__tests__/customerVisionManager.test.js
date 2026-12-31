import { createElement } from "lwc";
import CustomerVisionManager from "c/customerVisionManager";
import { getRecord, notifyRecordUpdateAvailable } from "lightning/uiRecordApi";
import { getObjectInfo } from "lightning/uiObjectInfoApi";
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

  const button = (element, action) =>
    element.shadowRoot.querySelector(`[data-action="${action}"]`);
  const form = (element) =>
    element.shadowRoot.querySelector("c-customer-vision-record-form");

  function emitPermissions(account, vision) {
    getObjectInfo.emit(
      { createable: account },
      (config) => config.objectApiName.objectApiName === "Account"
    );
    getObjectInfo.emit(
      { createable: vision },
      (config) => config.objectApiName.objectApiName === "Customer_Vision__c"
    );
  }

  function save(element, recordId, values) {
    form(element).dispatchEvent(
      new CustomEvent("saved", { detail: { recordId, values } })
    );
  }

  it("shows only the create actions the user has permission for", async () => {
    const element = render();
    await flush();
    expect(button(element, "account")).toBeNull();
    expect(button(element, "vision")).toBeNull();

    emitPermissions(false, true);
    await flush();

    expect(button(element, "account")).toBeNull();
    expect(button(element, "vision")).not.toBeNull();
  });

  it("prefills the selected Account and closes the form on Cancel", async () => {
    const element = render();
    emitPermissions(true, true);
    selectAccount(element, "001000000000001", "First");
    await flush();

    button(element, "vision").click();
    await flush();
    expect(form(element).fields[0].value).toBe("001000000000001");
    expect(form(element).fields[0].required).toBe(true);

    // The stub button has no focus behaviour of its own.
    const action = button(element, "vision");
    action.focus = jest.fn();
    form(element).dispatchEvent(new CustomEvent("cancel"));
    await flush();

    expect(form(element)).toBeNull();
    expect(action.focus).toHaveBeenCalled();
  });

  it("selects a new Account and refreshes it", async () => {
    const element = render();
    emitPermissions(true, true);
    await flush();

    button(element, "account").click();
    await flush();
    save(element, "001000000000003", { Name: "Reef" });
    await flush();

    const search = element.shadowRoot.querySelector(
      "c-customer-vision-account-search"
    );
    expect(search.selectedName).toBe("Reef");
    expect(
      element.shadowRoot.querySelector("c-customer-vision-list").accountId
    ).toBe("001000000000003");
    expect(element.shadowRoot.querySelector(".success").textContent).toBe(
      "Account created."
    );
    expect(notifyRecordUpdateAvailable).toHaveBeenCalledWith([
      { recordId: "001000000000003" }
    ]);
    expect(form(element)).toBeNull();
  });

  it("reloads the list after saving to the selected Account", async () => {
    const element = render();
    emitPermissions(false, true);
    selectAccount(element, "001000000000001", "First");
    await flush();
    button(element, "vision").click();
    await flush();
    getVisions.mockClear();

    save(element, "a01000000000002", { Account__c: "001000000000001" });
    await flush();

    expect(getVisions).toHaveBeenCalledTimes(1);
  });

  it("selects the other Account when the record was saved against it", async () => {
    const element = render();
    emitPermissions(false, true);
    selectAccount(element, "001000000000001", "First");
    await flush();
    button(element, "vision").click();
    await flush();
    getVisions.mockClear();

    save(element, "a01000000000002", { Account__c: "001000000000002" });
    await flush();
    getRecord.emit({
      id: "001000000000002",
      fields: { Name: { value: "Second" } }
    });
    await flush();

    expect(getVisions).toHaveBeenCalledTimes(1);
    expect(getVisions.mock.calls[0][0].accountId).toBe("001000000000002");
    expect(
      element.shadowRoot.querySelector("c-customer-vision-account-search")
        .selectedName
    ).toBe("Second");
  });

  it("shows the details and list of the selected Account", async () => {
    const element = render();

    selectAccount(element, "001000000000001", "First");
    await flush();

    expect(
      element.shadowRoot.querySelector("c-customer-vision-account-details")
        .recordId
    ).toBe("001000000000001");
    expect(
      element.shadowRoot.querySelector("c-customer-vision-list").accountId
    ).toBe("001000000000001");
    expect(element.shadowRoot.querySelector(".empty")).toBeNull();
  });

  it("includes the saved record in the refreshed list", async () => {
    const element = render();
    emitPermissions(false, true);
    selectAccount(element, "001000000000001", "First");
    await flush();
    button(element, "vision").click();
    await flush();
    const saved = { Id: "a01000000000002", Name: "0002" };
    getVisions.mockResolvedValue({
      hasAccess: true,
      hasMore: false,
      records: [saved, VISION]
    });

    save(element, saved.Id, { Account__c: "001000000000001" });
    await flush();

    const rows = element.shadowRoot
      .querySelector("c-customer-vision-list")
      .shadowRoot.querySelectorAll(".record");
    expect(Array.from(rows).map((row) => row.dataset.id)).toEqual([
      saved.Id,
      VISION.Id
    ]);
    expect(element.shadowRoot.querySelector(".success").textContent).toBe(
      "Customer Vision created."
    );
  });

  it.each(["account", "vision"])(
    "saves nothing when the %s form is cancelled",
    async (type) => {
      const element = render();
      emitPermissions(true, true);
      await flush();
      button(element, type).click();
      await flush();

      form(element).dispatchEvent(new CustomEvent("cancel"));
      await flush();

      expect(form(element)).toBeNull();
      expect(element.shadowRoot.querySelector(".success").textContent).toBe("");
      expect(notifyRecordUpdateAvailable).not.toHaveBeenCalled();
    }
  );
});
