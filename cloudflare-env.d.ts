declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    ATLAS_STATS_KEY?: string;
  }
}
declare module '*.html?raw' {
  const markup: string;
  export default markup;
}
