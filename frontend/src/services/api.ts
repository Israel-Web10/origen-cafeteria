import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import i18n from '../i18n';

// En producción la API puede estar en el mismo dominio (/api/v1) o en otro (VITE_API_URL).
// Se fija la versión v1 de la API: un cambio incompatible futuro (v2) no rompe este build.
// Nunca se incrusta "localhost" en el build de producción.
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || '/api/v1';
export const API_ORIGIN = API_URL.startsWith('http') ? new URL(API_URL).origin : '';

export const TOKEN_KEY = 'origen_token';

export const api = axios.create({ baseURL: API_URL, timeout: 20000 });

// ---------- Sin llamadas duplicadas ----------
// 1. Dos componentes que piden LO MISMO a la vez (la portada pide configuración, categorías y productos desde
//    varios lugares) comparten una sola petición en curso.
// 2. Las lecturas públicas (carta, configuración, promociones, páginas) se recuerdan 20 s: ir y volver entre
//    páginas no vuelve a pedirlas. Coincide con la micro-caché del servidor (10 s).
// 3. Cualquier cambio que el servidor acepte (POST/PUT/DELETE) vacía esa memoria: nunca se muestra un dato
//    que uno mismo acaba de cambiar.
// Las descargas y las lecturas del panel no se recuerdan (solo se comparten si coinciden en el tiempo).
const PUBLIC_TTL_MS = 20_000;
const PUBLIC_GET = /^\/?(settings|categories|products|promotions|pages|uploads|payments\/methods)(\/|\?|$)/;
// Lecturas de esas mismas rutas que solo usa el personal (borradores, inactivos): nunca se recuerdan
const STAFF_READ = /\/edit(\?|$)|include_inactive|[?&]all=|^\/?pages\/?(\?|$)|^\/?uploads/;
// POST que no cambian nada en el servidor: no vacían la memoria (cotizar el carrito, registrar cookies)
const READ_ONLY_POST = /^\/?(orders\/quote|consent)\/?$/;
const baseAdapter = axios.getAdapter(api.defaults.adapter);
const inflight = new Map<string, { generation: number; promise: Promise<AxiosResponse> }>();
const remembered = new Map<string, { at: number; res: AxiosResponse }>();
// Cambia con cada modificación aceptada: una lectura que empezó ANTES no se comparte ni se guarda después
let generation = 0;

export function clearApiMemory() {
  generation++;
  remembered.clear();
  inflight.clear();
}

api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get' || config.responseType === 'blob' || config.signal) {
    const res = await baseAdapter(config);
    // El adaptador rechaza los errores: aquí solo llegan cambios aceptados
    if (method !== 'get' && !READ_ONLY_POST.test(config.url || '')) clearApiMemory();
    return res;
  }
  const auth = String(config.headers?.Authorization || '');
  const key = `${api.getUri(config)}|${auth.slice(-16)}`;
  const url = config.url || '';
  const isPublic = PUBLIC_GET.test(url) && !STAFF_READ.test(url);
  const hit = isPublic ? remembered.get(key) : undefined;
  if (hit && Date.now() - hit.at < PUBLIC_TTL_MS) return { ...hit.res };
  const startedAt = generation;
  let entry = inflight.get(key);
  if (!entry || entry.generation !== startedAt) {
    const promise = baseAdapter(config).finally(() => { if (inflight.get(key)?.promise === promise) inflight.delete(key); });
    entry = { generation: startedAt, promise };
    inflight.set(key, entry);
  }
  const res = await entry.promise;
  if (isPublic && startedAt === generation) {
    remembered.set(key, { at: Date.now(), res });
    if (remembered.size > 200) remembered.delete(remembered.keys().next().value as string);
  }
  // axios convierte res.data (texto JSON) DESPUÉS del adaptador y escribe el resultado en el objeto que recibe:
  // cada llamador recibe su propia copia del envoltorio, así obtiene su propio objeto y nadie toca el guardado.
  return { ...res };
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export class ApiError extends Error {
  code: string;
  status: number;
  details?: { fields?: { field: string; message: string }[] };
  constructor(message: string, code: string, status: number, details?: ApiError['details']) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

// Traduce el `code` estable del backend; si no hay traducción, usa el mensaje del servidor.
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string; code?: string; details?: ApiError['details'] }>) => {
    const status = error.response?.status ?? 0;
    const code = error.response?.data?.code || (status === 0 ? 'network_error' : 'error');
    const key = `errors.${code}`;
    const fallback = error.response?.data?.error || i18n.t('errors.generic');
    const message = i18n.exists(key) ? i18n.t(key) : fallback;
    if (code === 'session_expired') {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('origen:session-expired'));
    }
    return Promise.reject(new ApiError(message, code, status, error.response?.data?.details));
  }
);

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : i18n.t('errors.generic');
}

/** URL absoluta de un archivo subido (/uploads/public/...) o de un recurso del frontend (/media/...). */
export function assetUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//.test(url) || url.startsWith('/media/')) return url;
  return `${API_ORIGIN}${url}`;
}

/** Descarga un archivo protegido (reportes, comprobantes) usando el token. */
export async function downloadFile(path: string, params: Record<string, unknown>, fallbackName: string) {
  const res = await api.get(path, { params, responseType: 'blob', timeout: 120000 });
  const disposition = String(res.headers['content-disposition'] || '');
  const match = /filename="([^"]+)"/.exec(disposition);
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = match?.[1] || fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function fetchBlobUrl(path: string): Promise<string> {
  const res = await api.get(path, { responseType: 'blob' });
  return URL.createObjectURL(res.data as Blob);
}

export default api;
