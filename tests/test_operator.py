import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.index import app


class OperatorTests(unittest.TestCase):
    url = "/api/gateway-cw/activity"
    client = TestClient(app)

    @patch.dict(os.environ, GCW_OPERATOR_KEY="test-key")
    def test_authorization(self):
        headers = {"Authorization": "Bearer test-key"}
        with patch("app.routes.gcw_log.get_connection") as connect:
            for payload in [{"frequency": "7.055"}, {"session": "2027-05-04T00:00:00Z"}]:
                for key in ["", "Bearer incorrect"]:
                    response = self.client.put(self.url, json=payload, headers={"Authorization": key})
                    self.assertEqual(response.status_code, 401)
            connect.assert_not_called()
            self.assertEqual(self.client.post(self.url + "/authorize", headers=headers).status_code, 204)
            connect.return_value.__enter__.return_value.execute.return_value.fetchone.side_effect = [(1,), None, None]
            self.assertEqual(self.client.put(self.url, json={"frequency":"7.055"}, headers=headers).status_code, 200)
            self.assertEqual(self.client.get(self.url).status_code, 200)

    @patch.dict(os.environ, GCW_OPERATOR_KEY="")
    def test_disabled_by_default(self):
        self.assertEqual(self.client.put(self.url, json={"frequency":"7.055"}).status_code, 503)
