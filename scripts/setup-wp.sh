#!/bin/bash
# =============================================================================
# Fresh WordPress + WooCommerce + NotificationX Setup Script
# Runs in GitHub Actions CI — sets up a fully working WordPress environment
# =============================================================================

set -e

WP_DIR="${WP_DIR:-/tmp/wordpress}"
WP_PORT="${WP_PORT:-8080}"
DB_NAME="${DB_NAME:-wordpress_test}"
DB_USER="${DB_USER:-root}"
DB_PASS="${DB_PASS:-root}"
DB_HOST="${DB_HOST:-127.0.0.1}"
ADMIN_USER="${ADMIN_USER:-admin}"
ADMIN_PASS="${ADMIN_PASS:-admin}"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@test.local}"
SITE_URL="http://localhost:${WP_PORT}"
NX_PLUGIN_PATH="${NX_PLUGIN_PATH:-}"

echo "=== Setting up WordPress at ${SITE_URL} ==="

# ─── 1. Download & Configure WordPress ───────────────────────
echo "--- Downloading WordPress ---"
wp core download --path="$WP_DIR" --skip-content=false

echo "--- Creating wp-config.php ---"
wp config create \
  --path="$WP_DIR" \
  --dbname="$DB_NAME" \
  --dbuser="$DB_USER" \
  --dbpass="$DB_PASS" \
  --dbhost="$DB_HOST" \
  --extra-php <<'PHP'
define('WP_DEBUG', true);
define('WP_DEBUG_LOG', true);
define('WP_DEBUG_DISPLAY', false);
define('DISABLE_WP_CRON', true);
define('WP_AUTO_UPDATE_CORE', false);
PHP

echo "--- Creating database ---"
wp db create --path="$WP_DIR" 2>/dev/null || echo "Database may already exist"

echo "--- Installing WordPress ---"
wp core install \
  --path="$WP_DIR" \
  --url="$SITE_URL" \
  --title="NX E2E Test Site" \
  --admin_user="$ADMIN_USER" \
  --admin_password="$ADMIN_PASS" \
  --admin_email="$ADMIN_EMAIL" \
  --skip-email

# Set permalink structure for pretty URLs
wp rewrite structure '/%postname%/' --path="$WP_DIR"
wp rewrite flush --path="$WP_DIR"

# ─── 2. Install & Activate WooCommerce ───────────────────────
echo "--- Installing WooCommerce ---"
wp plugin install woocommerce --activate --path="$WP_DIR"

# ─── 3. Install & Activate NotificationX ─────────────────────
echo "--- Installing NotificationX ---"
if [ -n "$NX_PLUGIN_PATH" ] && [ -d "$NX_PLUGIN_PATH" ]; then
  echo "Using built plugin from: $NX_PLUGIN_PATH"
  cp -r "$NX_PLUGIN_PATH" "$WP_DIR/wp-content/plugins/notificationx"
  wp plugin activate notificationx --path="$WP_DIR"
else
  echo "Installing from WordPress.org (fallback)"
  wp plugin install notificationx --activate --path="$WP_DIR"
fi

# Verify plugins are active
echo "--- Active plugins ---"
wp plugin list --status=active --path="$WP_DIR"

# ─── 4. Set up WooCommerce ───────────────────────────────────
echo "--- Configuring WooCommerce ---"

# Create required WooCommerce pages
wp wc --user=1 tool run install_pages --path="$WP_DIR" 2>/dev/null || {
  echo "Creating WooCommerce pages manually..."
  SHOP_ID=$(wp post create --post_type=page --post_title="Shop" --post_status=publish --post_content="[woocommerce_shop]" --porcelain --path="$WP_DIR")
  CART_ID=$(wp post create --post_type=page --post_title="Cart" --post_status=publish --post_content="[woocommerce_cart]" --porcelain --path="$WP_DIR")
  CHECKOUT_ID=$(wp post create --post_type=page --post_title="Checkout" --post_status=publish --post_content="[woocommerce_checkout]" --porcelain --path="$WP_DIR")
  ACCOUNT_ID=$(wp post create --post_type=page --post_title="My Account" --post_status=publish --post_content="[woocommerce_my_account]" --porcelain --path="$WP_DIR")

  wp option update woocommerce_shop_page_id "$SHOP_ID" --path="$WP_DIR"
  wp option update woocommerce_cart_page_id "$CART_ID" --path="$WP_DIR"
  wp option update woocommerce_checkout_page_id "$CHECKOUT_ID" --path="$WP_DIR"
  wp option update woocommerce_myaccount_page_id "$ACCOUNT_ID" --path="$WP_DIR"
}

