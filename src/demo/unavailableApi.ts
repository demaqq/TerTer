/** Regular builds call the Express API and must not bundle server-only route handlers. */
export async function handleLocalApi(): Promise<never> {
  throw new Error('The local API is available only in the static demo build.');
}
