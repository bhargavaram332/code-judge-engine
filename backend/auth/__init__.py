"""Role-based authentication and authorization helpers."""

from backend.auth.auth_manager import AuthManager, AuthError

__all__ = ["AuthManager", "AuthError"]
