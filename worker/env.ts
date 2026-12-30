export interface Env {
    ASSETS: Fetcher;
    NEON_AUTH_BASE_URL: string;
    AUTH_LIMITER?: RateLimit;
    AUTH_SENSITIVE_LIMITER?: RateLimit;
    AUTH_EMAIL_LIMITER?: RateLimit;
    NEON_API_KEY?: string;
    NEON_PROJECT_ID?: string;
    NEON_BRANCH_ID?: string;
    DATABASE_URL?: string;
    DEV_MODE?: string;
    [erase: `ERASE_SECRET_${string}`]: string | undefined;
    [eraseUrl: `ERASE_URL_${string}`]: string | undefined;
    [revokeUrl: `REVOKE_URL_${string}`]: string | undefined;
}
