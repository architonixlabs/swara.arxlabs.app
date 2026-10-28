/** Pure routing contract for the anonymous counter endpoints. */

export type CounterAction = 'stats' | 'visit' | 'play';

export interface CounterRequest {
  action: CounterAction;
  allow: string;
  allowed: boolean;
  /** HEAD responses must carry the same headers/status as GET without a response body. */
  sendBody: boolean;
}

/** Resolve a path/method pair, or return null when this is not a counter endpoint. */
export function resolveCounterRequest(pathname: string, method = 'GET'): CounterRequest | null {
  const isHead = method === 'HEAD';

  if (pathname === '/api/stats') {
    return {
      action: 'stats',
      allow: 'GET, HEAD',
      allowed: method === 'GET' || isHead,
      sendBody: !isHead,
    };
  }

  const action = pathname === '/api/visit' ? 'visit' : pathname === '/api/play' ? 'play' : null;
  if (!action) return null;

  return {
    action,
    allow: 'POST',
    allowed: method === 'POST',
    sendBody: !isHead,
  };
}
