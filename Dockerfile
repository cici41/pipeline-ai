FROM node:18-alpine

WORKDIR /app

# Copy dependency definitions
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm install

# Copy all files
COPY . .

# Create directory for uploads and database if not exist
RUN mkdir -p uploads/avatars

# Expose the port the app runs on
EXPOSE 3000

# Command to run the app
CMD ["npm", "start"]
