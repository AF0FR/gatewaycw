import smtplib
import ssl
from email.message import EmailMessage

from app.config import (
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


def deliver(message: EmailMessage) -> None:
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
