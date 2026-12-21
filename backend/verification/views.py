from django.core.files.base import ContentFile
from django.db import connection
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from .forensics import analyze_document_bytes
from .ml_engine import get_model_status
from .models import DocumentVerification, VerificationAuditLog
from .rules_data import COMPLIANCE_RULES_PAYLOAD
from .serializers import DocumentUploadSerializer, ReviewSerializer, VerificationResultSerializer


class ModelInfoView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(get_model_status())


class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            with connection.cursor() as cur:
                cur.execute("SELECT 1")
            return Response({"status": "ok", "database": "sqlite3"})
        except Exception:
            return Response({"status": "error"}, status=status.HTTP_503_SERVICE_UNAVAILABLE)


class ComplianceRulesView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(COMPLIANCE_RULES_PAYLOAD)


class UploadVerifyView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "uploads"

    def post(self, request):
        ser = DocumentUploadSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        uploaded = ser.validated_data["original_image"]
        doc_type = ser.validated_data.get("document_type", "NATIONAL_ID")

        raw = uploaded.read()
        try:
            analysis, clean_bytes, heat_bytes = analyze_document_bytes(raw)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        rec = DocumentVerification.objects.create(
            user=request.user,
            document_type=doc_type,
            status=DocumentVerification.Status.COMPLETED,
            verdict=analysis["verdict"],
            forgery_score=analysis["forgery_score"],
            model_version=analysis["model_version"],
            verdict_reasons=analysis["verdict_reasons"],
            quality_metrics=analysis["quality_metrics"],
            ocr_data=analysis["ocr_data"],
            processing_time_ms=analysis["processing_time_ms"],
        )
        rec.original_image.save(f"clean_{rec.id}.jpg", ContentFile(clean_bytes), save=False)
        rec.ela_heatmap_image.save(f"ela_{rec.id}.jpg", ContentFile(heat_bytes), save=False)
        rec.save(update_fields=["original_image", "ela_heatmap_image", "updated_at"])

        VerificationAuditLog.objects.create(verification_id=rec.id, actor=request.user, action="UPLOAD")
        return Response(
            VerificationResultSerializer(rec, context={"request": request}).data,
            status=status.HTTP_202_ACCEPTED,
        )


class VerificationStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def _get(self, request, pk):
        if getattr(request.user, "role", "") in ("ADMIN", "AUDITOR"):
            return get_object_or_404(DocumentVerification, id=pk)
        return get_object_or_404(DocumentVerification, id=pk, user=request.user)

    def get(self, request, pk):
        return Response(VerificationResultSerializer(self._get(request, pk), context={"request": request}).data)

    def delete(self, request, pk):
        rec = self._get(request, pk)
        rec_id = rec.id
        for field in (rec.original_image, rec.ela_heatmap_image):
            if field:
                field.delete(save=False)
        rec.delete()
        VerificationAuditLog.objects.create(verification_id=rec_id, actor=request.user, action="DELETE")
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReviewVerificationView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if getattr(request.user, "role", "") not in ("ADMIN", "AUDITOR"):
            return Response({"detail": "Auditor or Admin role required."}, status=status.HTTP_403_FORBIDDEN)
        rec = get_object_or_404(DocumentVerification, id=pk)
        ser = ReviewSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        rec.reviewer = request.user
        rec.review_decision = ser.validated_data["review_decision"]
        rec.review_notes = ser.validated_data.get("review_notes", "")
        rec.reviewed_at = timezone.now()
        rec.save(update_fields=["reviewer", "review_decision", "review_notes", "reviewed_at", "updated_at"])
        VerificationAuditLog.objects.create(
            verification_id=rec.id, actor=request.user, action="REVIEW",
            metadata={"review_decision": rec.review_decision},
        )
        return Response(VerificationResultSerializer(rec, context={"request": request}).data)


class VerificationHistoryView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = VerificationResultSerializer

    def get_queryset(self):
        qs = DocumentVerification.objects.all()
        if getattr(self.request.user, "role", "") not in ("ADMIN", "AUDITOR"):
            qs = qs.filter(user=self.request.user)
        verdict = self.request.query_params.get("verdict")
        if verdict:
            qs = qs.filter(verdict=verdict)
        return qs
