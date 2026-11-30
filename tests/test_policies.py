import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import refresh_policies as p

class PolicyTests(unittest.TestCase):
    def test_reviewed_fingerprints_match_all_eight_evidence_pages(self):
        policies=json.loads((p.ROOT/'data/registration-policies.json').read_text())
        for center,item in policies.items():
            for kind in ('registration','discount'):
                body=(p.ROOT/'data/policy-evidence'/f'{center}-{kind}.html').read_bytes()
                self.assertEqual(p.fingerprint(body),item[kind]['sha256'])

    def test_changed_text_and_network_error_are_not_published_as_verified(self):
        base=(p.ROOT/'data/policy-evidence/swimming-registration.html').read_bytes()
        changed=base.replace(b'10,000',b'99,000')
        self.assertNotEqual(p.fingerprint(base),p.fingerprint(changed))
        class Response:
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self):return changed
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'data').mkdir()
            ref={'url':'https://www.ksponco.or.kr/sports/menu.es','sha256':p.fingerprint(base)}
            (root/'data/registration-policies.json').write_text(json.dumps({'swimming':{'registration':ref,'discount':ref}}))
            with patch.object(p,'urlopen',side_effect=[Response(),TimeoutError()]):result=p.refresh_policies(force=True,root=root)
            self.assertFalse(result['ok'])
            self.assertEqual(result['centers']['swimming']['registration'],'changed')
            self.assertEqual(result['centers']['swimming']['discount'],'unavailable')
            with patch.object(p,'urlopen',side_effect=AssertionError('must wait before retry')):self.assertIsNone(p.refresh_policies(root=root))

    def test_unexpected_login_or_error_page_is_rejected(self):
        with self.assertRaises(ValueError):p.fingerprint(b'<html><p>Please sign in</p></html>')

if __name__=='__main__':unittest.main()
