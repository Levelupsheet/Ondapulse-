# SheeTy Pay V1.1 — disabled release / readiness record

## Scope and decision
Official token, Base chain 8453, 0xe2a762499bC8553C9103314d19D4a16a8A9aCccc.
No token deployment, mint, mainnet write, signer, treasury movement, live PayPal checkout, or paid-SP sweepstakes activation is included. The public marketplace is a preview. All rates and availability are server-owned; existing SP bundles from migration 002 are preserved, rather than inventing new prices. Monthly budget remains $100; no paid service is provisioned.

## On-chain evidence
`universe/pay/base-audit-67111749.json` contains the RPC receipt, transaction, pinned runtime bytecode and read results. Launch block 67,107,439, successful status; original mint 1,000,000,000 SHEET to the hook, current snapshot supply identical, 18 decimals. Name and symbol match registration. Developer spent exactly 20 USDC; launch transfer to 0xe4e461e85a35a172b5d4a2a17f4bc57fd4340a9e was 4,914,626.043670135 SHEET (rounded); no vault transfer identified in receipt. Pool ID 0x9d38b7c6fc5e041764292540baf71674fe7271a6854b7ef426af766445332c93, pool manager 0x498581ff718922c3f8e6a244956af099b2652b2b, USDC 0x833589fcd6edb6e08f4c7c32d4f71b54bda02913, hook 0x5e320ea6278107968c119942e57d876c5f922acc, factory 0x572e88d3cd7f23e4241eb6cedd96667271bf09a0.
The explorer-displayed runtime bytecode equals the pinned RPC bytecode. The explorer provides a **similar-match** ABI and MIT source (not reproduced exact build); Sourcify reports no match. The similar-match source has fixed supply, no mint/burn/pause/upgrade, and metadata authority. RPC supplyCap equals totalSupply; EIP-1967 implementation slot is zero; owner() reverted; metadataAuthority and factory both equal the Clanker factory; dividend and dividendsEnabled are zero; factory config version 30, factory hook matches launch.
Native burn(uint256) reverts with a funded sender; transfer(ordinary recipient,1) succeeds via read-only eth_call, transfer(zero,1) reverts. The similar-match ABI has no burn or burnFrom. Clanker hook's tax burn sink is a separate mechanism, not a native burn of checkout funds. DO NOT substitute dead-address transfer without explicit owner approval, nor call a reserve a burn. No live checkout should proceed without a resolved burn design.
Pinned hook poolConfig and effectiveFeeRates confirm 1% nominal buy/sell tax, 0% LP fee, tick spacing 200, 80% creator/20% burn allocation of the creator-side tax after protocol fee. BURN_SINK returns 0x000000000000000000000000000000000000dead; current creator and recipient are both the launch wallet, sole fee slot at 10000 bps. Creator metadata rights remain editable via factory. Explorer hook source reports single-sided genesis liquidity owned by hook, rejects external add and remove, and has no withdrawal path for seeded principal. Exact source recompilation and full security review remain gates. Public snapshot is not a live quote. Creator fee accrual of 0.08 USDC in the launch receipt is not a verified current revenue total.

## Implemented (disabled)
- Public /sheet.html and /pay.html, links in portal wallet and rewards. Browser does not request a wallet signature or accept money.
- Integer USD catalog, 20% SHEET bonus in purchased bucket, 20% atomic-unit reserve and remaining 80% treasury accounting. No execution of burn or settlement.
- Read-only canonical/finalized receipt validation against exactly one official token transfer into a uniquely assigned deposit address, exact amount and quote window. No browser-supplied proof can call a live credit route.
- Sandbox-only PayPal order/create/capture and server-side capture verifier with merchant, order, amount, currency, time and capture status binding.
- New ledger migration 009 records intents, globally unique receipts, atomic shared-SP credit and treasury reserves, refund review records, emergency stop and zero spend limits. No permissions granted to application or rewards roles. SQL migration does not activate anything. Existing SP earning/redemption unaffected.
- Settlement *policy tests*, not an executable route: known pool, separate treasury address, no founder wallet, provider evidence, minimum net proceeds, stale quote rejection, fee/impact/slippage and reference-deviation limits and spend ceilings.
- New subscription creation was already retired in CheaTSheeT (HTTP 410); existing entitlement code untouched.

