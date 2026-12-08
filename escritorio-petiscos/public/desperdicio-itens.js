// Itens do controle de desperdício: a base do dia mais os pratos do cardápio (cardapio-dados.js).
// Usado pela página da equipe (desperdicio.html) e pela aba Desperdício do painel.
window.desperdicioGrupos = function () {
  const C = window.CARDAPIO_CASA || {};
  const nomes = (lista) => (lista || []).map((i) => (Array.isArray(i) ? i[0] : i.nome)).filter(Boolean);
  const grupos = [
    { titulo: "Base do dia", itens: ["Arroz cozido", "Feijão cozido", "Feijão preto cozido", "Farofa", "Batata frita", "Salada", "Mistura do dia", "Prato do dia", "Picadinho"] },
    { titulo: "Pratos executivos", itens: ((C.executivos && C.executivos.grupos) || []).flatMap((g) => nomes(g.itens)) },
    { titulo: "Especiais da semana", itens: (C.especiais || []).flatMap((e) => nomes(e.itens)) },
    { titulo: "Da chapa", itens: nomes(C.chapa && C.chapa.itens) },
  ];
  const vistos = new Set();
  return grupos
    .map((g) => ({ titulo: g.titulo, itens: g.itens.filter((n) => !vistos.has(n) && vistos.add(n)) }))
    .filter((g) => g.itens.length);
};
