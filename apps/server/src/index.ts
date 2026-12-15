import { PROTOCOL_VERSION } from '@larder/domain';

/** Sync protocol version this server accepts; requests with another version get HTTP 426. */
export const ACCEPTED_PROTOCOL_VERSION: number = PROTOCOL_VERSION;
