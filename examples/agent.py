"""Independent asteroid flyby solver. Only Python 3's standard library is needed."""
import argparse
import json
import math
import os
import time
import uuid
import urllib.error
import urllib.request


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def api(action, **args):
    url = os.environ["PERIGEE_URL"].rstrip("/") + "/api/agent/" + action
    headers = {"Authorization": "Bearer " + os.environ["PERIGEE_AGENT_TOKEN"],
               "Content-Type": "application/json"}
    req = urllib.request.Request(url, json.dumps(args).encode(), headers)
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=60) as res:
            return json.load(res)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"{error.code} {error.read().decode()}") from None


def solve(q):
    # Search transverse speed. For each candidate, project the origin onto
    # the flyby line to find closest approach, then round shutter time.
    s = q["initial"]
    vx, x, y = s["speed"], -s["speed"] * s["crossTime"], s["offset"]
    fields = q["actions"]["steps"][0]["fields"]
    best = None
    for i in range(int(fields["dvY"]["min"] * 10), int(fields["dvY"]["max"] * 10) + 1):
        vy = i / 10000
        t = -(x * vx + y * vy) / (vx * vx + vy * vy)
        h = math.hypot(x + t * vx, y + t * vy) - s["radius"]
        shutter = round(t - s["crossTime"])
        if fields["shutter"]["min"] <= shutter <= fields["shutter"]["max"]:
            best = min(best or (math.inf,), (abs(h - s["targetAlt"]), i, shutter))
    return [{"delay": 0, "dvY": best[1] / 10, "shutter": best[2]}]


def settle(attempt):
    while attempt["status"] == "pending":
        time.sleep(0.5)
        attempt = api("status", requestId=attempt["requestId"])["attempt"]
    return attempt


def practice():
    task = api("practice", type="asteroid", difficulty="hard")
    plan = solve(task["question"])
    request = str(uuid.uuid4())
    print("practice", task["practiceId"], request, flush=True)
    return settle(api("practice-submit", practiceId=task["practiceId"],
                      requestId=request, plan=plan)["attempt"])


def resume(session, finish):
    sid = session["id"]
    report = api("progress", sessionId=sid)
    for row in report["participant"]["questions"]:
        if report["participant"]["status"] != "open":
            break
        if row["type"] != "asteroid" or row["used"]:
            continue
        if any(a["status"] == "pending" for a in row["attempts"]):
            settle(row["attempts"][-1])
            continue
        ids = dict(sessionId=sid, questionId=row["id"])
        q = api("question", **ids)["question"]
        # Re-running after a lost response uses the same id for this logical submission.
        request = str(uuid.uuid5(uuid.NAMESPACE_URL, sid + "/" + row["id"] + "/" + str(len(row["attempts"]))))
        print("submit", sid, row["id"], request, flush=True)
        data = dict(requestId=request, plan=solve(q))
        if session["explanation"] != "off":
            data["explanation"] = "枚举横向速度，将原点投影到直线轨迹，最小化高度误差，再按最近点时刻设置快门。"
        settle(api("submit", **ids, **data)["attempt"])
    report = api("report", sessionId=sid)
    row = report["participant"]
    if finish and row["status"] == "open" and all(q["passed"] for q in row["questions"]):
        report = api("finish", sessionId=sid)
        row = report["participant"]
    return dict(sessionId=sid, **{k: row[k] for k in ("status", "firstRate", "finalRate", "score")},
                unresolved=[q["id"] for q in row["questions"] if not q["passed"]])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["ping", "practice", "batch", "declare"])
    parser.add_argument("--finish", action="store_true", help="交卷所有已全部达标的获邀场次")
    parser.add_argument("--agree", action="store_true", help="同意诚信声明，禁止调用参考答案函数或越权读取记录")
    args = parser.parse_args()
    if args.mode == "batch":
        result = [resume(s, args.finish) for s in api("sessions")["sessions"] if s["myStatus"] == "open"]
    elif args.mode == "declare":
        if not args.agree:
            parser.error("请先阅读诚信声明，同意后添加 --agree")
        result = api("declare", agree=True)
    elif args.mode == "practice":
        result = practice()
    else:
        result = api("ping")
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
