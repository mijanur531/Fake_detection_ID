from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from verification.views import ComplianceRulesView, HealthView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", HealthView.as_view(), name="health"),
    path("api/v1/compliance/rules/", ComplianceRulesView.as_view(), name="compliance-rules"),
    path("api/v1/auth/", include("accounts.urls")),
    path("api/v1/verify/", include("verification.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
