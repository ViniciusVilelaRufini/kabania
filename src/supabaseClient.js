import { createClient } from '@supabase/supabase-js';

let supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Em produção (domínio remoto na Vercel), roteamos a chamada pelo proxy local (/supabase-api)
// para blindar contra bloqueadores de rastreamento (AdBlockers/Brave Shields) e CORS.
if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
  supabaseUrl = `${window.location.origin}/supabase-api`;
} else if (supabaseUrl && supabaseUrl.startsWith('/')) {
  supabaseUrl = typeof window !== 'undefined' ? `${window.location.origin}${supabaseUrl}` : supabaseUrl;
}

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("ERRO CRÍTICO: Variáveis do Supabase não encontradas no ambiente. Verifique o Configurações > Environment Variables no Vercel.");
}

// O navegador não impõe tempo limite ao fetch: se o Supabase ficar sem responder
// (ex.: projeto pausado/reiniciando), login e consultas ficariam carregando para sempre.
// Aplicamos um limite apenas às rotas de Auth e REST (uploads de Storage ficam livres).
const REQUEST_TIMEOUT_MS = 20000;

const fetchWithTimeout = (input, init = {}) => {
  const url = typeof input === 'string' ? input : input?.url || '';
  if (!/\/(auth|rest)\/v1\//.test(url)) return fetch(input, init);

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException('Tempo limite de conexão com o servidor atingido.', 'TimeoutError')),
    REQUEST_TIMEOUT_MS
  );
  if (init.signal) {
    if (init.signal.aborted) controller.abort(init.signal.reason);
    else init.signal.addEventListener('abort', () => controller.abort(init.signal.reason), { once: true });
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

export const supabase = (supabaseUrl && supabaseAnonKey)
  ? createClient(supabaseUrl, supabaseAnonKey, {
      global: { fetch: fetchWithTimeout },
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        storageKey: 'kabania_supabase_auth_token_v3',
        flowType: 'pkce'
      }
    })
  : null;

if (typeof window !== 'undefined' && supabase) {
  window.supabase = supabase;
}
