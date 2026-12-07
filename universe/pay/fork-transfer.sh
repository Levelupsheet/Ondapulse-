#!/usr/bin/env bash
# Run against a locally started Anvil fork ONLY. No RPC URL argument accepted.
set -euo pipefail
RPC=http://127.0.0.1:18547
TOKEN=0xe2a762499bC8553C9103314d19D4a16a8A9aCccc
FOUNDER=0xe4e461e85a35a172b5d4a2a17f4bc57fd4340a9e
RECIPIENT=0x0000000000000000000000000000000000001234
[[ "$(cast chain-id --rpc-url "$RPC")" == 8453 ]]
[[ "$(cast block-number --rpc-url "$RPC")" == 67111749 ]]
cast rpc anvil_impersonateAccount "$FOUNDER" --rpc-url "$RPC"
cast rpc anvil_setBalance "$FOUNDER" 0x56bc75e2d63100000 --rpc-url "$RPC"
cast send "$TOKEN" 'transfer(address,uint256)' "$RECIPIENT" 1000000000000000000 --from "$FOUNDER" --unlocked --rpc-url "$RPC" --json
[[ "$(cast call "$TOKEN" 'balanceOf(address)(uint256)' "$RECIPIENT" --rpc-url "$RPC" | cut -d' ' -f1)" == 1000000000000000000 ]]
if cast call "$TOKEN" 'burn(uint256)' 1 --from "$FOUNDER" --rpc-url "$RPC"; then echo 'Unexpected native burn success'; exit 1; fi
[[ "$(cast call "$TOKEN" 'totalSupply()(uint256)' --rpc-url "$RPC" | cut -d' ' -f1)" == 1000000000000000000000000000 ]]
echo 'PASS: simulated transfer; native burn reverted; supply unchanged.'
