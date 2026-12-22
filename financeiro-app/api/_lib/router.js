// Todas as rotas da API. Usado pela função da Vercel e pelo servidor local.
import * as F from './finance.js';
import { carregarDados, excluir, gravar } from './dados.js';
import { cookieLimpo, cookieSessao, criarSessao, hashConfere, lerCookie, lerSessao, senhaConfere } from './auth.js';
import * as U from './usuarios.js';
import { gravarImportacao, montarImportacao } from './importacao.js';
import { hojeISO } from './dates.js';

const ok = (corpo, status = 200) => ({ status, corpo });
const csv = (nome, linhas) => {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  return { status: 200, tipo: 'text/csv; charset=utf-8', cabecalhos: { 'Content-Disposition': `attachment; filename="${nome}"` },
    corpo: '﻿' + linhas.map((l) => l.map(esc).join(';')).join('\r\n') };
};
const reais = (c) => (c / 100).toFixed(2).replace('.', ',');
const STATUS_TXT = { pago: 'Pago', vencido: 'Vencido', vence_hoje: 'Vence hoje', a_vencer: 'A vencer' };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// Contagem simples de erros de login por endereço (vale por instância; a senha forte é a defesa principal).
const falhas = new Map();
const JANELA_MS = 10 * 60 * 1000;

function filtrosParcela(q) {
  return { tipo: q.tipo, campo: q.campo, de: q.de, ate: q.ate, status: q.status, busca: q.busca, categoria_id: q.categoria_id,
    pessoa_id: q.pessoa_id, contrato_id: q.contrato_id, centro_custo_id: q.centro_custo_id, page: Number(q.page) || undefined,
    pageSize: Number(q.pageSize) || undefined, ordem: q.ordem };
}
const ano = (q) => Number(q.ano) || new Date().getFullYear();

