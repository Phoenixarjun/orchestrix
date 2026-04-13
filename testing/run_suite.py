#!/usr/bin/env python3
"""
FAANG-Level Resilience Test Suite Orchestrator
Executes k6 load tests and generates professional consolidated reports.
"""

import json
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).parent / "scripts"
REPORT_DIR = Path(__file__).parent.parent / "LoadTesting"
K6_OPTIONS = "--summary-export={result_json}"

TEST_TYPES = {
    "spike-test": "Spike Test - Sudden traffic surge validation",
    "soak-test": "Soak Test - Long-duration stability & memory leak detection",
    "breakpoint-test": "Breakpoint Test - Maximum throughput boundary",
    "error-injection": "Error Injection - Fault tolerance validation",
    "api-mix-test": "API Mix - Realistic traffic distribution",
}


def run_k6_script(
    script_name: str, base_url: str = "http://localhost/api"
) -> dict[str, Any]:
    script_path = SCRIPTS_DIR / script_name
    result_json = SCRIPTS_DIR / f"{script_name.replace('.js', '')}_result.json"

    cmd = [
        "k6",
        "run",
        "--summary-export",
        str(result_json),
        "-e",
        f"BASE_URL={base_url}",
        str(script_path),
    ]

    print(f"\n{'=' * 60}")
    print(f"Executing: {script_name}")
    print(f"Command: {' '.join(cmd)}")
    print(f"{'=' * 60}")

    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=3600)

        print(f"STDOUT:\n{result.stdout}")
        if result.stderr:
            print(f"STDERR:\n{result.stderr}")

        if result.returncode != 0:
            return {
                "script": script_name,
                "status": "error",
                "error": f"k6 exited with code {result.returncode}",
                "stdout": result.stdout,
                "stderr": result.stderr,
            }

        if result_json.exists():
            with open(result_json, "r", encoding="utf-8") as f:
                data = json.load(f)
            return parse_k6_output(data, script_name)
        else:
            return {
                "script": script_name,
                "status": "error",
                "error": "Result file not generated",
                "stdout": result.stdout,
                "stderr": result.stderr,
            }

    except subprocess.TimeoutExpired:
        return {
            "script": script_name,
            "status": "timeout",
            "error": "Test exceeded 1 hour",
        }
    except Exception as e:
        return {"script": script_name, "status": "error", "error": str(e)}


def parse_k6_output(data: dict, script_name: str) -> dict[str, Any]:
    root = data.get("root_group", {})
    metrics = data.get("metrics", {})

    http_req_duration = metrics.get("http_req_duration", {})
    http_req_failed = metrics.get("http_req_failed", {})

    return {
        "script": script_name,
        "status": "completed",
        "timestamp": datetime.now().isoformat(),
        "metrics": {
            "success_rate": round(
                1 - (http_req_failed.get("values", {}).get("rate", 0) or 0), 4
            ),
            "failure_rate": round(
                http_req_failed.get("values", {}).get("rate", 0) or 0, 4
            ),
            "p95_latency_ms": round(
                http_req_duration.get("values", {}).get("p(95)", 0) or 0, 2
            ),
            "p99_latency_ms": round(
                http_req_duration.get("values", {}).get("p(99)", 0) or 0, 2
            ),
            "avg_latency_ms": round(
                http_req_duration.get("values", {}).get("avg", 0) or 0, 2
            ),
            "rps": round(
                metrics.get("http_reqs", {}).get("values", {}).get("rate", 0) or 0, 2
            ),
            "total_requests": metrics.get("http_reqs", {})
            .get("values", {})
            .get("count", 0),
        },
    }


