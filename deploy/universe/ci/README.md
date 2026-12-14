# Automated SheeTy Universe deployment

The workflow tests a push to main, then invokes the fixed Systems Manager document on one EC2 instance when the repository variable `SHEETY_DEPLOY_ENABLED` is true. The instance deploys the exact tested main commit as the existing non-root deploy account. The release runner builds Portal, Onda, CheaTSheeT, Abyss, Nexus and Quantum, retains the existing backup and activation logic, and checks the public game routes. Abyss multiplayer uses the Onda flight service. Nexus and Quantum use separate systemd units. A restart can interrupt active matches.

## 1. Set up the AWS identity and instance

1. In **EC2 → Instances**, select the existing SheeTy server. Copy its instance ID and AWS region. Use that region for the remaining steps.
2. In **EC2 → Instance → Actions → Security → Modify IAM role**, check the attached role. In IAM, attach `AmazonSSMManagedInstanceCore` to that role if Systems Manager is not already configured. Preserve any policies and permissions the server already uses. If there is no role, create an IAM role for the EC2 use case with this managed policy and attach it. The instance needs outbound HTTPS to the Systems Manager endpoints or equivalent VPC endpoints.
3. Confirm the instance is online in **Systems Manager → Fleet Manager → Managed nodes**. Use the existing admin shell or **EC2 → Connect → Session Manager**. Check `sudo amazon-ssm-agent -version` and `sudo systemctl is-active amazon-ssm-agent`. The fixed document uses environment-variable interpolation, which requires SSM Agent 3.3.2746.0 or later.
4. In **IAM → Identity providers**, reuse the GitHub OIDC provider if present. Otherwise choose **Add provider → OpenID Connect**, use `https://token.actions.githubusercontent.com` as the provider URL and `sts.amazonaws.com` as the audience.
5. Download `deploy/universe/ci/aws.yaml` from this repository. In **CloudFormation → Create stack → With new resources**, upload the template in the EC2 region. Name the stack `sheety-universe-ci`, set `InstanceId` to your server, acknowledge the IAM resources checkbox and submit. Copy `DeployRoleArn`, `InstanceId` and `Region` under **Outputs**. This role trusts the repository's main branch and can send only the fixed deployment document to that instance.

## 2. Prepare the existing EC2 host

Run on the server from the existing production checkout as its normal deploy user. Check that it is on main and has no local edits. Preserve existing configuration and use a restorable Onda database backup before adding the game tables.

```bash
pwd
whoami
git status --short --branch
command -v node
git pull --ff-only origin main
sudo ss -ltnp
./deploy-all.sh --production --status
```

Use unused loopback ports. The examples use 4324 for Nexus and 4325 for Quantum. In the existing **Onda database**, connect through your existing administrative PostgreSQL connection as the schema owner. In psql, create the two roles once and set distinct passwords interactively.

```sql
CREATE ROLE sheety_nexus LOGIN;
CREATE ROLE sheety_quantum LOGIN;
\password sheety_nexus
\password sheety_quantum
\i nexus/schema.sql
\i quantum/schema.sql
\i deploy/universe/ci/rooms-grants.sql
```

Start psql from the checkout so the relative paths resolve. Existing roles can reuse their passwords. If your Onda database restricts CONNECT, grant it to the two game roles on that database. This uses the existing session and ship tables. Game roles write only their own results and reports. Optional balance credentials can be configured separately after launch. Keep Quantum reserve SP at zero.

Create the files using `sudo install -m 0600 /dev/null PATH` for each new file, then `sudoedit PATH`. Preserve any existing files and edit them in place.

| File under /opt/sheety-universe/production/config | Settings |
| --- | --- |
| nexus.env | `NEXUS_DATABASE_URL=postgresql://sheety_nexus:ENCODED_PASSWORD@DB_HOST:DB_PORT/ONDA_DATABASE` |
| quantum.env | `QUANTUM_DATABASE_URL=postgresql://sheety_quantum:ENCODED_PASSWORD@DB_HOST:DB_PORT/ONDA_DATABASE` and `QUANTUM_RESERVE_SP=0` |

Use the existing database host, port, TLS settings and name. URL-encode special characters in passwords. Keep both files root-owned, mode 0600. Do not put them into GitHub or paste their contents in chat.

