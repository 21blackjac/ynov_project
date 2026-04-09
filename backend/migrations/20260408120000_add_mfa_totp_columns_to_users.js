/**
 * TOTP MFA columns (login + setup flow). Backup codes live in a separate migration.
 */
exports.up = async function (knex) {
  const has = await knex.schema.hasColumn('users', 'mfa_enabled');
  if (has) return;
  await knex.schema.alterTable('users', (table) => {
    table.boolean('mfa_enabled').notNullable().defaultTo(false);
    table.text('mfa_secret').nullable();
    table.text('mfa_temp_secret').nullable();
  });
};

exports.down = async function (knex) {
  const has = await knex.schema.hasColumn('users', 'mfa_enabled');
  if (!has) return;
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('mfa_temp_secret');
    table.dropColumn('mfa_secret');
    table.dropColumn('mfa_enabled');
  });
};
