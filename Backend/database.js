const fs = require("fs");
const path = require("path");

const DB_FILE = path.join(__dirname, "db.json");

const db = {
  usuarios: [],
  receitas: [],
  gastos: [],
  cartao: [],
  investimentos: [],
  metas: [],
  ids: { usuarios: 1, receitas: 1, gastos: 1, cartao: 1, investimentos: 1, metas: 1 },
};

function garantirEstrutura(entrada) {
  if (!entrada || typeof entrada !== "object") return;

  if (Array.isArray(entrada.usuarios)) db.usuarios = entrada.usuarios;
  if (Array.isArray(entrada.receitas)) db.receitas = entrada.receitas;
  if (Array.isArray(entrada.gastos)) db.gastos = entrada.gastos;
  if (Array.isArray(entrada.cartao)) db.cartao = entrada.cartao;
  if (Array.isArray(entrada.investimentos)) db.investimentos = entrada.investimentos;
  if (Array.isArray(entrada.metas)) db.metas = entrada.metas;

  if (entrada.ids && typeof entrada.ids === "object") {
    db.ids = {
      usuarios: Number(entrada.ids.usuarios) || db.ids.usuarios,
      receitas: Number(entrada.ids.receitas) || db.ids.receitas,
      gastos: Number(entrada.ids.gastos) || db.ids.gastos,
      cartao: Number(entrada.ids.cartao) || db.ids.cartao,
      investimentos: Number(entrada.ids.investimentos) || db.ids.investimentos,
      metas: Number(entrada.ids.metas) || db.ids.metas,
    };
  }
}

function load() {
  try {
    if (!fs.existsSync(DB_FILE)) return;
    const raw = fs.readFileSync(DB_FILE, "utf8");
    if (!raw) return;
    const entrada = JSON.parse(raw);
    garantirEstrutura(entrada);
  } catch {
    // Se houver corrupção/erro no JSON, não derruba o servidor.
    // Os dados persistidos podem ser perdidos, mas o app continua funcionando.
  }
}

function save() {
  try {
    const tmp = DB_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, DB_FILE);
  } catch {
    // Falha de escrita: mantém o servidor funcional.
  }
}

// Carrega ao iniciar (persistência)
load();

// Exponha save no próprio objeto exportado
// (mantém mudanças mínimas no restante do código)
db.save = save;

module.exports = db;
