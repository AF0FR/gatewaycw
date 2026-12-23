import json
import unittest
from email.message import EmailMessage
from unittest.mock import patch

from app import mail


class DeliveryTests(unittest.TestCase):
    @patch.object(mail, "SMTP_FROM_EMAIL", "sender@example.org")
    @patch.object(mail, "RESEND_API_KEY", "mock")
    @patch.object(mail, "smtplib")
    @patch.object(mail, "HTTPSConnection")
    def test_https_delivery(self, connection, smtp):
        client = connection.return_value
        message = EmailMessage()
        message["From"] = "Gateway CW <sender@example.org>"
        message["To"] = "recipient@example.org"
        message["Subject"] = "Access"
        message.set_content("Plain copy")
        message.add_alternative("<b>HTML copy</b>", subtype="html")
        client.getresponse.return_value.status = 200
        mail.deliver(message)
        connection.assert_called_once_with("api.resend.com", timeout=10)
        call = client.request.call_args
        self.assertEqual(call.args, ("POST", "/emails"))
        payload = json.loads(call.kwargs["body"])
        self.assertIn("Plain copy", payload["text"])
        self.assertIn("HTML copy", payload["html"])
        self.assertEqual(payload["to"], ["recipient@example.org"])
        client.getresponse.return_value.status = 403
        with self.assertRaises(mail.EmailConfigurationError):
            mail.deliver(message)
        self.assertFalse(smtp.mock_calls)
