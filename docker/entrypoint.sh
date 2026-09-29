#!/usr/bin/env sh
# Wipe stale workspace state (uploaded slot files, generated PDDL, cached
# plan results, legacy metric2 goal files) so each container start begins
# at the Start page with Plan/Metric1/Metric2 disabled until the user
# re-runs the flow. Mirrors the cleanup block in ../start.sh.
set -e

cd /app

rm -f Backend/pages/data/connectivity-edge.json \
      Backend/pages/data/cve-data.json \
      Backend/pages/data/cve-in-node.json \
      Backend/pages/data/node-data.json \
      Backend/pages/data/goal.txt \
      Backend/pddl/NetDomain.pddl \
      Backend/pddl/NetProblem.pddl \
      Backend/pddl/newNetProblem.pddl \
      Backend/pages/_metric2/data/goal.txt \
      Backend/pages/_metric2/data/goal-pddl.txt
rm -rf Backend/pages/_build_plan/results
: > Logs/log.txt

exec "$@"
