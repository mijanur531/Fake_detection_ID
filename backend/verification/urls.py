from django.urls import path
from .views import (
    MRZCheckView,
    ModelInfoView,
    ReviewVerificationView,
    UploadVerifyView,
    VerificationHistoryView,
    VerificationStatusView,
)

urlpatterns = [
    path("model-info/", ModelInfoView.as_view(), name="verify-model-info"),
    path("mrz/", MRZCheckView.as_view(), name="verify-mrz"),
    path("upload/", UploadVerifyView.as_view(), name="verify-upload"),
    path("history/", VerificationHistoryView.as_view(), name="verify-history"),
    path("status/<uuid:pk>/", VerificationStatusView.as_view(), name="verify-status"),
    path("status/<uuid:pk>/review/", ReviewVerificationView.as_view(), name="verify-review"),
]
