import re
from rest_framework import serializers
from .models import INDIAN_MOBILE_RE, User


def normalize_indian_mobile(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 10:
        digits = "91" + digits
    if not digits.startswith("91") or len(digits) != 12:
        raise serializers.ValidationError("Enter a valid 10-digit Indian mobile number (+91).")
    formatted = f"+{digits}"
    if not INDIAN_MOBILE_RE.match(formatted):
        raise serializers.ValidationError("Indian mobile number must start with 6, 7, 8, or 9.")
    return formatted


class UserSerializer(serializers.ModelSerializer):
    mobile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "mobile", "full_name", "role", "region"]

    def get_mobile(self, obj):
        return obj.masked_mobile()


class EmailRegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=6, write_only=True)
    full_name = serializers.CharField(max_length=120, required=False, allow_blank=True)

    def validate_email(self, value):
        val = value.strip().lower()
        if User.objects.filter(email=val).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return val


class EmailLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class OTPRequestSerializer(serializers.Serializer):
    mobile = serializers.CharField()

    def validate_mobile(self, value):
        return normalize_indian_mobile(value)


class OTPVerifySerializer(serializers.Serializer):
    mobile = serializers.CharField()
    otp = serializers.RegexField(r"^\d{6}$", error_messages={"invalid": "Enter a 6-digit OTP."})
    full_name = serializers.CharField(max_length=120, required=False, allow_blank=True)

    def validate_mobile(self, value):
        return normalize_indian_mobile(value)
