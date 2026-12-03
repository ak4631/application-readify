export type CustomerSession = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_at: number;
  expires_in: number;
  user: {
    id: string;
    email: string;
    user_metadata?: { full_name?: string | null };
  };
};
type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'TOKEN_REFRESHED';
type Options = {
  load: () => Promise<string | null>;
  save: (value: string | null) => Promise<void>;
  request: (body: Record<string, unknown>) => Promise<any>;
  now?: () => number;
};
function validSession(value: any): value is CustomerSession {
  return (
    value &&
    /^zca_[A-Za-z0-9_-]{43}$/.test(value.access_token) &&
    /^zcr_[A-Za-z0-9_-]{43}$/.test(value.refresh_token) &&
    typeof value.expires_at === 'number' &&
    Number.isFinite(value.expires_at) &&
    typeof value.user?.id === 'string' &&
    typeof value.user?.email === 'string'
  );
}
function asError(error: unknown) {
  return error instanceof Error
    ? error
    : new Error('Authentication failed. Please try again.');
}

export function createCustomerAuthClient(options: Options) {
  let initialized = false;
  let session: CustomerSession | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const listeners = new Set<
    (event: AuthEvent, value: CustomerSession | null) => void
  >();
  // Serialize refresh, login and logout, including storage writes. Concurrent
  // reads rotate a refresh token once and cannot resurrect a signed-out user.
  function exclusive<T>(work: () => Promise<T>): Promise<T> {
    const result = queue.then(work);
    queue = result.catch(() => {});
    return result;
  }
  async function load() {
    if (initialized) return;
    const stored = await options.load();
    let parsed: unknown;
    try {
      parsed = stored ? JSON.parse(stored) : null;
    } catch {
      parsed = null;
    }
    session = validSession(parsed) ? parsed : null;
    if (stored && !session) await options.save(null);
    initialized = true;
  }
  async function store(value: CustomerSession | null, event: AuthEvent) {
    await options.save(value ? JSON.stringify(value) : null);
    session = value;
    initialized = true;
    for (const listener of listeners) listener(event, value);
  }
  async function accept(data: any, event: AuthEvent) {
    if (!validSession(data?.session))
      throw new Error('The service returned an invalid session.');
    await store(data.session, event);
    return data.session as CustomerSession;
  }
  async function action(body: Record<string, unknown>, event?: AuthEvent) {
    try {
      const data = await exclusive(async () => {
        const response = await options.request(body);
        if (event) await accept(response, event);
        return response;
      });
      return {
        data: {
          user: data.session?.user ?? null,
          session: data.session ?? null,
        },
        error: null as Error | null,
      };
    } catch (error) {
      return { data: { user: null, session: null }, error: asError(error) };
    }
  }
  return {
    async getSession() {
      return exclusive(async () => {
        await load();
        if (
          session &&
          session.expires_at * 1000 <= (options.now?.() ?? Date.now()) + 60_000
        ) {
          try {
            const data = await options.request({
              action: 'refresh',
              refreshToken: session.refresh_token,
            });
            await accept(data, 'TOKEN_REFRESHED');
          } catch (error) {
            // Temporary connectivity failures retain the refresh token. Only a
            // definitive rejection invalidates the persisted session.
            if ((error as { status?: number })?.status === 401)
              await store(null, 'SIGNED_OUT');
            else throw error;
          }
        }
        return { data: { session }, error: null };
      });
    },
    onAuthStateChange(
      listener: (event: AuthEvent, value: CustomerSession | null) => void,
    ) {
      listeners.add(listener);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              listeners.delete(listener);
            },
          },
        },
      };
    },
    signInWithPassword(input: { email: string; password: string }) {
      return action({ action: 'login', ...input }, 'SIGNED_IN');
    },
    signUp(input: {
      email: string;
      password: string;
      options?: { data?: { full_name?: string } };
    }) {
      return action({
        action: 'signup',
        email: input.email,
        password: input.password,
        fullName: input.options?.data?.full_name ?? '',
      });
    },
    resetPasswordForEmail(email: string) {
      return action({ action: 'recover', email });
    },
    resendConfirmation(email: string) {
      return action({ action: 'resend_confirmation', email });
    },
    // Recovery verifies the code and changes the password in one server
    // transaction. There is no authenticated intermediate recovery session.
    resetPassword(input: { email: string; code: string; password: string }) {
      return action({ action: 'reset_password', ...input }, 'SIGNED_IN');
    },
    async signOut() {
      try {
        await exclusive(async () => {
          await load();
          if (session)
            await options.request({
              action: 'logout',
              refreshToken: session.refresh_token,
            });
          await store(null, 'SIGNED_OUT');
        });
        return { error: null };
      } catch (error) {
        return { error: asError(error) };
      }
    },
  };
}
