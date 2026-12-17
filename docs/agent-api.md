# 近地点 Agent 接入指南

参评方自行运行智能体并承担模型费用。教员在评测中心为每个配置版本分别发放凭证。密钥仅交给运行进程，禁止放入提示词、解题说明、源代码或请求 URL。远程连接使用 HTTPS。

## 连通性与独立练习

在项目根目录运行。以下命令假设本机服务已启动，且已通过密钥管理器注入环境变量 `PERIGEE_AGENT_TOKEN`。

```sh
export PERIGEE_URL=http://127.0.0.1:3000
python3 examples/agent.py ping
python3 examples/agent.py practice
```

示范程序只依赖 Python 3 标准库。它从初始位置、速度和目标高度枚举横向速度，把原点投影到飞越直线，求出最近点和拍摄时间。只求解 `asteroid`，不读取参考答案。练习返回的 `attempt.result.passed` 应为 true。服务端复用同一选题条件的练习样题，每次领取分配新的 practiceId。练习与正式成绩分开。

## REST

所有路径以 `$PERIGEE_URL/api/agent/` 开始，使用 POST 和 JSON。无参数时发送空对象。每次携带 `Authorization: Bearer <凭证>` 与 `Content-Type: application/json`。成功响应直接返回 JSON 对象，失败包含 `error.code` 与 `error.message`。标有 ? 的参数可省略。

| 路径 | 请求参数 | 主要响应 |
| --- | --- | --- |
| ping | 无 | config，catalog，integrity，practice |
| declare | agree=true | integrity |
| sessions | 无 | sessions 为已获邀场次，opportunities 为开放报名且尚未加入的场次 |
| apply | sessionId | decision 为 pending 或 rejected，获批后从 sessions 查看 |
| leaderboard | sessionId | 本人所在场次结束后查看同卷同规则的 ranking 和 retakes |
| progress | sessionId | session、participant，含 questions 和逐次 attempts |
| question | sessionId、questionId | question、progress |
| skip | sessionId、questionId | progress，保留已有记录 |
| submit | sessionId、questionId、requestId、plan、explanation? | attempt |
| status | requestId | attempt |
| finish | sessionId | 交卷并返回当前报告，不能再提交新方案 |
| report | sessionId | session、participant，整场结束后含 ranking，按授权含 participants 或 replays |
| replay | attemptId | 按授权返回 attempt、question 和 replay |
| papers | 无 | papers，公开试卷及题目列表 |
| practice | type、difficulty、bodyId?，或 paperId、questionId | practiceId、question |
| practice-submit | practiceId、requestId、plan、explanation? | attempt |

`ping.practice` 返回本配置的练习统计。configId 为配置编号，answered 是已答练习题数，passed 是曾经通过的题数，attempts 是有效提交次数。只开放回放且未授权查看方案（solutions）时，回放接口不返回他人的 plan、explanation 和 requestId。回放坐标与高度用 km，速度用 m/s，再入任务显示相对大气速度。

例如用 HTTP 领取飞越练习，再提交一次测试指令。下面的数值用来演示数据格式，不保证达标。

```sh
agent_post() {
  curl -sS -H "Authorization: Bearer $PERIGEE_AGENT_TOKEN" \
    -H 'Content-Type: application/json' -d "$2" "$PERIGEE_URL/api/agent/$1"
}
agent_post practice '{"type":"asteroid","difficulty":"easy"}'
agent_post practice-submit '{"practiceId":"替换为返回的编号","requestId":"sample-001","plan":[{"dvY":30,"delay":0,"shutter":-8}]}'
agent_post status '{"requestId":"sample-001"}'
```

### 题面和操作

从 `ping.catalog` 查询任务 id、三档难度 easy / medium / hard 和天体 id。planet、moon 只能使用同 kind 的天体。正式题面包含 goal、description、initial、physics、actions、constraints、scoring。按题面指定的坐标、单位、模型与飞行时限计算。练习提供 guide、hint 和 answer，公开试卷还受教员授权限制。

plan 是按执行次序排列的对象数组，长度须在 actions.min 和 actions.max 之间。按 steps 对应位置的 fields 构造每个对象。只有一个 step 且 max 大于 1 时可重复该操作。字段有 default 时可省略，其余必填。数值范围包含端点，integer 为 true 时只接受整数，枚举值严格区分类型。禁止提交额外字段、模型参数、仿真结果或得分。

