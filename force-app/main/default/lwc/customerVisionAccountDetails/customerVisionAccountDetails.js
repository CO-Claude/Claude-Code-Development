import { LightningElement, api, wire } from "lwc";
import { getRecord, getFieldValue } from "lightning/uiRecordApi";
import NAME from "@salesforce/schema/Account.Name";
import PHONE from "@salesforce/schema/Account.Phone";
import WEBSITE from "@salesforce/schema/Account.Website";
import INDUSTRY from "@salesforce/schema/Account.Industry";
import STREET from "@salesforce/schema/Account.BillingStreet";
import CITY from "@salesforce/schema/Account.BillingCity";
import STATE from "@salesforce/schema/Account.BillingState";
import POSTAL_CODE from "@salesforce/schema/Account.BillingPostalCode";
import COUNTRY from "@salesforce/schema/Account.BillingCountry";

const FIELDS = {
  phone: PHONE,
  website: WEBSITE,
  industry: INDUSTRY,
  street: STREET,
  city: CITY,
  state: STATE,
  postalCode: POSTAL_CODE,
  country: COUNTRY
};

export default class CustomerVisionAccountDetails extends LightningElement {
  @api recordId;

  record;
  error;

  // Optional fields are left out, not rejected, when the user cannot read them.
  @wire(getRecord, {
    recordId: "$recordId",
    fields: [NAME],
    optionalFields: Object.values(FIELDS)
  })
  wiredRecord({ data, error }) {
    this.record = data;
    this.error = error;
  }

  // Guards against showing the previous Account while the next one loads.
  get isCurrent() {
    return this.record?.id === this.recordId;
  }

  get isLoading() {
    return !this.isCurrent && !this.error;
  }

  get errorMessage() {
    return this.error
      ? "You do not have access to this Account, or it could not be loaded."
      : "";
  }

  get details() {
    const values = { name: getFieldValue(this.record, NAME) };
    Object.entries(FIELDS).forEach(([key, field]) => {
      values[key] = getFieldValue(this.record, field);
    });
    return values;
  }
}
