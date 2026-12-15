import { content, rpc, versions } from './agent-rpc.mjs';

// Stateless Streamable HTTP, JSON responses only. No server-initiated streams.
const supported = versions.filter((v) => v >= '2025-03-26');

export async function handleMcp(req, res, url, readBody, send, authenticate, execute) {
  const headers = req.headers;
  const fail = (status, message, code = -32600, extra = {}) =>
    send(res, status, { jsonrpc: '2.0', id: null, error: { code, message } }, extra);
  const origins = (process.env.PERIGEE_MCP_ORIGINS || '').split(',').map((v) => v.trim()).filter(Boolean);
  if (headers.origin !== undefined && !origins.includes(headers.origin))
    return fail(403, 'Forbidden origin');
  if (url.search) return fail(400, 'Query parameters are not supported');
  if (req.method !== 'POST') return fail(405, 'POST required', -32600, { Allow: 'POST' });
  const unauthorized = () => fail(401, 'Unauthorized', -32001, { 'WWW-Authenticate': 'Bearer realm="perigee"' });
  try {
    authenticate(headers.authorization);
  } catch (err) {
    if (err.statusCode === 401) return unauthorized();
    throw err;
  }
  if (headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return fail(415, 'Expected application/json');
  const version = headers['mcp-protocol-version'];
  if (version !== undefined && !supported.includes(version)) return fail(400, 'Unsupported MCP version');
  let msg;
  try {
    msg = await readBody(req);
  } catch (err) {
    if (err.code === 'INVALID_JSON') return fail(400, 'Parse error', -32700);
    throw err;
  }
  try {
    const response = await rpc(msg, async (route, args) => {
      try {
        const data = await execute(route.path, args);
        return content(JSON.stringify(data).replaceAll(headers.authorization.slice(7), '[REDACTED]'));
      } catch (err) {
        if (err.statusCode === 401) throw err;
        const error = err.statusCode && err.statusCode < 500
          ? { code: err.code, message: err.message }
          : { code: 'INTERNAL_ERROR', message: '服务异常，提交后请用原 requestId 查询状态。' };
        return content(JSON.stringify({ error }), true);
      }
    }, supported);
    if (!response) {
      res.writeHead(202, { 'Cache-Control': 'no-store' });
      return res.end();
    }
    return send(res, response.error?.code === -32600 ? 400 : 200, response);
  } catch (err) {
    if (err.statusCode === 401) return unauthorized();
    throw err;
  }
}
