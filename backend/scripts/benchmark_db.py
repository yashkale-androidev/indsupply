import os
import sys
import time
import statistics
from pathlib import Path

# Django setup
BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault(
    "DJANGO_SETTINGS_MODULE",
    "config.settings"
)

import django

django.setup()

from django.db import connection


def benchmark_db(iterations=20):

    print("\n========== INDSUPPLY DB BENCHMARK ==========\n")

    # Initial connection latency
    connection.close()

    start = time.perf_counter()

    connection.ensure_connection()

    connection_time = (time.perf_counter() - start) * 1000

    print(f"Initial connection: {connection_time:.2f} ms")

    # Warm-up query
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        cursor.fetchone()

    # Warm query benchmark
    latencies = []

    for i in range(iterations):

        start = time.perf_counter()

        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()

        elapsed = (time.perf_counter() - start) * 1000

        latencies.append(elapsed)

        print(f"Query {i + 1:02d}: {elapsed:.2f} ms")

    sorted_latencies = sorted(latencies)

    import math

    p95_index = math.ceil(0.95 * len(latencies)) - 1
    p95 = sorted_latencies[p95_index]

    print("\n========== BENCHMARK SUMMARY ==========")

    print(f"Total queries : {iterations}")
    print(f"Connection    : {connection_time:.2f} ms")
    print(f"Minimum       : {min(latencies):.2f} ms")
    print(f"Maximum       : {max(latencies):.2f} ms")
    print(f"Average       : {statistics.mean(latencies):.2f} ms")
    print(f"Median        : {statistics.median(latencies):.2f} ms")
    print(f"P95 latency   : {p95:.2f} ms")

    print("=======================================\n")


if __name__ == "__main__":
    try:
        benchmark_db()
    finally:
        connection.close()