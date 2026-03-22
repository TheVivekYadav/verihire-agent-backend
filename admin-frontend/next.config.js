const { withSentryConfig } = require('@sentry/nextjs');

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
};

module.exports = withSentryConfig(nextConfig, {
  silent: true,
  org: 'verihire-internal', // Prevent local environment prompts
  project: 'frontend-app',
  widenClientFileUpload: true,
  hideSourceMaps: true,
  disableLogger: true,
});
