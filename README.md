```
├── frontend/ # FRONTEND - REACT + VITE
│ │
│ ├── public/
│ │ ├── images/
│ │ └── favicon.ico
│ │
│ ├── src/
│ │ ├── app/
│ │ │ ├── App.tsx
│ │ │ ├── router.tsx
│ │ │ └── providers.tsx
│ │ │
│ │ ├── assets/
│ │ ├── components/
│ │ │ ├── ui/
│ │ │ ├── tables/
│ │ │ ├── forms/
│ │ │ └── common/
│ │ │
│ │ ├── layouts/
│ │ │ ├── AdminLayout.tsx
│ │ │ └── AuthLayout.tsx
│ │ │
│ │ ├── features/
│ │ │ ├── auth/
│ │ │ ├── dashboard/
│ │ │ ├── organization/
│ │ │ ├── huynh-truong/
│ │ │ ├── doan-sinh/
│ │ │ ├── memberships/
│ │ │ ├── positions/
│ │ │ ├── activities/
│ │ │ ├── attendance/
│ │ │ ├── reports/
│ │ │ └── users/
│ │ │
│ │ ├── services/
│ │ │ ├── api/
│ │ │ │ ├── axios.ts
│ │ │ │ └── interceptors.ts
│ │ │ └── endpoints/
│ │ │
│ │ ├── hooks/
│ │ ├── contexts/
│ │ ├── types/
│ │ ├── utils/
│ │ └── styles/
│ │
│ ├── .env
│ ├── index.html
│ ├── package.json
│ ├── tsconfig.json
│ └── vite.config.ts
│
├── backend/ # BACKEND - TypeScript
│ │
│ ├── src/
│ │ ├── app/
│ │ │ └── api/
│ │ │ └── v1/
│ │ │ ├── auth/
│ │ │ │ └── login/
│ │ │ │ └── route.ts
│ │ │ │
│ │ │ ├── users/
│ │ │ ├── organizations/
│ │ │ ├── branches/
│ │ │ ├── teams/
│ │ │ ├── huynh-truongs/
│ │ │ ├── doan-sinhs/
│ │ │ ├── memberships/
│ │ │ ├── positions/
│ │ │ ├── activities/
│ │ │ ├── attendances/
│ │ │ └── reports/
│ │ │
│ │ ├── modules/
│ │ │ ├── auth/
│ │ │ ├── users/
│ │ │ ├── organizations/
│ │ │ ├── branches/
│ │ │ ├── teams/
│ │ │ ├── persons/
│ │ │ ├── huynh-truong/
│ │ │ ├── doan-sinh/
│ │ │ ├── memberships/
│ │ │ ├── positions/
│ │ │ ├── activities/
│ │ │ └── attendance/
│ │ │
│ │ ├── common/
│ │ │ ├── guards/
│ │ │ ├── decorators/
│ │ │ ├── filters/
│ │ │ └── validators/
│ │ │
│ │ ├── config/
│ │ └── lib/
│ │ └── prisma.ts
│ │
│ ├── prisma/
│ │ ├── schema.prisma
│ │ ├── migrations/
│ │ └── seed.ts
│ │
│ ├── tests/
│ ├── .env
│ ├── package.json
│ ├── tsconfig.json
│ └── next.config.ts
│
├── docs/ # TÀI LIỆU DỰ ÁN
│ │
│ ├── business-analysis/
│ │ └── business-analysis.md
│ │
│ ├── system-design/
│ │ └── system-architecture.md
│ │
│ ├── diagrams/
│ │ ├── use-case/
│ │ ├── class/
│ │ ├── erd/
│ │ ├── sequence/
│ │ ├── activity/
│ │ ├── state/
│ │ ├── component/
│ │ └── deployment/
│ │
│ └── api-specification/
│ └── api-documentation.md
│
├── .gitignore
└── README.md
```
