FROM node:24-alpine AS base

FROM base AS deps
# Create app directory
WORKDIR /deps
COPY package*.json ./
RUN npm install --verbose

# Bundle app source
FROM base AS runner
USER node:node
WORKDIR /usr/src/app
RUN env
COPY --chown=node:node . .
COPY --from=deps /deps/node_modules /usr/src/app/node_modules

# Creates a "dist" folder with the production build
RUN npm run build

EXPOSE 3000

# Start the server using the production build
CMD [ "node", "dist/main.js" ]