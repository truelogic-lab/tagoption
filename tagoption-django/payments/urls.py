from django.urls import path

from . import views, admin_views

urlpatterns = [
    path("admin/payment-settings", admin_views.payment_settings),
    path("payments/provider", views.provider_info),
    path("payments/deposit", views.start_deposit),
    path("payments/status/<str:order_tracking_id>", views.status),
    path("payments/ipn", views.ipn),
    path("payments/callback", views.callback),
    path("payments/daraja/callback", views.daraja_callback),
]
