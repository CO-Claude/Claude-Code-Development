import { LightningElement } from "lwc";

export default class CustomerVisionManager extends LightningElement {
  accountId;
  accountName;
  selectedVision;

  get selectedVisionId() {
    return this.selectedVision?.Id;
  }

  handleAccountSelect(event) {
    const { accountId, accountName } = event.detail;
    if (accountId !== this.accountId) {
      this.selectedVision = undefined;
    }
    this.accountId = accountId;
    this.accountName = accountName;
  }

  handleVisionSelect(event) {
    this.selectedVision = event.detail.vision;
  }
}
