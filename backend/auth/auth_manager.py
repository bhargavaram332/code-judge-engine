"""Demo role authentication and backend authorization enforcement."""

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any, Dict, List, Optional

from backend.models.schemas import ROLE_INSTRUCTOR, ROLE_STUDENT, VALID_ROLES
from backend.storage.json_store import JsonStorage


def _resolve_signing_secret() -> bytes:
    """Resolve HMAC signing secret from environment or generate an ephemeral key."""
    env_secret = (
        os.environ.get("CODEJUDGE_SESSION_SECRET")
        or os.environ.get("VERCEL_DEPLOYMENT_ID")
        or os.environ.get("VERCEL_PROJECT_ID")
        or ""
    ).strip()
    if env_secret:
        return hashlib.sha256(f"codejudge:{env_secret}".encode("utf-8")).digest()
    return secrets.token_bytes(32)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    pad = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + pad)


class AuthError(Exception):
    """Raised when authentication or authorization fails."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class AuthManager:
    """Manages demo role tokens (HMAC-signed + persisted) and enforces backend permissions."""

    TOKEN_TTL_SEC = 60 * 60 * 24 * 7  # 7 days

    def __init__(self, storage: JsonStorage, secret: Optional[bytes] = None) -> None:
        self.storage = storage
        self._secret = secret or _resolve_signing_secret()

    def _sign_token(self, user: Dict[str, Any]) -> str:
        payload = {
            "uid": user["id"],
            "role": user["role"],
            "exp": int(time.time()) + self.TOKEN_TTL_SEC,
            "jti": secrets.token_hex(8),
        }
        payload_b64 = _b64url_encode(
            json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
        )
        sig = hmac.new(self._secret, payload_b64.encode("ascii"), hashlib.sha256).digest()
        return f"cj1.{payload_b64}.{_b64url_encode(sig)}"

    def _verify_signed_token(self, token: str) -> Optional[str]:
        parts = token.split(".")
        if len(parts) != 3 or parts[0] != "cj1":
            return None
        _, payload_b64, sig_b64 = parts
        expected_sig = hmac.new(
            self._secret, payload_b64.encode("ascii"), hashlib.sha256
        ).digest()
        try:
            provided_sig = _b64url_decode(sig_b64)
        except Exception:
            return None
        if not hmac.compare_digest(expected_sig, provided_sig):
            return None
        try:
            payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        except Exception:
            return None
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        uid = payload.get("uid")
        return str(uid) if uid else None

    def list_roles(self) -> List[Dict[str, Any]]:
        """Return available demo accounts grouped cleanly."""
        return self.storage.list_users()

    def select_role(
        self, role: str, user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Issue a signed & persisted session token for the chosen demo role/user."""
        role_upper = str(role or "").strip().upper()
        if role_upper not in VALID_ROLES:
            raise AuthError(400, "Role must be 'INSTRUCTOR' or 'STUDENT'.")

        users = self.storage.list_users()
        selected = None
        if user_id:
            for u in users:
                if u.get("id") == user_id and u.get("role") == role_upper:
                    selected = u
                    break
            if selected is None:
                raise AuthError(404, f"User '{user_id}' with role '{role_upper}' not found.")
        else:
            for u in users:
                if u.get("role") == role_upper:
                    selected = u
                    break
            if selected is None:
                raise AuthError(404, f"No demo user available for role '{role_upper}'.")

        token = self._sign_token(selected)
        self.storage.save_session(token, selected["id"])
        return {"token": token, "user": selected}

    def authenticate(self, headers: Dict[str, str]) -> Dict[str, Any]:
        """Resolve Bearer token from request headers or raise 401 AuthError."""
        auth_header = ""
        for k, v in headers.items():
            if k.lower() == "authorization":
                auth_header = v
                break

        if not auth_header:
            raise AuthError(401, "Authentication required. Please select a demo role first.")

        parts = auth_header.split(None, 1)
        if len(parts) != 2 or parts[0].lower() != "bearer":
            raise AuthError(401, "Invalid Authorization header format. Expected 'Bearer <token>'.")

        token = parts[1].strip()
        if not token:
            raise AuthError(401, "Missing bearer token.")

        # Support both persisted sessions and stateless HMAC-signed tokens (for serverless cold starts)
        user_id = self.storage.get_session_user_id(token)
        if user_id is None and token.startswith("cj1."):
            revoked = self.storage.get_session_user_id(f"revoked:{token}")
            if not revoked:
                user_id = self._verify_signed_token(token)

        if not user_id:
            raise AuthError(401, "Invalid or expired session token.")

        user = self.storage.get_user(user_id)
        if not user:
            raise AuthError(401, "User associated with session no longer exists.")

        return user

    def require_instructor(self, user: Dict[str, Any]) -> None:
        """Raise 403 if the authenticated user is not an instructor."""
        if user.get("role") != ROLE_INSTRUCTOR:
            raise AuthError(403, "Forbidden: Instructor role is required for this action.")

    def require_submission_access(
        self, user: Dict[str, Any], submission: Dict[str, Any]
    ) -> None:
        """Ensure students can only read their own submissions while instructors can read all."""
        if user.get("role") == ROLE_INSTRUCTOR:
            return
        if user.get("role") == ROLE_STUDENT and submission.get("student_id") == user.get("id"):
            return
        raise AuthError(403, "Forbidden: You do not have permission to view this submission.")

    def logout(self, headers: Dict[str, str]) -> None:
        """Invalidate bearer token if present."""
        auth_header = ""
        for k, v in headers.items():
            if k.lower() == "authorization":
                auth_header = v
                break
        if auth_header.lower().startswith("bearer "):
            token = auth_header.split(None, 1)[1].strip()
            if token:
                self.storage.delete_session(token)
                if token.startswith("cj1."):
                    self.storage.save_session(f"revoked:{token}", "1")
