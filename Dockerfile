FROM ghcr.io/hazmi35/node:26.15.1-dev-alpine@sha256:e153bd35aa4d4ab4e571f0d994ebe1f9bbe387719203d13ea0311c9b72f59244 AS build-stage

# Install pnpm (corepack is no longer bundled with Node.js), keep in sync with packageManager in package.json
RUN npm install --global pnpm@12.31.0

# Copy package.json, lockfile and npm config files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml *.npmrc  ./

# Fetch dependencies to virtual store
RUN pnpm fetch

# Install dependencies
RUN pnpm install --offline --frozen-lockfile

# Copy Project files
COPY . .

# Compile only: linting has its own CI job, and tsgolint does not run on Alpine (musl)
RUN pnpm run compile

# Prune devDependencies
RUN pnpm prune --prod

# Get ready for production
FROM ghcr.io/hazmi35/node:26.15.1-alpine@sha256:01a72f86c941377c4fe40a49eb28e3c4e5eae14de4b2d8345b70aaf65b32da26

LABEL name="venti"
LABEL maintainer="Kakushin Devs <hello@kakushin.dev>"

# Copy needed files
COPY --from=build-stage /tmp/build/package.json .
COPY --from=build-stage /tmp/build/node_modules ./node_modules
COPY --from=build-stage /tmp/build/dist ./dist

# Start the app with node
CMD ["node", "dist/main.js"]