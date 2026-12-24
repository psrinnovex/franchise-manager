#!/bin/bash
# makes an owner joining link for tests
C=$(head -c 24 /dev/urandom | base64 | tr '+/' '-_'); H=$(printf %s "$C" | sha256sum | cut -d' ' -f1)
psql -q -h /tmp -p 5544 -U postgres -c "insert into private.links (hash, role, expires_at) values ('$H','owner', now() + interval '3 days')"; echo $C
