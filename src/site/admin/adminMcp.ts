import { mcpAddress } from '../create/connect/routes'

/** Where an admin's AI connects. It has every course tool, and the ones that run Syntax. */
export const adminMcpUrl = () => `${mcpAddress()}/admin`
