/** An error answer from the Larder API, with the stable `code` the client maps to text. */
export class ApiRequestError extends Error {
  override name = 'ApiRequestError';
  /** HTTP status of the answer. */
  readonly status: number;
  /** Error code from the body, such as `already_set_up`, or `network` when no answer came. */
  readonly code: string;

  /**
   * Creates the error.
   * @param status HTTP status, 0 when no answer came.
   * @param code Error code.
   * @param message Message for logs; views show their own text for each code.
   */
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** What `POST /api/v1/setup` returns. */
export interface SetupResult {
  account: { id: string; username: string };
  household: { id: string; name: string };
}

/** What the setup form sends. */
export interface SetupInput {
  username: string;
  password: string;
  householdName: string;
}

/** Method and JSON body of a request that changes data. */
interface JsonRequest {
  method: 'POST';
  body: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Sends one JSON request to the Larder API under `/api/v1`.
 * @param path Path after `/api/v1`.
 * @param init Method and body.
 * @returns The parsed JSON body of a successful answer.
 * @throws {@link ApiRequestError} When the server answers with an error or cannot be reached.
 */
async function request(path: string, init?: JsonRequest): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method: init?.method ?? 'GET',
      headers: init ? { 'content-type': 'application/json' } : {},
      body: init ? JSON.stringify(init.body) : null,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiRequestError(0, 'network', 'The Larder server cannot be reached.');
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const code = isRecord(body) && typeof body.code === 'string' ? body.code : 'unknown';
    throw new ApiRequestError(response.status, code, `${init?.method ?? 'GET'} ${path} failed`);
  }
  return body;
}

/**
 * Asks whether the instance still needs first-run setup (AC-07).
 * @returns True when no account exists yet.
 * @throws {@link ApiRequestError} When the server cannot answer.
 */
export async function isSetupNeeded(): Promise<boolean> {
  const body = await request('/setup');
  if (!isRecord(body) || typeof body.needed !== 'boolean') {
    throw new ApiRequestError(200, 'invalid_response', 'Unexpected answer from GET /setup.');
  }
  return body.needed;
}

/**
 * Runs first-run setup: creates the administrator, the first household and a session.
 * @param input Username, password and household name as typed.
 * @returns The new account and household.
 * @throws {@link ApiRequestError} With code `already_set_up`, `invalid_request` or `network`.
 */
export async function runSetup(input: SetupInput): Promise<SetupResult> {
  const body = await request('/setup', { method: 'POST', body: input });
  const account = isRecord(body) ? body.account : undefined;
  const household = isRecord(body) ? body.household : undefined;
  if (
    !isRecord(account) ||
    !isRecord(household) ||
    typeof account.id !== 'string' ||
    typeof account.username !== 'string' ||
    typeof household.id !== 'string' ||
    typeof household.name !== 'string'
  ) {
    throw new ApiRequestError(201, 'invalid_response', 'Unexpected answer from POST /setup.');
  }
  return {
    account: { id: account.id, username: account.username },
    household: { id: household.id, name: household.name },
  };
}
