import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { DEFAULT_SITE_CONFIG, SiteConfig } from "./config-schema";
import { readConfigFromStorage } from "./r2";

export const SITE_CONFIG_TAG = "site-config";

export async function getCachedSiteConfig(): Promise<SiteConfig> {
  "use cache";
  cacheTag(SITE_CONFIG_TAG);
  cacheLife("max");

  try {
    const { config } = await readConfigFromStorage();
    return config;
  } catch (error) {
    console.error("Failed to read cached site config:", error);
    return DEFAULT_SITE_CONFIG;
  }
}

export async function getLiveSiteConfig() {
  return readConfigFromStorage();
}

export function invalidateSiteConfigCache(): void {
  revalidateTag(SITE_CONFIG_TAG, { expire: 0 });
}
