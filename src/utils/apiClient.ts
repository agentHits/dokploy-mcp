import type { AxiosRequestConfig, AxiosResponse } from "axios";
import { type Config, ConfigManager, getClientConfig } from "./clientConfig.js";
import { createApiClient, type DokployApiClient } from "./dokployClient.js";

type AuthOverride = { kind: "set"; token: string } | { kind: "clear" };

let cachedManager: ConfigManager | undefined;
let cachedConfig: Config | undefined;
let cachedClient: DokployApiClient | undefined;
let pendingAuthOverride: AuthOverride | undefined;

function syncConfigManager(): void {
  const currentManager = ConfigManager.getInstance();
  if (cachedManager !== currentManager) {
    cachedManager = currentManager;
    cachedConfig = undefined;
    cachedClient = undefined;
    pendingAuthOverride = undefined;
  }
}

function getApiClient(): DokployApiClient {
  syncConfigManager();
  const currentConfig = getClientConfig();
  if (cachedClient === undefined || cachedConfig !== currentConfig) {
    cachedConfig = currentConfig;
    cachedClient = createApiClient(currentConfig);
    if (pendingAuthOverride !== undefined) {
      if (pendingAuthOverride.kind === "set") {
        cachedClient.setAuthToken(pendingAuthOverride.token);
      } else {
        cachedClient.clearAuthToken();
      }
      pendingAuthOverride = undefined;
    }
  }
  return cachedClient;
}

export function setAuthToken(token: string): void {
  syncConfigManager();
  if (cachedClient !== undefined) {
    cachedClient.setAuthToken(token);
    return;
  }
  pendingAuthOverride = { kind: "set", token };
}

export function clearAuthToken(): void {
  syncConfigManager();
  if (cachedClient !== undefined) {
    cachedClient.clearAuthToken();
    return;
  }
  pendingAuthOverride = { kind: "clear" };
}

const apiClient = {
  get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return getApiClient().get<T>(url, config);
  },
  post<T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<AxiosResponse<T>> {
    return getApiClient().post<T>(url, data, config);
  },
};

export default apiClient;