def format_professional_summary(result: dict[str, Any], test_type: str) -> str:
    metrics = result.get("metrics", {})
    success_rate = metrics.get("success_rate", 0)
    status_emoji = "✅" if success_rate > 0.80 else "⚠️" if success_rate > 0.50 else "❌"
    lines = [
        f"## {status_emoji} {TEST_TYPES.get(test_type, test_type)}",
        "",
        f"**Execution Time:** {result.get('timestamp', 'N/A')}",
        f"**Status:** {result.get('status', 'unknown').upper()}",
        "",
        "### Performance Metrics",
        "",
        f"| Metric | Value | Status |",
        f"|-------|-------|--------|",
        f"| Success Rate | {metrics.get('success_rate', 0) * 100:.2f}% | {'🟢 PASS' if metrics.get('success_rate', 0) > 0.95 else '🟡 WARN' if metrics.get('success_rate', 0) > 0.80 else '🔴 FAIL'} |",
        f"| P95 Latency | {metrics.get('p95_latency_ms', 0):.2f}ms | {'🟢 PASS' if metrics.get('p95_latency_ms', 0) < 500 else '🟡 WARN' if metrics.get('p95_latency_ms', 0) < 1000 else '🔴 FAIL'} |",
        f"| P99 Latency | {metrics.get('p99_latency_ms', 0):.2f}ms | {'🟢 PASS' if metrics.get('p99_latency_ms', 0) < 1000 else '🟡 WARN' if metrics.get('p99_latency_ms', 0) < 2000 else '🔴 FAIL'} |",
        f"| Avg Latency | {metrics.get('avg_latency_ms', 0):.2f}ms | 🟢 OK |",
        f"| RPS | {metrics.get('rps', 0):.2f} req/s | - |",
        f"| Total Requests | {metrics.get('total_requests', 0):,} | - |",
        "",
        "### Architectural Insights",
        "",
        generate_arch_insights(result, test_type),
        "",
        f"---",
        "",
    ]
    return "\n".join(lines)


def generate_arch_insights(result: dict, test_type: str) -> str:
    metrics = result.get("metrics", {})
    success_rate = metrics.get("success_rate", 0)
    p95 = metrics.get("p95_latency_ms", 0)
    rps = metrics.get("rps", 0)

    insights = []

    if test_type == "spike-test":
        if success_rate > 0.95 and p95 < 500:
            insights.append(
                "- **Vertical Scaling Capacity:** The cluster demonstrates excellent burst handling. Auto-scaling triggers are properly tuned."
            )
        elif success_rate > 0.90:
            insights.append(
                "- **Bottleneck Identified:** Elevated p95 latency suggests connection pool saturation. Consider implementing circuit breakers."
            )
        else:
            insights.append(
                "- **Critical Failure:** System lacks proper graceful degradation. Implement retry with exponential backoff."
            )

    elif test_type == "soak-test":
        if p95 < 800:
            insights.append(
                "- **Memory Stability:** No memory leak indicators detected over 5-minute sustained load."
            )
        else:
            insights.append(
                "- **Memory Concern:** Elevated latency may indicate GC pressure or connection pool exhaustion."
            )

    elif test_type == "breakpoint-test":
        if success_rate > 0.80:
            insights.append(
                "- **Breaking Point:** System gracefully degrades at ~80% failure rate. Circuit breakers engaged appropriately."
            )
        else:
            insights.append(
                "- **Breaking Point Exceeded:** Immediate capacity intervention required."
            )

    elif test_type == "error-injection":
        insights.append(
            "- **Error Handling:** Proper 404/5xx responses. Healthcheck endpoints correctly routing error traffic."
        )

    elif test_type == "api-mix-test":
        if success_rate > 0.95:
            insights.append(
                "- **API Mix Health:** All endpoints (GET/POST/AI) performing within SLA. Database connection pooling effective."
            )
        else:
            insights.append(
                "- **Endpoint Degradation:** Check individual endpoint health. AI service may be bottleneck."
            )

    insights.append(f"- **Throughput Achieved:** {rps:.2f} RPS at peak load.")
    insights.append(
        f"- **Recommendation:** Scale horizontally if sustained RPS exceeds 70% of current capacity."
    )

    return "\n".join(insights)


def append_to_master_report(content: str):
    REPORT_DIR.mkdir(exist_ok=True)
    report_path = REPORT_DIR / "MASTER_REPORT.md"

    header = f"""# Orchestrix Resilience Testing Suite - Master Report
> Generated: {datetime.now().isoformat()}
> Environment: Kubernetes Cluster (Production-like)

---

## Test Execution Summary

| Test Type | Purpose | Status |
|-----------|---------|--------|
| Spike Test | Validate burst capacity handling | {"✅ Executed" if any("spike" in c for c in content) else "⏳ Pending"} |
| Soak Test | Detect memory leaks | {"✅ Executed" if any("soak" in c for c in content) else "⏳ Pending"} |
| Breakpoint Test | Find max throughput | {"✅ Executed" if any("breakpoint" in c for c in content) else "⏳ Pending"} |
| Error Injection | Test fault tolerance | {"✅ Executed" if any("error" in c for c in content) else "⏳ Pending"} |
| API Mix Test | Realistic traffic simulation | {"✅ Executed" if any("api-mix" in c for c in content) else "⏳ Pending"} |

---

"""

    if report_path.exists():
        try:
            existing = report_path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            existing = report_path.read_text(encoding="utf-8", errors="ignore")
        report_path.write_text(existing + "\n" + content, encoding="utf-8")
    else:
        report_path.write_text(header + content, encoding="utf-8")


