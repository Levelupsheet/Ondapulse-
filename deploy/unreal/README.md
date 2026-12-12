# Unreal dedicated server on the existing production host

The optional products --unreal and --matchmaker are independent of the four website products. Regular --all releases still include browser Abyss and never restart Unreal. Run from a clean, reviewed main checkout after pulling updates. Do not overlap with website maintenance. Neither option provisions EC2 resources.

## Prepare the host

Use Linux x86_64 with Python 3.9+, systemd, iproute (ss), util-linux (runuser and flock), ldd, useradd and install. Check available CPU, memory and disk alongside the website workload. The service starts with a 1800 MiB memory cap and one CPU equivalent. Measure before expanding. Keep port 8787 on loopback. Allow UDP 7777 only for approved testers. No Unreal Editor is needed on the host.

For an existing compatible abyss-matchmaker service, skip the matchmaker installation. Otherwise obtain the private abyss-mm.tar.gz from the game maintainer, verify its SHA256 against the trusted build output and unpack it into a root-owned directory. Keep binaries, private source and keys out of this repository. The installer needs the production nginx layout, certbot, curl and DNS for mm.sheethole.net. It can request a certificate accepting ACME terms, reload nginx and restart the queue. Review before approving.

    sudo install -d -m 0755 /opt/abyss-deploy
    sudo tar --no-same-owner -xzf abyss-mm.tar.gz -C /opt/abyss-deploy
    sudo ./deploy-all.sh --production --matchmaker --check
    sudo ./deploy-all.sh --production --matchmaker --install --approve-production

Set PUBLIC_IPV4 to the stable EC2 address. The unit reads the existing matchmaker environment from /opt/sheety-universe/production/config/abyss-mm.env.

    sudo ./deploy-all.sh --production --unreal --check
    sudo ./deploy-all.sh --production --unreal --install --public-ip "$PUBLIC_IPV4" --approve-production

## Release and patch

On the private build machine package the cooked Linux Shipping dedicated server. Keep the resulting ZIP and its printed SHA256. Only use builds from a trusted source. A hash alone does not establish authenticity.

    python3 deploy/unreal/release.py pack /path/to/LinuxServer game-001.zip
    python3 deploy/unreal/release.py pack /path/to/new/LinuxServer game-002.zip --base game-001.zip

Transfer the ZIP privately. Allow room for the upload, a staging copy, changed files, retained releases and at least 1 GiB extra. Set BUILD_SHA256 to the digest from the build machine. Schedule downtime because restart disconnects players.

    sudo ./deploy-all.sh --production --unreal --apply "$HOME/game-001.zip" --sha256 "$BUILD_SHA256" --approve-production
    sudo ./deploy-all.sh --production --unreal --status
    sudo journalctl -u abyss-unreal.service -n 80 --no-pager

Repeat --apply with the patch ZIP and its own digest. Patches replace changed files in full and require the matching installed base. These commands do not update player clients. Verify external connectivity and matchmaking with two compatible clients. Startup checks cover shared libraries, UDP ownership and local matchmaker health. They cannot verify public connectivity. On startup failure the tool attempts to restore the prior release. To manually swap current and previous releases under /opt/abyss-ascension/unreal run

    sudo ./deploy-all.sh --production --unreal --rollback --approve-production

Rollback leaves persistent data and service settings unchanged. Old releases are retained. Monitor disk usage. Run fixture tests with python3 -B deploy/unreal/test_release.py before rollout.
