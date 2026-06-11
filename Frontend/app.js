const API = "http://localhost:3000/api";

function token() {
  return localStorage.getItem("token");
}
function headers() {
  return { "Content-Type": "application/json", Authorization: `Bearer ${token()}` };
}

function fmt(valor) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarDataBR(input) {
  if (!input) return "-";
  if (typeof input !== "string") return "-";

  // YYYY-MM-DD -> DD/MM/YYYY
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [ano, mes, dia] = input.split("-");
    return `${dia}/${mes}/${ano}`;
  }

  // DD/MM/YYYY (preserva)
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(input)) return input;

  // Fallback para casos inesperados
  // Se vier como Date ou outro formato, evita inversão: tenta extrair dia/mês/ano
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return input;
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
window.onload = () => {
  if (!token()) {
    window.location.href = "login.html";
    return;
  }
  document.getElementById("nome-usuario").textContent = `Olá, ${localStorage.getItem("nome")}`;

  // Define o mês atual como padrão
  const mesAtual = new Date().getMonth() + 1;
  document.getElementById("filtro-mes").value = mesAtual;

  carregarDashboard();
};

function sair() {
  localStorage.clear();
  window.location.href = "login.html";
}

function mostrarSecao(nome) {
  document.querySelectorAll(".secao").forEach((s) => s.classList.remove("ativa"));
  document.querySelectorAll(".sidebar a").forEach((a) => a.classList.remove("ativo"));

  document.getElementById(`sec-${nome}`).classList.add("ativa");
  document.getElementById("titulo-secao").textContent = {
    dashboard: "Dashboard",
    receitas: "Receitas",
    gastos: "Gastos",
    cartao: "Cartão de Crédito",
    investimentos: "Investimentos",
    metas: "Metas",
    resumo: "Resumo Anual",
  }[nome];

  const loaders = {
    dashboard: carregarDashboard,
    receitas: carregarReceitas,
    gastos: carregarGastos,
    cartao: carregarCartao,
    investimentos: carregarInvestimentos,
    metas: carregarMetas,
    resumo: carregarResumo,
  };
  if (loaders[nome]) loaders[nome]();
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
async function carregarDashboard() {
  const mes = document.getElementById("filtro-mes").value;
  const ano = document.getElementById("filtro-ano").value;
  const res = await fetch(`${API}/dashboard?mes=${mes}&ano=${ano}`, { headers: headers() });
  const d = await res.json();

  document.getElementById("d-receita").textContent = fmt(d.receita_total);
  document.getElementById("d-despesas").textContent = fmt(d.despesas_totais);
  document.getElementById("d-investimentos").textContent = fmt(d.investimentos);
  document.getElementById("d-saldo").textContent = fmt(d.saldo_final);

  const tbody = document.getElementById("tabela-categorias");
  tbody.innerHTML =
    d.por_categoria.length === 0
      ? '<tr><td colspan="2">Nenhum gasto registrado</td></tr>'
      : d.por_categoria
          .map((c) => `<tr><td>${c.categoria}</td><td>${fmt(c.total)}</td></tr>`)
          .join("");
}

// ─── RECEITAS ─────────────────────────────────────────────────────────────────
async function carregarReceitas() {
  const res = await fetch(`${API}/receitas`, { headers: headers() });
  const dados = await res.json();
  const tbody = document.getElementById("tabela-receitas");
  tbody.innerHTML =
    dados.length === 0
      ? '<tr><td colspan="5">Nenhuma receita registrada</td></tr>'
      : dados
          .map(
            (r) => `
      <tr>
        <td>${formatarDataBR(r.data)}</td>
        <td>${r.fonte}</td>
        <td>${fmt(r.valor)}</td>
        <td>${r.observacao || "-"}</td>
        <td><button class="btn-del" onclick="deletar('receitas', ${r.id}, carregarReceitas)">Excluir</button></td>
      </tr>`,
          )
          .join("");
}

async function adicionarReceita() {
  const body = {
    data: document.getElementById("r-data").value,
    fonte: document.getElementById("r-fonte").value,
    valor: document.getElementById("r-valor").value,
    observacao: document.getElementById("r-obs").value,
  };
  await fetch(`${API}/receitas`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  ["r-data", "r-fonte", "r-valor", "r-obs"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
  carregarReceitas();
}

// ─── GASTOS ───────────────────────────────────────────────────────────────────
async function carregarGastos() {
  const res = await fetch(`${API}/gastos`, { headers: headers() });
  const dados = await res.json();
  const tbody = document.getElementById("tabela-gastos");
  tbody.innerHTML =
    dados.length === 0
      ? '<tr><td colspan="7">Nenhum gasto registrado</td></tr>'
      : dados
          .map(
            (g) => `
      <tr>
        <td>${formatarDataBR(g.data)}</td>
        <td>${g.categoria}</td>
        <td>${g.descricao}</td>
        <td>${fmt(g.valor)}</td>
        <td>${g.forma_pagamento || "-"}</td>
        <td>${g.fixo_variavel || "-"}</td>
        <td><button class="btn-del" onclick="deletar('gastos', ${g.id}, carregarGastos)">Excluir</button></td>
      </tr>`,
          )
          .join("");
}

async function adicionarGasto() {
  const body = {
    data: document.getElementById("g-data").value,
    categoria: document.getElementById("g-categoria").value,
    descricao: document.getElementById("g-desc").value,
    valor: document.getElementById("g-valor").value,
    forma_pagamento: document.getElementById("g-forma").value,
    fixo_variavel: document.getElementById("g-tipo").value,
  };
  await fetch(`${API}/gastos`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  ["g-data", "g-desc", "g-valor"].forEach((id) => (document.getElementById(id).value = ""));
  carregarGastos();
  // Atualiza automaticamente os módulos financeiros consistentes com a fonte de dados de Gastos.
  carregarDashboard();
  carregarResumo();
}

// ─── CARTÃO ───────────────────────────────────────────────────────────────────
async function carregarCartao() {
  const res = await fetch(`${API}/cartao`, { headers: headers() });
  const dados = await res.json();
  const tbody = document.getElementById("tabela-cartao");
  tbody.innerHTML =
    dados.length === 0
      ? '<tr><td colspan="7">Nenhum lançamento no cartão</td></tr>'
      : dados
          .map(
            (c) => `
      <tr>
        <td>${formatarDataBR(c.data)}</td>
        <td>${c.descricao}</td>
        <td>${c.parcela || "-"}</td>
        <td>${fmt(c.valor_total)}</td>
        <td>${fmt(c.valor_parcela)}</td>
        <td>${formatarDataBR(c.vencimento)}</td>
        <td><button class="btn-del" onclick="deletar('cartao', ${c.id}, carregarCartao)">Excluir</button></td>
      </tr>`,
          )
          .join("");
}

async function adicionarCartao() {
  const body = {
    data: document.getElementById("c-data").value,
    descricao: document.getElementById("c-desc").value,
    parcela: document.getElementById("c-parcela").value,
    valor_total: document.getElementById("c-total").value,
    valor_parcela: document.getElementById("c-parcela-val").value,
    vencimento: document.getElementById("c-venc").value,
  };
  await fetch(`${API}/cartao`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  ["c-data", "c-desc", "c-parcela", "c-total", "c-parcela-val", "c-venc"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
  carregarCartao();
}

// ─── INVESTIMENTOS ────────────────────────────────────────────────────────────
async function carregarInvestimentos() {
  const res = await fetch(`${API}/investimentos`, { headers: headers() });
  const dados = await res.json();
  const tbody = document.getElementById("tabela-investimentos");
  tbody.innerHTML =
    dados.length === 0
      ? '<tr><td colspan="6">Nenhum investimento registrado</td></tr>'
      : dados
          .map(
            (i) => `
      <tr>
        <td>${formatarDataBR(i.data)}</td>
        <td>${i.tipo}</td>
        <td>${fmt(i.valor)}</td>
        <td>${i.instituicao || "-"}</td>
        <td>${i.rentabilidade || "-"}</td>
        <td><button class="btn-del" onclick="deletar('investimentos', ${i.id}, carregarInvestimentos)">Excluir</button></td>
      </tr>`,
          )
          .join("");
}

async function adicionarInvestimento() {
  const body = {
    data: document.getElementById("i-data").value,
    tipo: document.getElementById("i-tipo").value,
    valor: document.getElementById("i-valor").value,
    instituicao: document.getElementById("i-inst").value,
    rentabilidade: document.getElementById("i-rent").value,
  };
  await fetch(`${API}/investimentos`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });
  ["i-data", "i-tipo", "i-valor", "i-inst", "i-rent"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
  carregarInvestimentos();
}

// ─── METAS ────────────────────────────────────────────────────────────────────
async function carregarMetas() {
  const res = await fetch(`${API}/metas`, { headers: headers() });
  const dados = await res.json();
  const tbody = document.getElementById("tabela-metas");
  tbody.innerHTML =
    dados.length === 0
      ? '<tr><td colspan="6">Nenhuma meta cadastrada</td></tr>'
      : dados
          .map((m) => {
            const pct =
              m.valor_objetivo > 0
                ? Math.min(100, (m.valor_atual / m.valor_objetivo) * 100).toFixed(1)
                : 0;
            return `
          <tr>
            <td>${m.meta}</td>
            <td>${fmt(m.valor_objetivo)}</td>
            <td>${fmt(m.valor_atual)}</td>
            <td>${m.prazo || "-"}</td>
            <td>
              <div class="progresso-barra">
                <div class="progresso-fill" style="width:${pct}%"></div>
              </div>
              ${pct}%
            </td>
            <td><button class="btn-del" onclick="deletar('metas', ${m.id}, carregarMetas)">Excluir</button></td>
          </tr>`;
          })
          .join("");
}

async function adicionarMeta() {
  const body = {
    meta: document.getElementById("m-meta").value,
    valor_objetivo: document.getElementById("m-obj").value,
    valor_atual: document.getElementById("m-atual").value,
    prazo: document.getElementById("m-prazo").value,
  };
  await fetch(`${API}/metas`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  ["m-meta", "m-obj", "m-atual", "m-prazo"].forEach(
    (id) => (document.getElementById(id).value = ""),
  );
  carregarMetas();
}

// ─── RESUMO ANUAL ─────────────────────────────────────────────────────────────
async function carregarResumo() {
  const ano = document.getElementById("resumo-ano").value;
  const res = await fetch(`${API}/resumo-anual?ano=${ano}`, { headers: headers() });
  const dados = await res.json();
  const tbody = document.getElementById("tabela-resumo");
  tbody.innerHTML = dados
    .map(
      (r) => `
    <tr>
      <td>${r.mes}</td>
      <td style="color:#27ae60">${fmt(r.receitas)}</td>
      <td style="color:#e74c3c">${fmt(r.gastos)}</td>
      <td style="color:#2980b9">${fmt(r.investimentos)}</td>
      <td style="color:${r.saldo >= 0 ? "#27ae60" : "#e74c3c"}">${fmt(r.saldo)}</td>
    </tr>`,
    )
    .join("");
}

// ─── DELETAR GENÉRICO ─────────────────────────────────────────────────────────
async function deletar(rota, id, callback) {
  if (!confirm("Deseja excluir este item?")) return;
  await fetch(`${API}/${rota}/${id}`, { method: "DELETE", headers: headers() });
  callback();

  // Após exclusões de Gastos/Receitas/Investimentos, os módulos financeiros devem recalcular.
  // Neste sistema, a fonte é a mesma (Backend/db de cada rota), então recalcular garante consistência.
  if (rota === "gastos" || rota === "receitas" || rota === "investimentos") {
    carregarDashboard();
    carregarResumo();
  }
}
