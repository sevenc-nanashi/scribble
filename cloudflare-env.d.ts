declare module "cloudflare:workers" {
  export const env: {
    SYNC_ROOT: string;
    SYNC_USER: string;
    SYNC_PASS: string;
    IMAGE_SIGNING_SECRET: string;
  };
}
