"""Demo role authentication and backend authorization enforcement."""

import secrets
from typing import Any, Dict, List, Optional

from backend.models.schemas import ROLE_INSTRUCTOR, ROLE_STUDENT, VALID_ROLES
from backend.storage.json_store import JsonStorage


class AuthError(Exception):
    """Raised when authentication or authorization fails."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class AuthManager:
    """Manages demo role tokens and enforces backend role permissions."""

    def __init__(self, storage: JsonStorage) -> None:
        self.storage = storage

    def list_roles(self) -> List[Dict[str, Any]]:
        """Return available demo accounts grouped cleanly."""
        return self.storage.list_users()

    def select_role(
        self, role: str, user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Issue a persisted session token for the chosen demo role/user."""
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

        token = f"cj_{secrets.token_urlsafe(24)}"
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

        user_id = self.storage.get_session_user_id(token)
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
