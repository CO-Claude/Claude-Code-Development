import { LightningElement, api } from "lwc";

const GENERIC_ERROR = "We could not save the record. Try again.";

/**
 * Create form for one record. lightning-record-edit-form saves in the user's
 * context, so object permissions, field access, record access, validation
 * rules and duplicate rules are all enforced by the server.
 */
export default class CustomerVisionRecordForm extends LightningElement {
  @api objectApiName;
  @api heading;
  // [{ name, value, required }]
  @api fields = [];

  isSaving = false;
  errorMessages = [];
  submittedValues;
  hasFocused = false;

  get hasErrors() {
    return this.errorMessages.length > 0;
  }

  renderedCallback() {
    if (!this.hasFocused) {
      this.hasFocused = true;
      this.refs.heading.focus();
    }
  }

  handleSubmit(event) {
    event.preventDefault();
    if (this.isSaving) {
      return;
    }
    this.isSaving = true;
    this.errorMessages = [];
    this.submittedValues = { ...event.detail.fields };
    this.refs.form.submit(this.submittedValues);
  }

  handleSuccess(event) {
    this.dispatchEvent(
      new CustomEvent("saved", {
        detail: { recordId: event.detail.id, values: this.submittedValues }
      })
    );
  }

  // The form keeps what the user typed, so only the messages are added here.
  handleError(event) {
    this.isSaving = false;
    this.errorMessages = this.describeError(event.detail).map(
      (message, index) => ({ key: index, message })
    );
  }

  handleCancel() {
    this.dispatchEvent(new CustomEvent("cancel"));
  }

  // Only message text is shown. Details of duplicate matches are never read.
  // Field errors are listed because their field might not be on this form.
  describeError(detail) {
    const output = detail?.output ?? {};
    const messages = (output.errors ?? []).map((error) => error.message);
    Object.values(output.fieldErrors ?? {}).forEach((errors) => {
      errors.forEach((error) => {
        messages.push(
          error.fieldLabel
            ? `${error.fieldLabel}: ${error.message}`
            : error.message
        );
      });
    });
    const found = messages.filter(Boolean);
    return found.length
      ? found
      : [detail?.detail || detail?.message || GENERIC_ERROR];
  }
}
