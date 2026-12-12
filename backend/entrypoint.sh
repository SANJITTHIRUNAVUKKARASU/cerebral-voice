#!/bin/sh
set -e

if [ ! -f /var/www/html/artisan ]; then
  echo "Bootstrapping Laravel 12 skeleton..."
  rm -rf /tmp/laravel-skeleton
  composer create-project laravel/laravel /tmp/laravel-skeleton "^12.0" --no-interaction --no-install --no-scripts
  rm -f /tmp/laravel-skeleton/database/migrations/0001_01_01_000000_create_users_table.php
  php -r '
    $it = new RecursiveIteratorIterator(
      new RecursiveDirectoryIterator("/tmp/laravel-skeleton", RecursiveDirectoryIterator::SKIP_DOTS),
      RecursiveIteratorIterator::SELF_FIRST
    );
    foreach ($it as $item) {
      $dest = "/var/www/html/" . $it->getSubPathName();
      if ($item->isDir()) { @mkdir($dest, 0777, true); }
      elseif (!file_exists($dest)) { copy($item->getPathname(), $dest); }
    }
  '
  rm -rf /tmp/laravel-skeleton
fi

if [ ! -d /var/www/html/vendor ]; then
  composer install --no-interaction --prefer-dist
fi

if [ ! -f /var/www/html/.env ]; then
  cp /var/www/html/.env.example /var/www/html/.env 2>/dev/null || touch /var/www/html/.env
fi

php artisan key:generate --force || true
php artisan migrate --seed --force || true
export PHP_CLI_SERVER_WORKERS=4
exec php artisan serve --host=0.0.0.0 --port=8000
