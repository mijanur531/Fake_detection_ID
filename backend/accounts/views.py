import hashlib
import logging
import secrets
from django.conf import settings
from django.contrib.auth import authenticate
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import MobileOTP, User
from .serializers import (
    EmailLoginSerializer,
    EmailRegisterSerializer,
    OTPRequestSerializer,
    OTPVerifySerializer,
    UserSerializer,
)

logger = logging.getLogger("accounts.auth")


def issue_jwt_payload(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    refresh["region"] = user.region
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user).data,
    }


def _hash_otp(mobile: str, code: str) -> str:
    return hashlib.sha256(f"{settings.SECRET_KEY}:{mobile}:{code}".encode("utf-8")).hexdigest()


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        ser = EmailRegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = User.objects.create_user(
            email=ser.validated_data["email"],
            password=ser.validated_data["password"],
            full_name=ser.validated_data.get("full_name", "").strip(),
            dpdp_consented_at=timezone.now(),
        )
        logger.info("Registered new email user %s", user.id)
        return Response(issue_jwt_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        ser = EmailLoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        email = ser.validated_data["email"].strip().lower()
        user = authenticate(request, email=email, password=ser.validated_data["password"])
        if not user:
            return Response({"detail": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)
        if not user.is_active:
            return Response({"detail": "Account disabled."}, status=status.HTTP_403_FORBIDDEN)
        return Response(issue_jwt_payload(user), status=status.HTTP_200_OK)


class OTPRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        ser = OTPRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        mobile = ser.validated_data["mobile"]
        code = f"{secrets.randbelow(900000) + 100000}"
        MobileOTP.objects.create(
            mobile=mobile,
            code_hash=_hash_otp(mobile, code),
            expires_at=MobileOTP.default_expiry(),
        )
        payload = {"message": "OTP generated for Indian mobile verification (valid 5 minutes)."}
        if settings.EXPOSE_SANDBOX_OTP:
            payload["dev_otp"] = code
        else:
            # Plug your SMS gateway (e.g., MSG91 / AWS SNS / Twilio) here in production
            logger.info("OTP queued for %s", mobile)
        return Response(payload, status=status.HTTP_200_OK)


class OTPVerifyView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        ser = OTPVerifySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        mobile = ser.validated_data["mobile"]
        code = ser.validated_data["otp"]
        record = MobileOTP.objects.filter(mobile=mobile, used=False).order_by("-created_at").first()
        if not record or not record.is_valid():
            return Response({"detail": "OTP expired or not found. Please request a new code."}, status=status.HTTP_400_BAD_REQUEST)
        if not secrets.compare_digest(record.code_hash, _hash_otp(mobile, code)):
            return Response({"detail": "Incorrect OTP code."}, status=status.HTTP_400_BAD_REQUEST)

        record.used = True
        record.save(update_fields=["used"])
        user, _ = User.objects.get_or_create(
            mobile=mobile,
            defaults={
                "full_name": ser.validated_data.get("full_name", "").strip() or f"User {mobile[-4:]}",
                "dpdp_consented_at": timezone.now(),
            },
        )
        return Response(issue_jwt_payload(user), status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                RefreshToken(refresh_token).blacklist()
            except Exception:
                pass
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)
