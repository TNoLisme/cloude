#!/usr/bin/env python3
"""Summarize k6 JSON output and resource samples; create PNG plots.

Input results may be k6 summary JSON (including handleSummary output),
k6 line-delimited JSON (`--out json=...`), or JSONL request records with
`status`/`status_code` and optional `success` fields. Resource samples may be
CSV or JSONL with timestamp plus CPU, RAM and DB columns; see --help.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Any


def number(value: Any) -> float | None:
    try:
        result = float(value)
    except (TypeError, ValueError):
        return None
    return result if math.isfinite(result) else None


def numeric(mapping: dict[str, Any], *keys: str) -> float | None:
    for key in keys:
        if key in mapping:
            result = number(mapping[key])
            if result is not None:
                return result
    return None


def read_json_or_jsonl(path: Path) -> Any:
    text = path.read_text(encoding="utf-8")
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        rows = []
        for line_number, line in enumerate(text.splitlines(), 1):
            if not line.strip():
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as exc:
                raise ValueError(f"{path}:{line_number}: invalid JSON: {exc.msg}") from exc
        return rows


def status_from(record: dict[str, Any]) -> int | None:
    tags = record.get("data", {}).get("tags", {}) if isinstance(record.get("data"), dict) else {}
    value = record.get("status", record.get("status_code", tags.get("status")))
    try:
        code = int(value)
        return code if 100 <= code <= 599 else None
    except (TypeError, ValueError):
        return None


def summarize_stream(rows: list[Any]) -> dict[str, Any]:
    statuses: Counter[int] = Counter()
    total = 0.0
    passed: float | None = None
    failed: float | None = None
    conflicts = 0.0
    server_errors = 0.0
    explicit_success = 0.0
    explicit_failed = 0.0

    for row in rows:
        if not isinstance(row, dict):
            continue
        metric = str(row.get("metric", ""))
        data = row.get("data", {})
        value = number(data.get("value")) if isinstance(data, dict) else None
        if value is None:
            value = number(row.get("value"))
        if metric == "http_reqs":
            total += value or 0
            code = status_from(row)
            if code is not None:
                statuses[code] += int(value or 0)
        elif metric == "http_req_failed":
            if value is not None:
                if value >= 1:
                    failed = (failed or 0) + value
                else:
                    passed = (passed or 0) + 1 - value
                    failed = (failed or 0) + value
        elif re.search(r"(?:^|[_-])409(?:$|[_-])|conflict_409|status_409", metric, re.I):
            conflicts += value or 0
        elif re.search(r"(?:5xx|server.?error)", metric, re.I):
            server_errors += value or 0
        elif metric in {"requests_success", "request_success", "success"}:
            explicit_success += value or 0
        elif metric in {"requests_failed", "request_failed", "failed"}:
            explicit_failed += value or 0

    if statuses:
        success = sum(count for code, count in statuses.items() if 200 <= code < 400)
        failed_count = sum(count for code, count in statuses.items() if not 200 <= code < 400)
        total = max(total, sum(statuses.values()))
    elif explicit_success or explicit_failed:
        success, failed_count = explicit_success, explicit_failed
        total = max(total, success + failed_count)
    elif passed is not None or failed is not None:
        success, failed_count = passed or 0, failed or 0
        total = max(total, success + failed_count)
    else:
        success, failed_count = 0.0, total

    return {"requests": total, "success": success, "failed": failed_count,
            "status_counts": statuses, "http_409": conflicts or statuses.get(409, 0),
            "http_5xx": server_errors or sum(v for k, v in statuses.items() if 500 <= k < 600)}


def summary_value(metrics: dict[str, Any], *names: str) -> dict[str, Any]:
    for name in names:
        metric = metrics.get(name)
        if isinstance(metric, dict):
            values = metric.get("values", metric)
            if isinstance(values, dict):
                return values
    return {}


def summarize_summary(document: dict[str, Any]) -> dict[str, Any]:
    metrics = document.get("metrics", {})
    if not isinstance(metrics, dict):
        metrics = {}
    req = summary_value(metrics, "http_reqs")
    failed_rate = summary_value(metrics, "http_req_failed")
    succeeded = summary_value(metrics, "requests_success", "request_success", "success")
    failures = summary_value(metrics, "requests_failed", "request_failed", "failed")
    request_count = numeric(req, "count", "value") or 0
    success_count = numeric(succeeded, "count", "passes", "value")
    failed_count = numeric(failures, "count", "fails", "value")
    if success_count is None and failed_count is None and ("passes" in failed_rate or "fails" in failed_rate):
        success_count = numeric(failed_rate, "passes") or 0
        failed_count = numeric(failed_rate, "fails") or 0
    success_count = success_count or 0
    failed_count = failed_count or 0
    if request_count == 0:
        request_count = success_count + failed_count

    statuses: Counter[int] = Counter()
    for name, metric in metrics.items():
        match = re.search(r"http_reqs\{[^}]*status[:=](\d{3})[^}]*\}", name)
        values = metric.get("values", {}) if isinstance(metric, dict) else {}
        count = numeric(values, "count", "value") if isinstance(values, dict) else None
        if match and count is not None:
            statuses[int(match.group(1))] += int(count)
    if statuses:
        success_count = sum(v for k, v in statuses.items() if 200 <= k < 400)
        failed_count = sum(v for k, v in statuses.items() if not 200 <= k < 400)
        request_count = max(request_count, sum(statuses.values()))

    conflicts = 0.0
    server_errors = 0.0
    for name, metric in metrics.items():
        values = metric.get("values", {}) if isinstance(metric, dict) else {}
        count = numeric(values, "count", "value", "passes") if isinstance(values, dict) else None
        if count is None:
            continue
        if re.search(r"(?:^|[_-])409(?:$|[_-])|conflict_409|status_409", name, re.I):
            conflicts += count
        if re.search(r"(?:5xx|server.?error)", name, re.I):
            server_errors += count
    return {"requests": request_count, "success": success_count, "failed": failed_count,
            "status_counts": statuses, "http_409": conflicts or statuses.get(409, 0),
            "http_5xx": server_errors or sum(v for k, v in statuses.items() if 500 <= k < 600)}


def summarize_results(document: Any) -> dict[str, Any]:
    if isinstance(document, list):
        return summarize_stream(document)
    if not isinstance(document, dict):
        raise ValueError("results JSON must be an object or a JSONL array")
    if isinstance(document.get("metrics"), dict):
        return summarize_summary(document)
    if isinstance(document.get("data"), dict) and "metric" in document:
        return summarize_stream([document])
    requests = document.get("requests")
    if isinstance(requests, dict):
        success = numeric(requests, "success", "succeeded") or 0
        failed = numeric(requests, "failed", "failure") or 0
        statuses_raw = document.get("status_counts", {})
        statuses = Counter({int(k): int(v) for k, v in statuses_raw.items()}) if isinstance(statuses_raw, dict) else Counter()
        return {"requests": numeric(requests, "total", "count") or success + failed,
                "success": success, "failed": failed, "status_counts": statuses,
                "http_409": numeric(requests, "http_409", "conflict_409") or statuses.get(409, 0),
                "http_5xx": numeric(requests, "http_5xx", "server_errors") or sum(v for k, v in statuses.items() if 500 <= k < 600)}
    raise ValueError("unrecognized results schema; use k6 JSON output or a metrics/request summary JSON")


def read_resource_rows(path: Path) -> list[dict[str, Any]]:
    if path.suffix.lower() in {".jsonl", ".ndjson"}:
        document = read_json_or_jsonl(path)
        rows = document if isinstance(document, list) else [document]
        return [row for row in rows if isinstance(row, dict)]
    if path.suffix.lower() == ".json":
        document = read_json_or_jsonl(path)
        if isinstance(document, dict):
            document = document.get("samples", document.get("resources", [document]))
        if not isinstance(document, list):
            raise ValueError("resource JSON needs a list or a samples/resources list")
        return [row for row in document if isinstance(row, dict)]
    with path.open(newline="", encoding="utf-8-sig") as source:
        return list(csv.DictReader(source))


def get_column(row: dict[str, Any], *aliases: str) -> Any:
    normalized = {str(k).strip().lower().replace("-", "_"): v for k, v in row.items()}
    for alias in aliases:
        key = alias.lower().replace("-", "_")
        if key in normalized:
            return normalized[key]
    return None


def parse_time(value: Any, index: int) -> float:
    numeric_value = number(value)
    if numeric_value is not None:
        # Numeric timestamps are epoch seconds; plain sequence numbers stay usable as x-axis.
        return numeric_value
    if isinstance(value, str):
        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
        except ValueError:
            pass
    return float(index)


def resource_series(rows: list[dict[str, Any]]) -> tuple[list[float], dict[str, list[float | None]]]:
    series = {"CPU %": [], "RAM used (MB)": [], "RAM %": [], "DB active connections": [],
              "DB waiting connections": [], "DB CPU %": [], "DB latency (ms)": []}
    times = []
    for index, row in enumerate(rows):
        time_value = get_column(row, "timestamp", "time", "ts", "datetime")
        times.append(parse_time(time_value, index))
        series["CPU %"].append(number(get_column(row, "cpu_pct", "cpu_percent", "cpu")))
        series["RAM used (MB)"].append(number(get_column(row, "ram_used_mb", "memory_used_mb", "mem_used_mb")))
        series["RAM %"].append(number(get_column(row, "ram_pct", "memory_pct", "memory_percent")))
        series["DB active connections"].append(number(get_column(row, "db_active_connections", "db_connections_active", "db_active")))
        series["DB waiting connections"].append(number(get_column(row, "db_waiting_connections", "db_connections_waiting", "db_waiting")))
        series["DB CPU %"].append(number(get_column(row, "db_cpu_pct", "db_cpu_percent")))
        series["DB latency (ms)"].append(number(get_column(row, "db_latency_ms", "db_query_latency_ms")))
    return times, series


def plot_results(out: Path, summary: dict[str, Any], times: list[float], series: dict[str, list[float | None]]) -> None:
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError as exc:
        raise RuntimeError("plotting requires matplotlib (install it in the plotting environment)") from exc

    out.mkdir(parents=True, exist_ok=True)
    labels = ["Successful", "Failed"]
    values = [summary["success"], summary["failed"]]
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.bar(labels, values, color=["#2e8b57", "#c94c4c"])
    ax.set_ylabel("Requests")
    ax.set_title("Successful and failed requests")
    ax.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(out / "success_failure.png", dpi=150)
    plt.close(fig)

    status_counts = summary["status_counts"]
    fig, ax = plt.subplots(figsize=(8, 4))
    if status_counts:
        codes = sorted(status_counts)
        ax.bar([str(code) for code in codes], [status_counts[code] for code in codes])
    else:
        ax.text(0.5, 0.5, "No HTTP status breakdown in input", ha="center", va="center", transform=ax.transAxes)
    ax.set_xlabel("HTTP status")
    ax.set_ylabel("Requests")
    ax.set_title("Requests by HTTP status")
    ax.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(out / "requests_by_status.png", dpi=150)
    plt.close(fig)

    x = [value - times[0] for value in times] if times else []
    for filename, title, keys in [
        ("cpu.png", "CPU utilization", ["CPU %", "DB CPU %"]),
        ("ram.png", "RAM utilization", ["RAM used (MB)", "RAM %"]),
        ("db.png", "Database resource metrics", ["DB active connections", "DB waiting connections", "DB latency (ms)"]),
    ]:
        fig, ax = plt.subplots(figsize=(9, 4.5))
        plotted = False
        for key in keys:
            vals = series[key]
            if any(value is not None for value in vals):
                ax.plot(x, vals, label=key, marker=".", linewidth=1)
                plotted = True
        if not plotted:
            ax.text(0.5, 0.5, "No matching resource measurements in input", ha="center", va="center", transform=ax.transAxes)
        ax.set_xlabel("Elapsed seconds (or sample index)")
        ax.set_ylabel("Measurement")
        ax.set_title(title)
        ax.grid(alpha=0.25)
        if plotted:
            ax.legend()
        fig.tight_layout()
        fig.savefig(out / filename, dpi=150)
        plt.close(fig)


def fmt(value: float) -> str:
    return f"{value:,.0f}" if float(value).is_integer() else f"{value:,.2f}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--results", required=True, type=Path, help="k6 summary JSON or streamed JSON/JSONL")
    parser.add_argument("--resources", required=True, type=Path, help="resource CSV, JSON or JSONL")
    parser.add_argument("--out-dir", type=Path, default=Path("stress-test/plots"), help="output directory (default: stress-test/plots)")
    args = parser.parse_args()
    try:
        summary = summarize_results(read_json_or_jsonl(args.results))
        rows = read_resource_rows(args.resources)
        times, series = resource_series(rows)
        plot_results(args.out_dir, summary, times, series)
        total = summary["requests"]
        error_rate = (summary["failed"] / total * 100) if total else 0.0
        table = [
            "| Measure | Value |", "|---|---:|",
            f"| Total requests | {fmt(summary['requests'])} |",
            f"| Successful (2xx/3xx or k6 pass) | {fmt(summary['success'])} |",
            f"| Failed (non-2xx/3xx or k6 fail) | {fmt(summary['failed'])} |",
            f"| Failure rate | {error_rate:.2f}% |",
            f"| HTTP 409 conflicts (reported) | {fmt(summary['http_409'])} |",
            f"| HTTP 5xx errors (reported) | {fmt(summary['http_5xx'])} |",
            f"| Resource samples | {len(rows)} |",
        ]
        markdown = "\n".join(table) + "\n"
        args.out_dir.mkdir(parents=True, exist_ok=True)
        (args.out_dir / "summary.md").write_text(markdown, encoding="utf-8")
        with (args.out_dir / "summary.csv").open("w", newline="", encoding="utf-8") as output:
            writer = csv.writer(output)
            writer.writerow(["measure", "value"])
            writer.writerows([
                ["total_requests", summary["requests"]], ["successful", summary["success"]],
                ["failed", summary["failed"]], ["failure_rate_pct", error_rate],
                ["http_409", summary["http_409"]], ["http_5xx", summary["http_5xx"]],
                ["resource_samples", len(rows)],
            ])
        print(markdown, end="")
        print(f"\nPlots and summary written to {args.out_dir}")
        return 0
    except (OSError, ValueError, RuntimeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
