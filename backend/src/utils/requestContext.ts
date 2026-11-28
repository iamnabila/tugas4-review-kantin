import type { Request } from "express";

export interface RequestContext {
  ipAddress: string | null;
  userAgent: string | null;
}

// Potong teks yang terlalu panjang supaya metadata audit tetap ringkas.
function limit(value: string | undefined, max: number): string | null {
  if (!value) return null;
  return value.length > max ? value.slice(0, max) : value;
}

// ip_address dan user_agent SELALU diambil dari HTTP request di server,
// tidak pernah dari body yang dikirim client.
export function getRequestContext(req: Request): RequestContext {
  return {
    ipAddress: limit(req.ip ?? req.socket.remoteAddress, 64),
    userAgent: limit(req.get("user-agent"), 255),
  };
}
