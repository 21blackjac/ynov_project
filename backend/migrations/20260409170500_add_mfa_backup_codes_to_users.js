exports.up = async function (knex) {
  await knex.schema.alterTable('users', (table) => {
    table.text('mfa_backup_codes').nullable();
  });
};

exports.down = async function (knex) {
  await knex.schema.alterTable('users', (table) => {
    table.dropColumn('mfa_backup_codes');
  });
};
