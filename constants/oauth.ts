import * as SecureStore from "expo-secure-store";
import * as Linking from "expo-linking";
import Constants from "expo-constants";
import * as ReactNative from "react-native";

const bundleId = "space.manus.lunara.t276378956226870";
const timestamp = bundleId.split(".").pop()?.replace(/^t/, "") ?? "";
const schemeFromBundleId = `manus${timestamp}`;
const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;
const env = {
  server: extra.oauthServerUrl ?? process.env.EXPO_PUBLIC_OAUTH_SERVER_URL ?? "",
  ownerId: process.env.EXPO_PUBLIC_OWNER_OPEN_ID ?? "",
  ownerName: process.env.EXPO_PUBLIC_OWNER_NAME ?? "",
  apiBaseUrl: extra.apiBaseUrl ?? process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
  deepLinkScheme: schemeFromBundleId,
};

export const OAUTH_SERVER_URL = env.server;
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

export async function consumeNativeOAuthState(state: string): Promise<boolean> {
  if (ReactNative.Platform.OS === "web") return false;
  const expectedNonce = await SecureStore.getItemAsync(PENDING_OAUTH_NONCE_KEY);
  await SecureStore.deleteItemAsync(PENDING_OAUTH_NONCE_KEY);
  const supplied = decodeState(state);
  return Boolean(expectedNonce && supplied && supplied.nonce === expectedNonce && supplied.redirectUri === getRedirectUri());
}
