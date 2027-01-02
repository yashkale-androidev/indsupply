# This is an auto-generated Django model module.
# You'll have to do the following manually to clean this up:
#   * Rearrange models' order
#   * Make sure each model has one field with primary_key=True
#   * Make sure each ForeignKey and OneToOneField has `on_delete` set to the desired behavior
#   * Remove `managed = False` lines if you wish to allow Django to create, modify, and delete the table
# Feel free to rename the models, but don't rename db_table values or field names.
from django.db import models
from django.conf import settings


class Businesses(models.Model):
    id = models.BigAutoField(primary_key=True)
    legal_name = models.CharField(max_length=255)
    display_name = models.CharField(max_length=255, blank=True, null=True)
    business_type = models.CharField(max_length=50, blank=True, null=True)
    gst_number = models.CharField(max_length=20, blank=True, null=True)
    pan_number = models.CharField(max_length=10, blank=True, null=True)
    email = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    verification_status = models.CharField(max_length=30, blank=True, null=True)
    is_active = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'businesses'


class BusinessMembers(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_CASCADE)
    role = models.CharField(max_length=30, blank=True, null=True)
    is_active = models.BooleanField(blank=True, null=True)
    joined_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'business_members'
        unique_together = (('business', 'user'),)


class BusinessAddresses(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_CASCADE)
    address_type = models.CharField(max_length=30, blank=True, null=True)
    contact_name = models.CharField(max_length=150, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    address_line1 = models.TextField()
    address_line2 = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    postal_code = models.CharField(max_length=15, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    gst_number = models.CharField(max_length=20, blank=True, null=True)
    is_default = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'business_addresses'


class BusinessDocuments(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_CASCADE)
    document_type = models.CharField(max_length=50)
    file_url = models.TextField()
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, db_column='uploaded_by', blank=True, null=True)
    verification_status = models.CharField(max_length=30, blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'business_documents'


class Categories(models.Model):
    id = models.BigAutoField(primary_key=True)
    parent = models.ForeignKey('self', models.DB_SET_NULL, blank=True, null=True)
    name = models.CharField(max_length=150)
    slug = models.CharField(unique=True, max_length=180)
    description = models.TextField(blank=True, null=True)
    image_url = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    cloudinary_public_id = models.CharField(
    max_length=255,
    blank=True,
    null=True,
    editable=False,
)

    class Meta:
        managed = False
        db_table = 'categories'


class Brands(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(unique=True, max_length=150)
    slug = models.CharField(unique=True, max_length=180, blank=True, null=True)
    logo_url = models.TextField(blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    cloudinary_public_id = models.CharField(
    max_length=255,
    blank=True,
    null=True,
    editable=False,
)

    class Meta:
        managed = False
        db_table = 'brands'


class Suppliers(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_SET_NULL, blank=True, null=True)
    name = models.CharField(max_length=255)
    contact_person = models.CharField(max_length=150, blank=True, null=True)
    email = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    gst_number = models.CharField(max_length=20, blank=True, null=True)
    is_active = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'suppliers'


class Products(models.Model):
    id = models.BigAutoField(primary_key=True)
    category = models.ForeignKey(Categories, models.DB_SET_NULL, blank=True, null=True)
    brand = models.ForeignKey(Brands, models.DB_SET_NULL, blank=True, null=True)
    supplier = models.ForeignKey(Suppliers, models.DB_SET_NULL, blank=True, null=True)

    name = models.CharField(max_length=255)
    slug = models.CharField(unique=True, max_length=280)
    sku = models.CharField(unique=True, max_length=100)
    description = models.TextField(blank=True, null=True)

    specifications = models.JSONField(blank=True, default=dict)
    unit = models.CharField(max_length=50, default='piece')

    hsn_code = models.CharField(max_length=20, blank=True, null=True)
    gst_percentage = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    base_price = models.DecimalField(max_digits=14, decimal_places=2)

    minimum_order_quantity = models.IntegerField(default=1)
    is_quote_required = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True, null=True)
    updated_at = models.DateTimeField(auto_now=True, null=True)

    class Meta:
        managed = False
        db_table = 'products'

class ProductImages(models.Model):
    id = models.BigAutoField(primary_key=True)
    product = models.ForeignKey(Products, models.DB_CASCADE)
    image_url = models.TextField()
    alt_text = models.CharField(max_length=255, blank=True, null=True)
    is_primary = models.BooleanField(blank=True, null=True)
    sort_order = models.IntegerField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    cloudinary_public_id = models.CharField(
    max_length=255,
    blank=True,
    null=True,
    editable=False,
)

    class Meta:
        managed = False
        db_table = 'product_images'


class ProductPriceTiers(models.Model):
    id = models.BigAutoField(primary_key=True)
    product = models.ForeignKey(Products, models.DB_CASCADE)
    min_quantity = models.IntegerField()
    max_quantity = models.IntegerField(blank=True, null=True)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'product_price_tiers'


class BusinessProductPrices(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_CASCADE)
    product = models.ForeignKey(Products, models.DB_CASCADE)
    special_price = models.DecimalField(max_digits=14, decimal_places=2)
    min_quantity = models.IntegerField(blank=True, null=True)
    valid_from = models.DateTimeField(blank=True, null=True)
    valid_until = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'business_product_prices'


class Warehouses(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    code = models.CharField(unique=True, max_length=50)
    address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    postal_code = models.CharField(max_length=15, blank=True, null=True)
    is_active = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'warehouses'


class Inventory(models.Model):
    id = models.BigAutoField(primary_key=True)
    product = models.ForeignKey(Products, models.DB_CASCADE)
    warehouse = models.ForeignKey(Warehouses, models.DB_CASCADE)
    quantity = models.IntegerField(blank=True, null=True)
    reserved_quantity = models.IntegerField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'inventory'
        unique_together = (('product', 'warehouse'),)


class StockMovements(models.Model):
    id = models.BigAutoField(primary_key=True)
    product = models.ForeignKey(Products, models.DO_NOTHING)
    warehouse = models.ForeignKey(Warehouses, models.DO_NOTHING)
    movement_type = models.CharField(max_length=30)
    quantity = models.IntegerField()
    reference_type = models.CharField(max_length=50, blank=True, null=True)
    reference_id = models.BigIntegerField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, db_column='created_by', blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'stock_movements'


class Carts(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_CASCADE, blank=True, null=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_CASCADE, blank=True, null=True)
    status = models.CharField(max_length=30, blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'carts'


class CartItems(models.Model):
    id = models.BigAutoField(primary_key=True)
    cart = models.ForeignKey(Carts, models.DB_CASCADE)
    product = models.ForeignKey(Products, models.DO_NOTHING)
    quantity = models.IntegerField()
    added_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'cart_items'
        unique_together = (('cart', 'product'),)


class Wishlists(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_CASCADE, blank=True, null=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_CASCADE, blank=True, null=True)
    product = models.ForeignKey(Products, models.DB_CASCADE)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'wishlists'


class Rfqs(models.Model):
    id = models.BigAutoField(primary_key=True)
    rfq_number = models.CharField(unique=True, max_length=50)
    business = models.ForeignKey(Businesses, models.DB_SET_NULL, blank=True, null=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, blank=True, null=True)
    status = models.CharField(max_length=30, blank=True, null=True)
    delivery_address = models.ForeignKey(BusinessAddresses, models.DB_SET_NULL, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'rfqs'


class RfqItems(models.Model):
    id = models.BigAutoField(primary_key=True)
    rfq = models.ForeignKey(Rfqs, models.DB_CASCADE)
    product = models.ForeignKey(Products, models.DB_SET_NULL, blank=True, null=True)
    product_description = models.TextField(blank=True, null=True)
    quantity = models.IntegerField()
    target_price = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'rfq_items'


class Quotations(models.Model):
    id = models.BigAutoField(primary_key=True)
    rfq = models.ForeignKey(Rfqs, models.DB_SET_NULL, blank=True, null=True)
    quotation_number = models.CharField(unique=True, max_length=50)
    business = models.ForeignKey(Businesses, models.DB_SET_NULL, blank=True, null=True)
    status = models.CharField(max_length=30, blank=True, null=True)
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)
    valid_until = models.DateTimeField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, db_column='created_by', blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'quotations'


class QuotationItems(models.Model):
    id = models.BigAutoField(primary_key=True)
    quotation = models.ForeignKey(Quotations, models.DB_CASCADE)
    product = models.ForeignKey(Products, models.DB_SET_NULL, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    quantity = models.IntegerField()
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    tax_percentage = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        managed = False
        db_table = 'quotation_items'


class Orders(models.Model):
    id = models.BigAutoField(primary_key=True)
    order_number = models.CharField(unique=True, max_length=50)
    business = models.ForeignKey(Businesses, models.DB_SET_NULL, blank=True, null=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, blank=True, null=True)
    quotation = models.ForeignKey(Quotations, models.DB_SET_NULL, blank=True, null=True)
    billing_address = models.ForeignKey(BusinessAddresses, models.DB_SET_NULL, blank=True, null=True)
    shipping_address = models.ForeignKey(BusinessAddresses, models.DB_SET_NULL, related_name='orders_shipping_address_set', blank=True, null=True)
    status = models.CharField(max_length=30, blank=True, null=True)
    subtotal = models.DecimalField(max_digits=14, decimal_places=2)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)
    shipping_amount = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)
    discount_amount = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2)
    payment_status = models.CharField(max_length=30, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'orders'


class OrderItems(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Orders, models.DB_CASCADE)
    product = models.ForeignKey(Products, models.DB_SET_NULL, blank=True, null=True)
    product_name = models.CharField(max_length=255)
    sku = models.CharField(max_length=100, blank=True, null=True)
    quantity = models.IntegerField()
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    tax_percentage = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        managed = False
        db_table = 'order_items'


class OrderStatusHistory(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Orders, models.DB_CASCADE)
    old_status = models.CharField(max_length=30, blank=True, null=True)
    new_status = models.CharField(max_length=30)
    note = models.TextField(blank=True, null=True)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, db_column='changed_by', blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'order_status_history'


class Payments(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Orders, models.DB_CASCADE)
    payment_reference = models.CharField(unique=True, max_length=150, blank=True, null=True)
    payment_method = models.CharField(max_length=50, blank=True, null=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    status = models.CharField(max_length=30, blank=True, null=True)
    gateway_name = models.CharField(max_length=100, blank=True, null=True)
    gateway_transaction_id = models.CharField(max_length=150, blank=True, null=True)
    paid_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'payments'


class Invoices(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Orders, models.DO_NOTHING)
    invoice_number = models.CharField(unique=True, max_length=100)
    invoice_date = models.DateField(blank=True, null=True)
    billing_snapshot = models.JSONField()
    shipping_snapshot = models.JSONField()
    subtotal = models.DecimalField(max_digits=14, decimal_places=2)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2, blank=True, null=True)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2)
    pdf_url = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'invoices'


class Shipments(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Orders, models.DB_CASCADE)
    courier_name = models.CharField(max_length=150, blank=True, null=True)
    tracking_number = models.CharField(max_length=150, blank=True, null=True)
    status = models.CharField(max_length=30, blank=True, null=True)
    shipped_at = models.DateTimeField(blank=True, null=True)
    delivered_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'shipments'


class ShipmentTracking(models.Model):
    id = models.BigAutoField(primary_key=True)
    shipment = models.ForeignKey(Shipments, models.DB_CASCADE)
    status = models.CharField(max_length=100)
    location = models.CharField(max_length=255, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    event_time = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'shipment_tracking'


class Returns(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Orders, models.DO_NOTHING)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, blank=True, null=True)
    reason = models.TextField()
    status = models.CharField(max_length=30, blank=True, null=True)
    requested_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'returns'


class ReturnItems(models.Model):
    id = models.BigAutoField(primary_key=True)
    return_field = models.ForeignKey(Returns, models.DB_CASCADE, db_column='return_id')  # Field renamed because it was a Python reserved word.
    order_item = models.ForeignKey(OrderItems, models.DO_NOTHING)
    quantity = models.IntegerField()
    reason = models.TextField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'return_items'


class Refunds(models.Model):
    id = models.BigAutoField(primary_key=True)
    payment = models.ForeignKey(Payments, models.DO_NOTHING)
    return_field = models.ForeignKey(Returns, models.DB_SET_NULL, db_column='return_id', blank=True, null=True)  # Field renamed because it was a Python reserved word.
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    status = models.CharField(max_length=30, blank=True, null=True)
    refund_reference = models.CharField(max_length=150, blank=True, null=True)
    processed_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'refunds'


class ProductReviews(models.Model):
    id = models.BigAutoField(primary_key=True)
    product = models.ForeignKey(Products, models.DB_CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, blank=True, null=True)
    business = models.ForeignKey(Businesses, models.DB_SET_NULL, blank=True, null=True)
    rating = models.IntegerField()
    review = models.TextField(blank=True, null=True)
    is_approved = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'product_reviews'


class Notifications(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_CASCADE)
    title = models.CharField(max_length=255)
    message = models.TextField()
    notification_type = models.CharField(max_length=50, blank=True, null=True)
    reference_type = models.CharField(max_length=50, blank=True, null=True)
    reference_id = models.BigIntegerField(blank=True, null=True)
    is_read = models.BooleanField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'notifications'


class SupportTickets(models.Model):
    id = models.BigAutoField(primary_key=True)
    business = models.ForeignKey(Businesses, models.DB_SET_NULL, blank=True, null=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, blank=True, null=True)
    subject = models.CharField(max_length=255)
    description = models.TextField()
    status = models.CharField(max_length=30, blank=True, null=True)
    priority = models.CharField(max_length=20, blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'support_tickets'


class SupportTicketMessages(models.Model):
    id = models.BigAutoField(primary_key=True)
    ticket = models.ForeignKey(SupportTickets, models.DB_CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.DB_SET_NULL, blank=True, null=True)
    message = models.TextField()
    attachment_url = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'support_ticket_messages'
