from .base import *  # noqa: F401,F403

DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# Development and tests make many requests from one address; keep limits out of the way.
REST_FRAMEWORK = {
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_THROTTLE_RATES": {
        "anon": "100000/min",
        "user": "100000/min",
        "auth": "100000/min",
        "checkout": "100000/min",
        "contact": "100000/min",
        "lookup": "100000/min",
        "suggest": "100000/min",
        "review": "100000/min",
    },
}

# No worker is running locally, so background tasks (such as order emails) run inline.
CELERY_TASK_ALWAYS_EAGER = True
