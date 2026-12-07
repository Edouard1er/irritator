"""Mesures de processus pour les bancs natifs Guiers."""

import ctypes
import os
import subprocess


def run_native(runner, encoded, command="--guiers-coupled"):
    with subprocess.Popen([runner, command], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE) as process:
        try:
            stdout, stderr = process.communicate(encoded, timeout=35)
        except subprocess.TimeoutExpired:
            process.kill()
            stdout, stderr = process.communicate()
            return 124, stdout, stderr, None
        peak = None
        if os.name == "nt":
            from ctypes import wintypes

            class Counters(ctypes.Structure):
                _fields_ = [("size", wintypes.DWORD), ("faults", wintypes.DWORD),
                            ("peak_working_set", ctypes.c_size_t), ("other", ctypes.c_size_t * 7)]

            info = Counters()
            info.size = ctypes.sizeof(info)
            query = ctypes.WinDLL("psapi").GetProcessMemoryInfo
            query.argtypes = [wintypes.HANDLE, ctypes.POINTER(Counters), wintypes.DWORD]
            if query(int(process._handle), ctypes.byref(info), info.size):
                peak = info.peak_working_set
        return process.returncode, stdout, stderr, peak
