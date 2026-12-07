"""Mesures de processus pour les bancs natifs Guiers."""

import ctypes
import os
import subprocess


def peak_working_set(process):
    if os.name != 'nt':
        return None
    from ctypes import wintypes

    class Counters(ctypes.Structure):
        _fields_ = [('size', wintypes.DWORD), ('faults', wintypes.DWORD),
                    ('peak_working_set', ctypes.c_size_t), ('other', ctypes.c_size_t * 7)]

    info = Counters()
    info.size = ctypes.sizeof(info)
    query = ctypes.WinDLL('psapi').GetProcessMemoryInfo
    query.argtypes = [wintypes.HANDLE, ctypes.POINTER(Counters), wintypes.DWORD]
    if query(int(process._handle), ctypes.byref(info), info.size):
        return info.peak_working_set
    return None


def run_native(runner, encoded, command="--guiers-coupled", timeout=35):
    with subprocess.Popen([runner, command], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE) as process:
        try:
            stdout, stderr = process.communicate(encoded, timeout=timeout)
        except subprocess.TimeoutExpired:
            process.kill()
            stdout, stderr = process.communicate()
            return 124, stdout, stderr, None
        return process.returncode, stdout, stderr, peak_working_set(process)
