FROM php:8.3-cli-alpine

RUN apk add --no-cache \
    postgresql-dev \
    libzip-dev \
    zip \
    unzip \
    git \
    curl \
    linux-headers \
    $PHPIZE_DEPS \
    && docker-php-ext-install pdo pdo_pgsql pcntl zip \
    && pecl install redis \
    && docker-php-ext-enable redis

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY composer.json ./
RUN if [ -f composer.lock ]; then composer install --no-interaction --prefer-dist; else composer update --no-interaction --prefer-dist; fi

COPY . .

EXPOSE 8000
CMD ["sh", "-c", "if [ ! -f /var/www/html/artisan ]; then rm -rf /tmp/laravel-skeleton && composer create-project laravel/laravel /tmp/laravel-skeleton '^12.0' --no-interaction --no-install && rm -f /tmp/laravel-skeleton/database/migrations/0001_01_01_000000_create_users_table.php && php -r '\$it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(\"/tmp/laravel-skeleton\", RecursiveDirectoryIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST); foreach (\$it as \$item) { \$dest = \"/var/www/html/\" . \$it->getSubPathName(); if (\$item->isDir()) { @mkdir(\$dest, 0777, true); } elseif (!file_exists(\$dest)) { copy(\$item->getPathname(), \$dest); } }' && rm -rf /tmp/laravel-skeleton; fi && if [ ! -d /var/www/html/vendor ]; then composer install --no-interaction --prefer-dist; fi && php artisan key:generate --force || true && php artisan migrate --seed --force || true && php artisan serve --host=0.0.0.0 --port=8000"]