# Basic WooCommerce settings
wp option update woocommerce_currency "USD" --path="$WP_DIR"
wp option update woocommerce_store_address "123 Test St" --path="$WP_DIR"
wp option update woocommerce_store_city "Test City" --path="$WP_DIR"
wp option update woocommerce_default_country "US:CA" --path="$WP_DIR"
wp option update woocommerce_store_postcode "90210" --path="$WP_DIR"
wp option update woocommerce_calc_taxes "no" --path="$WP_DIR"
wp option update woocommerce_onboarding_profile '{"completed":true}' --format=json --path="$WP_DIR"
wp option update woocommerce_task_list_hidden "yes" --path="$WP_DIR"
wp option update woocommerce_coming_soon "no" --path="$WP_DIR"

# Enable Cash on Delivery
wp option update woocommerce_cod_settings '{"enabled":"yes","title":"Cash on Delivery","description":"Pay with cash upon delivery.","instructions":"Pay with cash upon delivery.","enable_for_methods":[],"enable_for_virtual":"yes"}' --format=json --path="$WP_DIR"

# ─── 5. Create WooCommerce Products ──────────────────────────
echo "--- Creating WooCommerce products ---"

# Product 1: T-Shirt (simple, in stock)
wp wc product create \
  --user=1 \
  --name="Classic T-Shirt" \
  --type=simple \
  --regular_price="29.99" \
  --description="A classic cotton t-shirt for everyday wear." \
  --short_description="Classic cotton t-shirt" \
  --manage_stock=true \
  --stock_quantity=50 \
  --stock_status=instock \
  --status=publish \
  --path="$WP_DIR"

# Product 2: Coffee Mug (simple, low stock — for Growth Alert)
wp wc product create \
  --user=1 \
  --name="Coffee Mug" \
  --type=simple \
  --regular_price="14.99" \
  --description="A premium ceramic coffee mug." \
  --short_description="Premium ceramic mug" \
  --manage_stock=true \
  --stock_quantity=3 \
  --low_stock_amount=5 \
  --stock_status=instock \
  --status=publish \
  --path="$WP_DIR"

# Product 3: Wireless Headphones (simple, in stock, higher price)
wp wc product create \
  --user=1 \
  --name="Wireless Headphones" \
  --type=simple \
  --regular_price="79.99" \
  --sale_price="59.99" \
  --description="Premium wireless headphones with noise cancellation." \
  --short_description="Wireless noise-cancelling headphones" \
  --manage_stock=true \
  --stock_quantity=25 \
  --stock_status=instock \
  --status=publish \
  --path="$WP_DIR"

echo "--- Products created ---"
wp wc product list --user=1 --fields=id,name,price,stock_quantity --path="$WP_DIR"

# ─── 6. Create a sample WooCommerce order (for Sales Notification data) ──
echo "--- Creating sample order ---"
wp wc shop_order create \
  --user=1 \
  --status=completed \
  --payment_method=cod \
  --billing='{"first_name":"John","last_name":"Doe","address_1":"123 Test St","city":"Test City","state":"CA","postcode":"90210","country":"US","email":"john@test.local"}' \
  --line_items='[{"product_id":1,"quantity":1}]' \
  --path="$WP_DIR" 2>/dev/null || echo "Order creation via WC CLI may need adjustment"

# ─── 7. Dismiss WP nags ──────────────────────────────────────
echo "--- Dismissing admin nags ---"
wp option update fresh_site 0 --path="$WP_DIR"
wp transient delete --all --path="$WP_DIR"

# Dismiss admin email verification
wp user meta update 1 admin_email_lifespan 9999999999 --path="$WP_DIR"

# ─── 8. Start PHP built-in server ────────────────────────────
echo "--- Starting PHP server on port ${WP_PORT} ---"
cd "$WP_DIR"
php -S 0.0.0.0:${WP_PORT} -t "$WP_DIR" &
PHP_PID=$!
echo "PHP server PID: $PHP_PID"

# Wait for server to be ready
for i in $(seq 1 30); do
  if curl -s -o /dev/null -w "%{http_code}" "$SITE_URL" | grep -q "200\|301\|302"; then
    echo "=== WordPress is ready at ${SITE_URL} ==="
    exit 0
  fi
  sleep 1
done

echo "ERROR: WordPress did not start within 30 seconds"
exit 1
