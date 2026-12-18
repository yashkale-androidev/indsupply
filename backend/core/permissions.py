from rest_framework.permissions import BasePermission


class HasRole(BasePermission):
    allowed_roles = ()

    def has_permission(self, request, view):
        user = request.user

        if not user.is_authenticated or not user.is_active:
            return False

        return user.groups.filter(
            name__in=self.allowed_roles
        ).exists()


class IsPlatformAdmin(HasRole):
    allowed_roles = ("ADMIN",)


class IsCustomer(HasRole):
    allowed_roles = ("CUSTOMER",)


class IsSupplier(HasRole):
    allowed_roles = ("SUPPLIER",)


class IsDeliveryAgent(HasRole):
    allowed_roles = ("AGENT",)