import { LightningElement, wire } from "lwc";
import {
  getRecord,
  getFieldValue,
  notifyRecordUpdateAvailable
} from "lightning/uiRecordApi";
import { getObjectInfo } from "lightning/uiObjectInfoApi";
import ACCOUNT from "@salesforce/schema/Account";
import NAME from "@salesforce/schema/Account.Name";
import PHONE from "@salesforce/schema/Account.Phone";
import WEBSITE from "@salesforce/schema/Account.Website";
import INDUSTRY from "@salesforce/schema/Account.Industry";
import STREET from "@salesforce/schema/Account.BillingStreet";
import CITY from "@salesforce/schema/Account.BillingCity";
import STATE from "@salesforce/schema/Account.BillingState";
import POSTAL_CODE from "@salesforce/schema/Account.BillingPostalCode";
import COUNTRY from "@salesforce/schema/Account.BillingCountry";
import VISION from "@salesforce/schema/Customer_Vision__c";
import VISION_ACCOUNT from "@salesforce/schema/Customer_Vision__c.Account__c";
import CUSTOMER_NAME from "@salesforce/schema/Customer_Vision__c.Customer_Name__c";
import DESCRIPTION from "@salesforce/schema/Customer_Vision__c.Description__c";
import EMAIL from "@salesforce/schema/Customer_Vision__c.Email__c";
import VISION_PHONE from "@salesforce/schema/Customer_Vision__c.Phone__c";

const ACCOUNT_FORM = "account";
const VISION_FORM = "vision";
const ACCOUNT_FIELDS = [
  PHONE,
  WEBSITE,
  INDUSTRY,
  STREET,
  CITY,
  STATE,
  POSTAL_CODE,
  COUNTRY
];
const VISION_FIELDS = [CUSTOMER_NAME, DESCRIPTION, EMAIL, VISION_PHONE];

const toField = (field, extra) => ({
  key: field.fieldApiName,
  name: field,
  ...extra
});

export default class CustomerVisionManager extends LightningElement {
  accountId;
  selectedAccountName;
  selectedVision;

  openForm;
  successMessage = "";
  errorMessage = "";
  focusAction;

  canCreateAccount = false;
  canCreateVision = false;

  wiredAccount;

  // The create actions follow the user's object permissions.
  @wire(getObjectInfo, { objectApiName: ACCOUNT })
  wiredAccountInfo({ data }) {
    this.canCreateAccount = data?.createable === true;
  }

  @wire(getObjectInfo, { objectApiName: VISION })
  wiredVisionInfo({ data }) {
    this.canCreateVision = data?.createable === true;
  }

  // Names an Account that was not picked in the search.
  @wire(getRecord, { recordId: "$accountId", fields: [NAME] })
  wiredName({ data }) {
    this.wiredAccount = data;
  }

  get accountName() {
    return this.wiredAccount?.id === this.accountId && this.accountId
      ? getFieldValue(this.wiredAccount, NAME)
      : this.selectedAccountName;
  }

  get selectedVisionId() {
    return this.selectedVision?.Id;
  }

  get isFormOpen() {
    return this.openForm !== undefined;
  }

  get isAccountForm() {
    return this.openForm?.type === ACCOUNT_FORM;
  }

  get isVisionForm() {
    return this.openForm?.type === VISION_FORM;
  }

  renderedCallback() {
    if (this.focusAction) {
      this.template
        .querySelector(`[data-action="${this.focusAction}"]`)
        ?.focus();
      this.focusAction = undefined;
    }
  }

  handleAccountSelect(event) {
    const { accountId, accountName } = event.detail;
    this.clearMessages();
    this.showAccount(accountId, accountName);
  }

  handleVisionSelect(event) {
    this.selectedVision = event.detail.vision;
  }

  handleNewAccount() {
    this.clearMessages();
    this.openForm = {
      type: ACCOUNT_FORM,
      fields: [
        toField(NAME, { required: true }),
        ...ACCOUNT_FIELDS.map((field) => toField(field))
      ]
    };
  }

  handleNewVision() {
    this.clearMessages();
    this.openForm = {
      type: VISION_FORM,
      fields: [
        toField(VISION_ACCOUNT, { required: true, value: this.accountId }),
        ...VISION_FIELDS.map((field) => toField(field))
      ]
    };
  }

  handleCancel() {
    this.closeForm();
  }

  async handleAccountSaved(event) {
    const { recordId, values } = event.detail;
    this.closeForm();
    this.showAccount(recordId, values[NAME.fieldApiName]);
    this.successMessage = "Account created.";
    await this.refreshAccount(recordId);
  }

  async handleVisionSaved(event) {
    const accountId = event.detail.values[VISION_ACCOUNT.fieldApiName];
    const isSameAccount = accountId === this.accountId;
    this.closeForm();
    this.showAccount(accountId);
    this.successMessage = "Customer Vision created.";
    // A different Account loads its own list when it is selected.
    if (isSameAccount) {
      this.template.querySelector("c-customer-vision-list")?.refresh();
    }
    await this.refreshAccount(accountId);
  }

  showAccount(accountId, accountName) {
    if (accountId !== this.accountId) {
      this.selectedVision = undefined;
      this.selectedAccountName = accountName;
      this.accountId = accountId;
    } else if (accountName) {
      this.selectedAccountName = accountName;
    }
  }

  closeForm() {
    this.focusAction = this.openForm.type;
    this.openForm = undefined;
  }

  clearMessages() {
    this.successMessage = "";
    this.errorMessage = "";
  }

  async refreshAccount(recordId) {
    try {
      await notifyRecordUpdateAvailable([{ recordId }]);
    } catch {
      this.errorMessage =
        "The record was saved, but the Account details could not be refreshed. Reload the page.";
    }
  }
}
