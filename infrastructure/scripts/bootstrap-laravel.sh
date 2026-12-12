#!/usr/bin/env bash
set -euo pipefail

# Bootstraps the full Laravel 12 framework skeleton into backend/ without overwriting custom app/database/routes files.
if [ ! -f /var/www/html/artisan ]; then
  echo "Bootstrapping Laravel 12 skeleton..."
  composer create-project laravel/laravel /tmp/laravel-skeleton "^12.0" --no-interaction
  cp -rn /tmp/laravel-skeleton/. /var/www/html/
  rm -rf /tmp/laravel-skeleton
fi

cd /var/www/html
composer install --no-interaction --prefer-dist
php artisan key:generate --force || true
php artisan migrate --seed --force
