from rest_framework import serializers
from .models import DocumentVerification


class DocumentUploadSerializer(serializers.Serializer):
    original_image = serializers.ImageField()
    document_type = serializers.ChoiceField(
        choices=["NATIONAL_ID", "PASSPORT", "LICENSE", "AADHAAR_SPECIMEN", "PAN_SPECIMEN", "OTHER"],
        default="NATIONAL_ID",
        required=False,
    )
    ela_quality = serializers.IntegerField(min_value=50, max_value=98, default=90, required=False)
    mrz_text = serializers.CharField(max_length=500, required=False, allow_blank=True)


class VerificationResultSerializer(serializers.ModelSerializer):
    aligned_image_url = serializers.SerializerMethodField()
    ela_heatmap_url = serializers.SerializerMethodField()

    class Meta:
        model = DocumentVerification
        fields = [
            "id", "document_type", "status", "verdict", "forgery_score",
            "model_version", "processing_time_ms", "aligned_image_url",
            "ela_heatmap_url", "verdict_reasons", "quality_metrics",
            "ocr_data", "review_decision", "review_notes", "error_message", "created_at",
        ]

    def _url(self, field):
        if not field:
            return None
        req = self.context.get("request")
        u = field.url
        return req.build_absolute_uri(u) if req and u.startswith("/") else u

    def get_aligned_image_url(self, obj):
        return self._url(obj.original_image)

    def get_ela_heatmap_url(self, obj):
        return self._url(obj.ela_heatmap_image)


class ReviewSerializer(serializers.Serializer):
    review_decision = serializers.ChoiceField(choices=["CONFIRMED_GENUINE", "CONFIRMED_FAKE"])
    review_notes = serializers.CharField(max_length=500, required=False, allow_blank=True)


class MRZCheckSerializer(serializers.Serializer):
    mrz_text = serializers.CharField(max_length=500)
