# Automated production deployment

See [deploy/universe/PRODUCTION.md](deploy/universe/PRODUCTION.md). The privileged installer provisions the host and delegates the all-app build to the non-root deployment account. The existing manual and staging notes below describe independent verification workflows.

# Deployment

Use the isolated [EC2 guide](deploy/ec2/README.md), [environment variables](ENVIRONMENT_VARIABLES.md) and [launch checklist](LAUNCH_CHECKLIST.md). The installer uses /var/www/ondapulse, independent database credentials, and loopback port 3197. Apply additive schema in staging, verify HTTPS and browser flows, and rehearse backups and rollback before cutover. LevelUp Pro and its virtual host remain separate.

The installed full scanner timer now specifies America/New_York at midnight, 6 a.m., noon and 6 p.m. Verify systemd's next execution after installing the unit. OndaPulse runs independently of the development session.

## SheeTy Universe V1.3
Use the central runner and host instructions in [the unified deployment guide](deploy/universe/README.md). Start on EC2 with `./deploy/discover-server.sh` and then `./deploy-all.sh --dry-run --staging --all`. Preserve existing LevelUp routing until approved. Use deploy/universe/verify-host.sh for post-activation TLS, units and timer checks.

## Cinematic portal V1.4

Use ./build-all.sh --portal to package V1.4. See deploy/universe/README.md for portal_build settings. For a local review extract portal.tar.gz and run PORT=4173 node portal.mjs, then open http://127.0.0.1:4173. Apply restricted staging configuration before activating services.
