-- Run as the Onda database schema owner after applying both game schemas.
-- Create the two LOGIN roles with separate passwords before running this file.
BEGIN;
GRANT USAGE ON SCHEMA public TO sheety_nexus, sheety_quantum;
GRANT SELECT (subject, token_hash, expires_at, verified_admin_email)
    ON account_sessions TO sheety_nexus;
GRANT SELECT (subject, token_hash, expires_at)
    ON account_sessions TO sheety_quantum;
GRANT SELECT (subject, display_name) ON sheet_identity_profiles TO sheety_nexus, sheety_quantum;
GRANT SELECT (subject, ship_number, color)
    ON sheet_abyss_owned_ships, sheet_abyss_profiles TO sheety_quantum;
GRANT SELECT, INSERT ON nexus_results TO sheety_nexus;
GRANT INSERT ON nexus_reports TO sheety_nexus;
GRANT SELECT, INSERT ON quantum_results TO sheety_quantum;
GRANT SELECT ON quantum_excluded TO sheety_quantum;
COMMIT;