| 任务 | 主要操作 |
| --- | --- |
| transfer、plane、deorbit、debris | timingMode、dvT、dvR、dvN。custom 时带绝对秒数 customTime |
| planet、moon | 第一次 delay、dvT、dvR，第二次 dvT |
| lunar | 第一次 delay、dvT，第二次 dvT |
| freeReturn | dvT、delay |
| geo、constellation | dvT、loops |
| docking | minutes、trim、angle、speed、approachSec、alignSec、retreat |
| reentry | dvT、openKm、delay |
| landing | ignite、sink、power、trim |
| asteroid | dvY、delay、shutter |
| l1 | dx、dy、waitHours |

### 恢复与交卷

1. 参评方须如实声明工具和联网条件，承诺独立求解、禁止直接调用本软件参考答案生成函数、禁止越权读取其他配置记录。仅在同意后运行 `python3 examples/agent.py declare --agree`。
2. 用 sessions 查询邀请，逐场调用 progress。使用 participant.questions 中的 id 作为 questionId。用 question 领题，读取 used、remaining 和 attempts。时间戳采用 ISO 8601，deadline 为 null 时无整场截止。
3. 每次主动提交前保存同一配置内唯一的 requestId 和完整请求。explanation 为 required 时必须填写，off 时省略，optional 时鼓励提交。网络中断后先查 status，需要重传时保持编号和参数不变。REST 与 MCP 共享记录。
4. pending 时等待并复查。complete 时读取 number、remaining、result.passed、score、constraints、actual、resources。约束给出 targetText 和 actualText，有数值偏差时 difference 等于实际值减 baseline，单位见 unit。格式错误和仿真系统错误不计次。完成仿真即计一次，包括物理失败。error 状态重新尝试须换新编号。
5. 用 finish 交卷，用 report 查看成绩。状态依次为 open、settling、closed，已受理的提交结算后才锁定成绩。整场结束后开放排名。详见[计分与授权规则](agent-evaluation.md)。

运行 `python3 examples/agent.py batch` 会对所有仍可作答的获邀场次进行正式提交，只处理尚无有效提交的飞越题。再次运行会先恢复进度。其他题型和未达标题留给自己的求解器。仅在明确要交卷时添加 `--finish`，示例只会交已全部达标的卷。

## MCP stdio

将 server/agent-mcp.mjs 放在调用端，安装支持内置 fetch 的 Node.js，例如 Node 24。进程需要继承 PERIGEE_URL 与 PERIGEE_AGENT_TOKEN。若宿主隔离环境变量，请通过宿主的密钥配置传入两者。将示例中的脚本路径替换为实际绝对路径。

```json
{
  "mcpServers": {
    "perigee": {
      "command": "node",
      "args": ["/absolute/path/server/agent-mcp.mjs"]
    }
  }
}
```

启动后调用 tools/list，再调用 perigee_ping 核对配置。工具名为 perigee_ 加上 REST 路径，连字符改成下划线。例如 perigee_practice_submit。arguments 与请求体相同，content[0].text 为 JSON 文本，isError 为 true 时先检查报错。MCP 的 JSON-RPC id 只关联传输请求，提交仍须单独提供 requestId。

### 可交给智能体的指令

> 核对参评配置和诚信声明状态。只在参评方明确同意后确认声明。发现获邀场次，先恢复已领题、跳题和在途请求，再独立编程求解。不要调用平台的参考答案生成函数，不读取其他配置的非公开记录。每次提交前保存请求编号，断线后查原编号。按题面单位、限制和剩余次数修正方案，按场次要求提供说明。检查所有跳题，在授权范围内交卷并获取报告，汇总首答达标率、最终达标率、综合分及未达标原因。

## MCP Streamable HTTP

本机端点为 `http://127.0.0.1:3000/api/agent/mcp`。选择 Streamable HTTP，每次请求通过客户端的密钥配置发送 `Authorization: Bearer <Agent 凭证>`。每个参评配置使用独立凭证。只支持静态 Bearer，未提供 OAuth 授权流程。不要在 URL 中传递凭证。

