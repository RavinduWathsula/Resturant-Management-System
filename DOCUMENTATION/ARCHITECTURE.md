# RestroCore RMS — Project Folder Architecture

## Root Layout
```text
Resturant Management System/
├── .gitignore
├── README.md
├── DOCUMENTATION/
│   ├── ARCHITECTURE.md
│   └── SETUP_AND_INSTALLATION.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.js
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/          # env validation, Prisma singleton, Socket.IO bootstrap
│       ├── controllers/     # shared/core HTTP controllers (e.g. health)
│       ├── services/        # shared/core services (e.g. health DB probe)
│       ├── routes/          # central /api/v1 router & health route
│       ├── middleware/      # auth, RBAC, Zod validation, centralized error handler
│       ├── validators/      # shared Zod schemas (IDs, pagination)
│       ├── sockets/         # Socket.IO room & event handlers
│       ├── utils/           # ApiError, ApiResponse, asyncHandler, jwt, password, audit
│       ├── modules/         # domain feature modules (auth, staff, roles, settings, audit, ...)
│       └── tests/           # Jest unit & integration tests
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── assets/          # static brand assets
        ├── components/      # reusable UI kit, guards, layout pieces
        ├── layouts/         # page layout wrappers (MainLayout)
        ├── pages/           # route-level pages
        ├── features/        # domain-specific feature components
        ├── services/        # Axios API client & endpoint wrappers
        ├── hooks/           # reusable React hooks (useDebounce, usePermission)
        ├── context/         # AuthContext, SocketContext, ToastContext
        ├── routes/          # React Router route configuration
        └── utils/           # formatters & constants
```
