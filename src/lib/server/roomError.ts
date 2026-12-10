/**
 * An error that is safe to show to the player. `internalDetail` is only logged, never sent.
 */
export class RoomError extends Error {
  readonly statusCode: number;
  readonly internalDetail?: string;

  constructor(message: string, statusCode: number, internalDetail?: string) {
    super(message);
    this.name = "RoomError";
    this.statusCode = statusCode;
    this.internalDetail = internalDetail;
  }
}
