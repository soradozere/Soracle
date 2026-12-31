import { gunzipSync, gzipSync } from "node:zlib"

// Next's data cache rejects any entry over 2MB, and match_stats passed that in
// November 2026. These rows are the same ~40 keys and a small set of UUIDs over
// and over, so gzip takes them down by roughly an order of magnitude -- even
// after base64, which is needed because the cache stores JSON and not bytes.
//
// Compressed rather than split across several entries: chunks would each
// revalidate on their own clock, so a reader could see half of one snapshot and
// half of another. One entry is always one consistent read.

export function packRows<T>(rows: T[]): string {
  return gzipSync(JSON.stringify(rows)).toString("base64")
}

export function unpackRows<T>(packed: string): T[] {
  return JSON.parse(gunzipSync(Buffer.from(packed, "base64")).toString("utf8")) as T[]
}
