#!/bin/bash
# Starts a throwaway local database and loads the schema.
B=/usr/lib/postgresql/16/bin; D=/tmp/fmdb; cd /tmp
su postgres -c "$B/pg_ctl -D $D stop -m immediate" >/dev/null 2>&1; rm -rf $D
su postgres -c "$B/initdb -D $D -A trust -E UTF8 >/dev/null && $B/pg_ctl -D $D -o '-p 5544 -k /tmp' -l /tmp/fmdb.log -w start" >/dev/null
psql -q -h /tmp -p 5544 -U postgres -v ON_ERROR_STOP=1 -f $1/local.sql -f $1/schema.sql -f $1/002-staff-id.sql -f $1/003-copy-login.sql -f $1/004-manager-details-reports.sql -f $1/005-activity-log.sql -f $1/006-support-leaving-help.sql -f $1/007-roster-view-owner.sql -f $1/008-bills-pay-owners.sql -f $1/009-attendance-log.sql -f $1/010-roster-marks.sql -f $1/011-delete-invoices.sql -f $1/012-alerts.sql -f $1/013-own-screenshots.sql -f $1/014-own-details.sql -f $1/015-zepto-payroll-manager-desk.sql -f $1/016-zepto-payroll-alerts.sql -f $1/017-delete-person.sql -f $1/018-one-login-many-stores.sql -f $1/019-new-year.sql -f $1/020-rack-cleaning.sql -f $1/021-small-photos.sql && echo loaded
