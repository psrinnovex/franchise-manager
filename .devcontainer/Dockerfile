# The cloud coding environment for Franchise Manager (GitHub Codespaces, VS Code Dev Containers).
# Ubuntu 24.04 gives PostgreSQL 16 at /usr/lib/postgresql/16/bin and Python 3.12, which online/db/up.sh
# and the checks in test/ expect. Node 22 comes from the node feature in devcontainer.json:
# @supabase/supabase-js 2.109 needs the WebSocket that Node 22 has by itself; on Node 20 test/gate.mjs stops with "Node.js 20 detected without native WebSocket support".
FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04

ARG POSTGREST_VERSION=12.2.12

ENV DEBIAN_FRONTEND=noninteractive \
    PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
    POSTGREST_VERSION=${POSTGREST_VERSION}

# postgresql-16: online/db/up.sh starts a throwaway cluster as the postgres user on port 5544.
# poppler-utils: pdftotext, which salarylist.browser.mjs reads the salary files with.
# fonts: the checks that draw papers, sheets and cards with PIL name these files.
# android-sdk-*: android/build.sh needs aapt, apksigner, zipalign, dalvik-exchange and android-23.
RUN apt-get update && apt-get install -y --no-install-recommends \
        postgresql-16 postgresql-client-16 \
        python3 python3-pip python3-venv \
        poppler-utils xz-utils \
        fonts-liberation fonts-dejavu-core fonts-crosextra-carlito fonts-freefont-ttf \
        android-sdk-build-tools android-sdk-platform-23 dalvik-exchange default-jdk-headless \
    && rm -rf /var/lib/apt/lists/*

# Google Chrome at /usr/bin/google-chrome: most Python checks start it by that name.
RUN curl -fsSL -o /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
    && apt-get update && apt-get install -y --no-install-recommends /tmp/chrome.deb \
    && rm -f /tmp/chrome.deb && rm -rf /var/lib/apt/lists/*
