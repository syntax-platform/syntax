import { defineRailway, postgres, project, service } from "railway/iac";

// Railway Infrastructure as Code definition matching railway.toml.
// Apply only after linking and running `railway config plan` with owner approval.
export default defineRailway(() => {
  const db = postgres("Postgres");

  const api = service("syntax-server", {
    build: {
      builder: "DOCKERFILE",
      dockerfilePath: "Dockerfile",
      watchPatterns: [
        "Dockerfile",
        ".dockerignore",
        ".railway/railway.ts",
        "package.json",
        "package-lock.json",
        "tsconfig.json",
        "vite.mcp-app.config.ts",
        "address.ts",
        "server/**",
        "packages/course/**",
        "courses/**",
        "src/**",
      ],
    },
    deploy: {
      replicas: 1,
      healthcheckPath: "/health",
      healthcheckTimeout: 30,
      overlapSeconds: 30,
      drainingSeconds: 15,
      restartPolicyType: "ON_FAILURE",
      restartPolicyMaxRetries: 5,
    },
    env: {
      DATABASE_URL: db.env.DATABASE_URL,
      PORT: "8787",
    },
  });

  return project("syntax", {
    resources: [db, api],
  });
});
