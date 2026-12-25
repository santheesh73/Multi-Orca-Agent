/** An error that the caller gets to see. */
export class Refused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
