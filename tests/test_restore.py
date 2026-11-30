import json
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import restore_published as r

NOW = datetime(2026, 11, 30, 4, 0, tzinfo=timezone.utc)


def data(minutes, count=3):
    return {'publishedAt': (NOW + timedelta(minutes=minutes)).isoformat(), 'courses': [{'id': i} for i in range(count)]}


def guidance(minutes):
    return {'sources': {}, 'tennis': {'status': 'verified', 'checkedAt': (NOW + timedelta(minutes=minutes)).isoformat(), 'rows': []}}


class Restore(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        (self.base / 'live').mkdir()
        (self.base / 'repo' / 'dist').mkdir(parents=True)
        self.live, self.repo = self.base / 'live', self.base / 'repo'

    def tearDown(self):
        self.tmp.cleanup()

    def put(self, folder, name, value):
        (folder / name).write_text(json.dumps(value), encoding='utf-8')

    def run_restore(self):
        return r.restore(self.live.as_uri(), self.repo)

    def test_newer_published_data_replaces_repository_copy(self):
        self.put(self.repo / 'dist', 'data.json', data(0))
        self.put(self.live, 'data.json', data(60))
        self.assertEqual(self.run_restore()['data.json'], 'restored')
        self.assertEqual(json.loads((self.repo / 'dist/data.json').read_text())['publishedAt'], data(60)['publishedAt'])

    def test_older_published_data_keeps_repository_copy(self):
        self.put(self.repo / 'dist', 'data.json', data(60))
        self.put(self.live, 'data.json', data(0))
        self.assertEqual(self.run_restore()['data.json'], 'kept-repository-copy')

    def test_unavailable_published_site_keeps_repository_copy(self):
        self.put(self.repo / 'dist', 'data.json', data(0))
        result = self.run_restore()
        self.assertTrue(result['data.json'].startswith('unavailable'))
        self.assertTrue((self.repo / 'dist/data.json').exists())

    def test_empty_or_broken_published_data_is_not_restored(self):
        self.put(self.repo / 'dist', 'data.json', data(0))
        self.put(self.live, 'data.json', data(60, count=0))
        self.assertEqual(self.run_restore()['data.json'], 'invalid')
        (self.live / 'guidance.json').write_text('not json', encoding='utf-8')
        self.assertTrue(self.run_restore()['guidance.json'].startswith('unavailable'))
        self.assertEqual(json.loads((self.repo / 'dist/data.json').read_text())['publishedAt'], data(0)['publishedAt'])

    def test_missing_repository_copy_is_filled_from_published_site(self):
        self.put(self.live, 'guidance.json', guidance(5))
        self.assertEqual(self.run_restore()['guidance.json'], 'restored')


if __name__ == '__main__':
    unittest.main()
