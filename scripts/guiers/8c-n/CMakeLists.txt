cmake_minimum_required(VERSION 3.20)
project(guiers_8c_n_trace LANGUAGES CXX)
get_filename_component(ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../.." ABSOLUTE)
set(RUNNER "${ROOT}/web/engine/runner")
set(IRRITATOR_BUILD_DIR "" CACHE PATH "Matching Irritator engine build")
find_library(ENGINE NAMES irritators-0.1 PATHS "${IRRITATOR_BUILD_DIR}/lib"
             "${IRRITATOR_BUILD_DIR}/lib/${CMAKE_BUILD_TYPE}" NO_DEFAULT_PATH REQUIRED)
find_package(Threads REQUIRED)
find_program(NODE node REQUIRED)
set(MOBILITY "${CMAKE_CURRENT_BINARY_DIR}/guiers-mobility.cpp")
set(COUPLED "${CMAKE_CURRENT_BINARY_DIR}/guiers-coupled.hpp")
add_custom_command(OUTPUT "${MOBILITY}" "${COUPLED}"
  COMMAND "${NODE}" "${CMAKE_CURRENT_SOURCE_DIR}/stage.mjs" "${RUNNER}" "${CMAKE_CURRENT_BINARY_DIR}"
  DEPENDS stage.mjs "${RUNNER}/guiers-mobility.cpp" "${RUNNER}/guiers-coupled.hpp" VERBATIM)
file(SHA256 "${ROOT}/lib/include/irritator/core.hpp" CORE_SHA)
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${ROOT}/lib/include/irritator/core.hpp")
add_executable(guiers-8c-n-trace main.cpp "${MOBILITY}" "${COUPLED}")
target_compile_features(guiers-8c-n-trace PRIVATE cxx_std_20)
target_compile_definitions(guiers-8c-n-trace PRIVATE IRRITATOR_RUNNER_ENGINE_VERSION="0.1.0"
  IRRITATOR_RUNNER_QSS_CORE_SHA256="${CORE_SHA}")
target_include_directories(guiers-8c-n-trace PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}" "${RUNNER}"
  "${ROOT}/lib/include" "${ROOT}/external/rapidjson/include")
target_link_libraries(guiers-8c-n-trace PRIVATE "${ENGINE}" Threads::Threads)
if(MSVC)
  target_compile_options(guiers-8c-n-trace PRIVATE /utf-8 /EHsc /bigobj /Zc:__cplusplus /wd5030)
endif()
