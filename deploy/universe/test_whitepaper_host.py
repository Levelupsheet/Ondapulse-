import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import whitepaper_host as host

class WhitepaperHostTests(unittest.TestCase):
    def test_only_document_and_assets_exposed(self):
        config=host.render(Path('/cert'))
        self.assertIn('server_name whitepaper.sheethole.net;',config)
        self.assertIn('location = / { proxy_pass http://127.0.0.1:4320/whitepaper.html; }',config)
        self.assertIn('location = /whitepaper.css',config)
        self.assertIn('location / { return 404; }',config)
        self.assertNotIn('listen 443',host.render())
        self.assertNotIn('proxy_pass',host.render())

    def test_dns_mismatch_leaves_nginx_untouched(self):
        with patch.object(host.socket,'getaddrinfo',return_value=[(0,0,0,'',('192.0.2.2',443))]),patch.object(host,'write_config') as write:
            with self.assertRaises(ValueError):
                host.activate('192.0.2.1','owner@example.com')
            write.assert_not_called()

    def test_failed_https_restores_previous_config(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            dest=root/'managed.conf'
            prior=host.MARKER+'previous\n'
            dest.write_text(prior)
            with patch.object(host,'DEST',dest),patch.object(host,'WEBROOT',root/'acme'),patch.object(host.socket,'getaddrinfo',return_value=[(0,0,0,'',('192.0.2.1',443))]),patch.object(host,'nginx_files',return_value=[dest]),patch.object(host,'cert_for',return_value=root/'cert'),patch.object(host,'validate_nginx'),patch.object(host,'command'),patch.object(host,'verify',side_effect=[None,ValueError('HTTPS failure')]):
                with self.assertRaisesRegex(ValueError,'HTTPS failure'):
                    host.activate('192.0.2.1','owner@example.com')
            self.assertEqual(dest.read_text(),prior)

if __name__=='__main__':
    unittest.main()
