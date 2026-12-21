"""Custom User supporting Gmail/email OR Indian +91 mobile number + OTP codes."""
import re
import uuid
from datetime import timedelta
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

INDIAN_MOBILE_RE = re.compile(r"^\+91[6-9]\d{9}$")


class UserManager(BaseUserManager):
    def create_user(self, email=None, mobile=None, password=None, **extra_fields):
        if not email and not mobile:
            raise ValueError("Either email or Indian mobile (+91XXXXXXXXXX) is required.")
        if email:
            email = self.normalize_email(email).lower()
        if mobile and not INDIAN_MOBILE_RE.match(mobile):
            raise ValueError("Mobile must match Indian format +91[6-9]XXXXXXXXX.")
        user = self.model(email=email, mobile=mobile, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", User.Role.ADMIN)
        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        AUDITOR = "AUDITOR", "Auditor"
        USER = "USER", "User"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, null=True, blank=True)
    mobile = models.CharField(max_length=16, unique=True, null=True, blank=True)
    full_name = models.CharField(max_length=120, blank=True, default="")
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.AUDITOR)
    region = models.CharField(max_length=8, default="IN")
    dpdp_consented_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    def masked_mobile(self):
        if not self.mobile:
            return None
        return f"+91-XXXXXX{self.mobile[-4:]}"

    def __str__(self):
        return self.email or self.masked_mobile() or str(self.id)


class MobileOTP(models.Model):
    mobile = models.CharField(max_length=16, db_index=True)
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def default_expiry(cls):
        return timezone.now() + timedelta(minutes=5)

    def is_valid(self):
        return not self.used and timezone.now() <= self.expires_at
