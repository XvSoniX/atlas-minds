#!/bin/sh
set -eu
cat > /etc/nginx/conf.d/default.conf <<'NGINX'
map $http_upgrade $connection_upgrade { default upgrade; '' close; }
server {
    listen 80;
    return 308 https://$host:18443$request_uri;
}
server {
    listen 443 ssl;
    ssl_certificate /run/secrets/tls-cert.pem;
    ssl_certificate_key /run/secrets/tls-key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    resolver 127.0.0.11 valid=10s ipv6=off;
    client_max_body_size 20m;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_connect_timeout 3s;
    proxy_read_timeout 60s;
    proxy_send_timeout 60s;
    set $monolith modular-monolith:8090;
    set $assessment assessment:8000;
    set $payment payment:8000;
    set $frontend frontend:3000;
    location = /swagger-ui.html { proxy_pass http://$monolith; }
    location ^~ /swagger-ui/ { proxy_pass http://$monolith; }
    location = /v3/api-docs { proxy_pass http://$monolith; }
    location ^~ /v3/api-docs/ { proxy_pass http://$monolith; }
    location = /assessment-docs { proxy_pass http://$assessment/docs; }
    location = /openapi.json { proxy_pass http://$assessment/openapi.json; }
    location = /api/v1/internal/simulations/selection-trace { proxy_pass http://$assessment; }
    location ~ ^/api/v1/(auth|users|admin|consulting)(/|$) { proxy_pass http://$monolith; }
    location ~ ^/api/v1/assessments(/|$) { proxy_pass http://$assessment; }
    location ~ ^/api/v1/payments(/|$) { proxy_pass http://$payment; }
    location /api/ { return 404; }
    location / { proxy_pass http://$frontend; }
}
NGINX
nginx -t
exec nginx -g 'daemon off;'