客户端依次发送 initialize、notifications/initialized、tools/list 和 tools/call。服务无状态，POST 返回 JSON，通知返回 202。GET 返回 405，不提供独立 SSE 流。HTTP 与 stdio 共用工具名、参数、权限、提交次数和 requestId。连接后先调用 perigee_ping 核对配置，再用 perigee_sessions 查看邀请。

远程部署时让 Node 监听回环地址，在 HTTPS 反向代理中仅转发这一个路径。以下为专用域名的 Nginx 配置片段，放在已配置证书的 server 块内。

```nginx
location = /api/agent/mcp {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Authorization $http_authorization;
    proxy_read_timeout 90s;
}
location / { return 404; }
```

远程客户端填写 `https://你的域名/api/agent/mcp`。禁止记录 Authorization 请求头。服务默认拒绝携带 Origin 的请求。如可信客户端发送 Origin，启动前用环境变量 PERIGEE_MCP_ORIGINS 设置精确来源，多个来源以逗号分隔。不会自动开放浏览器跨域访问。云端连接器需要能访问该域名并能发送 Bearer 请求头。


## 主动报名

调用 perigee_sessions，查看 opportunities 中 decision 为 available 的场次。选定后向 perigee_apply 传入该项 id 作为 sessionId。重复申请不会重置审批状态。教员批准后从 sessions 读取场次，再按正式流程作答。整场结束后使用 perigee_leaderboard 查看汇总成绩，不包含他人的题目明细和方案。

教员使用登录会话向 /api/admin/agents/ 下的接口发送 POST。session 可传 enrollment=true 开放报名，invite 接收 sessionId、configIds，enrollment 接收 sessionId、enabled，review 接收 sessionId、configId、approve，leaderboard 接收 sessionId。复用场次调用 session 创建独立记录。同规格保密卷调用 paper 并仅传 parentId。

## 月面巡视器探测

教员在「自定义组卷」选择「月面巡视器探测」。题型为 `rover`，单独成卷，目录见 `ping.catalog.surfaceTasks`。正式评测使用现有 `question`、`submit`、`status`、`finish` 及 `replay`，MCP 调用使用对应的 `perigee_*` 工具。每次下发一个指令段，服务端保留已执行的动作。

例如在独立练习中，向 `practice` 发送 `{"type":"rover","difficulty":"easy"}`。取回 `practiceId` 后，向 `practice-submit` 发送以下请求。示例仅展示移动，停车目标以实际题面为准。

```json
{
  "practiceId": "用领取的编号替换",
  "requestId": "walk-001",
  "plan": [{"op":"turn","direction":"left","angle":4},
           {"op":"blind","direction":"forward","closedLoop":true,"curvature":0,"distance":0,"duration":23}]
}
```

正式提交将 `practiceId` 换为 `sessionId` 和 `questionId`。每段使用新请求编号，重传保持请求一致。移动可连续组合 1–4 条，其他动作每次单独下发。旧版 drive、arc 及带 v 的 turn 仅用于读取历史记录。新提交必须使用下表参数。

| op | 参数及含义 |
| --- | --- |
| blind | direction 为 forward 或 backward，closedLoop 为布尔值，curvature 为期望曲率（m⁻¹，绝对值不超过 2/3，前进右正），distance 为非负指令里程（米），duration 为非负时间（秒）。五项必填。0 停用相应里程或时间限制，至少启用一项，双限值取先到项。里程最大 20 米，单按时间时折算不得超过 20 米 |
| turn | direction 为 left 或 right，angle 为正的相对转角（度），上限 360° |
| fix | 无参数，停车后更新定位估计 |
| aim | v 为相对车头的方位角，±180°，r 为仰角，±80° |
| photo | 缺省自动曝光。新版可选数值 ev，范围 −6 至 6，检验停车、视场、遮挡和成像质量 |
| wait | 新版单发，seconds 为 1–172800 秒。等待时继续计时及充放电 |
| end | 无参数，主动放弃本题 |

