import os
import unittest
from unittest.mock import patch
from uuid import uuid4

import psycopg
from fastapi.testclient import TestClient

from api.index import app
from app import db, initialize
from app.site import site_url


class DeploymentTests(unittest.TestCase):
    @patch.dict(os.environ, VERCEL_ENV="preview", VERCEL_URL="preview.example",
                VERCEL_PROJECT_PRODUCTION_URL="live.example", GCW_SITE_URL="")
    def test_site_origin(self):
        self.assertEqual(site_url(), "https://preview.example")
        os.environ["VERCEL_ENV"] = "production"
        self.assertEqual(site_url(), "https://live.example")
        os.environ["GCW_SITE_URL"] = "https://custom.example/"
        self.assertEqual(site_url(), "https://custom.example")
        for invalid in ("http://localhost:4200", "https://example.org/path", "https://user:pass@example.org"):
            os.environ["GCW_SITE_URL"] = invalid
            self.assertEqual(site_url(), "")

    @unittest.skipUnless(os.getenv("GCW_TEST_URL"), "Requires disposable PostgreSQL")
    def test_fresh_install_and_health(self):
        dsn = os.environ["GCW_TEST_URL"]
        schema = "test_" + uuid4().hex
        with psycopg.connect(dsn) as conn:
            conn.execute("create schema " + schema)
        try:
            def connect():
                return psycopg.connect(dsn, options="-c search_path=" + schema)
            with patch.object(initialize, "get_connection", connect), patch.object(db, "get_connection", connect):
                initialize.initialize()
                initialize.initialize()
                with TestClient(app) as client:
                    self.assertEqual(client.get("/api/health").json(), {"status":"ok"})
                    self.assertEqual(client.get("/api/mail").status_code, 401)
        finally:
            with psycopg.connect(dsn) as conn:
                conn.execute("drop schema " + schema + " cascade")
