"""Replay an unchanged native Guiers request and retain the evidence on disk."""

import argparse
import ctypes
from ctypes import wintypes
import hashlib
import json
import os
from pathlib import Path
import subprocess
from time import perf_counter


DELIVERY_BUDGET = dict(NATIVE_BYTES=33554432, NAVIGATION_MODELS=900000,
                       NAVIGATION_STAGES=850000, CONTRIBUTIONS=120000,
                       OBSERVATION_VALUES=8000000, END_DAY=365, BOATS=1100,
                       NETS=4000, OPERATIONS=12000)
FLEET_500_SHA256 = '208147988141f0c2350792eb51c004f0b9391c3bc7ba1a4e8766c1b6e7a553a0'


class MemoryCounters(ctypes.Structure):
    _fields_ = [('size', wintypes.DWORD), ('faults', wintypes.DWORD)] + [
        (name, ctypes.c_size_t) for name in (
            'peakWorkingSetBytes', 'workingSetBytes', 'peakPagedPoolBytes', 'pagedPoolBytes',
            'peakNonPagedPoolBytes', 'nonPagedPoolBytes', 'commitBytes', 'peakCommitBytes', 'privateBytes')]


class HostCounters(ctypes.Structure):
    _fields_ = [('size', wintypes.DWORD)] + [
        (name, ctypes.c_size_t) for name in (
            'commitBytes', 'commitLimitBytes', 'peakCommitBytes', 'physicalBytes', 'physicalFreeBytes',
            'cacheBytes', 'kernelBytes', 'kernelPagedBytes', 'kernelNonPagedBytes', 'pageSize')
    ] + [(name, wintypes.DWORD) for name in ('handles', 'processes', 'threads')]


def host_memory():
    counters = HostCounters()
    if ctypes.WinDLL('psapi', use_last_error=True).GetPerformanceInfo(ctypes.byref(counters), ctypes.sizeof(counters)):
        return {name: getattr(counters, name) * counters.pageSize for name, _ in counters._fields_
                if name.endswith('Bytes')}
    raise ctypes.WinError(ctypes.get_last_error())


def process_memory(process):
    counters = MemoryCounters()
    counters.size = ctypes.sizeof(counters)
    query = ctypes.WinDLL('psapi').GetProcessMemoryInfo
    query.argtypes = [wintypes.HANDLE, ctypes.POINTER(MemoryCounters), wintypes.DWORD]
    if query(int(process._handle), ctypes.byref(counters), counters.size):
        return {name: getattr(counters, name) for name, _ in counters._fields_ if name.endswith('Bytes')}
    return {}


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('runner', type=Path)
    parser.add_argument('payload', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--timeout', type=float, required=True)
    parser.add_argument('--steps', type=int, default=20_000_000)
    parser.add_argument('--progress', type=int, default=1_000_000)
    parser.add_argument('--memory-mib', type=int, choices=(1200, 1536, 2048), default=1536)
    parser.add_argument('--fleet-500-memory-trial', action='store_true',
                        help='Use the H1-04 runner compiled specifically for the unchanged 500-boat workload.')
    args = parser.parse_args()

    if args.timeout <= 0 or args.steps < 1 or args.progress < 0:
        parser.error('positive budgets and a nonnegative progress interval are required')
    input_sha256 = digest(args.payload)
    if args.fleet_500_memory_trial and (args.memory_mib != 2048 or input_sha256 != FLEET_500_SHA256):
        parser.error('H1-04 requires the retained H-100 / 500 payload and the qualified 2048 MiB trial budget')
    env = {key: value for key, value in os.environ.items() if not key.startswith('GUIERS_')}
    budget = dict(DELIVERY_BUDGET, PROCESS_MEMORY_BYTES=args.memory_mib * 1024**2, PHYSICAL_STEPS=args.steps)
    if args.progress:
        budget['PROGRESS_STEPS'] = args.progress
    if args.memory_mib == 2048:
        budget['MEMORY_EXPERIMENT'] = 'H1-04' if args.fleet_500_memory_trial else 'H1-06'
    env.update({f'GUIERS_{key}': str(value) for key, value in budget.items()})
    args.output.mkdir(parents=True, exist_ok=False)
    summary = dict(runner=str(args.runner), runnerSha256=digest(args.runner), input=str(args.payload),
                   inputSha256=input_sha256, budgets=budget, deadlineSeconds=args.timeout,
                   hostAtStart=host_memory())
    (args.output / 'request.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    with args.payload.open('rb') as source, (args.output / 'native.json').open('xb') as output, \
            (args.output / 'native.stderr').open('xb') as stderr, \
            (args.output / 'resources.jsonl').open('x', encoding='utf-8') as resources:
        started = perf_counter()
        timed_out = False
        with subprocess.Popen([args.runner.resolve(), '--guiers-coupled'], stdin=source, stdout=output,
                              stderr=stderr, env=env, creationflags=subprocess.CREATE_NO_WINDOW) as process:
            while True:
                elapsed = perf_counter() - started
                snapshot = dict(seconds=elapsed, process=process_memory(process), host=host_memory())
                print(json.dumps(snapshot), file=resources, flush=True)
                if process.poll() is not None:
                    break
                if elapsed >= args.timeout:
                    timed_out = True
                    process.kill()
                    process.wait()
                    break
                try:
                    process.wait(min(1, args.timeout - elapsed))
                except subprocess.TimeoutExpired:
                    pass
            summary.update(elapsedSeconds=perf_counter() - started, exitCode=process.returncode,
                           timedOut=timed_out, finalProcess=process_memory(process))
    summary.update(outputBytes=(args.output / 'native.json').stat().st_size,
                   stderrBytes=(args.output / 'native.stderr').stat().st_size)
    (args.output / 'summary.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    print(json.dumps(summary))


if __name__ == '__main__':
    main()
