import uuid
from django.conf import settings
from django.db import models


class DocumentVerification(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        PROCESSING = "PROCESSING", "Processing"
        COMPLETED = "COMPLETED", "Completed"
        FAILED = "FAILED", "Failed"

    class Verdict(models.TextChoices):
        GENUINE = "GENUINE", "Genuine"
        MANUAL_REVIEW = "MANUAL_REVIEW", "Manual Review"
        FORGED = "FORGED", "Forged"
        RESCAN_NEEDED = "RESCAN_NEEDED", "Rescan Needed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="verifications",
    )
    document_type = models.CharField(max_length=24, default="NATIONAL_ID")
    original_image = models.ImageField(upload_to="uploads/%Y/%m/%d/", null=True, blank=True)
    ela_heatmap_image = models.ImageField(upload_to="heatmaps/%Y/%m/%d/", null=True, blank=True)

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    verdict = models.CharField(max_length=24, choices=Verdict.choices, null=True, blank=True, db_index=True)
    forgery_score = models.FloatField(null=True, blank=True)
    model_version = models.CharField(max_length=64, default="sqlite_pillow_ela_v1")
    verdict_reasons = models.JSONField(default=list, blank=True)
    quality_metrics = models.JSONField(default=dict, blank=True)
    ocr_data = models.JSONField(default=dict, blank=True)
    processing_time_ms = models.IntegerField(null=True, blank=True)
    error_message = models.TextField(null=True, blank=True)

    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="reviewed_verifications",
    )
    review_decision = models.CharField(max_length=24, null=True, blank=True)
    review_notes = models.TextField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]


class VerificationAuditLog(models.Model):
    verification_id = models.UUIDField(db_index=True)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=32)  # UPLOAD, REVIEW, DELETE
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
