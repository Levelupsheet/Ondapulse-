import importlib.util
import pathlib
import tempfile
import unittest
spec=importlib.util.spec_from_file_location('google_config',pathlib.Path(__file__).with_name('configure-google.py'))
g=importlib.util.module_from_spec(spec);spec.loader.exec_module(g)
CLIENT='test.apps.googleusercontent.com'
SECRET='test-secret'
class ConfigTests(unittest.TestCase):
    def test_preserves_secrets_and_settings(self):
        text='DATABASE_URL=private\n# comment\nGOOGLE_CLIENT_ID=old\nAI_MONTHLY_BUDGET_USD=5\n'
        result=g.config_for('onda',text,CLIENT,SECRET)
        self.assertIn('DATABASE_URL=private\n# comment',result)
        self.assertIn('AI_MONTHLY_BUDGET_USD=5',result)
        self.assertIn('ONDAPULSE_REQUIRE_LOGIN=1',result)
        self.assertEqual(result.count('GOOGLE_CLIENT_ID='),1)
        self.assertIn('GOOGLE_REDIRECT_URI=https://cheat.sheethole.net/api/auth/google/callback',g.config_for('cheat',text,CLIENT,SECRET))
    def test_redirect(self):
        from urllib.parse import urlencode
        url='https://accounts.google.com/o/oauth2/v2/auth?'+urlencode(dict(client_id=CLIENT,redirect_uri=g.ORIGINS['onda']+g.CALLBACK,state='test'))
        g.verify_location(url,'onda',CLIENT)
        with self.assertRaises(ValueError):g.verify_location(url,'cheat',CLIENT)
    def test_diagnose_prints_callbacks_without_state_or_secrets(self):
        import contextlib,io
        from unittest.mock import patch
        from urllib.parse import urlencode
        from urllib.error import HTTPError
        class Opener:
            def open(self,url,timeout):
                app='onda' if 'onda.' in url else 'cheat'
                target='https://accounts.google.com/o/oauth2/v2/auth?'+urlencode(dict(client_id=CLIENT,redirect_uri=g.ORIGINS[app]+g.CALLBACK,state='private-state',nonce='private-nonce'))
                raise HTTPError(url,302,'redirect',{'Location':target},None)
        output=io.StringIO()
        with patch.object(g,'build_opener',return_value=Opener()),contextlib.redirect_stdout(output):
            g.diagnose()
        self.assertIn(g.ORIGINS['onda']+g.CALLBACK,output.getvalue())
        self.assertIn(g.ORIGINS['cheat']+g.CALLBACK,output.getvalue())
        self.assertNotIn('private-state',output.getvalue())
        self.assertNotIn('private-nonce',output.getvalue())
    def test_rollback(self):
        with tempfile.TemporaryDirectory() as temp:
            paths={app:pathlib.Path(temp)/(app+'.env') for app in g.ORIGINS}
            for path in paths.values():g.atomic_write(path,'KEEP=original\n')
            def fail(app,client):
                if app=='cheat':raise ValueError('failure')
            with self.assertRaises(ValueError):g.apply(paths,CLIENT,SECRET,lambda app:None,fail)
            for path in paths.values():self.assertEqual(path.read_text(),'KEEP=original\n')
    def test_reject_api_key(self):
        with self.assertRaises(ValueError):g.validate('AIza-test',SECRET)
if __name__=='__main__':unittest.main()
