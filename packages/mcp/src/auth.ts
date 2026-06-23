export function isAuthorized(request: Request) {
  const token = process.env.SKIPPY_MCP_BEARER_TOKEN;

  if (!token) {
    return process.env.NODE_ENV !== "production";
  }

  return request.headers.get("authorization") === `Bearer ${token}`;
}
