const string = { type: 'string', minLength: 1 };
const fields = {
  plan: {
    type: 'array',
    minItems: 1,
    maxItems: 1024,
    items: { type: 'object' },
    description: '按 question.actions 提交，数值使用指定单位',
  },
  command:{type:'object'},version:{type:'integer',minimum:0},level:{type:'string',enum:['L2','L3']},real:{type:'boolean'},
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
register('sessions', '查询已受邀场次 sessions 和开放报名的 opportunities，含申请状态');
register('apply', '申请加入开放报名的场次，待教员批准后可领题', session);
register('leaderboard', '本人场次结束后查看同卷同规则的跨场排名和重考成绩', session);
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
  ['type', 'difficulty', 'level', 'real', 'bodyId', 'paperId', 'questionId'],
);
register('practice-submit', '提交练习，不计入正式排名', ['practiceId', 'requestId', 'plan'], ['explanation']);

for(const [op,label] of Object.entries({state:'读取状态与版本',preview:'按已知状态预演 plan',execute:'执行一条 command',coast:'滑行 command.dt 秒',advance:'推进至 command.at 或 command.event',history:'查询历程',finish:'结束当前场景', 'next-scenario':'下一扰动场景',report:'查询分场景结果'})){
 const read=['state','history','report','preview'].includes(op)
 register('mission-'+op,label+'。提供 sessionId 和 questionId 或 practiceId。写入须传状态版本和唯一请求编号。',read?op==='preview'?['plan']:[]:['version','requestId'],[...question,'practiceId','command','explanation'])
}
export function content(text, isError = false) {
  return { content: [{ type: 'text', text }], isError };
}
export const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
export async function rpc(msg, call, supported = versions) {
  const reply = (id, result, error) => ({ jsonrpc: '2.0', id, result, error });
  if (msg?.jsonrpc !== '2.0' || typeof msg.method !== 'string' ||
      ('id' in msg && typeof msg.id !== 'string' && !Number.isInteger(msg.id))) {
    return reply(null, undefined, { code: -32600, message: 'Invalid request' });
  }
  if (!Object.hasOwn(msg, 'id')) return null;
  const { id, method, params } = msg;
  switch (method) {
    case 'initialize':
      return reply(id, {
        protocolVersion: supported.includes(params?.protocolVersion) ? params.protocolVersion : supported[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'perigee-agent', version: '1.0.0' },
      });
    case 'ping':
      return reply(id, {});
    case 'tools/list':
      return reply(id, { tools: [...routes.values()].map((r) => r.tool) });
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
        return reply(id, undefined, { code: -32602, message: 'Invalid tool or arguments' });
      }
      return reply(id, await call(route, args));
    }
    default:
      return reply(id, undefined, { code: -32601, message: 'Method not found' });
  }
}
