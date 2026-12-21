const DEFAULT_RETRY_DELAYS_MS = [500, 1_000, 2_000] as const;

type FetchImplementation = typeof fetch;
type SupabaseError = { code?: unknown; message?: unknown };

export function isFutureJwtError(error: SupabaseError | null) {
  return error?.code === "PGRST303" &&
    typeof error.message === "string" &&
    error.message.trim().toLowerCase() === "jwt issued at future";
}

async function isFutureJwtResponse(response: Response) {
  if (response.status !== 401) return false;
  try {
    return isFutureJwtError((await response.clone().json()) as SupabaseError | null);
  } catch {
    return false;
  }
}

function wait(delayMs: number) {
  return delayMs > 0
    ? new Promise<void>((resolve) => setTimeout(resolve, delayMs))
    : Promise.resolve();
}

/** Retry safe reads only; the provider must still validate the original session. */
export function createSupabaseFetch(
  retryDelaysMs: readonly number[] = DEFAULT_RETRY_DELAYS_MS,
  fetchImplementation: FetchImplementation = fetch,
): FetchImplementation {
  return async (input, init) => {
    let response = await fetchImplementation(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method !== "GET" && method !== "HEAD") return response;

    for (const delayMs of retryDelaysMs) {
      if (!(await isFutureJwtResponse(response))) return response;

      // Next.js memoizes identical GETs during render. Pass an explicit signal
      // so this is a fresh upstream read rather than the same cached rejection.
      const signal = init?.signal ?? (input instanceof Request ? input.signal : new AbortController().signal);
      if (signal.aborted) return response;
      await wait(delayMs);
      if (signal.aborted) return response;
      response = await fetchImplementation(input, { ...init, cache: "no-store", signal });
    }

    return response;
  };
}
