from django.db import migrations
from django.conf import settings


def backfill_account_status(apps, schema_editor):

    UserProfile = apps.get_model("core", "UserProfile")
    User = apps.get_model(*settings.AUTH_USER_MODEL.split("."))

    db_alias = schema_editor.connection.alias

    users = User.objects.using(db_alias)
    profiles = UserProfile.objects.using(db_alias)

    # Ensure every existing user has a profile
    created_count = 0

    for user in users.all().iterator():
        profile, created = profiles.get_or_create(
            user_id=user.pk
        )

        if created:
            created_count += 1

    # Update existing active accounts
    active_count = profiles.filter(
        user__is_active=True
    ).update(account_status="active")

    # Update existing inactive accounts
    disabled_count = profiles.filter(
        user__is_active=False
    ).update(account_status="disabled")

    print(f"Missing profiles created: {created_count}")
    print(f"Active profiles updated: {active_count}")
    print(f"Disabled profiles updated: {disabled_count}")


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0005_add_account_status"),
    ]

    operations = [
        migrations.RunPython(
            backfill_account_status,
            reverse_code=migrations.RunPython.noop
        ),
    ]