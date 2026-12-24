// The error handler sends `message` and `fields` to the client for statuses below 500.
export function httpError(status, message, fields) {
  return Object.assign(new Error(message), { status, fields });
}
