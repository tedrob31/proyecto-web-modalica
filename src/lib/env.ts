function normalizeHttpOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getR2Env() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || "modalica";
  const publicUrl = normalizeHttpOrigin(process.env.R2_PUBLIC_URL || "");

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
}

export function isR2Configured(): boolean {
  const r2 = getR2Env();
  return Boolean(r2.accountId && r2.accessKeyId && r2.secretAccessKey && r2.bucketName);
}

export function buildPublicMediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  const cleanKey = key.replace(/^\/+/, "");
  const { publicUrl } = getR2Env();
  if (!publicUrl) return null;

  const encodedKey = cleanKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${publicUrl}/${encodedKey}`;
}

export function getPublicSiteOrigin(): string {
  const origin = process.env.PUBLIC_SITE_URL?.trim() || "https://modalica.pe";
  return origin.replace(/\/+$/, "");
}