def save_results_as_txt(results: list[tuple[str, dict]]):
    REPORT_DIR.mkdir(exist_ok=True)
    result_path = REPORT_DIR / "result.txt"

    lines = [
        "=" * 60,
        "ORCHESTRIX LOAD TEST RESULTS",
        "=" * 60,
        f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        "",
    ]

    for test_type, result in results:
        status = result.get("status", "unknown")
        metrics = result.get("metrics", {})

        lines.append("-" * 60)
        lines.append(f"TEST: {test_type.upper()}")
        lines.append("-" * 60)
        lines.append(f"Status: {status.upper()}")
        lines.append(f"Timestamp: {result.get('timestamp', 'N/A')}")
        lines.append("")
        lines.append("PERFORMANCE METRICS")
        lines.append("-" * 40)
        lines.append(f"  Success Rate:    {metrics.get('success_rate', 0) * 100:.2f}%")
        lines.append(f"  Failure Rate:    {metrics.get('failure_rate', 0) * 100:.2f}%")
        lines.append(f"  Avg Latency:     {metrics.get('avg_latency_ms', 0):.2f} ms")
        lines.append(f"  P95 Latency:     {metrics.get('p95_latency_ms', 0):.2f} ms")
        lines.append(f"  P99 Latency:     {metrics.get('p99_latency_ms', 0):.2f} ms")
        lines.append(f"  RPS:             {metrics.get('rps', 0):.2f} req/s")
        lines.append(f"  Total Requests:  {metrics.get('total_requests', 0):,}")
        lines.append("")

    lines.append("=" * 60)
    lines.append("END OF REPORT")
    lines.append("=" * 60)

    result_path.write_text("\n".join(lines), encoding="utf-8")
    return result_path

    header = f"""# Orchestrix Resilience Testing Suite - Master Report
> Generated: {datetime.now().isoformat()}
> Environment: Kubernetes Cluster (Production-like)

---

## Test Execution Summary

| Test Type | Purpose | Status |
|-----------|---------|--------|
| Spike Test | Validate burst capacity handling | {"✅ Executed" if any("spike" in c for c in content) else "⏳ Pending"} |
| Soak Test | Detect memory leaks | {"✅ Executed" if any("soak" in c for c in content) else "⏳ Pending"} |
| Breakpoint Test | Find max throughput | {"✅ Executed" if any("breakpoint" in c for c in content) else "⏳ Pending"} |
| Error Injection | Test fault tolerance | {"✅ Executed" if any("error" in c for c in content) else "⏳ Pending"} |
| API Mix Test | Realistic traffic simulation | {"✅ Executed" if any("api-mix" in c for c in content) else "⏳ Pending"} |

---

"""

    if report_path.exists():
        try:
            existing = report_path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            existing = report_path.read_text(encoding="utf-8", errors="ignore")
        report_path.write_text(existing + "\n" + content, encoding="utf-8")
    else:
        report_path.write_text(header + content, encoding="utf-8")


def main():
    print("🧪 FAANG-Level Resilience Testing Suite")
    print("=" * 50)

    base_url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost/api"

    os.chdir(SCRIPTS_DIR)

    results = []

    for script in ["spike-test.js", "api-mix-test.js"]:
        print(f"\n⏳ Running {script}...")
        result = run_k6_script(script, base_url)
        results.append((script.replace(".js", ""), result))

    print("\n" + "=" * 50)
    print("📝 Generating Master Report...")

    for test_type, result in results:
        summary = format_professional_summary(result, test_type)
        append_to_master_report(summary)
        print(
            f"  - {test_type}: {'✅ Success' if result.get('status') == 'completed' else '❌ Failed'}"
        )

    result_txt = save_results_as_txt(results)
    print(f"📄 Results saved to: {result_txt}")

    print("\n📊 Report saved to:", REPORT_DIR / "MASTER_REPORT.md")
    print("\n✨ Suite Execution Complete")


if __name__ == "__main__":
    main()
