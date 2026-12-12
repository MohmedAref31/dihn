export interface CorsOriginOptions {
  allowedOrigins: string[];
  allowedExtensionIds: string[];
  allowAllWhenEmpty: boolean;
}

export function isAllowedCorsOrigin(
  origin: string | undefined,
  opts: CorsOriginOptions,
): boolean {
  if (!origin) return true;

  if (origin.startsWith('chrome-extension://')) {
    const extId = origin.slice('chrome-extension://'.length).split('/')[0]?.trim();
    if (!extId) return false;
    if (opts.allowedExtensionIds.length === 0) return true;
    return opts.allowedExtensionIds.includes(extId);
  }

  if (opts.allowedOrigins.length === 0) {
    return opts.allowAllWhenEmpty;
  }

  return opts.allowedOrigins.includes(origin);
}
