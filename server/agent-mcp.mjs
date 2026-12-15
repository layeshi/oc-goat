#!/usr/bin/env node
// stdio adapter. No database access, solver or independent attempt counter.
import { createInterface } from 'node:readline';

import { content, rpc } from './agent-rpc.mjs';

async function call(route, args) {
  const token = process.env.PERIGEE_AGENT_TOKEN;
  if (!token || !process.env.PERIGEE_URL) return content('请配置 PERIGEE_URL 与 PERIGEE_AGENT_TOKEN', true);
  try {
    const url = new URL('/api/agent/' + route.path, process.env.PERIGEE_URL);
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(60000),
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
    return content(JSON.stringify(await response.json()).replaceAll(token, '[REDACTED]'), !response.ok);
  } catch {
    return content('连接或响应异常。提交后请使用原 requestId 查询状态。', true);
  }
}
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
    continue;
  }
  const response = await rpc(msg, call);
  if (response) process.stdout.write(JSON.stringify(response) + '\n');
}
