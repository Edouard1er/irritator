#pragma once

#include "guiers-budget.hpp"

#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#else
#include <sys/resource.h>
#endif

// One dedicated runner process per simulation. Apply the process limit before
// accepting a larger request, while preserving a lower inherited limit.
inline bool limit_guiers_process_memory(unsigned bytes)
{
#ifdef _WIN32
    const auto job = CreateJobObjectW(nullptr, nullptr);
    if (!job) return false;
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION limit{};
    limit.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_PROCESS_MEMORY;
    limit.ProcessMemoryLimit = bytes;
    const bool applied = SetInformationJobObject(job, JobObjectExtendedLimitInformation, &limit, sizeof(limit)) &&
        AssignProcessToJobObject(job, GetCurrentProcess());
    // A job survives its last handle while a process is still associated.
    CloseHandle(job);
    return applied;
#else
    struct rlimit limit{};
    if (getrlimit(RLIMIT_AS, &limit) != 0) return false;
    if (limit.rlim_cur <= bytes) return true;
    limit.rlim_cur = bytes;
    return setrlimit(RLIMIT_AS, &limit) == 0;
#endif
}
