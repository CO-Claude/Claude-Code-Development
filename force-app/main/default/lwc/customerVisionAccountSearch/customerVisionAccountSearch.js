import { LightningElement, api } from "lwc";
import searchAccounts from "@salesforce/apex/CustomerVisionController.searchAccounts";

const MIN_LENGTH = 2;
const DEBOUNCE_MS = 300;

export default class CustomerVisionAccountSearch extends LightningElement {
  searchTerm = "";
  accounts = [];
  isLoading = false;
  errorMessage = "";
  statusMessage = "";

  timeoutId;
  requestId = 0;
  currentName;

  // Shows the name of an Account that was selected elsewhere in the component.
  @api
  get selectedName() {
    return this.currentName;
  }

  set selectedName(value) {
    this.currentName = value;
    if (value) {
      this.searchTerm = value;
      this.reset();
    }
  }

  get hasResults() {
    return this.accounts.length > 0;
  }

  disconnectedCallback() {
    clearTimeout(this.timeoutId);
  }

  handleChange(event) {
    this.searchTerm = event.target.value;
    this.reset();
    const term = this.searchTerm.trim();
    if (term.length >= MIN_LENGTH) {
      // eslint-disable-next-line @lwc/lwc/no-async-operation
      this.timeoutId = setTimeout(() => this.search(term), DEBOUNCE_MS);
    }
  }

  handleSelect(event) {
    const account = this.accounts.find(
      (item) => item.Id === event.currentTarget.dataset.id
    );
    this.searchTerm = account.Name;
    this.reset();
    this.template.querySelector("lightning-input").focus();
    this.dispatchEvent(
      new CustomEvent("accountselect", {
        detail: { accountId: account.Id, accountName: account.Name }
      })
    );
  }

  // Cancels any pending or running search and clears what it showed.
  reset() {
    clearTimeout(this.timeoutId);
    this.requestId += 1;
    this.accounts = [];
    this.isLoading = false;
    this.errorMessage = "";
    this.statusMessage = "";
  }

  async search(term) {
    const requestId = this.requestId;
    this.isLoading = true;
    try {
      const result = await searchAccounts({ searchTerm: term });
      if (requestId !== this.requestId) {
        return;
      }
      if (!result.hasAccess) {
        this.errorMessage =
          "You do not have access to Accounts. Contact your administrator.";
      } else {
        this.accounts = result.accounts;
        this.statusMessage = this.describeCount(result.accounts.length);
      }
    } catch {
      if (requestId !== this.requestId) {
        return;
      }
      this.errorMessage =
        "We could not search Accounts. You might not have access. Try again or contact your administrator.";
    }
    this.isLoading = false;
  }

  describeCount(count) {
    if (count === 0) {
      return "No matching Accounts.";
    }
    return count === 1 ? "1 Account found." : `${count} Accounts found.`;
  }
}