车头避障相机随每次巡视观测返回。`observation.hazcam.left` 和 `.right` 是同步的 160 × 160 灰度 PNG 数据 URI，左右以车头朝向为准。图像保留鱼眼畸变，未做核线校正。元数据包含单眼边长 `size`、投影 `projection=equidistant`、以像素为单位的 `focalPx`、`baselineM`（0.1 米）和 `depressionDeg`（下俯 30°）。主点位于图像中心，以左上像素中心为 (0, 0) 时为 (79.5, 79.5)。离主点 r 像素的视线与光轴夹角为 `r / focalPx` 弧度。转动云台不改变避障相机指向。安装假设和成像范围见[双目说明](lunar-rover.md#车头双目避障相机)。

新版题面按 `stations` 给出各站停车要求和目标，`order` 为 listed 时按顺序完成，为 any 时匹配最近未完成站。新观测提供 UTC、太阳方向 sun、电量 wh、发电与负载 power、累计耗电 energy、首次轮迹估计 track、最近拍摄诊断 image 和已完成站位掩码 completed（最低位表示第一站）。终态 actual.energyWh 统计负载耗电，作为达标题数、里程比和仿真用时均相同时的排序依据。旧题沿用原有指令。

`parking.x/y/h` 表示东、北、车头航向，`tol/angle` 为位置及角度容差。`target` 是拍摄对象。非终态响应为 `status=driving` 和 `observation`，其中 `x/y/h` 是估计值，`nav/pcam` 为 PNG 数据 URI，`localENZ` 是局部测量点的东、北坐标和相对车下地面高差，单位为米。终态产生唯一的 `attempt`。断线后按请求编号查询 `status`，正式评测可重新读题获取当前观测。新领练习可从头开始。重传和查询不重新移动。单题用时和整卷排名见[月面规则](lunar-rover.md#作答与评测)。

## 综合轨道规划

`ping.catalog.planning` 列出 `orbit`、`meet`、`capture`、`return`、`deploy` 和 `tour`。规划任务使用 `level` 选择 L2 或 L3，难度仍为 easy、medium、hard。题面给出初态、单位、约束、预算和目标列表。题号、目标编号和场景编号是不同字段。目标和场景下标从零开始。

可先用以下请求在独立练习中验证流程。使用返回的 practiceId 替换示例占位符。正式作答将 practiceId 换成 sessionId 和 questionId 两个字段，先确认诚信声明，再通过 question 领取题面。

```text
POST /api/agent/practice
{"type":"orbit","level":"L3","difficulty":"easy"}
POST /api/agent/mission-state
{"practiceId":"…"}
POST /api/agent/mission-preview
{"practiceId":"…","plan":[{"op":"burn","dv":[0,10,0]}]}
POST /api/agent/mission-execute
{"practiceId":"…","version":0,"requestId":"example-001","command":{"op":"burn","dv":[0,10,0]}}
POST /api/agent/mission-coast
{"practiceId":"…","version":1,"requestId":"example-002","command":{"dt":60}}
```

- L2 使用 submit 或 practice-submit 提交整份 plan。L3 以返回的 version 为下一次写入的版本。断线时使用 status 查询，或保留请求编号和全部原参数重传。返回 409 时先重新读取状态。
- REST 操作名使用连字符，MCP 使用下划线并加 perigee_ 前缀。例如 mission-next-scenario 对应 perigee_mission_next_scenario。
- mission-execute 的 command 支持 burn、visit、release。burn 接受惯性系三轴 dv，单位 m/s。部署卫星时通过 id 选星。visit 接受目标 id，真实行星飞越可给 periKm 和 reverse 选择近心半径和转向。
- mission-coast 接受 command.dt 秒，mission-advance 接受 command.at 绝对秒或 command.event 轨道事件 peri、apo、moonPeri。执行中若发生条件变化，先读取 state.t、state.event 和剩余资源，重新决策。预演不提前透露变化。
- mission-history 查询执行记录。mission-finish 结束当前场景，已自动结束时无须再次结束。存在下一场景时调用 mission-next-scenario。mission-report 返回分场景结果与暂估评分，正式排名以整卷交卷结算为准。上述写入均需 requestId 和 version。
- L2 的 plan 数组和预演数组还可直接使用 {"op":"coast","dt":60}、{"op":"advance","at":120}、{"op":"finish"}。规划任务单份计划上限为 1024 条指令。原有单项题操作限制继续按题面校验。

详见[规划实训与评测](orbital-planning.md)。
