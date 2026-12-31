#!/usr/bin/env node
/**
 * One-off: copies every object in the Supabase `models` bucket to the private
 * jk2models R2 bucket. Bucket to bucket, because no single machine is
 * guaranteed to have every source file under public/models, and
 * upload-model-assets.mjs skips the ones it can't find.
 *
 * Read-only on Supabase. Safe to re-run: objects already in R2 at the same size
 * are skipped, so it won't undo a newer upload unless the sizes differ -- in
 * which case it reports the object and leaves it alone unless given --overwrite.
 *
 * Needs, in .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * R2_ACCOUNT_ID, R2_MODELS_ACCESS_KEY_ID, R2_MODELS_SECRET_ACCESS_KEY.
 *
 * Usage:
 *   node scripts/copy-models-to-r2.mjs --dry-run     # list only, no R2 keys needed
 *   node scripts/copy-models-to-r2.mjs [--overwrite]
 */

import { existsSync, readFileSync } from "node:fs"
import { extname, resolve } from "node:path"
import { S3Client, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3"
import { createClient } from "@supabase/supabase-js"

const SOURCE = "models"
const TARGET = "jk2models"
const PAGE = 1000
const CONTENT_TYPES = { ".glb": "model/gltf-binary", ".jpg": "image/jpeg", ".png": "image/png" }

const dryRun = process.argv.includes("--dry-run")
const overwrite = process.argv.includes("--overwrite")

function loadEnv() {
  const path = resolve(process.cwd(), ".env.local")
  if (!existsSync(path)) throw new Error("no .env.local — run this from the repo root")
  const env = {}
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
    if (match) env[match[1]] = match[2].trim().replace(/^["']|["']$/g, "")
  }
  return env
}

function need(env, names) {
  const missing = names.filter((n) => !env[n])
  if (missing.length) throw new Error(`missing from .env.local: ${missing.join(", ")}`)
}

async function listAll(bucket, prefix = "") {
  const files = []
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await bucket.list(prefix, {
      limit: PAGE,
      offset,
      sortBy: { column: "name", order: "asc" },
    })
    if (error) throw new Error(`listing ${prefix || "/"}: ${error.message}`)
    for (const entry of data) {
      // Supabase returns folders as entries with no id.
      if (entry.id === null) files.push(...(await listAll(bucket, `${prefix}${entry.name}/`)))
      else files.push({ key: `${prefix}${entry.name}`, size: entry.metadata?.size ?? 0 })
    }
    if (data.length < PAGE) return files
  }
}

async function sizeInR2(r2, key) {
  try {
    return (await r2.send(new HeadObjectCommand({ Bucket: TARGET, Key: key }))).ContentLength
  } catch (err) {
    if (err.$metadata?.httpStatusCode === 404) return null
    throw err
  }
}

async function main() {
  const env = loadEnv()
  need(env, ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])
  if (!dryRun) need(env, ["R2_ACCOUNT_ID", "R2_MODELS_ACCESS_KEY_ID", "R2_MODELS_SECRET_ACCESS_KEY"])

  const bucket = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  }).storage.from(SOURCE)

  const files = await listAll(bucket)
  const mb = files.reduce((sum, f) => sum + f.size, 0) / 1e6
  console.log(`${files.length} files, ${mb.toFixed(1)} MB in Supabase ${SOURCE}/`)
  if (dryRun) {
    for (const f of files) console.log(`  ${f.key}`)
    return
  }

  const r2 = new S3Client({
    region: "auto",
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.R2_MODELS_ACCESS_KEY_ID, secretAccessKey: env.R2_MODELS_SECRET_ACCESS_KEY },
  })

  const count = { copied: 0, present: 0, differs: 0, failed: 0 }
  for (const { key, size } of files) {
    try {
      const existing = await sizeInR2(r2, key)
      if (existing === size) {
        count.present++
        continue
      }
      if (existing !== null && !overwrite) {
        count.differs++
        console.log(`  DIFF  ${key} (R2 ${existing} bytes, Supabase ${size}) — left alone`)
        continue
      }
      const { data, error } = await bucket.download(key)
      if (error) throw error
      const body = Buffer.from(await data.arrayBuffer())
      await r2.send(
        new PutObjectCommand({
          Bucket: TARGET,
          Key: key,
          Body: body,
          ContentType: CONTENT_TYPES[extname(key)] ?? "application/octet-stream",
          CacheControl: "private, max-age=3600",
        }),
      )
      const stored = await sizeInR2(r2, key)
      if (stored !== body.length) throw new Error(`stored ${stored} of ${body.length} bytes`)
      count.copied++
      console.log(`  ok    ${key}`)
    } catch (err) {
      count.failed++
      process.exitCode = 1
      console.error(`  FAIL  ${key}: ${err.message}`)
    }
  }
  console.log(
    `\n${count.copied} copied, ${count.present} already there, ${count.differs} different, ${count.failed} failed`,
  )
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
