cmake_minimum_required(VERSION 3.20)
project(guiers_8c_n2 LANGUAGES CXX)
get_filename_component(ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../.." ABSOLUTE)
set(STAGED "${CMAKE_CURRENT_BINARY_DIR}/isolated")
set(RUNNER "${ROOT}/web/engine/runner")
include(GNUInstallDirs)
find_package(Threads REQUIRED)
find_program(NODE node REQUIRED)
find_program(GIT git REQUIRED)
file(GLOB_RECURSE ENGINE_INPUTS CONFIGURE_DEPENDS "${ROOT}/lib/*")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS
  ${ENGINE_INPUTS} "${RUNNER}/guiers-mobility.cpp" stage.mjs engine.patch atom.hpp
  atom.cpp state.hpp harness.hpp main.cpp)
execute_process(COMMAND "${NODE}" "${CMAKE_CURRENT_SOURCE_DIR}/stage.mjs" "${ROOT}" "${STAGED}" "${GIT}"
  COMMAND_ERROR_IS_FATAL ANY)
include_directories("${ROOT}/external/leaf/include" "${ROOT}/external/fmt/include"
  "${ROOT}/external/ut/include" "${ROOT}/external/rapidjson/include")
add_subdirectory("${STAGED}/lib" engine)
add_executable(guiers-8c-n2 main.cpp atom.cpp "${STAGED}/guiers-mobility.cpp")
set_property(SOURCE main.cpp atom.cpp "${STAGED}/guiers-mobility.cpp" APPEND PROPERTY OBJECT_DEPENDS
  "${CMAKE_CURRENT_SOURCE_DIR}/state.hpp;${CMAKE_CURRENT_SOURCE_DIR}/harness.hpp;${STAGED}/lib/include/irritator/n2-atom.hpp")
file(SHA256 "${STAGED}/lib/include/irritator/core.hpp" CORE_SHA)
target_compile_definitions(guiers-8c-n2 PRIVATE IRRITATOR_RUNNER_ENGINE_VERSION="0.1.0-8c-n2"
  IRRITATOR_RUNNER_QSS_CORE_SHA256="${CORE_SHA}")
target_compile_features(guiers-8c-n2 PRIVATE cxx_std_20)
target_include_directories(guiers-8c-n2 PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}" "${RUNNER}")
target_link_libraries(guiers-8c-n2 PRIVATE libirritator Threads::Threads)
if(MSVC)
  target_compile_options(guiers-8c-n2 PRIVATE /utf-8 /EHsc /bigobj /Zc:__cplusplus /wd5030 /fp:precise)
  target_compile_options(libirritator PRIVATE /fp:precise)
endif()
