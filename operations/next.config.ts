export default {
  output: 'standalone',
  distDir: process.env.DESKFLOW_MODE === 'lab' ? '.next-lab' : '.next',
  devIndicators: false,
  poweredByHeader: false,
  async rewrites() {
    if (process.env.DESKFLOW_MODE === 'lab') return []
    return {
      beforeFiles: [
        { source: '/security/:path*', destination: 'http://127.0.0.1:8300/:path*' },
        { source: '/api/v1/:path*', destination: 'http://127.0.0.1:8300/api/v1/:path*' },
      ],
    }
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ]
  },
}
