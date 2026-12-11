import re
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


@dataclass
class Metrics:
    sum: float
    count: float
    buckets: dict[float, float]


def metrics() -> Metrics:
    total = Metrics(0, 0, {})

    for node in ["scylla1", "scylla2", "scylla3"]:
        response = subprocess.check_output(
            [
                "docker", "compose", "-f", str(ROOT / "docker-compose.dev.yaml"), "exec", "-T", node,
                "curl", "-fsS", f"http://{node}:9180/metrics",
            ],
            text=True,
        )

        for line in response.splitlines():
            if not line.startswith("scylla_transport_cql_request_latency_histogram_") or 'scheduling_group_name="sl:default"' not in line:
                continue

            name, value = line.split(" ", 1)
            kind = name.split("{")[0][len("scylla_transport_cql_request_latency_histogram") + 1 :]

            if kind == "sum":
                total.sum += float(value)
            elif kind == "count":
                total.count += float(value)
            elif kind == "bucket":
                match = re.search(r'le="([^"]+)"', name)
                if match is None:
                    raise ValueError(f"Missing histogram boundary: {name}")
                bound = float(match.group(1))
                total.buckets[bound] = total.buckets.get(bound, 0.0) + float(value)

    if not total.count or not total.buckets:
        raise RuntimeError("Scylla CQL histogram is unavailable")
    return total


def main() -> None:
    report = ROOT / "jmeter" / "reports" / "load" / f"r-{time.time_ns()}"
    report.mkdir(parents=True)
    
    before = metrics()
    started = time.time()
    
    subprocess.run(
        [
            "jmeter", "-n", "-t", str(ROOT / "jmeter/load.jmx"),
            "-l", str(report / "results.jtl"),
            f"-JbookBase={1_000_000_000 + int(time.time()) % 100}",
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )

    duration = time.time() - started
    after = metrics()

    count = after.count - before.count
    buckets = {
        bound: value - before.buckets.get(bound, 0.0)
        for bound, value in after.buckets.items()
    }

    prev_bound = 0
    prev_count = 0
    for bound, observed in sorted(buckets.items()):
        if observed >= count * 0.95:
            p95 = prev_bound + (bound - prev_bound) * (
                (count * 0.95 - prev_count) / (observed - prev_count)
            )
            break
        prev_bound, prev_count = bound, observed
    else:
        raise RuntimeError("P95 calc err")

    print(
        f"Throughput {count / duration:.3f} per sec",
        f"Mean latency {(after.sum - before.sum) / count / 1000:.3f} ms",
        f"P95 latency {p95 / 1000:.3f} ms",
        sep="\n"
    )


if __name__ == "__main__":
    main()