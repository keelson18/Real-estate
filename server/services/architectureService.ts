import { getSupabaseClient } from '../db/supabaseClient'
import { dataStore } from '../db/dataStore'

export class ArchitectureService {
  async getArchitectureStatus() {
    const supabaseClient = getSupabaseClient()
    const properties = await dataStore.listProperties({})
    const users = await dataStore.listProfiles()

    return {
      architecture: '3-Tier Architecture',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
      tiers: {
        presentationTier: {
          name: 'Presentation Tier (Client)',
          technology: 'React 19 + Vite + Tailwind CSS',
          status: 'healthy',
          details: 'Client SPA consuming Logic Tier REST APIs via isolated ApiService layer',
        },
        logicTier: {
          name: 'Application / Business Logic Tier (Server)',
          technology: 'Node.js + Express 5 + TypeScript + Business Services',
          status: 'healthy',
          details: 'Centralized validation, RBAC, domain services, and audit middleware',
          activeServices: [
            'PropertyService',
            'ViewingService',
            'MessageService',
            'ReviewService',
            'FavoriteService',
            'ProfileService',
            'AdminService',
            'ArchitectureService',
          ],
        },
        dataTier: {
          name: 'Data Tier (Storage & Persistence)',
          technology: supabaseClient ? 'Supabase PostgreSQL + Storage' : 'In-Memory / Local Persistence Store with PostgreSQL Migrations Ready',
          status: 'healthy',
          isConnectedToRemote: !!supabaseClient,
          stats: {
            propertiesCount: properties.length,
            usersCount: users.length,
          },
        },
      },
    }
  }
}

export const architectureService = new ArchitectureService()
