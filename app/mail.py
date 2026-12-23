import json
import logging
from http.client import HTTPException, HTTPSConnection
import smtplib
import ssl
from email.message import EmailMessage

from app.config import (
    RESEND_API_KEY,
    SMTP_FROM_EMAIL,
    SMTP_HOST,
    SMTP_PASSWORD,
    SMTP_PORT,
    SMTP_USERNAME,
    SMTP_USE_SSL,
    SMTP_USE_STARTTLS,
)


class EmailConfigurationError(RuntimeError):
    pass


def send_resend(message: EmailMessage) -> None:
    if not SMTP_FROM_EMAIL:
        raise EmailConfigurationError("Sender is required")
    payload = {"from": str(message["From"]), "to": [str(message["To"])],
               "subject": str(message["Subject"])}
    for kind in ("plain", "html"):
        part = message.get_body(preferencelist=(kind,))
        if part is not None:
            payload["text" if kind == "plain" else kind] = part.get_content()
    client = HTTPSConnection("api.resend.com", timeout=10)
    try:
        client.request("POST", "/emails", body=json.dumps(payload).encode(),
                       headers={"Authorization": f"Bearer {RESEND_API_KEY}",
                                "Content-Type": "application/json", "User-Agent": "GatewayCW/1"})
        response = client.getresponse()
        if not 200 <= response.status < 300:
            logging.getLogger(__name__).warning("Resend rejected email (HTTP %s)", response.status)
            raise EmailConfigurationError("Resend rejected email")
    except HTTPException as exc:
        raise EmailConfigurationError("Resend connection failed") from exc
    finally:
        client.close()


def deliver(message: EmailMessage) -> None:
    if RESEND_API_KEY:
        return send_resend(message)
    if not SMTP_HOST or not SMTP_FROM_EMAIL:
        raise EmailConfigurationError("SMTP is not configured")
    context = ssl.create_default_context()
    client = (smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=10, context=context)
              if SMTP_USE_SSL else smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10))
    with client as smtp:
        if not SMTP_USE_SSL and SMTP_USE_STARTTLS:
            smtp.starttls(context=context)
        if SMTP_USERNAME:
            smtp.login(SMTP_USERNAME, SMTP_PASSWORD)
        smtp.send_message(message)
