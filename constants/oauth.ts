import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as Linking from "expo-linking";
import Constants from "expo-constants";
import * as ReactNative from "react-native";

const bundleId = "space.manus.lunara.t276378956226870";
const timestamp = bundleId.split(".").pop()?.replace(/^t/, "") ?? "";
const schemeFromBundleId = `manus${timestamp}`;
const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;
const env = {
  portal: extra.oauthPortalUrl ?? process.env.EXPO_PUBLIC_OAUTH_PORTAL_URL ?? "",
  server: extra.oauthServerUrl ?? process.env.EXPO_PUBLIC_OAUTH_SERVER_URL ?? "",
  appId: extra.appId ?? process.env.EXPO_PUBLIC_APP_ID ?? "",
  ownerId: process.env.EXPO_PUBLIC_OWNER_OPEN_ID ?? "",
  ownerName: process.env.EXPO_PUBLIC_OWNER_NAME ?? "",
  apiBaseUrl: extra.apiBaseUrl ?? process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
  deepLinkScheme: schemeFromBundleId,
};

export const OAUTH_PORTAL_URL = env.portal;
export const OAUTH_SERVER_URL = env.server;
export const APP_ID = env.appId;
export const OWNER_OPEN_ID = env.ownerId;
export const OWNER_NAME = env.ownerName;
export const API_BASE_URL = env.apiBaseUrl;
const PENDING_OAUTH_NONCE_KEY = "lunara.oauth.pending.nonce.v1";

type OAuthState = { redirectUri: string; nonce: string };

export function getApiBaseUrl(): string {
  if (API_BASE_URL) return API_BASE_URL.replace(/\/$/, "");
  if (ReactNative.Platform.OS === "web" && typeof window !== "undefined" && window.location) {
    const { protocol, hostname } = window.location;
    const apiHostname = hostname.replace(/^8081-/, "3000-");
    if (apiHostname !== hostname) return `${protocol}//${apiHostname}`;
  }
  return "";
}

export const SESSION_TOKEN_KEY = "app_session_token";
export const USER_INFO_KEY = "manus-runtime-user-info";

function encodeState(value: string): string {
  if (typeof globalThis.btoa === "function") return globalThis.btoa(value);
  const BufferImpl = (globalThis as Record<string, any>).Buffer;
  if (BufferImpl) return BufferImpl.from(value, "utf-8").toString("base64");
  throw new Error("Secure sign-in state encoding is unavailable.");
}

function decodeState(value: string): OAuthState | null {
  try {
    const decoded = typeof globalThis.atob === "function"
      ? globalThis.atob(value)
      : (globalThis as Record<string, any>).Buffer.from(value, "base64").toString("utf-8");
    const parsed = JSON.parse(decoded) as Record<string, unknown>;
    if (typeof parsed.redirectUri !== "string" || typeof parsed.nonce !== "string") return null;
    return { redirectUri: parsed.redirectUri, nonce: parsed.nonce };
  } catch {
    return null;
  }
}

export const getRedirectUri = () => ReactNative.Platform.OS === "web"
  ? `${getApiBaseUrl()}/api/oauth/callback`
  : Linking.createURL("/oauth/callback", { scheme: env.deepLinkScheme });

async function createNativeOAuthState(redirectUri: string): Promise<string> {
  const nonce = Array.from(await Crypto.getRandomBytesAsync(32), (byte) => byte.toString(16).padStart(2, "0")).join("");
  await SecureStore.setItemAsync(PENDING_OAUTH_NONCE_KEY, nonce);
  return encodeState(JSON.stringify({ redirectUri, nonce } satisfies OAuthState));
}

async function createWebOAuthState(redirectUri: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/oauth/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "include",
      body: JSON.stringify({ redirectUri }),
    });
  } catch {
    throw new Error("Lunara could not prepare a secure sign-in. Check your connection and try again.");
  }
  const result = await response.json().catch(() => ({})) as { state?: unknown; error?: unknown };
  if (!response.ok || typeof result.state !== "string") {
    throw new Error(typeof result.error === "string" ? result.error : "Secure sign-in could not be prepared.");
  }
  return result.state;
}

export async function consumeNativeOAuthState(state: string): Promise<boolean> {
  if (ReactNative.Platform.OS === "web") return false;
  const expectedNonce = await SecureStore.getItemAsync(PENDING_OAUTH_NONCE_KEY);
  await SecureStore.deleteItemAsync(PENDING_OAUTH_NONCE_KEY);
  const supplied = decodeState(state);
  return Boolean(expectedNonce && supplied && supplied.nonce === expectedNonce && supplied.redirectUri === getRedirectUri());
}

export const getLoginUrl = async (): Promise<string> => {
  if (!OAUTH_PORTAL_URL || !APP_ID) throw new Error("Manus login configuration is unavailable");
  const redirectUri = getRedirectUri();
  const state = ReactNative.Platform.OS === "web"
    ? await createWebOAuthState(redirectUri)
    : await createNativeOAuthState(redirectUri);
  const url = new URL(`${OAUTH_PORTAL_URL}/app-auth`);
  url.searchParams.set("appId", APP_ID);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("responseType", "code");
  return url.toString();
};

export async function startOAuthLogin(): Promise<void> {
  const loginUrl = await getLoginUrl();
  if (ReactNative.Platform.OS === "web") {
    if (typeof window !== "undefined") window.location.href = loginUrl;
    return;
  }
  const supported = await Linking.canOpenURL(loginUrl);
  if (!supported) throw new Error("This device could not open the Manus sign-in page.");
  await Linking.openURL(loginUrl);
}
