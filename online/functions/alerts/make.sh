#!/bin/bash
# Makes the four files to publish as the Supabase function "alerts" (Verify JWT off: it does its own check), and prints a fingerprint of each.
set -e; cd "$(dirname "$0")"; mkdir -p publish; cp index.ts handler.js push.js ../../../app/js/alertwords.js publish/; cd publish; sha256sum index.ts handler.js push.js alertwords.js | cut -c1-12,65-
