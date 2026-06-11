const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const path = require("path");
const db = require("./database");

const app = express();
const SECRET = "financeiro_secret_2026";

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../Frontend")));

// Middleware de autenticação
function autenticar(req, res, next) {
  const token = req.headers["authorization"]?.split(" ")[1];
  if (!token) return res.status(401).json({ erro: "Token não fornecido" });
  try {
    req.usuario = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ erro: "Token inválido" });
  }
}

// AUTH
app.post("/api/registro", async (req, res) => {
  const { nome, email, senha } = req.body;
  if (!nome || !email || !senha) return res.status(400).json({ erro: "Preencha todos os campos" });
  if (db.usuarios.find((u) => u.email === email))
    return res.status(400).json({ erro: "Email já cadastrado" });
  const hash = await bcrypt.hash(senha, 10);
  const usuario = { id: db.ids.usuarios++, nome, email, senha: hash };
  db.usuarios.push(usuario);
  db.save();
  res.json({ mensagem: "Usuário criado com sucesso", id: usuario.id });
});

app.post("/api/login", async (req, res) => {
  const { email, senha } = req.body;
  const usuario = db.usuarios.find((u) => u.email === email);
  if (!usuario) return res.status(401).json({ erro: "Email ou senha incorretos" });
  const senhaOk = await bcrypt.compare(senha, usuario.senha);
  if (!senhaOk) return res.status(401).json({ erro: "Email ou senha incorretos" });
  const token = jwt.sign({ id: usuario.id, nome: usuario.nome, email: usuario.email }, SECRET, {
    expiresIn: "8h",
  });
  res.json({ token, nome: usuario.nome });
});

// DASHBOARD
app.get("/api/dashboard", autenticar, (req, res) => {
  const uid = req.usuario.id;
  const mes = req.query.mes;
  const ano = req.query.ano;

  function parseDateBRSafe(input) {
    if (!input) return null;

    // Aceita "YYYY-MM-DD" (input type="date")
    if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
      const [anoStr, mesStr, diaStr] = input.split("-");
      const anoN = Number(anoStr);
      const mesN = Number(mesStr);
      const diaN = Number(diaStr);
      return new Date(anoN, mesN - 1, diaN);
    }

    // Aceita "DD/MM/YYYY" (caso exista dado já salvo assim)
    if (typeof input === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(input)) {
      const [diaStr, mesStr, anoStr] = input.split("/");
      const anoN = Number(anoStr);
      const mesN = Number(mesStr);
      const diaN = Number(diaStr);
      return new Date(anoN, mesN - 1, diaN);
    }

    // Evita datas inválidas
    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function filtrar(lista) {
    return lista.filter((item) => {
      if (item.usuario_id !== uid) return false;
      if (!item.data) return true;

      const d = parseDateBRSafe(item.data);
      if (!d) return false;

      if (ano && String(d.getFullYear()) !== String(ano)) return false;
      if (mes && mes !== "0" && String(d.getMonth() + 1) !== String(mes)) return false;
      return true;
    });
  }

  function toNumero(valor) {
    if (valor === null || valor === undefined) return 0;
    // Aceita números e strings com vírgula decimal (pt-BR)
    const v = String(valor).trim();
    if (v === "") return 0;
    // remove separador de milhar e converte vírgula decimal para ponto
    const normalizado = v.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
    const n = Number(normalizado);
    return Number.isFinite(n) ? n : 0;
  }

  const receitas = filtrar(db.receitas).reduce((s, i) => s + toNumero(i.valor), 0);
  const gastos = filtrar(db.gastos).reduce((s, i) => s + toNumero(i.valor), 0);
  const investimentos = filtrar(db.investimentos).reduce((s, i) => s + toNumero(i.valor), 0);

  const porCategoria = {};
  filtrar(db.gastos).forEach((g) => {
    porCategoria[g.categoria] = (porCategoria[g.categoria] || 0) + Number(g.valor);
  });
  const categorias = Object.entries(porCategoria).map(([categoria, total]) => ({
    categoria,
    total,
  }));

  res.json({
    receita_total: receitas,
    despesas_totais: gastos,
    investimentos: investimentos,
    saldo_final: receitas - gastos,

    por_categoria: categorias,
  });
});

// RECEITAS
app.get("/api/receitas", autenticar, (req, res) => {
  res.json(db.receitas.filter((r) => r.usuario_id === req.usuario.id).reverse());
});
app.post("/api/receitas", autenticar, (req, res) => {
  const item = { id: db.ids.receitas++, usuario_id: req.usuario.id, ...req.body };
  db.receitas.push(item);
  db.save();
  res.json({ id: item.id });
});
app.delete("/api/receitas/:id", autenticar, (req, res) => {
  db.receitas = db.receitas.filter(
    (r) => !(r.id === Number(req.params.id) && r.usuario_id === req.usuario.id),
  );
  db.save();
  res.json({ mensagem: "Removido" });
});

