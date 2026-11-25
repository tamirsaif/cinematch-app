/** Expected failures thrown by services and turned into ActionResults by actions. */
export class ServiceError extends Error {
  constructor(
    message: string,
    readonly code: "not_found" | "forbidden" | "conflict" | "invalid" | "unavailable" = "invalid",
  ) {
    super(message);
  }
}
