import { pool } from '../connection';
import * as fs from 'fs';
import * as path from 'path';

interface Migration {
  filename: string;
  sql: string;
}

/**
 * Run database migrations
 * Executes all SQL migration files in order
 */
export async function runMigrations(): Promise<void> {
  console.log('🔄 Running database migrations...');

  try {
    // Create migrations tracking table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Get list of migration files
    const migrationsDir = __dirname;
    const files = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('ℹ️  No migration files found');
      return;
    }

    // Get already executed migrations
    const result = await pool.query(
      'SELECT filename FROM schema_migrations ORDER BY filename'
    );
    const executedMigrations = new Set(result.rows.map(row => row.filename));

    // Execute pending migrations
    const migrations: Migration[] = files
      .filter(file => !executedMigrations.has(file))
      .map(file => ({
        filename: file,
        sql: fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
      }));

    if (migrations.length === 0) {
      console.log('✅ All migrations already executed');
      return;
    }

    console.log(`📝 Found ${migrations.length} pending migration(s)`);

    for (const migration of migrations) {
      console.log(`   Executing: ${migration.filename}`);
      
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [migration.filename]
        );
        await client.query('COMMIT');
        console.log(`   ✅ ${migration.filename} completed`);
      } catch (error) {
        await client.query('ROLLBACK');
        console.error(`   ❌ ${migration.filename} failed:`, error);
        throw error;
      } finally {
        client.release();
      }
    }

    console.log('✅ All migrations completed successfully');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }
}

/**
 * Rollback the last migration
 * WARNING: This is a destructive operation
 */
export async function rollbackLastMigration(): Promise<void> {
  console.log('⚠️  Rolling back last migration...');

  try {
    const result = await pool.query(
      'SELECT filename FROM schema_migrations ORDER BY executed_at DESC LIMIT 1'
    );

    if (result.rows.length === 0) {
      console.log('ℹ️  No migrations to rollback');
      return;
    }

    const lastMigration = result.rows[0].filename;
    console.log(`   Rolling back: ${lastMigration}`);

    // Note: Actual rollback logic would require down migration files
    // For now, we just remove the tracking entry
    await pool.query(
      'DELETE FROM schema_migrations WHERE filename = $1',
      [lastMigration]
    );

    console.log('✅ Rollback completed');
    console.log('⚠️  Note: You may need to manually revert database changes');
  } catch (error) {
    console.error('❌ Rollback failed:', error);
    throw error;
  }
}

// CLI execution
if (require.main === module) {
  const command = process.argv[2];

  (async () => {
    try {
      if (command === 'rollback') {
        await rollbackLastMigration();
      } else {
        await runMigrations();
      }
      process.exit(0);
    } catch (error) {
      console.error('Migration script failed:', error);
      process.exit(1);
    }
  })();
}
