# Deployment

Use the isolated [EC2 guide](deploy/ec2/README.md), [environment variables](ENVIRONMENT_VARIABLES.md) and [launch checklist](LAUNCH_CHECKLIST.md). The installer uses /var/www/ondapulse, independent database credentials, and loopback port 3197. Apply additive schema in staging, verify HTTPS and browser flows, and rehearse backups and rollback before cutover. LevelUp Pro and its virtual host remain separate.

The installed full scanner timer now specifies America/New_York at midnight, 6 a.m., noon and 6 p.m. Verify systemd's next execution after installing the unit. OndaPulse runs independently of the development session.