## Actual tests and simulation
- 51 Node tests passed (44 regression + 7 payment tests). Mock provider tests are not production integration tests; An isolated PGlite PostgreSQL-compatible fixture run also passed migration syntax, concurrent duplicate calls, cross-account replay rejection, amount mismatch, purchased-only credit, 20/80 reserve and emergency suspension; full production schema/independent-session concurrency and refunds remain untested.
- Foundry Anvil 1.7.1 fork at block 67,111,749: local simulated transfer of 1 SHEET succeeded; recipient balance 1 SHEET; native burn reverted; totalSupply remained 1 billion. No mainnet broadcast. Read-only forwarding proxy permitted only RPC reads.
- Base Sepolia RPC returned chain ID 84532 and no code at the official mainnet token address. No testnet writes; dedicated Sepolia fixture/integration remains pending.
- Official Base Uniswap v4 Quoter at 0xE1A6C5803e3c44368b171BD680c7D32dfc92CA47 succeeded at pinned block for 100,000 SHEET → 0.413530 USDC, 1,000,000 → 4.131508 USDC and 5,000,000 → 20.573704 USDC before gas. These are historical read-only simulations, not prices or approved execution.

## Unfinished / production gates
No production HTTP checkout, deposit address custody/derivation, wallet connection, authenticated payment history API, webhook verification/reconciliation worker, refund recovery workflow, audited operator controls, real quote aggregator, executable v4 route, swap signer or job scheduler. The schema and pure adapters are scaffolding; do not treat these as end-to-end features. Never grant the existing Abyss role access to pay_credit. A dedicated restricted verifier using server-bound intents, separately reviewed custody and replay protection is mandatory. Require independent verified oracle/executable TWAP/deviation policy and USDC accounting. At least two independent RPC endpoints for canonical finality and chain ID. Verify provider support for this exact hook, including hook deltas and tax output. Simulate before any execution; never use founder funds. Preserve earned-only or free sweepstakes; paid SP stays excluded. PayPal sandbox credentials and formal payment provider approval, legal review of paid credits and sweepstakes, security review, refund/chargeback policy, and explicit owner activation are mandatory.

## Deployment (preview)
From existing EC2 checkout:
```bash
cd ~/deployments/Ondapulse-
git pull origin main
./deploy-all.sh --production --all --approve-production
```
This deploys public preview only. Do not open new wallet or payment roles. 009 can be applied via existing ledger migration mechanism only after checking backup/recovery; it defaults to suspended and grants nothing. No need to activate purchases. Verify /sheet.html and /pay.html; buttons remain disabled. Existing rewards and ledger should continue unchanged.

## Required integrations and public addresses before activation
- Base mainnet archive RPC and independent second Base RPC; Base Sepolia RPC and test-only wallet; explorer API key for exact source verification (no secrets in repo).
- PayPal sandbox merchant ID, client ID/secret, webhook ID; production merchant approval and credentials only after security/legal gates.
- Separate public payment collection/deposit derivation configuration, treasury Safe or dedicated treasury wallet, USDC settlement recipient, gas funding wallet, explicit founder exclusion and creator reward address. Public addresses only, no seed phrases/private keys in chat or repository. Hardware/multisig custody, separate signer and least privilege.
- Verified route/provider configuration for exact Uniswap v4 pool and hook, independent pricing sources, price deviation and net proceeds controls. Conservative zero default spend caps. No automated settlement authorization has been granted.
- Owner decision on the unsupported native burn; approval for an alternative, if desired, is distinct from approval to move funds.

The full Universal Router fork-swap attempt funded a fresh fork-only test wallet, approved the exact amount to Permit2, and approved the router on the fork. The swap failed at gas estimation because the local fork RPC request timed out while retrieving upstream state. No swap success or actual USDC receipt is claimed. The direct pinned Quoter test, not a successful router transaction, is the current route evidence.

## Etherscan API and reproducible source audit
Etherscan V2 returned the TaxLaunchToken standard compiler input, ABI, compiler 0.8.26, Proxy=0 and the same similar-match address. Independently compiled with solc 0.8.26, with identical optimizer/EVM settings. Both runtimes are 5,799 bytes, of which 5,746 are executable before the compiler CBOR trailer; all bytes match except compiler-designated immutable slots (13 locations) and metadata. No non-immutable executable differences. This is stronger confirmation of fixed-supply logic and absent native burn, not full byte-for-byte verification or a security audit. See universe/pay/recompile-result.json and universe/pay/etherscan-standard-input.json. Alchemy Ethereum succeeded; Base Mainnet and Base Sepolia are not enabled for the supplied app. No credentials stored in repository.

## Alchemy secondary RPC verification
Base Mainnet chain ID 8453 and Base Sepolia 84532 returned successfully after enabling both networks. At pinned Base block 67,111,749, Alchemy returned the identical 5,799-byte official SHEET runtime and independently reproduced the Uniswap quote for 100,000 SHEET (413530 USDC atomic units; estimated 145394 gas). Local fork retry through read-only Alchemy proxy successfully funded a fork-only test wallet and completed token and Permit2 approvals, but the final router execution produced no receipt before the 90-second harness timeout. No executed swap is claimed. PayPal client ID supplied but OAuth authentication awaits sandbox secret; no credentials committed. No mainnet broadcast or payment activation.
