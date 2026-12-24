#!/bin/bash
# fresh empty database and service
pkill -f gate.mjs; sleep 0.5; bash /home/claude/online/db/up.sh /home/claude/online/db 2>&1 | tail -1; cd /home/claude/test; (nohup node gate.mjs > gate.log 2>&1 &); sleep 2.5
