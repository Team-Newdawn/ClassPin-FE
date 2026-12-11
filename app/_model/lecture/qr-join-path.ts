export function qrJoinPath(data: string, origin: string): string | null {
  if (!URL.canParse(data)) return null;
  const url = new URL(data);
  return url.origin === origin && /^\/join\/[\w-]+\/?$/.test(url.pathname) ? url.pathname : null;
}