// GASTOS
app.get("/api/gastos", autenticar, (req, res) => {
  res.json(db.gastos.filter((g) => g.usuario_id === req.usuario.id).reverse());
});
app.post("/api/gastos", autenticar, (req, res) => {
  const item = { id: db.ids.gastos++, usuario_id: req.usuario.id, ...req.body };
  db.gastos.push(item);
  db.save();
  res.json({ id: item.id });
});
app.delete("/api/gastos/:id", autenticar, (req, res) => {
  db.gastos = db.gastos.filter(
    (g) => !(g.id === Number(req.params.id) && g.usuario_id === req.usuario.id),
  );
  db.save();
  res.json({ mensagem: "Removido" });
});

// CARTÃO
app.get("/api/cartao", autenticar, (req, res) => {
  res.json(db.cartao.filter((c) => c.usuario_id === req.usuario.id).reverse());
});
app.post("/api/cartao", autenticar, (req, res) => {
  const item = { id: db.ids.cartao++, usuario_id: req.usuario.id, ...req.body };
  db.cartao.push(item);
  db.save();
  res.json({ id: item.id });
});
app.delete("/api/cartao/:id", autenticar, (req, res) => {
  db.cartao = db.cartao.filter(
    (c) => !(c.id === Number(req.params.id) && c.usuario_id === req.usuario.id),
  );
  db.save();
  res.json({ mensagem: "Removido" });
});

// INVESTIMENTOS
app.get("/api/investimentos", autenticar, (req, res) => {
  res.json(db.investimentos.filter((i) => i.usuario_id === req.usuario.id).reverse());
});
app.post("/api/investimentos", autenticar, (req, res) => {
  const item = { id: db.ids.investimentos++, usuario_id: req.usuario.id, ...req.body };
  db.investimentos.push(item);
  db.save();
  res.json({ id: item.id });
});
app.delete("/api/investimentos/:id", autenticar, (req, res) => {
  db.investimentos = db.investimentos.filter(
    (i) => !(i.id === Number(req.params.id) && i.usuario_id === req.usuario.id),
  );
  db.save();
  res.json({ mensagem: "Removido" });
});

// METAS
app.get("/api/metas", autenticar, (req, res) => {
  res.json(db.metas.filter((m) => m.usuario_id === req.usuario.id));
});
app.post("/api/metas", autenticar, (req, res) => {
  const item = { id: db.ids.metas++, usuario_id: req.usuario.id, ...req.body };
  db.metas.push(item);
  db.save();
  res.json({ id: item.id });
});
app.delete("/api/metas/:id", autenticar, (req, res) => {
  db.metas = db.metas.filter(
    (m) => !(m.id === Number(req.params.id) && m.usuario_id === req.usuario.id),
  );
  db.save();
  res.json({ mensagem: "Removido" });
});

// RESUMO ANUAL
app.get("/api/resumo-anual", autenticar, (req, res) => {
  const uid = req.usuario.id;
  const ano = req.query.ano || new Date().getFullYear();
  const meses = [
    "Jan",
    "Fev",
    "Mar",
    "Abr",
    "Mai",
    "Jun",
    "Jul",
    "Ago",
    "Set",
    "Out",
    "Nov",
    "Dez",
  ];

  function parseDateBRSafe(input) {
    if (!input) return null;

    if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
      const [anoStr, mesStr, diaStr] = input.split("-");
      const anoN = Number(anoStr);
      const mesN = Number(mesStr);
      const diaN = Number(diaStr);
      return new Date(anoN, mesN - 1, diaN);
    }

    if (typeof input === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(input)) {
      const [diaStr, mesStr, anoStr] = input.split("/");
      const anoN = Number(anoStr);
      const mesN = Number(mesStr);
      const diaN = Number(diaStr);
      return new Date(anoN, mesN - 1, diaN);
    }

    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function toNumero(valor) {
    if (valor === null || valor === undefined) return 0;
    const v = String(valor).trim();
    if (v === "") return 0;
    const normalizado = v.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
    const n = Number(normalizado);
    return Number.isFinite(n) ? n : 0;
  }

  const resumo = meses.map((nome, i) => {
    const m = i + 1;
    function soma(lista) {
      return lista
        .filter((item) => {
          if (item.usuario_id !== uid) return false;
          const d = parseDateBRSafe(item.data);
          if (!d) return false;
          return d.getFullYear() === Number(ano) && d.getMonth() + 1 === m;
        })
        .reduce((s, item) => s + toNumero(item.valor), 0);
    }

    const r = soma(db.receitas);
    const g = soma(db.gastos);
    const inv = soma(db.investimentos);
    return { mes: nome, receitas: r, gastos: g, investimentos: inv, saldo: r - g };
  });

  res.json(resumo);
});

app.listen(3000, () => console.log("Servidor rodando em http://localhost:3000"));
