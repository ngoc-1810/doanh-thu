// Thay cho expo-sqlite trong kiểm thử: chạy câu lệnh SQL thật trên SQLite có sẵn của Node.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
const db = new DatabaseSync(':memory:');

const conn = {
  execAsync: async (sql: string) => db.exec(sql),
  runAsync: async (sql: string, args: (string | number)[]) => ({ lastInsertRowId: Number(db.prepare(sql).run(...args).lastInsertRowid) }),
  withTransactionAsync: async (work: () => Promise<void>) => {
    db.exec('BEGIN');
    try {
      await work();
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  },
  getAllAsync: async (sql: string) => db.prepare(sql).all().map((r) => ({ ...r })),
};

export const openDb = async () => conn;
