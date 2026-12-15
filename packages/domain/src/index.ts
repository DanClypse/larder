/**
 * Version of the sync protocol that clients send as `protocol` on every sync request.
 * The server answers other versions with HTTP 426 (see "Stable contracts" in docs/DESIGN.md).
 */
export const PROTOCOL_VERSION = 1;
