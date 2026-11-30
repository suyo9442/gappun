import json
import sys
import tempfile
import unittest
from pathlib import Path
from datetime import datetime, timezone
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import refresh_guidance as g

class GuidanceTests(unittest.TestCase):
    def test_reviewed_sources_and_changed_text(self):
        manifest=json.loads((g.ROOT/'data/official-guidance.json').read_text())
        for key,s in manifest['sources'].items():
            filename='curriculum.js' if key.startswith('curriculum-') else key.replace('-regular-closure','-home')+'.html'
            body=(g.ROOT/'data/guidance-evidence'/filename).read_bytes()
            self.assertEqual(g.fingerprint(body,s),s['sha256'])
        source=manifest['sources']['tennis-fees'];body=(g.ROOT/'data/guidance-evidence/tennis-fees.html').read_bytes()
        self.assertNotEqual(g.fingerprint(body.replace(b'220,000',b'999,000'),source),source['sha256'])

    def test_failure_removes_previous_tennis_availability(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'data').mkdir();(root/'dist').mkdir()
            (root/'data/official-guidance.json').write_text('{"sources":{}}')
            (root/'dist/guidance.json').write_text(json.dumps({'sources':{},'tennis':{'status':'verified','checkedAt':'2026-01-01T00:00:00+00:00','rows':[{'label':'old','hours':[7]}]}}))
            def fail(url):raise TimeoutError()
            result=g.refresh_guidance(force=True,root=root,fetcher=fail)
            self.assertEqual(result['tennis']['status'],'unavailable');self.assertEqual(result['tennis']['rows'],[])

    def test_waitlist_is_not_remaining_seats_and_rejects_unknown_layout(self):
        labels=['주중 실외','주중 실내','주말 실외','주말 실내','수요일 실내']
        rows=''.join('<tr>'+''.join('<td>'+x+'</td>' for x in label.split()+['19','마감','X']*5)+'</tr>' for label in labels)
        body=('<table><tbody>'+rows+'</tbody></table>').encode()
        self.assertEqual(g.tennis_waits(body)[0]['hours'],[6,9,12,15,18])
        with self.assertRaises(ValueError):g.tennis_waits(body.replace(b'19',b'unknown'))
        with self.assertRaises(ValueError):g.tennis_waits(b'<html>login</html>')

if __name__=='__main__':unittest.main()
