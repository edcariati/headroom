#!/usr/bin/env python3
"""Preenche a 1ª aba (Proposta_Constr_Individual) da PCI da Caixa a partir de um JSON.

Uso:
  python3 preencher_pci.py --modelo PCI.xls --dados dados.json --saida PCI_CLIENTE.xls [--poligonal mapa.jpg]

Requisitos: LibreOffice (soffice) e python3-uno. Mantém as macros do .xls original.
Só escreve nas células que a Caixa deixa abertas para preenchimento.
Campos ausentes no JSON são LIMPOS (evita sobrar dado do cliente anterior).
NUNCA versionar o dados.json nem o .xls preenchido (dados pessoais).
"""
import argparse, json, os, subprocess, sys, time

# campo -> (célula, tipo) ; tipo: s=texto, n=número
def _pessoa(prefixo, linha, rt=False):
    m = {f"{prefixo}_nome": (f"G{linha}", "s"), f"{prefixo}_email": (f"{'Q' if rt else 'Y'}{linha}", "s"),
         f"{prefixo}_cpf": (f"AK{linha}", "s"), f"{prefixo}_ddd": (f"AQ{linha}", "n"),
         f"{prefixo}_tel": (f"AS{linha}", "s")}
    if rt:
        m[f"{prefixo}_registro"] = (f"AB{linha}", "s"); m[f"{prefixo}_uf"] = (f"AI{linha}", "s")
    return m

CAMPOS = {}
CAMPOS.update(_pessoa("proponente", 44))
CAMPOS.update(_pessoa("rt_projeto", 47, True))
CAMPOS.update(_pessoa("rt_execucao", 50, True))
CAMPOS.update({
    "endereco": ("G54", "s"), "complemento": ("AJ54", "s"), "bairro": ("G56", "s"), "cep": ("V56", "s"),
    "municipio": ("AA56", "s"), "uf": ("AV56", "s"), "matricula": ("G58", "n"), "cartorio": ("M58", "s"),
    "hemisferio_lat": ("X58", "s"), "finalidade": ("AQ58", "s"),
    "st_matricula": ("Q63", "s"), "st_projeto_legal": ("AL63", "s"), "st_alvara": ("Q64", "s"),
    "terreno_proprio": ("AR64", "s"), "st_art_projeto": ("Q65", "s"), "art_projeto": ("AF65", "n"),
    "st_art_execucao": ("Q66", "s"), "art_execucao": ("AF66", "n"), "st_projeto_aprovado": ("Q67", "s"),
    "area_coberta": ("G73", "n"), "area_permeavel": ("N73", "n"), "area_acessoria": ("U73", "n"),
    "area_terreno": ("AJ73", "n"), "valor_terreno": ("AR73", "n"), "destinacao": ("O74", "s"),
    "valor_imovel": ("AK74", "n"), "sistema_construtivo": ("S75", "s"), "sistema_descricao": ("Q80", "s"),
    "eps": ("AB81", "s"), "montagem_paredes": ("AP81", "s"), "paredes_estruturais": ("Q84", "s"),
    "tipo_formas": ("AA84", "s"), "formas_permanecem": ("AS84", "s"), "selo_opt": ("Y93", "s"),
    "selo_doc": ("AS93", "s"), "padrao_acabamento": ("M96", "s"), "implantacao": ("AM96", "s"),
    "cobertura": ("G98", "s"), "teto": ("V98", "s"), "pavimentos": ("AC98", "n"), "quartos": ("AF98", "n"),
    "suites": ("AI98", "n"), "salas": ("AL98", "n"), "vagas": ("AO98", "n"), "tipo_vagas": ("AR98", "s"),
    "acab_externo": ("G100", "s"), "loucas_metais": ("V100", "s"), "area_servico": ("AC100", "s"),
    "cozinha": ("AI100", "s"), "acab_interno": ("G102", "s"), "paredes_paineis": ("V102", "s"),
    "calefacao": ("AC102", "s"), "agua_quente": ("AI102", "s"), "sustentabilidade": ("AP102", "s"),
    "rev_parede_molhada": ("G104", "s"), "rev_piso_seco": ("O104", "s"), "rev_piso_molhado": ("V104", "s"),
    "divisao_interna": ("AC104", "s"), "esq_externas": ("G106", "s"), "esq_internas": ("O106", "s"),
    "abastecimento_agua": ("V106", "s"), "drenagem": ("G108", "s"), "esgoto": ("O108", "s"),
    "energia_alternativa": ("V108", "s"), "executor": ("AN140", "s"), "bdi": ("X141", "n"),
    "prazo_meses": ("T161", "n"), "pre_executado": ("AS161", "n"), "prazo_justificativa_tem": ("M163", "s"),
    "prazo_justificativa": ("AA163", "s"), "local_data": ("H258", "s"),
})
LIMPAR_EXTRA = ["AH64", "T58", "Y58"]  # validade do alvará e coordenadas (preenchidas abaixo se houver)

