FROM node:22-bookworm-slim
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:1.1.0 /lambda-adapter /opt/extensions/lambda-adapter
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund && npm cache clean --force
COPY services ./services
RUN node --input-type=module -e "import {loadClassifier} from './services/vision.mjs'; await loadClassifier()" && chmod -R a+rX .models
COPY db/index.mjs ./db/
COPY routes ./routes
COPY server.mjs errors.mjs ./
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 AWS_LWA_READINESS_CHECK_PATH=/health AWS_LWA_ASYNC_INIT=true
USER node
CMD ["node","server.mjs"]
COPY supabase-ca.crt /app/supabase-ca.crt
ENV NODE_EXTRA_CA_CERTS=/app/supabase-ca.crt
