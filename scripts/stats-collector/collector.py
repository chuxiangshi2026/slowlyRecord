#!/usr/bin/env python3
"""慢记统计采集器（自建，替代 SCF + CLS）。

只接收 POST /collect，校验后按天追加到本机 JSONL；不写任何云日志服务。
- 只允许 POST /collect，其余写路径/方法直接 404/405，不落业务日志
- 每 IP 每分钟 120 条，超出 429；限流表 IP 键上限 2 万，超出先清过期项再丢一半
- 单请求 ≤32KB；单连接 15s 读超时；data 按事件名白名单收口，单值 ≤500 字符、总量 ≤2KB
- 日志按天切分，保留 90 天
- GET /stats 看板、GET /stats/data 聚合 JSON（仅回环监听，公网不可达）
- 正式指标排除 test.*/probe.*/transport.probe 与 test 版本事件；原始日志仍保留
- 异常安装（单安装单日 word.add 突发/事件总量突发）与人工排除清单仅在聚合层排除，不删原始日志

部署（腾讯云 CVM，与 shop-nginx 同机）：
- 代码放 /opt/slowrecap-stats/collector.py，systemd 单元 slowrecap-stats.service
- 双监听同一端口、按地址分工：
  127.0.0.1:8899 只服务看板（/stats、/stats/data），只能经 SSH 隧道访问
  172.17.0.1:8899 只服务 /collect（shop-nginx 容器经 docker0 网桥反代）
  看板路径在网桥监听上直接 404，容器内也拿不到统计数据
- 数据目录 /var/lib/slowrecap-stats/events，按天 JSONL，保留 90 天
"""
import json
import os
import re
import threading
import time
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

DATA_DIR = "/var/lib/slowrecap-stats/events"
EXCLUDED_INSTALLS_FILE = os.path.join(os.path.dirname(DATA_DIR), "excluded-installs.json")
ANOMALY_WORD_ADD_PER_DAY = 1000
ANOMALY_WORD_ADD_MAX_PAGE_VIEW = 10
ANOMALY_EVENTS_PER_DAY = 2000
ANOMALY_DETAIL_LIMIT = 20
MAX_BODY = 32 * 1024
NAME_RE = re.compile(r"^[a-z][a-z0-9]*(\.[a-z0-9_]+){1,3}$")
# 与 src/adapters/platform.ts 的 Platform 取值保持一致；未登记的一律落 unknown
PLATFORMS = {"utools", "electron", "web", "mp-weixin", "mp-douyin", "app-android", "app-ios"}
RATE_LIMIT_PER_MIN = 120
MAX_TRACKED_IPS = 20000  # 限流表上限：轮换 IP 会不断新增键，必须有界
RETENTION_DAYS = 90
PANEL_HOST = "127.0.0.1"    # 看板：只走 SSH 隧道，公网与同机容器均不可达
BRIDGE_HOST = "172.17.0.1"  # 采集：shop-nginx 容器经 docker0 网桥反代（与 nginx proxy_pass 一致）
PORT = 8899

SECURITY_HEADERS = {
    "Content-Security-Policy": "default-src 'self'; style-src 'unsafe-inline'; "
                               "script-src 'unsafe-inline'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
}

DATA_KEY_WHITELIST = {
    "feedback.submit": {"text", "contact"},
    "bug.error": {"source", "errorHash", "runtime", "errorName"},
    "app.launch": {"clientVersion", "source", "landingPage"},
    "source.landing": {"source", "page"},
}

EVENT_VERSIONS = {
    "review.first_complete": {"introduced": "1.3.14", "platforms": {"utools", "electron", "web"}},
}
MONITOR_EVENT_NAMES = {"healthcheck.test", "probe.monitor"}
DEFAULT_DATA_KEYS = {"label", "value"}

CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
}

_lock = threading.Lock()
_hits = {}
_last_cleanup = 0.0
_stats_cache = {}  # days -> (expires_at, payload)

