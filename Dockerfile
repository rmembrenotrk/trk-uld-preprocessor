# Use an official Node.js runtime as a parent image
FROM node:22-alpine AS deps
WORKDIR /deps
RUN apk add g++ make py3-pip

RUN unset NPM_CONFIG_REGISTRY
RUN unset NPM_TOKEN
RUN npm set registry https://registry.npmjs.org/
RUN npm cache clean --force
RUN env
COPY .npmrc .npmrc

# Copy package.json and package-lock.json into the container
COPY package*.json ./

RUN npm config list

# Install dependencies
RUN npm install --verbose

# Set the working directory inside the container
FROM node:22-alpine AS runner
USER node:node
WORKDIR /usr/src/app
RUN env
# Copy the rest of the application code into the container
COPY --chown=node:node . .
COPY --from=deps /deps/node_modules /usr/src/app/node_modules

# Compile TypeScript to JavaScript
RUN npm run build

# Expose the port the app runs on
EXPOSE 7576

# Command to run the application
CMD ["npm", "start"]
