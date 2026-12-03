import { promises as fs } from "node:fs";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  CONFIG_KEY,
  DEFAULT_SITE_CONFIG,
  SiteConfig,
  SiteConfigSchema,
  VIDEOS_PREFIX,
  VideoAsset,
  WEB_PREFIX,
} from "./config-schema";
import { buildPublicMediaUrl, getR2Env, isR2Configured } from "./env";

const LOCAL_CONFIG_PATH = path.join(process.cwd(), "data", "config.local.json");
const ALLOWED_VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};
const MAX_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB

let cachedClient: S3Client | null = null;
let cachedEndpoint = "";

function getR2Client(): S3Client {
  const { accountId, accessKeyId, secretAccessKey } = getR2Env();
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("Cloudflare R2 no está configurado en las variables de entorno.");
  }

  const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
  if (!cachedClient || cachedEndpoint !== endpoint) {
    cachedEndpoint = endpoint;
    cachedClient = new S3Client({
      region: "auto",
      endpoint,
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }
  return cachedClient;
}

export function assertWebKey(key: string, prefix: string = WEB_PREFIX): void {
  if (!key.startsWith(prefix) || key.includes("..") || key.includes("\\")) {
    throw new Error(`Clave R2 no permitida fuera de ${prefix}`);
  }
}

async function readLocalFallbackConfig(): Promise<SiteConfig> {
  try {
    const raw = await fs.readFile(LOCAL_CONFIG_PATH, "utf8");
    const parsed = SiteConfigSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
  } catch {
    // Seed default config on first local read
  }
  return DEFAULT_SITE_CONFIG;
}

async function writeLocalFallbackConfig(config: SiteConfig): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_CONFIG_PATH), { recursive: true });
  await fs.writeFile(LOCAL_CONFIG_PATH, JSON.stringify(config, null, 2), "utf8");
}

function isNoSuchKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    err.name === "NoSuchKey" ||
    err.Code === "NoSuchKey" ||
    err.$metadata?.httpStatusCode === 404
  );
}

export async function readConfigFromStorage(): Promise<{
  config: SiteConfig;
  storageMode: "r2" | "local";
}> {
  if (!isR2Configured()) {
    return {
      config: await readLocalFallbackConfig(),
      storageMode: "local",
    };
  }

  const { bucketName } = getR2Env();
  const client = getR2Client();

  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: bucketName,
        Key: CONFIG_KEY,
      })
    );
    const body = await res.Body?.transformToString("utf8");
    if (!body) {
      return { config: DEFAULT_SITE_CONFIG, storageMode: "r2" };
    }
    const parsed = SiteConfigSchema.safeParse(JSON.parse(body));
    if (!parsed.success) {
      return { config: DEFAULT_SITE_CONFIG, storageMode: "r2" };
    }
    return { config: parsed.data, storageMode: "r2" };
  } catch (error) {
    if (isNoSuchKeyError(error)) {
      await writeConfigToStorage(DEFAULT_SITE_CONFIG);
      return { config: DEFAULT_SITE_CONFIG, storageMode: "r2" };
    }
    throw error;
  }
}

export async function writeConfigToStorage(config: SiteConfig): Promise<void> {
  const validated = SiteConfigSchema.parse(config);

  if (!isR2Configured()) {
    await writeLocalFallbackConfig(validated);
    return;
  }

  assertWebKey(CONFIG_KEY);
  const { bucketName } = getR2Env();
  const client = getR2Client();

  await client.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: CONFIG_KEY,
      Body: JSON.stringify(validated, null, 2),
      ContentType: "application/json; charset=utf-8",
      CacheControl: "no-store",
    })
  );
}

export async function listVideosInR2(): Promise<VideoAsset[]> {
  if (!isR2Configured()) {
    return [];
  }

  const { bucketName } = getR2Env();
  const client = getR2Client();
  const videos: VideoAsset[] = [];
  let continuationToken: string | undefined;

  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: VIDEOS_PREFIX,
        ContinuationToken: continuationToken,
      })
    );

    for (const item of res.Contents ?? []) {
      if (!item.Key || item.Key === VIDEOS_PREFIX) continue;
      if (!/\.(mp4|webm|mov|m4v)$/i.test(item.Key)) continue;

      const fileName = item.Key.slice(VIDEOS_PREFIX.length);
      videos.push({
        key: item.Key,
        fileName,
        sizeBytes: item.Size ?? 0,
        uploadedAt: item.LastModified ? item.LastModified.toISOString() : "",
        publicUrl: buildPublicMediaUrl(item.Key),
      });
    }

    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (continuationToken);

  return videos.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

function sanitizeBaseName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, "");
  const clean = withoutExt
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return clean || "video";
}

export async function createVideoUploadPresignedUrl(input: {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}): Promise<{ uploadUrl: string; key: string; publicUrl: string | null }> {
  if (!isR2Configured()) {
    throw new Error(
      "Configura las credenciales R2_* en .env.local para subir videos al bucket modalica."
    );
  }

  const ext = ALLOWED_VIDEO_TYPES[input.contentType];
  if (!ext) {
    throw new Error("Formato no soportado. Sube un video MP4, WebM o MOV.");
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_VIDEO_BYTES) {
    throw new Error("El video debe pesar entre 1 byte y 250 MB.");
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const baseName = sanitizeBaseName(input.fileName);
  const key = `${VIDEOS_PREFIX}${stamp}-${baseName}.${ext}`;
  assertWebKey(key, VIDEOS_PREFIX);

  const { bucketName } = getR2Env();
  const client = getR2Client();

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    ContentType: input.contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 });
  return {
    uploadUrl,
    key,
    publicUrl: buildPublicMediaUrl(key),
  };
}

export async function deleteVideoFromR2(key: string): Promise<void> {
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 no está configurado.");
  }

  assertWebKey(key, VIDEOS_PREFIX);
  const { bucketName } = getR2Env();
  const client = getR2Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    })
  );
}
