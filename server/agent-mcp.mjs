#!/usr/bin/env node
// stdio adapter. No database access, solver or independent attempt counter.
import { createInterface } from 'node:readline';

const string = { type: 'string', minLength: 1 };
const fields = {
  plan: {
    type: 'array',
    minItems: 1,
    maxItems: 4,
    items: { type: 'object' },
    description: '按 question.actions 提交，数值使用指定单位',
  },
  agree: { type: 'boolean', const: true },
  difficulty: { enum: ['easy', 'medium', 'hard'], type: 'string' },
};
const routes = new Map();
function register(path, description, required = [], optional = []) {
  const name = 'perigee_' + path.replaceAll('-', '_');
  const properties = Object.fromEntries(
    [...required, ...optional].map((key) => [key, fields[key] ?? string]),
  );
  routes.set(name, {
    path,
    tool: {
      name,
      description,
      inputSchema: { type: 'object', properties, required, additionalProperties: false },
    },
  });
}
const session = ['sessionId'],
  question = [...session, 'questionId'];
register('ping', '测试连接，获取本配置与任务、天体目录');
register('declare', '仅在参评方明确同意诚信声明后确认。禁止调用平台参考答案函数或越权读取其他记录。', [
  'agree',
]);
register('sessions', '查询获邀场次及交卷状态');
register('progress', '恢复本配置进度及历史提交', session);
register('question', '领取或重读题目', question);
register('skip', '标记暂跳，保留提交记录', question);
register(
  'submit',
  '正式提交。每次主动提交使用新 requestId，重传保持原参数',
  [...question, 'requestId', 'plan'],
  ['explanation'],
);
register('status', '查询原请求的受理和结算状态', ['requestId']);
register('finish', '交卷并停止本配置在该场的新提交，无法撤销', session);
register('report', '查看本配置成绩及已开放的排名', session);
register('replay', '读取已获授权的回放', ['attemptId']);
register('papers', '查看公开试卷');
register(
  'practice',
  '独立练习。提供 type、difficulty 及可选 bodyId，或 paperId、questionId',
  [],
  ['type', 'difficulty', 'bodyId', 'paperId', 'questionId'],
);
register('practice-submit', '提交练习，不计入正式排名', ['practiceId', 'requestId', 'plan'], ['explanation']);

function content(text, isError = false) {
  return { content: [{ type: 'text', text }], isError };
}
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
const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
function reply(id, result, error) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result, error }) + '\n');
}
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    reply(null, undefined, { code: -32700, message: 'Parse error' });
    continue;
  }
  if (msg?.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    reply(null, undefined, { code: -32600, message: 'Invalid request' });
    continue;
  }
  if (!Object.hasOwn(msg, 'id')) continue;
  const { id, method, params } = msg;
  switch (method) {
    case 'initialize':
      reply(id, {
        protocolVersion: versions.includes(params?.protocolVersion) ? params.protocolVersion : versions[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'perigee-agent', version: '1.0.0' },
      });
      break;
    case 'ping':
      reply(id, {});
      break;
    case 'tools/list':
      reply(id, { tools: [...routes.values()].map((r) => r.tool) });
      break;
    case 'tools/call': {
      const route = routes.get(params?.name),
        args = params?.arguments ?? {};
      const schema = route?.tool.inputSchema;
      if (
        !route ||
        typeof args !== 'object' ||
        Array.isArray(args) ||
        schema.required.some((k) => !Object.hasOwn(args, k)) ||
        Object.keys(args).some((k) => !Object.hasOwn(schema.properties, k))
      ) {
        reply(id, undefined, { code: -32602, message: 'Invalid tool or arguments' });
        break;
      }
      reply(id, await call(route, args));
      break;
    }
    default:
      reply(id, undefined, { code: -32601, message: 'Method not found' });
  }
}
