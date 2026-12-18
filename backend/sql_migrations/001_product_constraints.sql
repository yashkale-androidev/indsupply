-- Migration: 001_product_constraints
-- Date: 2026-12-18
-- Purpose: Strengthen product data integrity

BEGIN;

-- Backfill missing default values
UPDATE public.products
SET
    specifications = COALESCE(specifications, '{}'::jsonb),
    unit = COALESCE(unit, 'piece'),
    minimum_order_quantity = COALESCE(minimum_order_quantity, 1),
    is_quote_required = COALESCE(is_quote_required, FALSE),
    is_active = COALESCE(is_active, TRUE),
    updated_at = CURRENT_TIMESTAMP
WHERE specifications IS NULL
   OR unit IS NULL
   OR minimum_order_quantity IS NULL
   OR is_quote_required IS NULL
   OR is_active IS NULL;

-- Enforce NOT NULL constraints
ALTER TABLE public.products
    ALTER COLUMN specifications SET NOT NULL,
    ALTER COLUMN unit SET NOT NULL,
    ALTER COLUMN minimum_order_quantity SET NOT NULL,
    ALTER COLUMN is_active SET NOT NULL,
    ALTER COLUMN is_quote_required SET NOT NULL;

-- Enforce business rules
ALTER TABLE public.products
    ADD CONSTRAINT products_gst_percentage_check
        CHECK (gst_percentage BETWEEN 0 AND 100),

    ADD CONSTRAINT products_specifications_object_check
        CHECK (jsonb_typeof(specifications) = 'object'),

    ADD CONSTRAINT products_unit_not_empty_check
        CHECK (btrim(unit) <> '');

COMMIT;