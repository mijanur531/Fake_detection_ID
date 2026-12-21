from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from verification.views import ComplianceRulesView, HealthView
from .frontend_views import serve_frontend

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", HealthView.as_view(), name="health"),
    path("api/v1/compliance/rules/", ComplianceRulesView.as_view(), name="compliance-rules"),
    path("api/v1/auth/", include("accounts.urls")),
    path("api/v1/verify/", include("verification.urls")),
    *static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT),
    re_path(r"^(?P<asset_path>.*)$", serve_frontend, name="frontend"),
]
