cmake_minimum_required(VERSION 3.22.1)
project(resona_audio LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(
    resona_audio
    SHARED
    ParametricEq.cpp
    ParametricEqJni.cpp
)

target_compile_options(resona_audio PRIVATE -O2 -Wall -Wextra -Wpedantic)
target_link_libraries(resona_audio PRIVATE android log)
