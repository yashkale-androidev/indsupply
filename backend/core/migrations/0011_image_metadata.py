from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0010_auth_session"),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
                ALTER TABLE public.product_images
                ADD COLUMN cloudinary_public_id varchar(255);

                ALTER TABLE public.categories
                ADD COLUMN cloudinary_public_id varchar(255);

                ALTER TABLE public.brands
                ADD COLUMN cloudinary_public_id varchar(255);

                CREATE UNIQUE INDEX product_images_one_primary_idx
                ON public.product_images (product_id)
                WHERE is_primary IS TRUE;

                CREATE UNIQUE INDEX product_images_cloudinary_id_idx
                ON public.product_images (cloudinary_public_id)
                WHERE cloudinary_public_id IS NOT NULL;

                ALTER TABLE public.product_images
                ADD CONSTRAINT product_images_sort_order_nonnegative
                CHECK (sort_order >= 0);
            """,
            reverse_sql="""
                ALTER TABLE public.product_images
                DROP CONSTRAINT product_images_sort_order_nonnegative;

                DROP INDEX public.product_images_one_primary_idx;

                DROP INDEX public.product_images_cloudinary_id_idx;

                ALTER TABLE public.product_images
                DROP COLUMN cloudinary_public_id;

                ALTER TABLE public.categories
                DROP COLUMN cloudinary_public_id;

                ALTER TABLE public.brands
                DROP COLUMN cloudinary_public_id;
            """,
            state_operations=[
                migrations.AddField(
                    model_name="productimages",
                    name="cloudinary_public_id",
                    field=models.CharField(
                        max_length=255,
                        blank=True,
                        null=True,
                        editable=False,
                    ),
                ),
                migrations.AddField(
                    model_name="categories",
                    name="cloudinary_public_id",
                    field=models.CharField(
                        max_length=255,
                        blank=True,
                        null=True,
                        editable=False,
                    ),
                ),
                migrations.AddField(
                    model_name="brands",
                    name="cloudinary_public_id",
                    field=models.CharField(
                        max_length=255,
                        blank=True,
                        null=True,
                        editable=False,
                    ),
                ),
            ],
        ),
    ]