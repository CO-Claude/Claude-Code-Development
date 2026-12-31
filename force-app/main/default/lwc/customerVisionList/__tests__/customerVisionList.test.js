import { createElement } from "lwc";
import CustomerVisionList from "c/customerVisionList";
import getVisions from "@salesforce/apex/CustomerVisionController.getVisions";

jest.mock(
  "@salesforce/apex/CustomerVisionController.getVisions",
  () => ({ default: jest.fn() }),
  { virtual: true }
);

const vision = (id, number) => ({
  Id: id,
  Name: number,
  CreatedDate: "2026-12-31T00:00:00.000Z"
});
const page = (records, hasMore = false) => ({
  hasAccess: true,
  hasMore,
  records
});

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
};

function render(accountId = "first") {
  const element = createElement("c-customer-vision-list", {
    is: CustomerVisionList
  });
  element.accountId = accountId;
  document.body.appendChild(element);
  return element;
}

const numbers = (element) =>
  Array.from(
    element.shadowRoot.querySelectorAll(".number span:first-child")
  ).map((node) => node.textContent);
const status = (element) =>
  element.shadowRoot.querySelector(".status").textContent;

function search(element, value) {
  const input = element.shadowRoot.querySelector("lightning-input");
  input.value = value;
  input.dispatchEvent(new CustomEvent("change"));
}

describe("c-customer-vision-list", () => {
  afterEach(() => {
    while (document.body.firstChild) {
      document.body.removeChild(document.body.firstChild);
    }
    jest.resetAllMocks();
    jest.useRealTimers();
  });

  it("loads the next page after the last record shown", async () => {
    getVisions.mockResolvedValueOnce(page([vision("a", "0002")], true));
    getVisions.mockResolvedValueOnce(page([vision("b", "0001")]));
    const element = render();
    await flush();

    element.shadowRoot.querySelector(".load-more").click();
    await flush();

    expect(numbers(element)).toEqual(["0002", "0001"]);
    expect(getVisions.mock.calls[1][0]).toEqual({
      accountId: "first",
      searchTerm: "",
      lastCreatedDate: "2026-12-31T00:00:00.000Z",
      lastRecordId: "a"
    });
    expect(element.shadowRoot.querySelector(".load-more")).toBeNull();
  });

  it("ignores a late response for the previous Account", async () => {
    let resolveFirst;
    getVisions.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve;
      })
    );
    getVisions.mockResolvedValueOnce(page([vision("b", "0002")]));
    const element = render();

    element.accountId = "second";
    await flush();
    resolveFirst(page([vision("a", "0001")]));
    await flush();

    expect(numbers(element)).toEqual(["0002"]);
  });

  it("searches after a delay and clears the search when the Account changes", async () => {
    jest.useFakeTimers();
    getVisions.mockResolvedValue(page([]));
    const element = render();
    await flush();

    search(element, "Ada");
    jest.runAllTimers();
    await flush();
    expect(getVisions.mock.calls[1][0].searchTerm).toBe("Ada");
    expect(status(element)).toBe("No matching Customer Vision records.");

    element.accountId = "second";
    await flush();
    expect(element.shadowRoot.querySelector("lightning-input").value).toBe("");
    expect(getVisions.mock.calls[2][0].searchTerm).toBe("");
  });

  it("marks the selected record with text and state, not colour alone", async () => {
    getVisions.mockResolvedValue(page([vision("a", "0001")]));
    const element = render();
    const handler = jest.fn();
    element.addEventListener("visionselect", handler);
    await flush();

    element.shadowRoot.querySelector(".record").click();
    element.selectedId = "a";
    await flush();

    expect(handler.mock.calls[0][0].detail.vision.Id).toBe("a");
    expect(
      element.shadowRoot.querySelector(".record").getAttribute("aria-pressed")
    ).toBe("true");
    expect(element.shadowRoot.querySelector(".badge").textContent).toContain(
      "Selected"
    );
  });

  it("shows a no access message", async () => {
    getVisions.mockResolvedValue({
      hasAccess: false,
      hasMore: false,
      records: []
    });
    const element = render();
    await flush();

    expect(status(element)).toContain("You do not have access");
  });

  it("hides internal error details", async () => {
    getVisions.mockRejectedValue({ body: { message: "internal detail" } });
    const element = render();
    await flush();

    const message = element.shadowRoot.querySelector(".error").textContent;
    expect(message).toContain("We could not load");
    expect(message).not.toContain("internal detail");
  });

  it("adds the next records after the first 50", async () => {
    const records = Array.from({ length: 51 }, (_, index) =>
      vision(`id${index}`, `${1000 - index}`)
    );
    getVisions.mockResolvedValueOnce(page(records.slice(0, 50), true));
    getVisions.mockResolvedValueOnce(page(records.slice(50)));
    const element = render();
    await flush();
    expect(numbers(element)).toHaveLength(50);

    element.shadowRoot.querySelector(".load-more").click();
    await flush();

    expect(numbers(element)).toHaveLength(51);
    expect(status(element)).toBe("51 records shown.");
  });

  it("shows matches for a number search, then a name search", async () => {
    jest.useFakeTimers();
    getVisions.mockResolvedValueOnce(page([]));
    getVisions.mockResolvedValueOnce(page([vision("a", "0001")]));
    getVisions.mockResolvedValueOnce(page([vision("b", "0002")]));
    const element = render();
    await flush();

    search(element, "0001");
    jest.runAllTimers();
    await flush();
    expect(numbers(element)).toEqual(["0001"]);

    search(element, "Ada");
    jest.runAllTimers();
    await flush();
    expect(numbers(element)).toEqual(["0002"]);
    expect(getVisions.mock.calls[2][0].searchTerm).toBe("Ada");
  });
});
