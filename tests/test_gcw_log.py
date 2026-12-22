from datetime import UTC, datetime, timedelta
import os
import unittest
from unittest.mock import patch
from uuid import uuid4

import psycopg
from fastapi import HTTPException, Response
from pydantic import ValidationError

from app.routes import gcw_log as log


class LogTests(unittest.TestCase):
    def test_validation(self):
        for invalid in (datetime.now(UTC) - timedelta(minutes=1), datetime.now() + timedelta(days=1)):
            with self.assertRaises(ValidationError):
                log.StartNet(frequency="7.055", starts_at=invalid)
        for frequency in ("", "0.000", "-1", "7 MHz", "7.1234567"):
            with self.assertRaises(ValidationError):
                log.StartNet(frequency=frequency)
        with self.assertRaises(ValidationError):
            log.StartNet(frequency="7.055", message="x" * 301)

    @unittest.skipUnless(os.getenv("GCW_TEST_URL"), "Requires disposable PostgreSQL")
    def test_publish(self):
        dsn = os.environ["GCW_TEST_URL"]
        schema = "test_" + uuid4().hex
        with psycopg.connect(dsn) as conn:
            conn.execute("create schema " + schema)

        def cleanup():
            with psycopg.connect(dsn) as conn:
                conn.execute("drop schema " + schema + " cascade")

        self.addCleanup(cleanup)
        self.enterContext(patch.object(log, "get_connection", lambda: psycopg.connect(
            dsn, options="-c search_path=" + schema)))
        log.initialize()
        offline = {"frequency": None, "message": "", "session": None}
        self.assertEqual(log.read_activity(Response()), offline)
        start = log.StartNet(frequency="7.055", message="Historical dispatch")
        when = datetime.now(UTC) + timedelta(minutes=15)
        plan = log.StartNet(frequency=start.frequency, message=start.message, starts_at=when)
        pending = log.publish(plan)
        self.assertEqual(pending, {"frequency": start.frequency, "message": "",
                                   "starts_at": when, "session": when + timedelta(hours=2)})
        with self.assertRaises(HTTPException):
            log.publish(start)
        self.assertEqual(log.publish(log.EndNet(session=pending["session"])), offline)
        log.publish(plan)
        with log.get_connection() as conn:
            conn.execute("update gcw_activity set starts_at=now()-interval '1 second'")
        active = log.read_activity(Response())
        self.assertNotIn("starts_at", active)
        self.assertEqual(active["message"], start.message)
        log.publish(log.EndNet(session=active["session"]))
        live = log.publish(start)
        self.assertEqual(live["frequency"], "7.055")
        self.assertEqual(live["message"], start.message)
        self.assertEqual(log.read_activity(Response()), live)
        with self.assertRaises(HTTPException) as conflict:
            log.publish(start)
        self.assertEqual(conflict.exception.status_code, 409)
        end = log.EndNet(session=live["session"])
        self.assertEqual(log.publish(end), offline)
        self.assertEqual(log.publish(log.StartNet(frequency="3.55"))["message"], "")
        with self.assertRaises(HTTPException):
            log.publish(end)
        with log.get_connection() as conn:
            conn.execute("update gcw_activity set expires=now()-interval '1 minute'")
        self.assertEqual(log.read_activity(Response()), offline)
        self.assertEqual(log.publish(start)["message"], start.message)