export async function tratar(req, ctx) {
  const { store, senha, semente = '', producao = false, hoje = hojeISO, agora = () => new Date().toISOString() } = ctx;
  const { metodo, query = {}, corpo = {}, cookie, ip = '' } = req;
  const seguro = req.https || producao;
  const partes = String(req.rota || '').split('/').filter(Boolean);
  const [a, b, c] = partes;
  const body = corpo && typeof corpo === 'object' ? corpo : {};
  const H = hoje();

  try {
    if (producao && !senha) return ok({ erro: 'Sistema sem senha configurada (ADMIN_SENHA). Acesso bloqueado.' }, 503);
    const exigeSenha = !!senha;
    const sessao = lerSessao(lerCookie(cookie, 'sessao'), senha);
    // Sessão de usuário só vale enquanto o usuário existir e estiver ativo.
    const usuario = sessao?.usuario ? await U.acharPorEmail(store, sessao.usuario) : null;
    const autenticado = !exigeSenha || (!!sessao && (!sessao.usuario || !!usuario?.ativo));

    // Chamada diária da Vercel (cron): usa o banco só para ele não ser pausado por falta de uso. Não devolve dado nenhum.
    if (a === 'saude' && metodo === 'GET') { await store.listar('usuarios/'); return ok({ ok: true }); }
    if (a === 'sessao' && metodo === 'GET') return ok({ autenticado, exige_senha: exigeSenha, usuario: autenticado && usuario ? U.publico(usuario) : null });
    if (a === 'login' && metodo === 'POST') {
      if (!exigeSenha) return ok({ ok: true });
      const f = falhas.get(ip);
      if (f && f.n >= 8 && Date.now() - f.desde < JANELA_MS) return ok({ erro: 'Muitas tentativas. Aguarde alguns minutos.' }, 429);
      let entrou = null; // '' = administrador; senão o e-mail do usuário
      if (body.email && String(body.email).trim()) {
        if (semente) await U.semear(store, semente);
        const u = await U.entrar(store, body.email, body.senha);
        if (u) entrou = u.email;
      } else if (senhaConfere(body.senha, senha)) entrou = '';
      if (entrou === null) {
        const atual = f && Date.now() - f.desde < JANELA_MS ? f : { n: 0, desde: Date.now() };
        falhas.set(ip, { n: atual.n + 1, desde: atual.desde });
        await dormir(800);
        return ok({ erro: body.email ? 'E-mail ou senha incorretos.' : 'Senha incorreta.' }, 401);
      }
      falhas.delete(ip);
      return { ...ok({ ok: true }), cabecalhos: { 'Set-Cookie': cookieSessao(criarSessao(senha, Date.now(), entrou), seguro) } };
    }
    if (a === 'logout' && metodo === 'POST') return { ...ok({ ok: true }), cabecalhos: { 'Set-Cookie': cookieLimpo(seguro) } };
    if (!autenticado) return ok({ erro: 'Sessão expirada. Entre novamente.' }, 401);

    // ----- usuários (todos têm o mesmo acesso do administrador) -----
    if (a === 'usuarios') {
      if (metodo === 'GET' && !b) return ok((await U.listarUsuarios(store)).map(U.publico));
      if (metodo === 'POST' && !b) return ok(await U.criarUsuario(store, body, agora()), 201);
      if (metodo === 'POST' && b && c === 'senha') return ok({ senha_provisoria: await U.definirSenha(store, b, null) });
      if (metodo === 'DELETE' && b) {
        if (usuario?.id === b) throw new F.ErroValidacao('Você não pode excluir o próprio usuário.', 409);
        await U.excluirUsuario(store, b);
        return ok({ ok: true });
      }
    }
    if (a === 'minha-senha' && metodo === 'POST') {
      if (!usuario) throw new F.ErroValidacao('Só usuários com e-mail podem trocar a senha por aqui. A senha de administrador é trocada na Vercel.', 400);
      if (!hashConfere(body.atual, usuario.senha_hash)) throw new F.ErroValidacao('A senha atual está incorreta.', 400);
      await U.definirSenha(store, usuario.id, String(body.nova || ''));
      return ok({ ok: true });
    }

    const d = await carregarDados(store);

    // ----- cadastros -----
    if (a === 'cadastros' && F.TIPOS_CADASTRO.includes(b)) {
      if (metodo === 'GET' && !c) {
        const lista = [...d[b]];
        if (b === 'contratos') return ok(lista.sort((x, y) => y.codigo.localeCompare(x.codigo)).map((x) => ({ ...x, pessoa_nome: d.mapa.pessoas.get(x.pessoa_id)?.nome ?? null })));
        if (b === 'categorias') {
          // subcategorias logo abaixo da categoria principal
          const comCaminho = lista.map((x) => ({ ...x, caminho: F.caminhoCategoria(d, x), nivel: x.pai_id ? 1 : 0 }));
          const chave = (x) => (x.pai_id ? F.caminhoCategoria(d, d.mapa.categorias.get(x.pai_id)) : x.caminho);
          return ok(comCaminho.sort((x, y) => x.tipo.localeCompare(y.tipo) || chave(x).localeCompare(chave(y)) || x.nivel - y.nivel || x.nome.localeCompare(y.nome)));
        }
        if (b === 'servicos') return ok(lista.sort((x, y) => (x.grupo || '~').localeCompare(y.grupo || '~') || String(x.id).localeCompare(String(y.id))));
        return ok(lista.sort((x, y) => x.nome.localeCompare(y.nome)));
      }
      if (metodo === 'POST' && !c) {
        const reg = { ...F.validarCadastro(d, b, body), id: F.novoId() };
        if (b === 'pessoas') {
          reg.criado_em = agora();
          if (!reg.codigo && reg.tipo !== 'fornecedor') reg.codigo = F.sugestoesCodigo(d, H).cliente;
        }
        await gravar(store, b, reg);
        return ok(reg, 201);
      }
      if (metodo === 'PUT' && c) {
        const existente = d.mapa[b].get(c);
        if (!existente) throw new F.ErroValidacao('Registro não encontrado.', 404);
        const reg = { ...existente, ...F.validarCadastro(d, b, body, existente), id: c };
        await gravar(store, b, reg);
        if (b === 'categorias' && !reg.pai_id) {
          // tipo e grupo da DRE da categoria principal valem para as subcategorias
          for (const f of d.categorias.filter((x) => x.pai_id === c && (x.tipo !== reg.tipo || x.grupo_dre !== reg.grupo_dre))) await gravar(store, 'categorias', { ...f, tipo: reg.tipo, grupo_dre: reg.grupo_dre });
        }
        return ok(reg);
      }
      if (metodo === 'DELETE' && c) {
        if (!d.mapa[b].get(c)) throw new F.ErroValidacao('Registro não encontrado.', 404);
        if (F.emUso(d, b, c)) throw new F.ErroValidacao('Este registro está em uso e não pode ser excluído.', 409);
        await excluir(store, b, c);
        return ok({ ok: true });
      }
    }

    // ----- fluxos: contatos, conferências e entregas -----
    if (a === 'contatos' && !b && metodo === 'POST') { const x = F.criarContato(d, body, agora(), H); await gravar(store, 'contatos', x); return ok(x, 201); }
    if (a === 'contatos' && !b && metodo === 'GET') return ok(d.contatos.filter((x) => !query.pessoa_id || x.pessoa_id === query.pessoa_id).sort((x, y) => y.data.localeCompare(x.data)));
    if (a === 'conferencias' && !b && metodo === 'POST') { const x = F.criarConferencia(d, body, agora(), H); await gravar(store, 'conferencias', x); return ok(x, 201); }
    if (a === 'conferencias' && !b && metodo === 'GET') return ok(d.conferencias.filter((x) => !query.conta_id || x.conta_id === query.conta_id).sort((x, y) => y.data.localeCompare(x.data)));
    if (a === 'entregas' && !b && metodo === 'POST') { const x = F.criarEntrega(d, body, agora(), H); await gravar(store, 'entregas', x); return ok(x, 201); }

    // ----- anexos (comprovantes e notas fiscais): o arquivo fica guardado dentro do aplicativo, no armazenamento privado -----
    if (a === 'anexos') {
      if (metodo === 'POST' && !b) {
        const { meta, bytes } = F.prepararAnexo(d, body, agora());
        await store.gravar(`arquivos/${meta.id}.json`, { dados: bytes.toString('base64') });
        await gravar(store, 'anexos', meta);
        return ok(meta, 201);
      }
      if (metodo === 'GET' && !b) {
        const q = String(query.busca || '').toLowerCase();
        const contexto = (x) => { const l = d.mapa.lancamentos.get(x.lancamento_id); const pe = d.mapa.pessoas.get(l?.pessoa_id ?? (x.vinculo.tipo === 'pessoa' ? x.vinculo.id : null));
          return x.vinculo.tipo === 'pessoa' ? pe?.nome ?? '' : x.vinculo.tipo === 'contrato' ? d.mapa.contratos.get(x.vinculo.id)?.codigo ?? '' : x.vinculo.tipo === 'conta' ? d.mapa.contas.get(x.vinculo.id)?.nome ?? '' : x.vinculo.tipo === 'conferencia' ? `Conferência · ${d.mapa.contas.get(d.mapa.conferencias.get(x.vinculo.id)?.conta_id)?.nome ?? ''}` : [l?.nome, pe?.nome].filter(Boolean).join(' · '); };
        const lista = d.anexos.filter((x) => (!query.categoria || x.categoria === query.categoria) && (!query.vinculo_tipo || x.vinculo.tipo === query.vinculo_tipo) && (!query.vinculo_id || x.vinculo.id === query.vinculo_id)
          && (!query.lancamento_id || x.lancamento_id === query.lancamento_id)).map((x) => ({ ...x, contexto: contexto(x) }))
          .filter((x) => !q || `${x.nome} ${x.descricao || ''} ${x.contexto} ${x.extraido?.numero || ''} ${x.extraido?.emitente || ''}`.toLowerCase().includes(q));
        return ok(lista.sort((x, y) => y.criado_em.localeCompare(x.criado_em)));
      }
      if (metodo === 'GET' && b && c === 'arquivo') {
        const meta = d.mapa.anexos.get(b);
        if (!meta) throw new F.ErroValidacao('Anexo não encontrado.', 404);
        const f = await store.ler(`arquivos/${b}.json`);
        if (!f) throw new F.ErroValidacao('Arquivo não encontrado.', 404);
        const emLinha = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(meta.mime);
        return { status: 200, tipo: meta.mime, corpo: Buffer.from(f.dados, 'base64'), cabecalhos: {
          'Content-Disposition': `${emLinha ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(meta.nome)}`,
          'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cache-Control': 'private, no-store' } };
      }
      if (metodo === 'DELETE' && b) {
        if (!d.mapa.anexos.get(b)) throw new F.ErroValidacao('Anexo não encontrado.', 404);
        await excluir(store, 'anexos', b);
        await store.excluir(`arquivos/${b}.json`);
        return ok({ ok: true });
      }
    }

    // ----- recibos -----
    if (a === 'recibos') {
      if (metodo === 'POST' && !b) {
        const { recibo, novo } = F.criarRecibo(d, body, agora(), H);
        if (novo) await gravar(store, 'recibos', recibo);
        return ok(recibo, novo ? 201 : 200);
      }
      if (metodo === 'GET' && !b) return ok(d.recibos.filter((r) => !query.parcela_id || r.parcela_id === query.parcela_id).sort((x, y) => y.numero.localeCompare(x.numero)));
      if (metodo === 'GET' && b) { const r = d.mapa.recibos.get(b); if (!r) throw new F.ErroValidacao('Recibo não encontrado.', 404); return ok(r); }
    }

    // ----- notas fiscais: pedido de emissão e registro da nota emitida -----
    if (a === 'notas') {
      if (metodo === 'GET' && !b) {
        return ok(d.notas.map((n) => ({ ...n, pessoa_nome: d.mapa.pessoas.get(n.pessoa_id)?.nome ?? null, anexo: d.mapa.anexos.get(n.anexo_id) ?? null }))
          .filter((n) => !query.status || n.status === query.status).sort((x, y) => (x.status === y.status ? y.criado_em.localeCompare(x.criado_em) : x.status === 'a_emitir' ? -1 : 1)));
      }
      if (metodo === 'POST' && !b) { const n = F.criarNota(d, body, agora(), H); await gravar(store, 'notas', n); return ok(n, 201); }
      if (metodo === 'PUT' && b) {
        const ex = d.mapa.notas.get(b);
        if (!ex) throw new F.ErroValidacao('Nota não encontrada.', 404);
        const n = F.atualizarNota(d, ex, body); await gravar(store, 'notas', n); return ok(n);
      }
      if (metodo === 'DELETE' && b) { if (!d.mapa.notas.get(b)) throw new F.ErroValidacao('Nota não encontrada.', 404); await excluir(store, 'notas', b); return ok({ ok: true }); }
    }

    // vínculos para as listas: quais parcelas têm recibo, anexos e nota
    if (a === 'vinculos' && metodo === 'GET') {
      const recibos = {}, anexos = {}, notas = {};
      for (const r of d.recibos) recibos[r.parcela_id] = r.id;
      for (const x of d.anexos) { const k = x.vinculo.tipo === 'parcela' ? x.vinculo.id : x.lancamento_id; if (k) { anexos[k] ??= { total: 0, nota_fiscal: 0, comprovante: 0 }; anexos[k].total++; if (x.categoria === 'nota_fiscal') anexos[k].nota_fiscal++; if (x.categoria === 'comprovante') anexos[k].comprovante++; } }
      for (const n of d.notas) notas[n.lancamento_id] = n.status;
      return ok({ recibos, anexos, notas });
    }
    if (a === 'busca' && metodo === 'GET') return ok(F.buscar(d, query.q, H));

    // ----- lançamentos e parcelas -----
    if (a === 'parcelas' && !b && metodo === 'GET') return ok(F.listarParcelas(d, filtrosParcela(query), H));
    if (a === 'parcelas.csv' && metodo === 'GET') {
      const r = F.listarParcelas(d, { ...filtrosParcela(query), todos: true }, H);
      return csv('lancamentos.csv', [
        ['Nome', 'Valor', 'Valor pago', 'Em aberto', 'Vencimento', 'Data de pagamento', 'Pessoa', 'Categoria', 'Projeto', 'Nota fiscal', 'Status'],
        ...r.itens.map((p) => [p.nome, reais(p.valor_cents), reais(p.valor_pago_cents), reais(p.aberto_cents), p.vencimento, p.data_pagamento || '',
          p.pessoa_nome, p.categoria_nome, p.contrato_codigo, p.nota_fiscal, STATUS_TXT[p.status]])]);
    }
    // Importação das planilhas: com simular=true só mostra o que seria criado.
    if (a === 'importacao' && metodo === 'POST') {
      if (!Array.isArray(body.linhas) || !body.linhas.length) throw new F.ErroValidacao('Envie as linhas das planilhas.');
      const r = montarImportacao(d, body.linhas, { agora: agora(), hoje: H, clientes: Array.isArray(body.clientes) ? body.clientes : [], desde: body.desde || null });
      if (!body.simular) await gravarImportacao(store, r.novos);
      return ok({ simulado: !!body.simular, resumo: r.resumo, avisos: r.avisos.slice(0, 50) });
    }
    if (a === 'lancamentos' && !b && metodo === 'POST') {
      const l = F.criarLancamento(d, body, agora());
      await gravar(store, 'lancamentos', l);
      // cliente pediu nota fiscal: já entra na fila de emissão
      if (l.nf_solicitada && l.tipo === 'receita') { d.lancamentos.push(l); d.mapa.lancamentos.set(l.id, l); await gravar(store, 'notas', F.criarNota(d, { lancamento_id: l.id }, agora(), H)); }
      return ok({ id: l.id }, 201);
    }
    if (a === 'lancamentos' && b && metodo === 'PUT') {
      const l = F.editarLancamento(d, b, body);
      await gravar(store, 'lancamentos', l);
      return ok({ ok: true });
    }
    if (a === 'lancamentos' && b && metodo === 'DELETE') {
      if (!d.mapa.lancamentos.get(b)) throw new F.ErroValidacao('Lançamento não encontrado.', 404);
      await excluir(store, 'lancamentos', b);
      return ok({ ok: true });
    }
    if (a === 'parcelas' && b && metodo === 'POST' && ['baixa', 'estorno'].includes(c)) {
      const l = c === 'baixa' ? F.baixarParcela(d, b, body) : F.estornarParcela(d, b);
      await gravar(store, 'lancamentos', l);
      return ok({ ok: true });
    }
    if (a === 'parcelas' && b && metodo === 'PUT') {
      await gravar(store, 'lancamentos', F.editarParcela(d, b, body));
      return ok({ ok: true });
    }

    // ----- contas e transferências -----
    if (a === 'contas-saldos' && metodo === 'GET') return ok(F.saldoContas(d, null, H));
    if (a === 'contas' && b && c === 'extrato' && metodo === 'GET') return ok(F.extratoConta(d, b, H));
    if (a === 'transferencias' && !b && metodo === 'GET') return ok(F.listarTransferencias(d, query));
    if (a === 'transferencias' && !b && metodo === 'POST') {
      const t = F.criarTransferencia(d, body, agora());
      await gravar(store, 'transferencias', t);
      return ok({ id: t.id }, 201);
    }
    if (a === 'transferencias' && b && metodo === 'DELETE') {
      await excluir(store, 'transferencias', b);
      return ok({ ok: true });
    }

    // ----- dashboard e relatórios -----
    if (metodo === 'GET') {
      if (a === 'painel') return ok(F.painel(d, H));
      if (a === 'fluxos') return ok(F.fluxos(d, H));
      if (a === 'a-receber') return ok(F.aReceber(d, query, H));
      if (a === 'clientes') return ok(F.clientes(d, query, H));
      if (a === 'sugestoes-codigo') return ok(F.sugestoesCodigo(d, H));
      if (a === 'resumo') return ok(F.resumo(d, query, H));
      if (a === 'pagamentos-cliente') return ok(F.pagamentosCliente(d, query, H));
      if (a === 'relatorios' && b === 'fluxo-caixa') return ok(F.fluxoCaixa(d, ano(query), H));
      if (a === 'relatorios' && b === 'dre') return ok(F.dre(d, ano(query), { regime: query.regime }, H));
      if (a === 'relatorios' && b === 'resultados') return ok(F.resultadosGerais(d, query, H));
      if (a === 'relatorios' && b === 'resultados-projeto') return ok(F.resultadosPorProjeto(d, query, H));
      if (a === 'relatorios' && b === 'outros') return ok(F.outrosRelatorios(d, query, H));
      if (a === 'relatorios' && b === 'outros.csv') {
        const r = F.outrosRelatorios(d, query, H);
        return csv('relatorio.csv', [['Nome', 'Lançamentos', 'Valor', 'Pago', 'Em aberto'],
          ...r.itens.map((i) => [i.nome, i.qtd, reais(i.valor_cents), reais(i.pago_cents), reais(i.aberto_cents)]),
          ['Total', r.total.qtd, reais(r.total.valor_cents), reais(r.total.pago_cents), reais(r.total.aberto_cents)]]);
      }
    }
    return ok({ erro: 'Rota não encontrada.' }, 404);
  } catch (e) {
    if (e instanceof F.ErroValidacao) return ok({ erro: e.message }, e.status);
    console.error('erro na API', metodo, req.rota, e);
    return ok({ erro: 'Erro interno.' }, 500);
  }
}
