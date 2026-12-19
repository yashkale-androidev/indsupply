from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0001_initial'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
                CREATE UNIQUE INDEX auth_user_email_normalized_unique
                ON public.auth_user (LOWER(TRIM(email)))
                WHERE TRIM(email) <> '';
            """,
            reverse_sql="""
                DROP INDEX public.auth_user_email_normalized_unique;
            """,
        ),
    ]