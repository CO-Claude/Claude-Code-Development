import { LightningElement, api } from "lwc";

export default class CustomerVisionDetails extends LightningElement {
  @api vision;
  @api accountName;
}
