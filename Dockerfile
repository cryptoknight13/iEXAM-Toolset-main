# syntax=docker/dockerfile:1.6
#
# API image: FastAPI service + Backend/pages planner pipelines.
#
# Two-stage build:
#   1. planner-builder — heavy toolchain (g++, cmake, python-dev) used only
#      to compile the vendored Fast Downward and ForbidIterative binaries.
#   2. runtime — slim Python image with the compiled binaries copied in,
#      pip deps installed, api/ + Backend/ source mounted, uvicorn on 8000.

# ────────────────────────────── stage 1 ──────────────────────────────
FROM python:3.12-slim AS planner-builder

ENV DEBIAN_FRONTEND=noninteractive

# Install toolchain in two passes so peak memory during dpkg unpack stays
# low (Docker Desktop defaults to ~2 GB which is too tight for one big
# apt-get pulling ~500 MB of packages). build-essential already provides
# gcc, g++, make, libc-dev — no need to list them separately. python3-dev
# and git are not required by the planner builds.
RUN apt-get update && apt-get install -y --no-install-recommends \
        ca-certificates build-essential \
    && rm -rf /var/lib/apt/lists/*

RUN apt-get update && apt-get install -y --no-install-recommends \
        cmake \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build

# Copy only the planner sources so changes to api/ / web/ don't invalidate
# this layer (~minutes of CMake/g++ work).
COPY Backend/downward         ./Backend/downward
COPY Backend/forbiditerative  ./Backend/forbiditerative
COPY Backend/VAL              ./Backend/VAL

# Wipe any prebuilt macOS Mach-O artifacts shipped in the repo, then build
# fresh Linux binaries for both the planners and VAL.
RUN rm -rf Backend/downward/builds Backend/forbiditerative/builds \
    && cd Backend/downward         && ./build.py release \
    && cd /build/Backend/forbiditerative && ./build.py release

# Build VAL into Backend/VAL/build/linux64/Release/bin/Validate to mirror
# the macos64 layout the codebase already references.
RUN rm -rf /build/Backend/VAL/build/linux64 \
    && cmake -S /build/Backend/VAL -B /build/Backend/VAL/build/linux64/Release \
             -DCMAKE_BUILD_TYPE=Release \
    && cmake --build /build/Backend/VAL/build/linux64/Release \
             -j"$(nproc)" --target Validate \
    && test -x /build/Backend/VAL/build/linux64/Release/bin/Validate

# ────────────────────────────── stage 2 ──────────────────────────────
FROM python:3.12-slim AS runtime

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/app/Backend

# Runtime needs libstdc++ (for the compiled planner binaries) plus a few
# small utilities the planner driver shells out to.
RUN apt-get update && apt-get install -y --no-install-recommends \
        libstdc++6 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Python deps first for layer caching.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Application code.
COPY api      ./api
COPY Backend  ./Backend
COPY input_data ./input_data

# Pull in freshly built planner binaries from stage 1.
COPY --from=planner-builder /build/Backend/downward/builds         ./Backend/downward/builds
COPY --from=planner-builder /build/Backend/forbiditerative/builds  ./Backend/forbiditerative/builds
# VAL Validate ELF built for Linux; macOS Mach-O copy stays in the source
# tree for host-mode dev but is not used inside the container.
COPY --from=planner-builder /build/Backend/VAL/build/linux64       ./Backend/VAL/build/linux64

# Mirror the symlink start.sh creates so plan_topk can find the binary at
# Backend/forbiditerative/forbiditerative/builds (inner package path).
RUN ln -s ../builds Backend/forbiditerative/forbiditerative/builds

# Wipe stale workspace state on container start so the sidebar boots locked.
# Same paths start.sh cleans for local dev.
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh \
    && mkdir -p Logs Backend/pages/data Backend/pddl Backend/pages/_build_plan \
                Backend/pages/_metric2/data

EXPOSE 8000
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
