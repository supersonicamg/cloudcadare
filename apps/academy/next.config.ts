import path from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: { agentFeedback: true },
  cacheComponents: true,
  partialPrefetching: true,
  // Workspace packages ship TypeScript source ("just-in-time" packages).
  transpilePackages: [
    '@educore/auth', '@educore/core', '@educore/db', '@educore/features', '@educore/integrations', '@educore/permissions',
    '@educore/tenancy', '@educore/theme-aurora', '@educore/theme-default', '@educore/ui',
  ],
  poweredByHeader: false,
  // Self-hosting (Dockerfile): a self-contained server, tracing files from the monorepo root.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),
  // Old addresses still work: saved links and sent emails point at them (plan/16 §12). Exact paths only.
  redirects: async () => [
    { source: '/learn', destination: '/dashboard', permanent: true },
    { source: '/welcome-back', destination: '/dashboard', permanent: true },
    { source: '/logged-out', destination: '/', permanent: true },
    { source: '/admin/enrolments', destination: '/admin/students?add=1', permanent: false },
    { source: '/admin/learner-list', destination: '/admin/students?show=invited', permanent: false },
    // Adding and inviting are panels on the one student list (plan/20 §7).
    { source: '/admin/students/add', destination: '/admin/students?add=1', permanent: false },
    { source: '/admin/students/invites', destination: '/admin/students?show=invited', permanent: false },
  ],
}

export default nextConfig
