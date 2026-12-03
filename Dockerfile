FROM node:24-slim

WORKDIR /app

# Install DejaVu fonts so pdf-lib embeds Unicode glyphs cleanly for TKC 1-6 PDF exports
RUN apt-get update \
  && apt-get install -y --no-install-recommends fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*

COPY package.json ./
RUN npm install --legacy-peer-deps --no-audit --no-fund

COPY . .

RUN npm run build && npm prune --omit=dev --legacy-peer-deps

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["npm", "start"]
