FROM docker.io/library/node:26.8-alpine3.23 AS frontend
WORKDIR /src
RUN wget -q -O /tmp/tinyauth.tar.gz https://codeload.github.com/tinyauthapp/tinyauth/tar.gz/653b747829cc72b5ad5232db63b075fb66f81796 \
    && echo '5e52587e5aae44daa328bee9ad1fa91868930c3fb3a38714dad4dae605560a8b  /tmp/tinyauth.tar.gz' | sha256sum -c \
    && tar -xzf /tmp/tinyauth.tar.gz --strip-components=1 \
    && rm /tmp/tinyauth.tar.gz
WORKDIR /src/frontend
RUN npm install -g pnpm@11.1.2 && pnpm ci
COPY branding/login.patch /tmp/login.patch
RUN apk add --no-cache patch \
    && patch --batch --fuzz=0 -d /src -p1 < /tmp/login.patch \
    && pnpm run build

FROM docker.io/library/golang:1.26-alpine3.23 AS builder
WORKDIR /src
COPY --from=frontend /src/go.mod /src/go.sum ./
RUN go mod download
COPY --from=frontend /src/cmd ./cmd
COPY --from=frontend /src/internal ./internal
COPY --from=frontend /src/pkg ./pkg
COPY --from=frontend /src/frontend/dist ./internal/assets/dist
RUN CGO_ENABLED=0 go build -p 2 -tags nomsgpack \
    -ldflags '-s -w -X github.com/tinyauthapp/tinyauth/internal/model.Version=v5.2.0 -X github.com/tinyauthapp/tinyauth/internal/model.CommitHash=653b747829cc72b5ad5232db63b075fb66f81796' \
    -o /tinyauth ./cmd/tinyauth

FROM ghcr.io/tinyauthapp/tinyauth:v5.2.0@sha256:220aa235c76393a73fece831d7ba967b8698d3907fd8e3c4c952f699c7b142a5
COPY --from=builder /tinyauth /tinyauth/tinyauth
COPY --from=frontend /src/LICENSE /tinyauth/LICENSE

ENV TINYAUTH_ANALYTICS_ENABLED=false \
    TINYAUTH_AUTH_SECURECOOKIE=true \
    TINYAUTH_AUTH_SUBDOMAINSENABLED=false \
    TINYAUTH_UI_TITLE="Yopem Accounts"

USER tinyauth