def dms(d):
    d = abs(d); g = int(d); m = int((d - g) * 60); s = round(((d - g) * 60 - m) * 60, 1)
    if s >= 60: s, m = 0, m + 1
    return f"{g}°{m:02d}'{s:04.1f}\""

def conectar():
    import uno
    local = uno.getComponentContext()
    res = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
    for _ in range(20):
        try:
            return res.resolve("uno:socket,host=localhost,port=2002;urp;StarOffice.ComponentContext")
        except Exception:
            time.sleep(1.5)
    sys.exit("Não consegui conectar ao LibreOffice.")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--modelo", required=True); ap.add_argument("--dados", required=True)
    ap.add_argument("--saida", required=True); ap.add_argument("--poligonal")
    a = ap.parse_args()
    d = json.load(open(a.dados, encoding="utf-8"))
    subprocess.Popen(["soffice", "--headless", "--invisible", "--norestore",
                      "--accept=socket,host=localhost,port=2002;urp;"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    import uno
    from com.sun.star.beans import PropertyValue
    from com.sun.star.awt import Size, Point
    ctx = conectar()
    desk = ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx)
    def pv(n, v):
        p = PropertyValue(); p.Name = n; p.Value = v; return p
    doc = desk.loadComponentFromURL("file://" + os.path.abspath(a.modelo), "_blank", 0, (pv("Hidden", True),))
    sh = doc.Sheets.getByName("Proposta_Constr_Individual")
    cel = lambda c: sh.getCellRangeByName(c)
    for k, (c, t) in CAMPOS.items():
        v = d.get(k)
        if v in (None, ""): cel(c).clearContents(23)
        elif t == "n": cel(c).setValue(float(v))
        else: cel(c).setString(str(v))
    for c in LIMPAR_EXTRA: cel(c).clearContents(23)
    if d.get("validade_alvara"): cel("AH64").setString(d["validade_alvara"])
    if d.get("latitude") is not None:
        cel("T58").setString(dms(d["latitude"])); cel("X58").setString("S" if d["latitude"] < 0 else "N")
        cel("Y58").setString(dms(d["longitude"]))
    custos = d.get("custos", [])
    for i in range(19):
        c = cel(f"AB{120+i}")
        if i < len(custos) and custos[i]: c.setValue(float(custos[i]))
        else: c.clearContents(23)
    for r in range(166, 190): cel(f"AI{r}").clearContents(23)
    for i, v in enumerate(d.get("cronograma", [])): cel(f"AI{166+i}").setValue(float(v))
    # colunas auxiliares A-D das linhas de documentos (seguem o padrão da planilha)
    ok = lambda s: s == "Apresentado"
    cel("A63").setValue(1 if ok(d.get("st_matricula")) else 4); cel("B63").setString("Sim" if ok(d.get("st_matricula")) else "Falta")
    cel("C63").setValue(1 if ok(d.get("st_projeto_legal")) else 4); cel("D63").setString("Sim" if ok(d.get("st_projeto_legal")) else "Falta")
    cel("A64").setValue(1 if ok(d.get("st_alvara")) else 4); cel("B64").setString("Sim" if ok(d.get("st_alvara")) else "Falta")
    # poligonal: remove a imagem do modelo anterior e insere a nova
    dp = sh.DrawPage
    for i in range(dp.Count - 1, -1, -1):
        if dp.getByIndex(i).Name == "Imagem 4": dp.remove(dp.getByIndex(i))
    if a.poligonal:
        img = doc.createInstance("com.sun.star.drawing.GraphicObjectShape"); dp.add(img)
        img.GraphicURL = "file://" + os.path.abspath(a.poligonal)
        from PIL import Image
        w, h = Image.open(a.poligonal).size
        H = 8300; W = int(H * w / h)
        img.Size = Size(W, H); img.Name = "Imagem 4"; img.Anchor = cel("G194")
        img.Position = Point(159 + (20391 - W) // 2, 65469 + 80)
    doc.calculateAll()
    g = lambda c: cel(c).String
    print("Custo total:", g("AB140"), "| BDI:", g("AB141"), "| Total produção:", g("AP152"))
    print("Incidências OK:", sum(1 for r in range(120, 140) if g(f"AX{r}") == "OK"), "de 19 | alertas:",
          [g(f"AX{r}") for r in range(120, 140) if g(f"AX{r}") not in ("", "OK")])
    print("Prazo (ATENÇÃO se preenchido):", repr(g("Z161")), "| prazo mín/normal/máx:", g("BH158"), g("BF158"), g("BD158"))
    print("Cronograma:", [(g(f"AI{r}"), g(f"AX{r}")) for r in range(166, 190) if g(f"AI{r}")])
    doc.storeToURL("file://" + os.path.abspath(a.saida), (pv("FilterName", "MS Excel 97"),))
    doc.close(True)
    print("Salvo em", a.saida)

if __name__ == "__main__":
    main()
