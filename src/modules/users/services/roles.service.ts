import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../entities/role.entity';

/**
 * Roles Service
 * Handles role management and seeding default roles
 */
@Injectable()
export class RolesService implements OnModuleInit {
  constructor(
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,
  ) {}

  /**
   * OnModuleInit - Seed default roles
   */
  async onModuleInit(): Promise<void> {
    await this.seedDefaultRoles();
  }

  /**
   * Seed default roles into database
   */
  async seedDefaultRoles(): Promise<void> {
    const defaultRoles = [
      {
        name: 'owner',
        description: 'Business owner with full access',
        permissions: [
          'read:business',
          'write:business',
          'delete:business',
          'read:transactions',
          'write:transactions',
          'delete:transactions',
          'read:invoices',
          'write:invoices',
          'read:reports',
          'manage:users',
          'manage:settings',
        ],
      },
      {
        name: 'accountant',
        description: 'Can manage financial records and reports',
        permissions: [
          'read:business',
          'read:transactions',
          'write:transactions',
          'read:invoices',
          'write:invoices',
          'read:reports',
        ],
      },
      {
        name: 'viewer',
        description: 'Read-only access to business data',
        permissions: [
          'read:business',
          'read:transactions',
          'read:invoices',
          'read:reports',
        ],
      },
    ];

    for (const roleData of defaultRoles) {
      const existingRole = await this.roleRepository.findOne({
        where: { name: roleData.name },
      });

      if (!existingRole) {
        const role = this.roleRepository.create(roleData);
        await this.roleRepository.save(role);
      }
    }
  }

  /**
   * Find role by name
   */
  async findByName(name: string): Promise<Role | null> {
    return this.roleRepository.findOne({ where: { name } });
  }

  /**
   * Find role by ID
   */
  async findById(id: string): Promise<Role | null> {
    return this.roleRepository.findOne({ where: { id } });
  }
}
