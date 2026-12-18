"""Exercise the registration screen with disposable storage and no mail worker."""
import json
import re
import tempfile
import unittest
from pathlib import Path

from app import create_app
from app.core import connect


class SignupPage(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.app = create_app(dict(TESTING=True, DATA_DIR=str(root/'data'),
                                   BACKUP_DIR=str(root/'backups'), SECURE_COOKIES=False,
                                   APP_URL='http://localhost'))
        self.client = self.app.test_client()
        self.settings(signups_enabled=True, trial_days=14, price_pence=2500)

    def settings(self, **values):
        db = connect(self.app.config['DATABASE'])
        try:
            with db:
                db.executemany('UPDATE settings SET value=? WHERE key=?',
                               [(json.dumps(v), k) for k, v in values.items()])
        finally:
            db.close()

    def page(self):
        response = self.client.get('/signup')
        self.assertEqual(response.status_code, 200)
        return response.get_data(as_text=True)

    def test_included_access_and_price_appear_before_the_form(self):
        page = self.page()
        intro, form = page.split('<form method="post"', 1)
        for phrase in ('14-day free trial', 'Booked with Weddings By Mark?',
                       'Your planner stays free', 'email you a personal link',
                       'skip the trial', 'one-off payment of £25', 'no subscription'):
            self.assertIn(phrase, intro)
        self.assertIn('mailto:mark@perfectweddingsbymark.uk', intro)
        self.assertIn('Start my 14-day free trial', form)
        self.assertIn('autocomplete="new-password"', form)
        self.assertIn('minlength="12"', form)
        self.assertIn('href="/login"', form)
        self.assertIn('/static/lifestyle.css', page)
        self.assertIn('/static/signup.css', page)
        self.assertNotIn('glass.css', page)
        self.assertNotIn('free trial', self.client.get('/login').get_data(as_text=True))

    def test_uses_configured_terms_and_respects_closed_registration(self):
        self.settings(trial_days=21, price_pence=2750)
        page = self.page()
        self.assertIn('21-day free trial', page)
        self.assertIn('one-off payment of £27.50', page)
        self.assertNotIn('£25', page)
        self.settings(price_pence=None)
        self.assertNotIn('one-off payment', self.page())
        self.settings(signups_enabled=False)
        self.assertEqual(self.client.get('/signup').location, '/trial-interest')

    def test_form_creates_a_trial_only_in_the_temporary_database(self):
        csrf = re.search(r'name="csrf" value="([^"]+)"', self.page()).group(1)
        response = self.client.post('/signup', data=dict(
            email='test@example.com', password='test-planner-password', csrf=csrf))
        self.assertEqual(response.status_code, 200)
        self.assertIn('Check your email', response.get_data(as_text=True))
        db = connect(self.app.config['DATABASE'])
        try:
            self.assertEqual(db.execute('SELECT access_kind FROM weddings').fetchone()[0], 'Trial')
            self.assertEqual(db.execute('SELECT count(*) FROM purchases').fetchone()[0], 0)
        finally:
            db.close()


if __name__ == '__main__':
    unittest.main()
