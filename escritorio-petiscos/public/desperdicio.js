// Controle de desperdício: ao fim de cada turno, a equipe pesa e registra as sobras do que foi
// produzido e não vendido (data, turno, horário, quem registrou, item e quantidade).
// O custo e o valor desperdiçado ficam só no painel do administrador.
(function () {
  const { rpc, esc } = window.EP;
  const $ = (id) => document.getElementById(id);
  const CHAVE_LOGIN = "ep_desperdicio_login";
  const OUTRO = "__outro__";
  const UNIDADES = ["kg", "unid.", "porção"];
  const TURNOS = ["Manhã", "Tarde", "Noite"];
  const lerLS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const gravarLS = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const diaBR = (d) => d.split("-").reverse().join("/");
  const num = (v) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

  let login = lerLS(CHAVE_LOGIN);
  let turno = null;

  let toastTimer;
  function toast(msg, erro) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.toggle("erro", !!erro);
    t.classList.add("ver");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("ver"), erro ? 3200 : 2200);
  }

  async function chamar(fn, args) {
    try { return await rpc(fn, { p_token: login && login.token, ...args }); }
    catch (e) {
      if (/Entre de novo|turno expirou|desativado|não permite/.test(e.message)) sair(e.message);
      else toast(e.message, true);
      throw e;
    }
  }

  function mostrar(tela) {
    for (const t of ["login", "registro"]) $(`tela-${t}`).classList.toggle("escondido", t !== tela);
    $("quem").classList.toggle("escondido", !login);
    if (login) $("quem-nome").textContent = login.nome;
  }

  // ---------- Login (nome + senha numérica, mesmos acessos do sistema) ----------
  let pinDe = null, pin = "";
  async function irLogin() {
    mostrar("login");
    $("pin-area").classList.add("escondido");
    try {
      const r = await rpc("garcom_lista", { p_papel: "todos" });
      $("usuarios-lista").innerHTML = !r.conectado
        ? '<p class="muted">O controle de desperdício precisa do banco de dados conectado.</p>'
        : r.garcons.length
          ? r.garcons.map((g) => `<button type="button" class="botao secundario" data-usuario="${g.id}">${esc(g.nome)}</button>`).join("")
          : '<p class="muted">Nenhum usuário cadastrado. O gerente cadastra no painel, aba Equipe.</p>';
    } catch (e) { $("usuarios-lista").innerHTML = `<p class="erro-msg">${esc(e.message)}</p>`; }
  }
  $("usuarios-lista").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-usuario]");
    if (!b) return;
    pinDe = { id: Number(b.dataset.usuario), nome: b.textContent };
    pin = "";
    $("pin-nome").textContent = pinDe.nome;
    $("erro-login").textContent = "";
    $("pin-area").classList.remove("escondido");
    renderPin();
  });
  const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "Entrar"];
  $("pin-teclado").innerHTML = TECLAS.map((t) => `<button type="button" data-tecla="${t}" class="${t === "Entrar" ? "entrar" : ""}">${t}</button>`).join("");
  function renderPin() { $("pin-pontos").innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<span class="${i < pin.length ? "cheio" : ""}"></span>`).join(""); }
  $("pin-teclado").addEventListener("click", async (ev) => {
    const t = ev.target.closest("[data-tecla]");
    if (!t) return;
    const k = t.dataset.tecla;
    if (k === "⌫") pin = pin.slice(0, -1);
    else if (k !== "Entrar" && pin.length < 6) pin += k;
    renderPin();
    if (k !== "Entrar") return;
    if (pin.length < 4) return ($("erro-login").textContent = "Digite a senha (4 a 6 números).");
    t.disabled = true;
    try {
      login = await rpc("garcom_entrar", { p_id: pinDe.id, p_pin: pin });
      gravarLS(CHAVE_LOGIN, login);
      iniciar();
    } catch (e) {
      $("erro-login").textContent = e.message;
      pin = "";
      renderPin();
    } finally { t.disabled = false; }
  });
  function sair(msg) {
    login = null;
    gravarLS(CHAVE_LOGIN, null);
    if (msg) toast(msg, true);
    irLogin();
  }
  $("btn-sair").addEventListener("click", () => sair());

  // ---------- Formulário ----------
  const OPCOES_ITEM = window.desperdicioGrupos()
    .map((g) => `<optgroup label="${esc(g.titulo)}">${g.itens.map((n) => `<option>${esc(n)}</option>`).join("")}</optgroup>`)
    .join("") + `<option value="${OUTRO}">Outro (escrever)</option>`;

  function agoraSP() {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}`, h: Number(p.hour) };
  }

  function renderTurnos() {
    $("desp-turnos").innerHTML = TURNOS.map((t) => `<button type="button" data-turno="${t}" class="${t === turno ? "ativo" : ""}">${t}</button>`).join("");
  }
  $("desp-turnos").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-turno]");
    if (!b) return;
    turno = b.dataset.turno;
    renderTurnos();
  });

  function novaLinha() {
    const div = document.createElement("div");
    div.className = "desp-linha";
    div.innerHTML = `
      <select class="item" aria-label="Item"><option value="">Escolha o item…</option>${OPCOES_ITEM}</select>
      <input class="qtd" type="text" inputmode="decimal" placeholder="Qtd." aria-label="Quantidade" />
      <select class="un" aria-label="Unidade">${UNIDADES.map((u) => `<option>${u}</option>`).join("")}</select>
      <button type="button" class="desp-remover" title="Remover">×</button>
      <input class="outro escondido" type="text" maxlength="120" placeholder="Nome do item" aria-label="Nome do item" />`;
    div.querySelector(".item").addEventListener("change", (ev) => {
      div.querySelector(".outro").classList.toggle("escondido", ev.target.value !== OUTRO);
    });
    div.querySelector(".desp-remover").addEventListener("click", () => {
      if ($("desp-itens").children.length > 1) div.remove();
      else { div.querySelector(".item").value = ""; div.querySelector(".qtd").value = ""; }
    });
    $("desp-itens").appendChild(div);
  }
  $("desp-adicionar").addEventListener("click", novaLinha);

  function lerItens() {
    const itens = [];
    for (const l of $("desp-itens").querySelectorAll(".desp-linha")) {
      const sel = l.querySelector(".item").value;
      const item = sel === OUTRO ? l.querySelector(".outro").value.trim() : sel;
      const qtd = l.querySelector(".qtd").value.trim();
      if (!item && !qtd) continue;
      if (!item) throw new Error("Escolha o item de todas as linhas preenchidas.");
      if (!qtd || !(Number(qtd.replace(",", ".")) > 0)) throw new Error(`Informe a quantidade de "${item}".`);
      itens.push({ item, quantidade: qtd, unidade: l.querySelector(".un").value });
    }
    if (!itens.length) throw new Error("Informe pelo menos um item com a quantidade.");
    return itens;
  }

  $("desp-enviar").addEventListener("click", async () => {
    let itens;
    try {
      if (!turno) throw new Error("Escolha o turno.");
      if (!$("desp-horario").value) throw new Error("Informe o horário.");
      itens = lerItens();
    } catch (e) { return toast(e.message, true); }
    const b = $("desp-enviar");
    b.disabled = true;
    try {
      const r = await chamar("garcom_desperdicio_registrar", { p_dia: $("desp-dia").value, p_turno: turno, p_horario: $("desp-horario").value, p_itens: itens });
      toast(`${r.registrados} item(ns) registrado(s). Obrigado!`);
      $("desp-itens").innerHTML = "";
      novaLinha();
      carregarLista();
    } catch (e) { /* toast já mostrado */ }
    finally { b.disabled = false; }
  });

  // ---------- Lista do dia ----------
  async function carregarLista() {
    const dia = $("desp-dia").value;
    $("desp-dia-titulo").textContent = dia ? diaBR(dia) : "";
    try {
      const r = await chamar("garcom_desperdicio_dia", { p_dia: dia });
      const regs = r.registros;
      const totalKg = regs.filter((x) => x.unidade === "kg").reduce((s, x) => s + x.quantidade, 0);
      $("desp-total").textContent = totalKg ? `${num(totalKg)} kg no dia` : "";
      $("desp-lista").innerHTML = regs.length
        ? regs.map((x) => `<div class="desp-reg">
            <div><b>${esc(x.item)}</b> — ${num(x.quantidade)} ${esc(x.unidade)}<br />
              <small>${esc(x.turno)} · ${esc(x.horario)} · ${esc(x.responsavel)}</small></div>
            ${x.pode_apagar ? `<button type="button" class="botao pequeno secundario" data-apagar="${x.id}">Apagar</button>` : "<span></span>"}
          </div>`).join("")
        : '<p class="muted">Nenhuma sobra registrada neste dia.</p>';
    } catch (e) { $("desp-lista").innerHTML = `<p class="erro-msg">${esc(e.message)}</p>`; }
  }
  $("desp-dia").addEventListener("change", carregarLista);
  $("desp-lista").addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-apagar]");
    if (!b || !confirm("Apagar este registro?")) return;
    try { await chamar("garcom_desperdicio_apagar", { p_id: Number(b.dataset.apagar) }); toast("Registro apagado."); carregarLista(); } catch (e) { /* toast */ }
  });

  function iniciar() {
    const agora = agoraSP();
    $("desp-dia").value = agora.dia;
    $("desp-horario").value = agora.hora;
    turno = agora.h < 12 ? "Manhã" : agora.h < 18 ? "Tarde" : "Noite";
    renderTurnos();
    $("desp-itens").innerHTML = "";
    novaLinha();
    mostrar("registro");
    carregarLista();
  }

  if (login && login.token) iniciar();
  else irLogin();
})();
