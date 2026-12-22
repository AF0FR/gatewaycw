"""Run with GCW_TEST_URL pointing to a disposable PostgreSQL database."""
import os
import re
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch
from uuid import uuid4

import psycopg
from fastapi import BackgroundTasks, HTTPException, Response

from app.routes import membership as m


@unittest.skipUnless(os.getenv("GCW_TEST_URL"), "Set GCW_TEST_URL for integration tests")
class MembershipTests(unittest.TestCase):
    def setUp(self):
        schema = "test_" + uuid4().hex
        dsn = os.environ["GCW_TEST_URL"]
        with psycopg.connect(dsn) as conn:
            conn.execute("create schema " + schema)

        def cleanup():
            with psycopg.connect(dsn) as conn:
                conn.execute("drop schema " + schema + " cascade")

        self.addCleanup(cleanup)
        self.enterContext(patch.object(m, "get_connection", lambda: psycopg.connect(
            dsn, options="-c search_path=" + schema)))
        self.enterContext(patch.multiple(m, SMTP_FROM_EMAIL="sender@example.org",
                                        SMTP_NOTIFICATION_EMAIL="admin@example.org",
                                        FOUNDER="founder@example.org"))
        self.mail = self.enterContext(patch.object(m, "deliver"))
        m.initialize()

    def link(self, email, name="Test", call="", announcements=False):
        m.request_link(m.Signup(email=email, name=name, callsign=call, announcements=announcements))
        body = self.mail.call_args.args[0].get_content()
        return m.Confirmation(token=re.search(r"#member=(\S+)", body)[1])

    def verify(self, token):
        return m.confirm(token, Response(), BackgroundTasks())

    def test_announcement_opt_in(self):
        with m.get_connection() as conn:
            conn.execute("insert into gateway_cw_interest values ('prior@example.org'), ('both@example.org')")

        def subscribers():
            with m.get_connection() as conn:
                return {row[0] for row in conn.execute("select email from gateway_cw_interest")}

        self.verify(self.link("prior@example.org"))
        self.verify(self.link("both@example.org", announcements=True))
        self.verify(self.link("no@example.org"))
        pending = self.link("Yes@example.org", announcements=True)
        self.assertIn("announcements", self.mail.call_args.args[0].get_content())
        self.assertEqual(subscribers(), {"prior@example.org", "both@example.org"})
        self.verify(pending)
        self.assertEqual(subscribers(), {"prior@example.org", "both@example.org", "yes@example.org"})

    def test_signup_recovery_and_retries(self):
        link = self.link("Test@example.org", "Taylor", "w9abc")
        with self.assertRaises(HTTPException) as failure:
            self.link("test@example.org")
        self.assertEqual(failure.exception.status_code, 429)
        self.assertEqual(self.verify(self.link("founder@example.org"))["number"], "0001")
        member = self.verify(link)
        self.assertEqual(member["number"], "0002")
        self.assertEqual(member["callsign"], "W9ABC")
        with self.assertRaises(HTTPException):
            self.verify(link)
        self.mail.side_effect = OSError()
        m.flush_mail()
        self.mail.reset_mock(side_effect=True)
        with m.get_connection() as conn:
            conn.execute("update gcw_mail set due=now()")
            conn.execute("update gcw_requests set requested=now()-interval '6 minutes'")
        m.flush_mail()
        m.flush_mail()
        self.assertEqual(self.mail.call_count, 4)
        self.assertTrue(any("Welcome to Gateway CW — GCW #0002" in msg.args[0]["Subject"]
                            for msg in self.mail.call_args_list))
        self.assertEqual(self.verify(self.link("test@example.org", "")), member)
        with self.assertRaises(HTTPException):
            self.verify(self.link("other@example.org", call="W9ABC"))

    def test_expiration_reservation_and_concurrency(self):
        expired = self.link("expired@example.org")
        with m.get_connection() as conn:
            conn.execute("update gcw_requests set requested=now()-interval '31 minutes'")
        with self.assertRaises(HTTPException):
            self.verify(expired)
        with self.assertRaises(HTTPException):
            self.verify(self.link("fake@example.org", call="AF0FR"))
        tokens = [self.link(f"user{i}@example.org") for i in range(5)]
        with ThreadPoolExecutor(5) as pool:
            numbers = sorted(member["number"] for member in pool.map(self.verify, tokens))
        self.assertEqual(numbers, ["0002", "0003", "0004", "0005", "0006"])
