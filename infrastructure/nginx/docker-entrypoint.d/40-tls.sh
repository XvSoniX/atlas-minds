#!/bin/sh
set -eu

if [ -s /etc/nginx/certs/fullchain.pem ] && [ -s /etc/nginx/certs/privkey.pem ]; then
  cat > /etc/nginx/conf.d/tls.conf <<EOF
server {
    listen 443 ssl;
    server_name _;
    client_max_body_size 20m;

    ssl_certificate /etc/nginx/certs/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    resolver 127.0.0.11 valid=10s ipv6=off;
    set \$gateway_upstream gateway-service:${GATEWAY_PORT};
    set \$frontend_upstream ${FRONTEND_HOST}:${FRONTEND_PORT};

    location ~ ^/(api|actuator|swagger-ui|v3/api-docs)(/|$) {
        proxy_pass http://$gateway_upstream;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-For $remote_addr;
    }

    location / {
        proxy_pass http://$frontend_upstream;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto https;
    }
}
EOF
fi
