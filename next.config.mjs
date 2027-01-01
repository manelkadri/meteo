/** @type {import('next').NextConfig} */
const nextConfig = {
  // The badge would cover the playback buttons.
  devIndicators: false,
  // It loads a file of its own, next to its code: bundled, it would not find it.
  serverExternalPackages: ['@openmeteo/file-reader', '@openmeteo/file-format-wasm'],
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
