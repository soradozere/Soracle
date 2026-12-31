/**
 * JK2 player model / masthead / prop assets, on Cloudflare R2 rather than
 * Supabase Storage.
 *
 * R2 charges nothing for egress; Supabase's free/Pro bandwidth allowances do,
 * and this bucket's whole traffic pattern -- the 3D viewer on every profile
 * page, the masthead logo on every page -- is exactly the shape that made
 * Supabase egress the number to watch.
 *
 * A separate bucket and a separate client from lib/r2.ts and lib/r2-renders.ts,
 * same reasoning as r2-renders.ts gives for not sharing r2.ts's: R2 API tokens
 * scope per bucket, not per prefix, so this holds its own credentials rather
 * than widening either existing token's reach.
 *
 * Stays PRIVATE, unlike jk2demos -- see lib/player-models.ts for why: these
 * are Raven/Activision assets and this repo is public, so the bucket is kept
 * private and every read goes through a short-lived signed URL, same as it
 * was under Supabase's createSignedUrl/createSignedUrls. Presigning here is a
 * local SigV4 computation, not a round trip to R2, so there's no per-request
 * cost to batching -- app/api/model-url/route.ts can sign as many objects as
 * a loadout needs without it being the bottleneck it was worth batching for
 * under Supabase.
 */
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

const BUCKET = "jk2models"

/**
 * Whether this deployment has the models bucket's keys. Until it does,
 * app/api/model-url/route.ts keeps signing against Supabase, so the code can
 * ship before the keys do. Copy the files over (scripts/copy-models-to-r2.mjs)
 * BEFORE adding the keys to Vercel: signing never contacts R2, so a missing
 * object isn't noticed here and just 404s in the browser.
 */
export function modelsOnR2(): boolean {
  return !!(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_MODELS_ACCESS_KEY_ID &&
    process.env.R2_MODELS_SECRET_ACCESS_KEY
  )
}

function client(): S3Client {
  const accountId = process.env.R2_ACCOUNT_ID
  const accessKeyId = process.env.R2_MODELS_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_MODELS_SECRET_ACCESS_KEY
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "R2_ACCOUNT_ID, R2_MODELS_ACCESS_KEY_ID and R2_MODELS_SECRET_ACCESS_KEY must all be set",
    )
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  })
}

/**
 * A short-lived URL for one model/skin/prop/masthead object.
 *
 * `key` is only ever a value out of the PLAYER_MODELS / SKIN_ASSETS /
 * PROP_ASSETS / MASTHEAD_ASSETS catalogues -- see app/api/model-url/route.ts,
 * which is the sole caller and the security boundary (an id from a request
 * can only ever resolve to a key we ship, never an arbitrary path).
 */
export async function createModelAssetUrl(key: string, ttlSeconds: number): Promise<string> {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: ttlSeconds })
}
