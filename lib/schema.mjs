import bcrypt from 'bcryptjs';
import { isiContoh } from './contoh.mjs';
import data from './seed-data.json' with { type: 'json' };

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS notes (id int PRIMARY KEY, body text NOT NULL);
CREATE TABLE IF NOT EXISTS users (id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, password_hash text NOT NULL, role text NOT NULL CHECK (role IN ('admin','staf','pimpinan')));
CREATE TABLE IF NOT EXISTS accounts (id serial PRIMARY KEY, code text UNIQUE NOT NULL, name text NOT NULL, category text NOT NULL, normal_balance char(1) NOT NULL CHECK (normal_balance IN ('D','K')), is_cash boolean NOT NULL DEFAULT false, is_inventory boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS periods (id serial PRIMARY KEY, name text NOT NULL, start_date date UNIQUE NOT NULL, end_date date NOT NULL, status text NOT NULL DEFAULT 'open');
CREATE TABLE IF NOT EXISTS journals (id serial PRIMARY KEY, period_id int NOT NULL REFERENCES periods, user_id int NOT NULL REFERENCES users, reversal_of_id int UNIQUE REFERENCES journals, number text UNIQUE NOT NULL, date date NOT NULL, description text NOT NULL DEFAULT '', type text NOT NULL DEFAULT 'umum', status text NOT NULL DEFAULT 'draft', posted_at timestamptz);
CREATE TABLE IF NOT EXISTS journal_lines (id serial PRIMARY KEY, journal_id int NOT NULL REFERENCES journals ON DELETE CASCADE, account_id int NOT NULL REFERENCES accounts, debit numeric(18,2) NOT NULL DEFAULT 0, credit numeric(18,2) NOT NULL DEFAULT 0, cash_activity text, CHECK (debit >= 0 AND credit >= 0 AND (debit = 0) <> (credit = 0)));
ALTER TABLE journals ADD COLUMN IF NOT EXISTS request_id text UNIQUE;
CREATE INDEX IF NOT EXISTS journal_lines_journal ON journal_lines(journal_id);
CREATE INDEX IF NOT EXISTS journal_lines_account ON journal_lines(account_id);
CREATE INDEX IF NOT EXISTS journals_period_date ON journals(period_id, date);
CREATE TABLE IF NOT EXISTS bills (journal_id int PRIMARY KEY REFERENCES journals ON DELETE CASCADE, party text NOT NULL, due date);
CREATE TABLE IF NOT EXISTS templates (id serial PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS template_lines (id serial PRIMARY KEY, template_id int NOT NULL REFERENCES templates ON DELETE CASCADE, account_id int NOT NULL REFERENCES accounts, side char(1) NOT NULL);
`;

const TEMPLATES = [
  ['Setoran modal via bank', '1102', '3101'],
  ['Pembelian bahan baku kredit (+PPN)', '1104 1107', '2101'],
  ['Pemakaian bahan baku', '1105', '1104'],
  ['Barang selesai diproduksi', '1106', '1105'],
  ['Penjualan kredit (+PPN)', '1103', '4101 2102'],
  ['Pengakuan HPP', '5101', '1106'],
  ['Retur penjualan', '4102 2102', '1103'],
  ['Barang retur masuk stok', '1106', '5101'],
  ['Pelunasan piutang via bank', '1102', '1103'],
  ['Bayar utang usaha', '2101', '1102'],
  ['Gaji kantor terutang', '6101', '2103'],
  ['Upah operator terutang', '5102', '2103'],
  ['Penyusutan mesin pabrik', '5103', '1202'],
];

// excel = true: data lama, dipakai tes
export async function seed(c, excel = false) {
  const hash = await bcrypt.hash('demo1234', 10);
  for (const [name, role] of [['Admin Demo', 'admin'], ['Staf Demo', 'staf'], ['Pimpinan Demo', 'pimpinan']])
    await c.query('INSERT INTO users(name,email,password_hash,role) VALUES ($1,$2,$3,$4)', [name, `${role}@demo.test`, hash, role]);
  const id = {};
  for (const [code, name, cat, nb] of data.accounts) {
    const r = await c.query('INSERT INTO accounts(code,name,category,normal_balance,is_cash,is_inventory) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [code, name, cat, nb, ['1101', '1102'].includes(code), ['1104', '1105', '1106'].includes(code)]);
    id[code] = r.rows[0].id;
  }
  if (excel) {
    const p = (await c.query("INSERT INTO periods(name,start_date,end_date) VALUES ('Desember 2026','2026-12-01','2026-12-31') RETURNING id")).rows[0].id;
    for (const j of data.journals) {
      const r = await c.query("INSERT INTO journals(period_id,user_id,number,date,description,type,status,posted_at) VALUES ($1,1,$2,$3,$4,$5,'posted',now()) RETURNING id",
        [p, j.number, j.date, 'Data contoh', j.type]);
      for (const [code, d, k, act] of j.lines)
        await c.query('INSERT INTO journal_lines(journal_id,account_id,debit,credit,cash_activity) VALUES ($1,$2,$3,$4,$5)', [r.rows[0].id, id[code], d, k, act]);
    }
  } else await isiContoh(c);
  for (const [name, dr, cr] of TEMPLATES) {
    const t = (await c.query('INSERT INTO templates(name) VALUES ($1) RETURNING id', [name])).rows[0].id;
    for (const [side, codes] of [['D', dr], ['K', cr]])
      for (const code of codes.split(' ')) await c.query('INSERT INTO template_lines(template_id,account_id,side) VALUES ($1,$2,$3)', [t, id[code], side]);
  }
}

export const TABLES = 'bills, notes, template_lines, templates, journal_lines, journals, periods, accounts, users';
