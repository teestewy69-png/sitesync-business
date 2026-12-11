# Firecrawl Local 0.1.1, pinned. Build takes several minutes (Rust compile).
FROM rust:1-bookworm AS build
RUN cargo install firecrawl-local --version 0.1.1 --locked

FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl chromium \
 && rm -rf /var/lib/apt/lists/*
COPY --from=build /usr/local/cargo/bin/firecrawl-local /usr/local/bin/firecrawl-local
ENV FIRECRAWL_CLOUD=off
EXPOSE 3002
ENTRYPOINT ["firecrawl-local"]
CMD ["serve"]
