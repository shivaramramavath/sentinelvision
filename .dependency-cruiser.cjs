/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-imports-nothing-outside-domain',
      severity: 'error',
      comment: 'Domain layer must be pure TypeScript and import nothing outside domain.',
      from: { path: '^backend/modules/[^/]+/domain/' },
      to: {
        pathNot: '^backend/modules/[^/]+/domain/',
      },
    },
    {
      name: 'application-no-infra-or-presentation',
      severity: 'error',
      comment: 'Application layer may import domain, never infrastructure or presentation.',
      from: { path: '^backend/modules/[^/]+/application/' },
      to: { path: '^backend/modules/[^/]+/(infrastructure|presentation)/' },
    },
    {
      name: 'infrastructure-no-presentation',
      severity: 'error',
      comment: 'Infrastructure layer must not import presentation.',
      from: { path: '^backend/modules/[^/]+/infrastructure/' },
      to: { path: '^backend/modules/[^/]+/presentation/' },
    },
    {
      name: 'presentation-no-infrastructure',
      severity: 'error',
      comment: 'Presentation layer calls use cases, never infrastructure directly.',
      from: { path: '^backend/modules/[^/]+/presentation/' },
      to: { path: '^backend/modules/[^/]+/infrastructure/' },
    },
    {
      name: 'no-cross-module-infrastructure',
      severity: 'error',
      comment: 'Modules must never import another module infrastructure layer.',
      from: { path: '^backend/modules/([^/]+)/' },
      to: {
        path: '^backend/modules/([^/]+)/infrastructure/',
        pathNot: '^backend/modules/$1/infrastructure/',
      },
    },
    {
      name: 'apps-never-import-each-other',
      severity: 'error',
      comment: 'Frontend and backend must never import each other.',
      from: { path: '^frontend/' },
      to: { path: '^backend/' },
    },
    {
      name: 'backend-never-imports-frontend',
      severity: 'error',
      comment: 'Backend must never import frontend.',
      from: { path: '^backend/' },
      to: { path: '^frontend/' },
    },
    {
      name: 'no-vendor-sdk-outside-infra',
      severity: 'error',
      comment:
        'Vendor SDKs (Pinecone, Cloudinary) must only be imported inside backend/libs/infrastructure or scripts.',
      from: {
        path: '^backend/',
        pathNot: '^backend/(libs/infrastructure|scripts)/',
      },
      to: {
        path: 'node_modules/(@pinecone-database/pinecone|cloudinary)/',
      },
    },
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    tsPreCompilationDeps: true,
    tsConfig: {
      fileName: 'backend/tsconfig.json',
    },
  },
};
