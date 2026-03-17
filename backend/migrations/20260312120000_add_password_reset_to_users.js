exports.up = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.string('password_reset_token', 255).nullable().after('password_hash');
    table
      .timestamp('password_reset_expires_at')
      .nullable()
      .after('password_reset_token');
  });
};

exports.down = function (knex) {
  return knex.schema.alterTable('users', (table) => {
    table.dropColumn('password_reset_expires_at');
    table.dropColumn('password_reset_token');
  });
};