From the checkout run the following, substituting the free ports if necessary. The Node executable must be accessible to systemd service accounts, typically under /usr/bin or /usr/local/bin.

```bash
sudo deploy/universe/ci/install-host.sh "$(whoami)" "$(pwd)" "$(command -v node)" 4324:4325
```

Update the existing `/opt/sheety-universe/production/config/deployment.json`. Keep the existing keys and values. Add these entries to its top-level settings and its existing `health` object.

```json
{
  "multiplayer_services": ["nexus", "quantum"],
  "verify_flight_pair": true,
  "public_routing_verified": true,
  "health": {
    "nexus": "http://127.0.0.1:4324/health",
    "quantum": "http://127.0.0.1:4325/health"
  }
}
```

Set public routing verification only for the existing HTTPS installation. Use your selected ports in the config and proxy.

## 3. Route the two multiplayer APIs

Use `sudo nginx -T` in your shell to locate the existing `onda.sheethole.net` TLS server. It can print private configuration, so inspect it on the host. Define these zones once in the Nginx HTTP context, for example in a .conf file included by the http block.

```nginx
limit_req_zone $binary_remote_addr zone=sheety_nexus_rooms:1m rate=4r/s;
limit_req_zone $binary_remote_addr zone=sheety_quantum_rooms:1m rate=4r/s;
```

The two games use [www.sheethole.net/nexus](https://www.sheethole.net/nexus) and [www.sheethole.net/quantum](https://www.sheethole.net/quantum). Both authenticate through the existing Google callback on Onda. No new DNS entries or Google callback URLs are required for these paths.

Generate the two location blocks for your selected ports. Review the file before installing it.

```bash
python3 deploy/universe/room_routes.py 4324 4325 > /tmp/sheety-rooms.conf
cat /tmp/sheety-rooms.conf
sudo install -D -m 0644 /tmp/sheety-rooms.conf /etc/nginx/snippets/sheety-rooms.conf
```

In the existing **onda.sheethole.net** TLS server block, add the following line once. Replace any old Nexus and Quantum locations to avoid duplicates. Keep the existing Onda catch-all. On new installations `render-host.py production OUTPUT --game-ports 4324 4325` embeds both locations directly using the Onda zone. That configuration needs no separate include or game zones.

```nginx
include /etc/nginx/snippets/sheety-rooms.conf;
```

Run `sudo nginx -t && sudo systemctl reload nginx`. The web clients and HD assets already route through the Portal. No extra inbound EC2 ports are required. On the first release the two proxy locations come online when the new services start.

After both services start, check the public routes without sending a cookie.

```bash
for game in nexus quantum; do
  curl -si -H 'Origin: https://www.sheethole.net' "https://onda.sheethole.net/$game-api/me"
done
```

Both responses should be HTTP 401 with JSON, allow origin `https://www.sheethole.net` and allow credentials. HTTP 404 indicates a missing or incorrect route. For 502, check the unit status and configured ports. The release also checks each board and anonymous account endpoint. Test an actual sign-in from the game to verify the account and WebSocket join.

## 4. Enable GitHub and verify the first release

In **GitHub → Levelupsheet/Ondapulse- → Settings → Secrets and variables → Actions → Variables**, add these repository variables.

| Variable | Value |
| --- | --- |
| `SHEETY_AWS_REGION` | CloudFormation Region output |
| `SHEETY_EC2_INSTANCE_ID` | CloudFormation InstanceId output |
| `SHEETY_DEPLOY_ROLE_ARN` | CloudFormation DeployRoleArn output |
| `SHEETY_DEPLOY_ENABLED` | `true`, after the host preparation above |

In **Actions → SheeTy Universe production → Run workflow**, choose main and run it. In AWS open **Systems Manager → Run Command → Command history** to inspect host output using the command ID printed in GitHub. The job reports success only when the EC2 release script finishes successfully. After it passes, play a signed-in Nexus match, a Quantum race with an owned Abyss ship, and an Abyss co-op session through the public sites. Verify results and reconnection with real accounts.

To pause automatic deployments, set `SHEETY_DEPLOY_ENABLED` to `false`. For server health run `./deploy-all.sh --production --status`. The release runner restores the previous activation when post-switch checks fail. The first successful addition of room services has no previous binaries for those services. To revert that first addition without deleting scores, remove the two room names from the config and use the existing operator rollback procedure after retiring the two game units and proxy routes. Keep all database rows.
