"""Apply migrations 010 and 011 to the existing production shared ledger; no prize activation."""
import os, subprocess as sp, pathlib, uuid, argparse
ROOT=pathlib.Path('/opt/sheety-universe/production')
REPO=pathlib.Path(__file__).resolve().parents[2]
DB='sheety_universe_prod'
ROLE='sheety_abyss_rewards_prod'
def psql(sql, capture=False, db=DB):
    r=sp.run(['runuser','-u','postgres','--','psql','-X','-w','-Atq','-v','ON_ERROR_STOP=1','-d',db],input=sql,text=True,check=True,stdout=sp.PIPE if capture else sp.DEVNULL,cwd='/tmp')
    return r.stdout.strip() if capture else None
def main():
    p=argparse.ArgumentParser(description=__doc__);mode=p.add_mutually_exclusive_group(required=True);mode.add_argument('--apply',action='store_true');mode.add_argument('--audit',action='store_true');mode.add_argument('--experience-only',action='store_true');p.add_argument('--legacy-reviewed',action='store_true');args=p.parse_args()
    if os.getuid()!=0:raise SystemExit('Run using sudo')
    if psql("SELECT to_regclass('universe.reward_sweepstakes_tickets') IS NOT NULL AND to_regclass('universe.points_entries') IS NOT NULL;",True)!='t':raise SystemExit('Existing ledger not detected; stop')
    paid=int(psql("SELECT count(*) FROM universe.reward_sweepstakes_tickets WHERE source='earned_sp';",True))
    legacy=int(psql("SELECT count(*) FROM universe.reward_sweepstakes_tickets;",True))
    current=int(psql("SELECT count(*) FROM universe.reward_sweepstakes_campaigns WHERE approved AND starts_at<=now() AND ends_at>now();",True))
    cheat='sheety_cheat_prod'
    tables=psql("SELECT to_regclass('public.\"RaffleEntry\"') IS NOT NULL AND to_regclass('public.\"SweepstakesCampaign\"') IS NOT NULL;",True,cheat)
    old_entries=0;old_active=0;old_paid=0;old_tickets=0;old_credits=0;old_claims=0
    if tables=='t':
        old_entries=int(psql('SELECT count(*) FROM "RaffleEntry";',True,cheat))
        old_tickets=int(psql('SELECT coalesce(sum("quantity"),0) FROM "RaffleEntry";',True,cheat))
        old_paid=int(psql("""SELECT count(*) FROM "RaffleEntry" WHERE "meta"->>'entryMethod'='TOKEN';""",True,cheat))
        if psql("SELECT to_regclass('public.\"InventoryItem\"') IS NOT NULL;",True,cheat)=='t':
            old_credits=int(psql("""SELECT coalesce(sum("quantity"),0) FROM "InventoryItem" WHERE "itemType"='RAFFLE_ENTRY';""",True,cheat))
        if psql("SELECT to_regclass('public.\"SweepstakesPrizeClaim\"') IS NOT NULL;",True,cheat)=='t':
            old_claims=int(psql('SELECT count(*) FROM "SweepstakesPrizeClaim";',True,cheat))
        old_active=int(psql("""SELECT count(*) FROM "SweepstakesCampaign" WHERE "isLive" AND "status"::text='ACTIVE';""",True,cheat))
    print('Central tickets:',legacy,'including earned-SP:',paid,'approved active campaigns:',current)
    print('Legacy CheaTSheeT entry records:',old_entries,'total tickets:',old_tickets,'token-entry records:',old_paid,'historical inventory credits:',old_credits,'prize claims:',old_claims,'live active campaigns:',old_active)
    installed=psql("SELECT to_regclass('universe.community_campaign_terms') IS NOT NULL;",True)=='t'
    experience=psql("SELECT to_regclass('universe.community_profiles') IS NOT NULL;",True)=='t'
    print('Migration 010 installed:',installed,'migration 011 installed:',experience)
    if args.audit:return
    if not args.experience_only and (legacy or current or old_entries or old_active or old_credits or old_claims) and not args.legacy_reviewed:raise SystemExit('Historical participation exists; obtain documented legal/owner remediation before --legacy-reviewed')
    if args.experience_only and not installed:raise SystemExit('Apply reviewed V1.0 migration first')
    if args.experience_only:
        legacy_active=int(psql("SELECT count(*) FROM universe.reward_sweepstakes_campaigns r WHERE approved AND starts_at<=now() AND ends_at>now() AND NOT EXISTS(SELECT 1 FROM universe.community_campaign_terms t WHERE t.campaign_id=r.id);",True))
        if (paid or legacy_active or old_entries or old_active or old_credits or old_claims) and not args.legacy_reviewed:raise SystemExit('Legacy history requires documented review before --legacy-reviewed')

    owner=psql("SELECT pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname='universe';",True)
    if not owner or not owner.replace('_','').isalnum():raise SystemExit('Unexpected ledger owner')
    backup=ROOT/'backups'/('universe-pre-community-'+uuid.uuid4().hex+'.dump')
    partial=backup.with_suffix('.dump.partial')
    fd=os.open(partial,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    try:
        with os.fdopen(fd,'wb') as f:
            sp.run(['runuser','-u','postgres','--','pg_dump','-Fc','-d',DB],stdout=f,cwd='/tmp',check=True)
            f.flush()
            os.fsync(f.fileno())
        sp.run(['pg_restore','--list',str(partial)],stdout=sp.DEVNULL,check=True)
        partial.rename(backup)
    except BaseException:
        partial.unlink(missing_ok=True)
        raise
    sql=('' if args.experience_only else (REPO/'universe/migrations/010-community-sweepstakes.sql').read_text())+'\n'+(REPO/'universe/migrations/011-community-experience.sql').read_text()
    psql('SET ROLE '+owner+';\n'+sql)
    psql('GRANT EXECUTE ON FUNCTION universe.community_experience(text),universe.community_enter_v11(text,uuid,uuid,jsonb),universe.community_directory(uuid,integer),universe.community_preferences(text,jsonb),universe.community_read_notice(text,uuid),universe.community_claim_v11(text,uuid,text),universe.community_admin_v11(text,text,jsonb),universe.community_tick_v11(),universe.community_wait(text,text) TO '+ROLE+';')
    psql('REVOKE EXECUTE ON FUNCTION universe.community_status(text),universe.community_enter(text,uuid,uuid,text,text),universe.community_claim(text,uuid),universe.community_admin(text,text,jsonb),universe.community_tick() FROM '+ROLE+';')
    print('Community migration applied. Existing tickets preserved. No campaign activated.')
    print('Legacy central paid entries:',psql("SELECT count(*) FROM universe.reward_sweepstakes_tickets WHERE source='earned_sp';",True))
    print('Legacy central campaigns:',psql("SELECT count(*) FROM universe.reward_sweepstakes_campaigns r WHERE NOT EXISTS(SELECT 1 FROM universe.community_campaign_terms t WHERE t.campaign_id=r.id);",True))
    print('Backup:',backup)
if __name__=='__main__':main()
