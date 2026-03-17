/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    // Force this repo to be the workspace root even if parent dirs contain lockfiles.
    root: __dirname,
  },
};

module.exports = nextConfig;