DASHBOARD_HTML = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>慢记 · 统计看板</title>
<style>
:root{--bg:#f5f7f5;--card:#fff;--fg:#24312b;--muted:#6b7a72;--line:#e2e8e3;--accent:#52796f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);
font:14px/1.5 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
header{padding:18px 22px;border-bottom:1px solid var(--line);background:var(--card)}
h1{margin:0;font-size:16px;font-weight:600}header span{color:var(--muted);font-size:12px;margin-left:10px}
main{padding:18px 22px;display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}
section{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px}
h2{margin:0 0 10px;font-size:13px;font-weight:600;color:var(--muted)}
.kpis{display:flex;gap:22px;flex-wrap:wrap}
.kpi b{display:block;font-size:24px;font-weight:600}
.kpi span{color:var(--muted);font-size:12px}
table{width:100%;border-collapse:collapse;font-size:13px}
td{padding:5px 0;border-bottom:1px solid var(--line);vertical-align:top}
td.n{text-align:right;color:var(--muted);white-space:nowrap;padding-left:10px}
.bar{height:6px;background:#e8efe9;border-radius:3px;overflow:hidden;margin-top:4px}
.bar i{display:block;height:100%;background:var(--accent)}
.mono{font-family:ui-monospace,Consolas,monospace;font-size:12px}
.tabs{display:flex;gap:8px}button{border:1px solid var(--line);background:#fff;color:var(--fg);
padding:4px 10px;border-radius:6px;cursor:pointer;font-size:12px}button.on{background:var(--accent);color:#fff;border-color:var(--accent)}
footer{padding:12px 22px;color:var(--muted);font-size:12px}
</style></head><body>
<header><h1>慢记统计看板<span id="meta">加载中…</span></h1></header>
<main>
<section><h2>概览</h2><div class="kpis" id="kpis"></div></section>
<section><h2>按天</h2><div id="daily"></div></section>
<section><h2>事件 Top</h2><div id="events"></div></section>
<section><h2>平台 / 版本</h2><div id="platforms"></div><div id="versions" style="margin-top:10px"></div></section>
<section><h2>平台活跃（按安装去重）</h2><div id="platformActivity" style="overflow-x:auto"></div></section>
<section><h2>已排除异常安装</h2><div id="anomalies" style="overflow-x:auto"></div></section>
<section><h2>新增与活跃安装</h2><div id="dailyInstalls"></div><div id="activeInstalls" style="margin-top:10px"></div></section>
<section><h2>学习漏斗</h2><div id="funnel"></div></section>
<section><h2>实验任务漏斗（不含内部测试）</h2><div id="labMissions"></div></section>
<section><h2>来源</h2><div id="sources"></div></section>
<section><h2>导出与提醒</h2><div id="exportsReminders"></div></section>
<section><h2>错误哈希</h2><div id="errorHashes"></div></section>
<section><h2>页面 Top</h2><div id="pages"></div></section>
<section><h2>最近事件</h2><div id="recent"></div></section>
</main>
<footer>数据来自本机 JSONL（保留 90 天），仅展示 path，不含查询参数、IP 与会话标识。</footer>
<script>
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function bars(el,rows){
  if(!rows.length){el.textContent='暂无数据';return}
  const max=Math.max(...rows.map(r=>r[1]))||1;
  el.innerHTML='<table>'+rows.map(([k,v])=>
    `<tr><td>${esc(k)}<div class="bar"><i style="width:${Math.round(v/max*100)}%"></i></div></td><td class="n">${v}</td></tr>`
  ).join('')+'</table>';
}
async function load(){
  const r=await fetch('/stats/data',{cache:'no-store'});
  if(!r.ok){document.getElementById('meta').textContent='加载失败 '+r.status;return}
  const d=await r.json();
  document.getElementById('meta').textContent=`近 ${d.days} 天 · 更新于 ${d.generatedAt} · 已排除 ${d.excludedEvents} 条测试/探针、${d.excludedAnomalousEvents||0} 条异常安装`;
  document.getElementById('kpis').innerHTML=[
    ['事件总数',d.total],['独立安装',d.uniques],['独立会话',d.sessions],['今日事件',d.today],['页面数',d.pageCount]
  ].map(([k,v])=>`<div class="kpi"><b>${v}</b><span>${k}</span></div>`).join('');
  bars(document.getElementById('daily'),d.byDay);
  bars(document.getElementById('events'),d.byEvent);
  bars(document.getElementById('platforms'),d.byPlatform);
  bars(document.getElementById('versions'),d.byVersion);
  document.getElementById('platformActivity').innerHTML='<table><tr><td>平台</td><td class="n">事件</td><td class="n">安装</td><td class="n">会话</td><td class="n">启动</td><td class="n">添词</td><td class="n">专注</td><td class="n">跨天回访</td></tr>'+
    d.platformStats.map(p=>`<tr><td>${esc(p.platform)}</td><td class="n">${p.events}</td><td class="n">${p.installs}</td><td class="n">${p.sessions}</td><td class="n">${p.launchInstalls}</td><td class="n">${p.wordAddInstalls}</td><td class="n">${p.focusInstalls}</td><td class="n">${p.repeatDayInstalls}</td></tr>`).join('')+'</table>';
  const anomalies=d.anomalousInstalls||[];
  document.getElementById('anomalies').innerHTML=anomalies.length?'<table><tr><td>安装</td><td>日期</td><td class="n">事件</td><td class="n">word.add</td><td class="n">page.view</td><td>原因</td></tr>'+
    anomalies.map(a=>`<tr><td class="mono">${esc(a.id)}</td><td>${esc(a.day)}</td><td class="n">${a.events}</td><td class="n">${a.wordAdd}</td><td class="n">${a.pageView}</td><td>${esc(a.reason)}</td></tr>`).join('')+'</table>':'暂无数据';
  bars(document.getElementById('dailyInstalls'),d.dailyInstalls||[]);
  bars(document.getElementById('activeInstalls'),d.activeInstalls||[]);
  document.getElementById('funnel').innerHTML='<table><tr><td>步骤</td><td class="n">事件</td><td class="n">安装</td></tr>'+
    Object.entries(d.funnel||{}).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v.events}</td><td class="n">${v.installs}</td></tr>`).join('')+'</table>';
  document.getElementById('labMissions').innerHTML=Object.entries(d.labMissions||{}).map(([mid,m])=>
    `<div style="margin-bottom:8px"><b>${esc(mid)}</b> · 完成者 7 日回访 ${m.return7d.returned}/${m.return7d.eligible}（${m.return7d.rate}%）</div><table>`+
    Object.entries(m.funnel).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v.events} 次 / ${v.installs} 安装</td></tr>`).join('')+'</table>'
  ).join('')||'暂无数据';
  document.getElementById('sources').innerHTML='<table><tr><td>来源</td><td class="n">事件</td><td class="n">安装</td></tr>'+
    Object.entries(d.sources||{}).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v.events}</td><td class="n">${v.installs}</td></tr>`).join('')+'</table>';
  document.getElementById('exportsReminders').innerHTML='<table>'+
    `<tr><td>导出成功</td><td class="n">${d.exports?.events||0}</td><td class="n">${d.exports?.installs||0}</td></tr>`+
    Object.entries(d.reminders||{}).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v.events}</td><td class="n">${v.installs}</td></tr>`).join('')+'</table>';
  document.getElementById('errorHashes').innerHTML='<table><tr><td>errorHash</td><td class="n">事件</td><td class="n">安装</td></tr>'+
    Object.entries(d.errorHashes||{}).map(([h,v])=>`<tr><td class="mono">${esc(h)}</td><td class="n">${v.events}</td><td class="n">${v.installs}</td></tr>`).join('')+'</table>';
  bars(document.getElementById('pages'),d.topPages);
  document.getElementById('recent').innerHTML='<table>'+d.recent.map(e=>
    `<tr><td class="mono">${esc(e.t)}</td><td>${esc(e.name)} · ${esc(e.platform)} v${esc(e.version)}<br><span class="mono">${esc(e.path)}</span></td></tr>`
  ).join('')+'</table>';
}
load();setInterval(load,60000);
</script></body></html>"""


def allow_request(ip):
    now = time.time()
    with _lock:
        arr = _hits.get(ip)
        if arr is None:
            if len(_hits) >= MAX_TRACKED_IPS:
                # 键只在被访问时才会清理，先清过期项，仍超上限再丢一半，保证内存有界
                for k in [k for k, v in _hits.items() if not v or now - v[-1] >= 60]:
                    _hits.pop(k, None)
                if len(_hits) >= MAX_TRACKED_IPS:
                    for k in list(_hits)[: MAX_TRACKED_IPS // 2]:
                        _hits.pop(k, None)
            arr = _hits[ip] = []
        arr[:] = [t for t in arr if now - t < 60]
        if len(arr) >= RATE_LIMIT_PER_MIN:
            return False
        arr.append(now)
        return True


def sanitize_data(name, data):
    if not isinstance(data, dict):
        return None
    allowed = DATA_KEY_WHITELIST.get(name, DEFAULT_DATA_KEYS)
    out = {}
    size = 0
    for k, v in data.items():
        if k not in allowed:
            continue
        if isinstance(v, bool) or not isinstance(v, (str, int, float)):
            continue
        key = str(k)[:40]
        val = v[:500] if isinstance(v, str) else v
        size += len(key) + len(str(val))
        if size > 2048:
            break
        out[key] = val
    return out or None


def cleanup_old_files():
    global _last_cleanup
    now = time.time()
    if now - _last_cleanup < 3600:
        return
    _last_cleanup = now
    cutoff = datetime.now() - timedelta(days=RETENTION_DAYS)
    try:
        for name in os.listdir(DATA_DIR):
            if not name.startswith("events-") or not name.endswith(".jsonl"):
                continue
            try:
                day = datetime.strptime(name[7:-6], "%Y-%m-%d")
            except ValueError:
                continue
            if day < cutoff:
                os.remove(os.path.join(DATA_DIR, name))
    except OSError:
        pass


def path_only(raw):
    """只保留 path，丢掉 query（page.view 的 query 里可能有用户输入文本）。"""
    try:
        return (urlparse(str(raw or "")).path or "/")[:120]
    except ValueError:
        return "/"


def load_stats(days=90):
    now = datetime.now()
    out = []
    for i in range(days):
        day = (now - timedelta(days=i)).strftime("%Y-%m-%d")
        fp = os.path.join(DATA_DIR, f"events-{day}.jsonl")
        if not os.path.exists(fp):
            continue
        day_events = 0
        try:
            with open(fp, encoding="utf-8", errors="replace") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        out.append(json.loads(line))
                        day_events += 1
                    except json.JSONDecodeError:
                        continue
        except OSError:
            continue
        _ = day_events
    return out


def version_tuple(value):
    parts = re.findall(r"\d+", str(value or ""))
    return tuple(int(part) for part in parts[:3]) if parts else (0, 0, 0)


def is_event_supported(e):
    rule = EVENT_VERSIONS.get(str(e.get("name") or ""))
    if not rule:
        return True
    if str(e.get("platform") or "") not in rule["platforms"]:
        return False
    return version_tuple(e.get("appVersion")) >= version_tuple(rule["introduced"])


def is_test_or_probe(e):
    name = str(e.get("name") or "")
    return (name in MONITOR_EVENT_NAMES or name.startswith(("test.", "probe.")) or name == "transport.probe"
            or str(e.get("appVersion") or "") == "test")


def should_store_event(e):
    return not is_test_or_probe(e)


def day_of(ts):
    try:
        return datetime.fromtimestamp(int(ts) / 1000).strftime("%Y-%m-%d")
    except (ValueError, OSError, OverflowError):
        return "-"


def count_funnel(funnel):
    return {name: {"events": value["events"], "installs": len(value["installs"])} for name, value in funnel.items()}


LAB_MISSION_STEPS = ("lab.start", "lab.complete", "lab.card_save")


def empty_lab_mission():
    return {
        "steps": {name: {"events": 0, "installs": set()} for name in LAB_MISSION_STEPS},
        "quiz.complete": {"events": 0, "installs": set()},
        "review.complete": {"events": 0, "installs": set()},
        "completedDays": {},
    }


def summarize_lab_mission(m, days_by_install, cutoff):
    eligible = 0
    returned = 0
    for iid, comp_days in m["completedDays"].items():
        first = min(comp_days)
        if first > cutoff:
            continue
        eligible += 1
        first_dt = datetime.strptime(first, "%Y-%m-%d")
        start = (first_dt + timedelta(days=1)).strftime("%Y-%m-%d")
        end = (first_dt + timedelta(days=7)).strftime("%Y-%m-%d")
        if any(start <= day <= end for day in days_by_install.get(iid, set())):
            returned += 1
    funnel = {
        **count_funnel(m["steps"]),
        "quiz.complete": {"events": m["quiz.complete"]["events"], "installs": len(m["quiz.complete"]["installs"])},
        "review.complete": {"events": m["review.complete"]["events"], "installs": len(m["review.complete"]["installs"])},
    }
    return {
        "funnel": funnel,
        "return7d": {
            "eligible": eligible,
            "returned": returned,
            "rate": round(returned / eligible * 100, 1) if eligible else 0,
        },
    }


def load_excluded_installs():
    try:
        with open(EXCLUDED_INSTALLS_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return {}
    if not isinstance(data, dict):
        return {}
    out = {}
    for iid, cfg in data.items():
        if isinstance(iid, str) and iid:
            out[iid] = cfg if isinstance(cfg, dict) else {}
    return out


def manual_exclusion_reason(manual, iid, day):
    cfg = manual.get(iid)
    if cfg is None:
        return None
    start = str(cfg.get("from") or "")
    end = str(cfg.get("to") or "")
    if start and day < start:
        return None
    if end and day > end:
        return None
    return str(cfg.get("reason") or "manual_exclusion")


def detect_anomalous_install_days(events, manual):
    counts = {}
    for e in events:
        iid = e.get("installId")
        if not iid:
            continue
        key = (str(iid), day_of(e.get("ts") or 0))
        stat = counts.setdefault(key, {"events": 0, "wordAdd": 0, "pageView": 0})
        stat["events"] += 1
        name = e.get("name")
        if name == "word.add":
            stat["wordAdd"] += 1
        elif name == "page.view":
            stat["pageView"] += 1
    excluded = {}
    for (iid, day), stat in counts.items():
        reason = manual_exclusion_reason(manual, iid, day)
        if not reason:
            if stat["wordAdd"] >= ANOMALY_WORD_ADD_PER_DAY and stat["pageView"] <= ANOMALY_WORD_ADD_MAX_PAGE_VIEW:
                reason = "word_add_burst"
            elif stat["events"] >= ANOMALY_EVENTS_PER_DAY:
                reason = "events_burst"
        if reason:
            excluded[(iid, day)] = {
                "installId": iid,
                "id": iid[:8],
                "day": day,
                "events": stat["events"],
                "wordAdd": stat["wordAdd"],
                "pageView": stat["pageView"],
                "reason": reason,
            }
    return excluded


def event_install_day(e):
    iid = e.get("installId")
    return (str(iid) if iid else "", day_of(e.get("ts") or 0))


def build_stats(days=90):
    cached = _stats_cache.get(days)
    now_ts = time.time()
    if cached and cached[0] > now_ts:
        return cached[1]
    all_events = load_stats(days)
    test_filtered = [e for e in all_events if not is_test_or_probe(e) and is_event_supported(e)]
    manual_exclusions = load_excluded_installs()
    excluded_map = detect_anomalous_install_days(test_filtered, manual_exclusions)
    events = [e for e in test_filtered if event_install_day(e) not in excluded_map]
    anomalous_payload = [
        {k: item[k] for k in ("id", "day", "events", "wordAdd", "pageView", "reason")}
        for item in sorted(excluded_map.values(), key=lambda x: (-x["events"], x["day"], x["id"]))[:ANOMALY_DETAIL_LIMIT]
    ]
    today = datetime.now().strftime("%Y-%m-%d")
    by_day, by_event, by_platform, by_version, by_page = {}, {}, {}, {}, {}
    by_day_platform = {}
    installs, sessions, today_count = set(), set(), 0
    platform_activity = {}
    first_seen = {}
    active_by_day = {}
    days_by_install = {}
    funnel = {name: {"events": 0, "installs": set()} for name in ("word.add", "review.start", "review.answer", "review.complete", "export.success")}
    funnel_by_platform = {}
    error_hashes = {}
    sources = {}
    reminders = {name: {"events": 0, "installs": set()} for name in ("reminder.subscribe", "reminder.push", "reminder.click")}
    exports = {"events": 0, "installs": set()}
    lab_missions = {}

    for e in events:
        name = str(e.get("name") or "unknown")
        platform = str(e.get("platform") or "unknown")
        version = str(e.get("appVersion") or "-")
        ts = e.get("ts") or 0
        day = day_of(ts)
        by_day[day] = by_day.get(day, 0) + 1
        day_platform = by_day_platform.setdefault(platform, {})
        day_platform[day] = day_platform.get(day, 0) + 1
        by_event[name] = by_event.get(name, 0) + 1
        by_platform[platform] = by_platform.get(platform, 0) + 1
        by_version[version] = by_version.get(version, 0) + 1
        page = path_only(e.get("url"))
        by_page[page] = by_page.get(page, 0) + 1
        activity = platform_activity.setdefault(platform, {
            "events": 0, "installs": set(), "sessions": set(), "launch": set(),
            "word_add": set(), "focus": set(), "days": {}, "active_days": set(),
        })
        activity["events"] += 1
        activity["active_days"].add(day)
        iid = e.get("installId")
        if iid:
            iid = str(iid)
            installs.add(iid)
            activity["installs"].add(iid)
            activity["days"].setdefault(iid, set()).add(day)
            days_by_install.setdefault(iid, set()).add(day)
            if iid not in first_seen or day < first_seen[iid]:
                first_seen[iid] = day
            active_by_day.setdefault(day, set()).add(iid)
            if name in funnel:
                funnel[name]["events"] += 1
                funnel[name]["installs"].add(iid)
                fp = funnel_by_platform.setdefault(platform, {n: {"events": 0, "installs": set()} for n in ("word.add", "review.complete", "export.success")})
                if name in fp:
                    fp[name]["events"] += 1
                    fp[name]["installs"].add(iid)
            if name == "app.launch":
                activity["launch"].add(iid)
            elif name == "word.add":
                activity["word_add"].add(iid)
            elif name == "feature.focus_open":
                activity["focus"].add(iid)
            elif name == "bug.error":
                error_hash = str((e.get("data") or {}).get("errorHash") or "unknown")
                err = error_hashes.setdefault(error_hash, {"events": 0, "installs": set()})
                err["events"] += 1
                err["installs"].add(iid)
            elif name == "source.landing":
                source = str((e.get("data") or {}).get("source") or "direct/unknown")
                item = sources.setdefault(source, {"events": 0, "installs": set()})
                item["events"] += 1
                item["installs"].add(iid)
            elif name in reminders:
                reminders[name]["events"] += 1
                reminders[name]["installs"].add(iid)
            elif name in ("export.success", "data.export"):
                exports["events"] += 1
                exports["installs"].add(iid)
            data_label = str((e.get("data") or {}).get("label") or "")
            if name in LAB_MISSION_STEPS and data_label:
                m = lab_missions.setdefault(data_label, empty_lab_mission())
                m["steps"][name]["events"] += 1
                m["steps"][name]["installs"].add(iid)
                if name == "lab.complete":
                    m["completedDays"].setdefault(iid, set()).add(day)
            elif name in ("quiz.complete", "review.complete") and data_label.startswith("lab:"):
                m = lab_missions.setdefault(data_label[4:], empty_lab_mission())
                m[name]["events"] += 1
                m[name]["installs"].add(iid)
        sid = e.get("sessionId")
        if sid:
            sid = str(sid)
            sessions.add(sid)
            activity["sessions"].add(sid)
        if day == today:
            today_count += 1

    daily_installs = sorted((day, sum(1 for first in first_seen.values() if first == day)) for day in first_seen.values())
    active_installs = sorted((day, len(ids)) for day, ids in active_by_day.items())
    cutoff = (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d")
    eligible = sum(1 for first in first_seen.values() if first <= cutoff)
    returned = sum(
        1 for iid, first in first_seen.items()
        if any(first < day <= (datetime.strptime(first, "%Y-%m-%d") + timedelta(days=7)).strftime("%Y-%m-%d")
               for day in days_by_install.get(iid, set()))
    )
    return7d = {
        "eligible": eligible,
        "returned": returned,
        "rate": round(returned / eligible * 100, 1) if eligible else 0,
    }
    lab_mission_stats = {mid: summarize_lab_mission(m, days_by_install, cutoff) for mid, m in lab_missions.items()}
    top = lambda d, n=12: sorted(d.items(), key=lambda kv: kv[1], reverse=True)[:n]
    platform_stats = sorted((
        {
            "platform": platform,
            "events": activity["events"],
            "installs": len(activity["installs"]),
            "sessions": len(activity["sessions"]),
            "launchInstalls": len(activity["launch"]),
            "wordAddInstalls": len(activity["word_add"]),
            "focusInstalls": len(activity["focus"]),
            "repeatDayInstalls": sum(len(days) >= 2 for days in activity["days"].values()),
            "activeDays": len(activity["active_days"]),
        }
        for platform, activity in platform_activity.items()
    ), key=lambda item: (-item["events"], item["platform"]))
    recent = sorted(events, key=lambda e: e.get("ts") or 0, reverse=True)[:60]
    payload = {
        "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "days": days,
        "total": len(events),
        "today": today_count,
        "uniques": len(installs),
        "sessions": len(sessions),
        "excludedEvents": len(all_events) - len(test_filtered),
        "excludedAnomalousEvents": len(test_filtered) - len(events),
        "anomalousInstalls": anomalous_payload,
        "pageCount": len(by_page),
        "byDay": sorted(by_day.items())[-days:],
        "byDayPlatform": {p: sorted(rows.items())[-days:] for p, rows in sorted(by_day_platform.items())},
        "byEvent": top(by_event),
        "byPlatform": top(by_platform, 6),
        "byVersion": top(by_version, 8),
        "platformStats": platform_stats,
        "dailyInstalls": daily_installs,
        "activeInstalls": active_installs,
        "funnel": count_funnel(funnel),
        "funnelByPlatform": {p: count_funnel(f) for p, f in funnel_by_platform.items()},
        "return7d": return7d,
        "labMissions": lab_mission_stats,
        "exports": {"events": exports["events"], "installs": len(exports["installs"])},
        "reminders": count_funnel(reminders),
        "errorHashes": top({h: v["events"] for h, v in error_hashes.items()}, 10),
        "errorInstalls": {h: len(v["installs"]) for h, v in error_hashes.items()},
        "sources": count_funnel(sources),
        "topPages": top(by_page, 12),
        "recent": [
            {
                "t": datetime.fromtimestamp(int(e.get("ts") or 0) / 1000).strftime("%m-%d %H:%M:%S")
                if (e.get("ts") or 0) > 0 else "-",
                "name": str(e.get("name") or ""),
                "platform": str(e.get("platform") or ""),
                "version": str(e.get("appVersion") or ""),
                "path": path_only(e.get("url")),
            }
            for e in recent
        ],
    }
    _stats_cache[days] = (now_ts + 30, payload)
    return payload


class Handler(BaseHTTPRequestHandler):
    server_version = "slowrecap-stats"
    sys_version = ""
    timeout = 15  # 单连接读超时（socketserver 在 setup() 里生效），防慢连接长期占线程

    def log_message(self, fmt, *args):
        pass  # 不写访问日志，避免无谓磁盘增长

    def _send(self, code, body=b"", extra=None):
        self.send_response(code)
        for k, v in CORS_HEADERS.items():
            self.send_header(k, v)
        if extra:
            for k, v in extra.items():
                self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if body:
            self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(204)

    def do_POST(self):
        if self.server.panel or self.path.split("?", 1)[0] != "/collect":
            self._send(404, b'{"ok":false}')
            return
        ip = self.headers.get("X-Real-IP") or self.client_address[0]
        if not allow_request(ip):
            self._send(429, b'{"ok":false}', {"Content-Type": "application/json"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            self._send(413, b'{"ok":false}', {"Content-Type": "application/json"})
            return
        raw = self.rfile.read(length)
        try:
            evt = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send(400, b'{"ok":false}', {"Content-Type": "application/json"})
            return
        name = evt.get("name") if isinstance(evt, dict) else None
        if not isinstance(name, str) or not NAME_RE.match(name):
            self._send(400, b'{"ok":false}', {"Content-Type": "application/json"})
            return
        record = {
            "ts": int(evt["ts"]) if isinstance(evt.get("ts"), (int, float)) else int(time.time() * 1000),
            "name": name,
            "url": str(evt.get("url") or "")[:200],
            "platform": evt.get("platform") if evt.get("platform") in PLATFORMS else "unknown",
            "appVersion": str(evt.get("appVersion") or "")[:32],
            "installId": str(evt.get("installId") or "")[:64],
            # 单次启动的会话标识（客户端每次加载新生成、不持久化），用于区分「1 人来 N 次」和「N 人各来 1 次」
            "sessionId": str(evt.get("sessionId") or "")[:64],
        }
        data = sanitize_data(name, evt.get("data"))
        if data:
            record["data"] = data
        os.makedirs(DATA_DIR, exist_ok=True)
        cleanup_old_files()
        day = datetime.now().strftime("%Y-%m-%d")
        with open(os.path.join(DATA_DIR, f"events-{day}.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n")
        self._send(200, b'{"ok":true}', {"Content-Type": "application/json"})

    def do_GET(self):
        if not self.server.panel:
            self._send(404, b'{"ok":false}', {"Content-Type": "application/json"})
            return
        route = self.path.split("?", 1)[0]
        if route == "/stats":
            self._send(200, DASHBOARD_HTML.encode("utf-8"),
                       {**SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8",
                        "Cache-Control": "no-store"})
            return
        if route == "/stats/data":
            qs = parse_qs(urlparse(self.path).query)
            try:
                days = max(1, min(RETENTION_DAYS, int(qs.get("days", ["90"])[0])))
            except ValueError:
                days = 7
            body = json.dumps(build_stats(days), ensure_ascii=False).encode("utf-8")
            self._send(200, body, {**SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8",
                                   "Cache-Control": "no-store"})
            return
        self._send(404, b'{"ok":false}', {"Content-Type": "application/json"})

    do_HEAD = do_GET
    do_PUT = do_HEAD
    do_DELETE = do_HEAD


def main():
    os.makedirs(DATA_DIR, exist_ok=True)
    panel = ThreadingHTTPServer((PANEL_HOST, PORT), Handler)
    panel.panel = True
    collect = ThreadingHTTPServer((BRIDGE_HOST, PORT), Handler)
    collect.panel = False
    threading.Thread(target=collect.serve_forever, daemon=True).start()
    panel.serve_forever()


if __name__ == "__main__":
    main()
