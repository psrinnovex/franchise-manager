cd /home/claude/test; F="^ok\|agent-proxy\|google\|llowed\|settings\|README"; go(){ echo "== $1"; case $1 in *.py) python3 $1 > /tmp/log.$1 2>&1;; *) node $1 > /tmp/log.$1 2>&1;; esac; grep -v "$F" /tmp/log.$1 | tail -5 | cut -c1-400; }
fr(){ bash fresh.sh > /tmp/fresh.log 2>&1 < /dev/null; }
for t in details own points metrics losses core core2 core3 core4 core5 core6 core7 place readid readroster readpeople readshift readgrid readsheet readlist readbill zepto storeday whole alert-text; do echo "$t $(node $t.test.mjs 2>&1 | tail -1)"; done
fr; for t in new.py new2.py attack4.mjs attack5.mjs pick.py nav.py; do go $t; done
fr; for t in new.py new2.py new4.py new3.py; do go $t; done; echo "== attack3"; SI=incharge-pass-1 M=manager-pass-1 node attack3.mjs > /tmp/log.attack3 2>&1; grep -v "$F" /tmp/log.attack3 | tail -3 | cut -c1-400
fr; for t in new.py new2.py new5.py; do go $t; done
fr; for t in new.py new2.py new6.py attack6.mjs; do go $t; done
fr; for t in new.py new2.py many.py; do go $t; done
fr; for t in new.py new2.py attend.py; do go $t; done
fr; for t in new.py new2.py attack7.mjs roster.py; do go $t; done
fr; for t in new.py new2.py new8.py; do go $t; done
fr; for t in new.py new2.py attack8.mjs rosterdays.py readphotos.py readweek.py rosterweek.py readlist.py readbill.py readthor.py; do go $t; done
fr; for t in new.py new2.py new7.py; do go $t; done
fr; for t in new.py new2.py new9.py; do go $t; done
fr; for t in new.py new2.py zepto.py readzepto.py; do go $t; done
fr; for t in new.py new2.py storeday.py; do go $t; done; fr; for t in new.py new2.py whole.py; do go $t; done
fr; for t in new.py new2.py push.test.mjs attack9.mjs; do go $t; done
fr; for t in new.py new2.py alerts.py; do go $t; done
for t in attack.mjs attack2.mjs attack10.mjs attack11.mjs attack12.mjs own.browser.mjs details.browser.mjs manager.browser.mjs owners.browser.mjs points.browser.mjs lists.browser.mjs real.start.py two.py apps.py; do fr; go $t; done; echo PART6 DONE
