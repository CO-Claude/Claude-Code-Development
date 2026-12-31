import { LightningElement, api } from "lwc";
import getVisions from "@salesforce/apex/CustomerVisionController.getVisions";

const DEBOUNCE_MS = 300;
const LOAD_ERROR =
  "We could not load Customer Vision records. You might not have access. Try again or contact your administrator.";

export default class CustomerVisionList extends LightningElement {
  @api selectedId;

  searchTerm = "";
  records = [];
  hasMore = false;
  hasAccess = true;
  isLoading = false;
  errorMessage = "";

  currentAccountId;
  timeoutId;
  requestId = 0;

  @api
  get accountId() {
    return this.currentAccountId;
  }

  set accountId(value) {
    if (value === this.currentAccountId) {
      return;
    }
    this.currentAccountId = value;
    this.searchTerm = "";
    this.reload();
  }

  // Shows the newest records, without a search filter that could hide them.
  @api
  refresh() {
    this.searchTerm = "";
    this.reload();
  }

  get rows() {
    return this.records.map((record) => {
      const isSelected = record.Id === this.selectedId;
      return {
        record,
        isSelected,
        pressed: String(isSelected),
        cssClass: isSelected ? "record selected" : "record"
      };
    });
  }

  get showLoadMore() {
    return this.hasMore && !this.errorMessage;
  }

  get statusMessage() {
    if (this.isLoading || this.errorMessage) {
      return "";
    }
    if (!this.hasAccess) {
      return "You do not have access to Customer Vision records. Contact your administrator.";
    }
    if (this.records.length === 0) {
      return this.searchTerm.trim()
        ? "No matching Customer Vision records."
        : "This Account has no Customer Vision records.";
    }
    const count = this.records.length;
    return `${count} ${count === 1 ? "record" : "records"} shown.`;
  }

  disconnectedCallback() {
    clearTimeout(this.timeoutId);
  }

  handleSearch(event) {
    this.searchTerm = event.target.value;
    this.clear();
    this.isLoading = true;
    // eslint-disable-next-line @lwc/lwc/no-async-operation
    this.timeoutId = setTimeout(() => this.load(), DEBOUNCE_MS);
  }

  handleSelect(event) {
    const vision = this.records.find(
      (record) => record.Id === event.currentTarget.dataset.id
    );
    this.dispatchEvent(new CustomEvent("visionselect", { detail: { vision } }));
  }

  handleLoadMore() {
    this.load();
  }

  handleRetry() {
    this.load();
  }

  // Drops the current list and ignores any response still on its way.
  clear() {
    clearTimeout(this.timeoutId);
    this.requestId += 1;
    this.records = [];
    this.hasMore = false;
    this.hasAccess = true;
    this.isLoading = false;
    this.errorMessage = "";
  }

  reload() {
    this.clear();
    if (this.currentAccountId) {
      this.load();
    }
  }

  // Loads the page that follows the records already shown.
  async load() {
    const requestId = this.requestId;
    const last = this.records[this.records.length - 1];
    this.isLoading = true;
    this.errorMessage = "";
    try {
      const page = await getVisions({
        accountId: this.currentAccountId,
        searchTerm: this.searchTerm.trim(),
        lastCreatedDate: last ? last.CreatedDate : null,
        lastRecordId: last ? last.Id : null
      });
      if (requestId !== this.requestId) {
        return;
      }
      this.hasAccess = page.hasAccess;
      this.hasMore = page.hasMore;
      this.records = [...this.records, ...page.records];
    } catch {
      if (requestId !== this.requestId) {
        return;
      }
      this.errorMessage = LOAD_ERROR;
    }
    this.isLoading = false;
  }
}
