cmake_minimum_required(VERSION 3.20)
project(guiers_rdh LANGUAGES CXX)

get_filename_component(root "${CMAKE_CURRENT_LIST_DIR}/../../.." ABSOLUTE)
set(ENGINE_SOURCE "${root}/build-qss7-v5/t1/source" CACHE PATH "Qualified P1 source")
set(ENGINE_BUILD "${root}/build-qss7-v5/t1/engine" CACHE PATH "Qualified P1 Release archive")
set(STAGE_PYTHON "" CACHE FILEPATH "Python executable for preparing the isolated sources")
if(NOT STAGE_PYTHON)
    find_package(Python3 REQUIRED COMPONENTS Interpreter)
    set(STAGE_PYTHON "${Python3_EXECUTABLE}")
endif()
find_library(engine NAMES irritators-0.1 PATHS "${ENGINE_BUILD}/lib" NO_DEFAULT_PATH REQUIRED)
find_package(Threads REQUIRED)
file(SHA256 "${ENGINE_SOURCE}/lib/include/irritator/core.hpp" core_sha)
file(SHA256 "${engine}" engine_sha)
file(READ "${root}/scripts/qss7/qss7-v5-evidence.json" evidence)
string(JSON qualified_core GET "${evidence}" coreSha256)
if(NOT core_sha STREQUAL qualified_core OR
   NOT engine_sha STREQUAL "56948a73027670cb6a31453d71502434463f4dd4daa3c0791d8a01847dcd9455")
    message(FATAL_ERROR "Expected the P1 engine fingerprints qualified in 7D.1-Q")
endif()

set(runner "${root}/web/engine/runner")
set(manifest "${runner}/graph6d/graph-6d-gain-observation/components/graph-6d-gain-observation/Cell.irt")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS
    "${manifest}" "${runner}/guiers-mobility.cpp" "${runner}/guiers-coupled.hpp"
    "${runner}/guiers-recovery.hpp" "${root}/scripts/guiers/7d-1/main.cpp"
    "${CMAKE_CURRENT_LIST_DIR}/stage.py")
set(stage "${CMAKE_CURRENT_BINARY_DIR}/isolated")
execute_process(COMMAND "${STAGE_PYTHON}" -B -X utf8 "${CMAKE_CURRENT_LIST_DIR}/stage.py"
    "${root}" "${stage}" COMMAND_ERROR_IS_FATAL ANY)
add_executable(guiers-rdh main.cpp "${stage}/guiers-mobility.cpp")
target_compile_features(guiers-rdh PRIVATE cxx_std_20)
target_include_directories(guiers-rdh PRIVATE "${stage}" "${CMAKE_CURRENT_LIST_DIR}" "${runner}"
    "${ENGINE_SOURCE}/lib/include" "${root}/external/rapidjson/include")
target_compile_definitions(guiers-rdh PRIVATE IRRITATOR_RUNNER_ENGINE_VERSION="0.1.0"
    IRRITATOR_RUNNER_QSS_CORE_SHA256="${core_sha}" QUALIFICATION_ENGINE_SHA256="${engine_sha}")
target_link_libraries(guiers-rdh PRIVATE "${engine}" Threads::Threads)
if(MSVC)
    target_compile_options(guiers-rdh PRIVATE /utf-8 /EHsc /bigobj /Zc:__cplusplus /wd5030 /fp:precise)
    target_link_libraries(guiers-rdh PRIVATE ole32 shell32 psapi)
endif()
