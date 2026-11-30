# Deployment

Use the isolated [EC2 guide](deploy/ec2/README.md), [environment variables](ENVIRONMENT_VARIABLES.md) and [launch checklist](LAUNCH_CHECKLIST.md). The installer uses /var/www/ondapulse, independent database credentials, and loopback port 3197. Apply additive schema in staging, verify HTTPS and browser flows, and rehearse backups and rollback before cutover. LevelUp Pro and its virtual host remain separate.

The installed full scanner timer now specifies America/New_York at midnight, 6 a.m., noon and 6 p.m. Verify systemd's next execution after installing the unit. OndaPulse runs independently of the development session.

## SheeTy Universe V1.3
Use the central runner and host instructions in [the unified deployment guide](deploy/universe/README.md). Start on EC2 with `./deploy/discover-server.sh` and then `./deploy-all.sh --dry-run --staging --all`. Preserve existing LevelUp routing until approved. Use deploy/universe/verify-host.sh for post-activation TLS, units and timer checks.
