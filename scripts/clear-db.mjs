import mysql from 'mysql2/promise';

const ADMIN_OPEN_ID = 'lincoln-admin-001';

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL || '');
  
  console.log('🔄 Iniciando limpeza do banco de dados...');
  
  // Disable foreign key checks temporarily
  await conn.execute('SET FOREIGN_KEY_CHECKS = 0');

  // Delete in order: dependents first
  const tables = [
    'accreditations',
    'audit_logs',
    'batch_imports',
    'documents',
    'event_function_limits',
    'event_suppliers',
    'event_vehicles',
    'exports',
    'notifications',
    'vehicles',
    'collaborators',
    'events',
    'suppliers',
  ];

  for (const table of tables) {
    const [result] = await conn.execute(`DELETE FROM \`${table}\``);
    console.log(`✅ Tabela ${table}: ${result.affectedRows} registros removidos`);
  }

  // Delete non-admin users
  const [usersResult] = await conn.execute(
    `DELETE FROM users WHERE openId != ?`,
    [ADMIN_OPEN_ID]
  );
  console.log(`✅ Tabela users: ${usersResult.affectedRows} usuários removidos (admin mantido)`);

  // Re-enable foreign key checks
  await conn.execute('SET FOREIGN_KEY_CHECKS = 1');

  // Verify admin is still there
  const [adminRows] = await conn.execute(
    'SELECT id, name, email, role FROM users WHERE openId = ?',
    [ADMIN_OPEN_ID]
  );
  console.log('\n✅ Admin mantido:', JSON.stringify(adminRows[0]));
  console.log('\n🎉 Banco de dados limpo com sucesso!');

  await conn.end();
}

main().catch((err) => {
  console.error('❌ Erro ao limpar banco:', err.message);
  process.exit(1);
});
