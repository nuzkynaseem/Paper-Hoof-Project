import os
import json
import base64
import logging
from typing import Optional, Dict, Any

logger = logging.getLogger(__name__)

CALENDAR_ID = os.environ.get("GOOGLE_CALENDAR_ID", "paperhoof@gmail.com")

def get_google_credentials():
    """
    Robustly resolves Google Service Account credentials from:
    1. GOOGLE_APPLICATION_CREDENTIALS file path if valid.
    2. Local service_account.json in backend/ or current directory.
    3. GOOGLE_SERVICE_ACCOUNT_JSON env var (raw JSON string or base64).
    4. GOOGLE_SERVICE_ACCOUNT_BASE64 env var.
    """
    scopes = ['https://www.googleapis.com/auth/calendar']

    try:
        from google.oauth2 import service_account
    except ImportError:
        logger.error("[Google Calendar] google-auth / google.oauth2 package is not installed.")
        return None

    # 1. Explicit file path from env
    env_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    if env_path and os.path.exists(env_path):
        try:
            creds = service_account.Credentials.from_service_account_file(env_path, scopes=scopes)
            logger.info(f"[Google Calendar] Loaded credentials from GOOGLE_APPLICATION_CREDENTIALS: {env_path}")
            return creds
        except Exception as e:
            logger.warning(f"[Google Calendar] Failed to load credentials from {env_path}: {e}")

    # 2. Local fallback paths relative to this file and current working directory
    current_dir = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.join(current_dir, "service_account.json"),
        os.path.join(os.getcwd(), "backend", "service_account.json"),
        os.path.join(os.getcwd(), "service_account.json"),
    ]
    for candidate in candidates:
        if os.path.exists(candidate):
            try:
                creds = service_account.Credentials.from_service_account_file(candidate, scopes=scopes)
                logger.info(f"[Google Calendar] Loaded credentials from local file: {candidate}")
                return creds
            except Exception as e:
                logger.warning(f"[Google Calendar] Failed to load credentials from {candidate}: {e}")

    # 3. Environment variables (stringified JSON or base64)
    sa_json = os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON")
    sa_base64 = os.environ.get("GOOGLE_SERVICE_ACCOUNT_BASE64")

    raw_str = (sa_json or "").strip()
    if not raw_str and sa_base64:
        raw_str = sa_base64.strip()

    if raw_str:
        info = None
        # Try JSON parse first
        try:
            info = json.loads(raw_str)
        except Exception:
            # Try Base64 decode
            try:
                decoded = base64.b64decode(raw_str).decode("utf-8")
                info = json.loads(decoded)
            except Exception as e:
                logger.warning(f"[Google Calendar] Could not parse GOOGLE_SERVICE_ACCOUNT_JSON as JSON or base64: {e}")

        if info and isinstance(info, dict):
            # Repair escaped newlines in private_key if present (common in Vercel env vars: \\n -> \n)
            if "private_key" in info and isinstance(info["private_key"], str):
                if "\\n" in info["private_key"] and "\n" not in info["private_key"]:
                    info["private_key"] = info["private_key"].replace("\\n", "\n")

            try:
                creds = service_account.Credentials.from_service_account_info(info, scopes=scopes)
                logger.info("[Google Calendar] Successfully loaded credentials from GOOGLE_SERVICE_ACCOUNT_JSON")
                return creds
            except Exception as e:
                logger.warning(f"[Google Calendar] Failed from_service_account_info: {e}")

    logger.warning("[Google Calendar] No valid Google Service Account credentials found.")
    return None


def create_google_calendar_event(booking_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """
    Creates a Google Calendar Event for a session booking.
    - Target Calendar: paperhoof@gmail.com
    - No automatic Google Meet link (sent manually as requested).
    - Returns dict with status, eventId, and eventLink.
    """
    first_name = booking_data.get("firstName", "")
    last_name = booking_data.get("lastName", "")
    full_name = f"{first_name} {last_name}".strip() or "Client"
    company = booking_data.get("company") or "N/A"
    email = booking_data.get("email", "")
    phone = booking_data.get("phone") or "N/A"
    instagram = booking_data.get("instagram") or "N/A"
    service = booking_data.get("service") or "Brand Review"
    budget = booking_data.get("budget") or "N/A"
    hear_about = booking_data.get("hearAbout") or "N/A"
    referrer = booking_data.get("referrer") or "N/A"
    notes = booking_data.get("notes") or "N/A"
    date_str = booking_data.get("dateStr", "")  # YYYY-MM-DD
    time_slot = booking_data.get("timeSlot", "")  # e.g., "7:00 PM - 9:00 PM"

    summary = f"Brand Review Session - {full_name} ({company})"
    description = f"""Brand Review Session Booking Details:

Client Name: {full_name}
Email: {email}
Phone: {phone}
Company: {company}
Instagram: {instagram}

Service Requested: {service}
Budget: {budget}
How Heard: {hear_about}
Referred By: {referrer}

Additional Notes:
{notes}
"""

    logger.info(f"[Google Calendar] Booking received for {full_name} on {date_str} ({time_slot}) to calendar: {CALENDAR_ID}")

    try:
        from googleapiclient.discovery import build
    except ImportError:
        logger.error("[Google Calendar] google-api-python-client package not installed.")
        return {"status": "gcal_library_not_installed", "message": "google-api-python-client not installed"}

    try:
        creds = get_google_credentials()
        if not creds:
            logger.info("[Google Calendar] API credentials not provided in environment. Booking saved locally.")
            return {"status": "saved_without_gcal_creds", "message": "Service account credentials not configured"}

        service_client = build('calendar', 'v3', credentials=creds)

        # Parse start and end hours
        # Standard slots: 7:00 PM - 9:00 PM (19:00 - 21:00) or 9:00 PM - 11:00 PM (21:00 - 23:00)
        slot_lower = str(time_slot).lower()
        if "7" in slot_lower and "pm" in slot_lower:
            start_hour, end_hour = 19, 21
        elif "9" in slot_lower and "pm" in slot_lower:
            start_hour, end_hour = 21, 23
        else:
            # Fallback default evening slot
            start_hour, end_hour = 19, 21

        start_iso = f"{date_str}T{start_hour:02d}:00:00+05:30"
        end_iso = f"{date_str}T{end_hour:02d}:00:00+05:30"

        event_body = {
            'summary': summary,
            'description': description,
            'start': {
                'dateTime': start_iso,
                'timeZone': 'Asia/Kolkata',
            },
            'end': {
                'dateTime': end_iso,
                'timeZone': 'Asia/Kolkata',
            },
            'reminders': {
                'useDefault': True,
            },
        }

        event = service_client.events().insert(
            calendarId=CALENDAR_ID,
            body=event_body
        ).execute()

        event_id = event.get('id')
        event_link = event.get('htmlLink')
        logger.info(f"[Google Calendar] Event successfully created: {event_link}")
        return {
            "status": "synced",
            "eventId": event_id,
            "eventLink": event_link
        }

    except Exception as e:
        logger.error(f"[Google Calendar] Error creating event: {str(e)}", exc_info=True)
        return {"status": "error", "message": str(e)}
