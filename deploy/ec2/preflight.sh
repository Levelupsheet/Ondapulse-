#!/usr/bin/env bash
set -Eeuo pipefail

printf '%s\n' 'OndaPulse host preflight'
printf 'Logical CPUs: '
getconf _NPROCESSORS_ONLN
free -m
df -h /var/www
printf '\nPort 3197 listeners\n'
ss -ltn 'sport = :3197'
printf '\nInstalled OndaPulse timers\n'
systemctl list-timers 'ondapulse-*' --all --no-pager
printf '\nApplication runtime\n'
node --version
npm --version
printf '\nReview capacity alongside the existing service load and database storage before deployment.\n'
