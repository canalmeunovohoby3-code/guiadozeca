# Página de vendas — Saindo do Vermelho com o Zeca

Página de vendas estática, responsiva e sem dependências de framework, criada dentro do projeto **PRODUTO CANAL** como uma pasta separada. Ela reaproveita a identidade visual, o Zeca, a capa e os materiais gráficos já produzidos no kit.

> **Status:** publicado em **https://guiadozeca.vercel.app**, checkout configurado para **https://pay.kiwify.com.br/gn9k50E**, Meta Pixel **457010072156951** instalado (PageView + InitiateCheckout) e GoatCounter integrado no `<head>` da página de vendas. O total de visitas no rodapé aparece somente quando o contador público do GoatCounter retorna um número válido. Repositório: `canalmeunovohoby3-code/guiadozeca` (branch `main`).

---

## 1. Como visualizar

Abra `index.html` diretamente no navegador ou rode um servidor local simples na pasta:

```powershell
# a partir desta pasta
python -m http.server 8080
# depois acesse http://localhost:8080
```

A página funciona via `file://` também (os scripts não usam `fetch`).

Para ver a prévia organizada para aprovação, abra **`preview/index.html`**. Ela reúne capturas reais em desktop (1440 px) e celular (390 px), além da página completa.

---

## 2. Configuração do checkout (fonte única)

Todo o comportamento de compra está em **`js/config.js`**:

```js
window.LP_CONFIG = {
  CHECKOUT_URL: "https://pay.kiwify.com.br/gn9k50E",
  PRICE_LABEL: "R$ 27,90",
  OPEN_IN_NEW_TAB: false
};
```

- **`CHECKOUT_URL`** — link completo do checkout da Kiwify. Todos os botões com `data-checkout` recebem esse endereço automaticamente. O checkout configurado atualmente é **https://pay.kiwify.com.br/gn9k50E** (verificado com resposta HTTP 200).
- **`PRICE_LABEL`** — texto do preço exibido em todos os pontos da página (hero, oferta, CTA final, barra mobile).
- **`OPEN_IN_NEW_TAB`** — `false` abre na mesma aba (recomendado); `true` abre em nova aba.

### Se o link for removido ou voltar ao placeholder

Se `CHECKOUT_URL` ficar vazio, inválido ou com o texto `COLOQUE_AQUI_O_LINK_DO_CHECKOUT_KIWIFY`, os botões apontam para `#oferta` e, ao clicar, exibem um aviso discreto: *“O link do checkout ainda não foi configurado…”*. Nada navega e nenhum dado é enviado. Também funciona como fallback se o JavaScript estiver desativado: os botões rolam até a oferta.

### Botões de compra (5 no total)

1. Header fixo — “Quero meu kit”
2. Hero — “Quero começar a organizar minhas dívidas”
3. Seção de oferta — “Quero meu kit completo”
4. CTA final após o FAQ — “Quero meu kit completo”
5. Barra fixa mobile — “Quero meu kit” (aparece ao rolar; some na oferta, no CTA final e no rodapé)

Todos usam o mesmo `CHECKOUT_URL`. Não há formulário, cadastro, login ou etapa intermediária.

---

## 2.1 Pixel da Meta

- **Pixel ID:** `457010072156951`.
- **Código base:** colado no `<head>` de **todas as páginas HTML** do site (`index.html` e `preview/index.html`), com `fbq('init', '457010072156951')` e `fbq('track', 'PageView')` no carregamento, além do fallback `<noscript>`.
- **InitiateCheckout:** disparado em `js/main.js` no clique de qualquer botão com `data-checkout` (os 5 CTAs de compra), somente quando o checkout real está configurado. Envia `content_name: "Saindo do Vermelho com o Zeca"`, `content_category: "Kit digital"`, `content_type: "product"`, `value` (derivado de `PRICE_LABEL`, atualmente `27.9`) e `currency: "BRL"`.
- **Purchase e demais eventos de checkout:** devem ser configurados pela integração do Pixel/API de Conversões na Kiwify, no checkout `pay.kiwify.com.br`. A página de vendas não dispara `Purchase` (a compra acontece fora dela).
- **Importante:** com o checkout em placeholder, o `InitiateCheckout` não é disparado (não houve intenção real de compra). O layout, os textos e o preço não foram alterados pela instalação.
- **Como conferir:** abra a página publicada com o Meta Pixel Helper (ou Gerenciador de Eventos > Testar eventos) e verifique `PageView` ao carregar e `InitiateCheckout` ao clicar em um botão de compra.

---

## 2.2 Contador de visitas (GoatCounter)

- **Script global:** o código exato solicitado foi colado no `<head>` de `index.html`:

  ```html
  <script data-goatcounter="https://juroqueaprendi.goatcounter.com/count"
          async src="//gc.zgo.at/count.js"></script>
  ```

  O `preview/index.html` foi deixado sem o GoatCounter de propósito, para que visitas internas de aprovação não entrem na contagem da página de vendas.
- **Contador no rodapé:** `js/main.js` (`setupVisitCounter`) consulta `https://juroqueaprendi.goatcounter.com/counter/TOTAL.json` (total do site no GoatCounter) e só exibe o bloco `#visitCounter` quando a resposta é HTTP 200 com um `count` numérico válido. Em erro de rede, CORS, HTTP (ex.: 403) ou resposta inválida, o bloco permanece oculto — nenhum número é inventado ou simulado.
- **Visual:** texto pequeno em `css/styles.css` (`.footer-visits`), com ícone de olho em SVG, alinhado ao rodapé existente e oculto por padrão (`hidden`).
- **Filtros de bots:** a contagem é feita exclusivamente pelo `count.js` oficial do GoatCounter, que aplica os filtros de bots do próprio serviço no servidor. Não há contagem própria no código.
- **Pré-requisito para o número aparecer:** no painel do GoatCounter (site `juroqueaprendi`), ativar **Settings → Visitor counter → “Allow adding visitor counts on your website”**. Sem isso, o endpoint público responde **403** e o contador permanece oculto (comportamento correto e testado). O endpoint é cacheado pelo GoatCounter por até ~4 horas, então o número pode demorar a atualizar.

---

## 2.3 CTAs de compra, barra mobile e garantia

- **Novo CTA no hero:** abaixo de “Kit completo por R$ 27,90” há o botão grande **“QUERO MEU KIT COMPLETO”** (`data-checkout`), com a linha de garantia logo abaixo. O CTA original do hero foi mantido.
- **Barra fixa no celular:** em telas até 900 px, a barra inferior fica **sempre visível durante a rolagem**, com “Kit completo por R$ 27,90” e o botão **“QUERO O MEU”** (`data-checkout`). O texto de segurança/garantia não foi adicionado à barra para mantê-la compacta.
- **Garantia:** a linha “🛡️ Garantia de 7 dias: se não for pra você, devolvemos seu dinheiro.” aparece abaixo dos botões do hero, da oferta e do CTA final. Antes do FAQ foi incluída a seção curta `#garantia` com o texto completo de garantia incondicional de 7 dias.
- **Pixel:** os novos botões também usam `data-checkout`; portanto, todos os 6 CTAs disparam `InitiateCheckout` no clique, além do `PageView` no carregamento.
- **Placeholder:** com o checkout em placeholder, os novos botões seguem o mesmo comportamento dos demais (aviso, sem navegar e sem InitiateCheckout).

---

## 3. Estrutura de arquivos

```
SITE-SAINDO-DO-VERMELHO/
├─ index.html                  # página completa (HTML semântico)
├─ favicon.png                 # ícone da aba
├─ css/styles.css              # tokens, componentes, animações e responsividade
├─ js/config.js                # ← checkout, preço e comportamento de abertura
├─ js/main.js                  # checkout, header, FAQ, reveal, CTA mobile, toast
├─ assets/
│  ├─ img/                     # capa do produto, capas dos 4 PDFs, páginas reais, logo, OG
│  ├─ zeca/                    # Zeca em PNG transparente (otimizado a partir dos originais)
│  └─ fonts/                   # Bricolage Grotesque + DM Sans (WOFF2 local, OFL)
├─ preview/                    # capturas finais + apresentaçao.html para aprovação
├─ qa/                         # scripts de teste e relatórios (não fazem parte da página)
└─ README.md
```

### Arquivos do kit reaproveitados

- Capas dos 4 PDFs (`FONTES/assets/comercial/capa_*.png`) → `assets/img/capa-*.png`. No hero elas aparecem em uma única composição (Zeca ao centro + 4 capas em leque); na solução, cada capa acompanha uma página interna real.
- Páginas internas reais e preenchidas (`pagina-guia.png`, `pagina-desafio.png`, `pagina-kit.png`, `pagina-mapa.png`), usadas nos cards de materiais.
- Página real do bônus “Antes de parcelar” (`PDFS/04_Mapa_das_Dividas.pdf`, página 6) → `assets/img/pagina-bonus.png`, usada como visual da oferta.
- `IMAGENS_COMERCIAIS/01_Kit_Completo.png` → `assets/img/kit-completo.png` (imagem de Open Graph).
- Zeca: `zeca_02_boas_vindas` (hero, apresentando os PDFs), `zeca_07_preocupado_boletos` (problema), `zeca_13_caminhando_jornada` (como funciona), `zeca_05_positivo_parabens` (oferta), `zeca_01_atencao_cima` (FAQ), além do Zeca nas capas dos PDFs. Todos os PNGs foram recortados/redimensionados com transparência preservada.
- Logo `LOGO.png` → `assets/img/logo.png` e `favicon.png`.

Os PDFs originais não foram alterados nem regerados nesta etapa.

---

## 4. Seções da página e intenção de cada uma

1. **Hero (`#inicio`)** — chamada emocional (“O salário cai, as contas chegam… e parece que o dinheiro nunca é suficiente?”), subtexto, CTA principal e composição visual com o Zeca de braços abertos apresentando os quatro PDFs reais em leque, sem repetir a capa do produto. Inclui selo de preço, compra segura via Kiwify e compatibilidade.
2. **Problema (`#problema`)** — três situações curtas e reconhecíveis + painel de acolhimento com o Zeca preocupado: “Se você se identificou, não precisa se desesperar…”.
3. **Solução (`#kit`)** — apresentação do kit e dos quatro materiais reais (Guia Principal em destaque + Desafio, Kit de Negociação e Mapa das Dívidas), com capas e páginas internas reais, benefícios fiéis aos PDFs, barra de recursos interativos e aviso de compatibilidade de leitores.
4. **Como funciona (`#como-funciona`)** — três passos simples, Zeca caminhando, reforço de que é digital e pode ser usado no celular, computador ou impresso.
5. **Oferta (`#oferta`)** — kit completo por **R$ 27,90**, lista do que está incluído, CTA e aviso de checkout seguro da Kiwify. O visual mostra a página real do bônus “Antes de parcelar” com o selo de bônus e o Zeca positivo — sem repetir as capas dos PDFs. Sem preço riscado, desconto, urgência ou bônus inventado.
6. **Dúvidas frequentes (`#duvidas`)** — acordeão acessível com 8 perguntas, incluindo a resposta honesta sobre quitação em 30 dias, e CTA final.
7. **Rodapé** — marca, navegação curta, aviso educativo e direitos autorais.

A copy não usa depoimentos, estatísticas, contadores, escassez artificial, promessas de quitação, enriquecimento ou desconto garantido. Os únicos números citados são os que existem nos materiais (páginas, capítulos, missões, mensagens, perguntas, fichas, propostas e preço).

---

## 5. Interatividade e acessibilidade

- **Menu fixo** com quatro âncoras e CTA; em telas menores, os links são ocultados e ficam apenas marca + CTA (mais a barra fixa inferior ao rolar).
- **Rolagem suave** via CSS (`scroll-behavior: smooth`) com `scroll-margin-top` para as seções não ficarem sob o header.
- **FAQ** com `<button>` + `aria-expanded`, `aria-controls`, `aria-hidden` e região rotulada; animação por `grid-template-rows`; fecha as demais ao abrir uma.
- **Animações de entrada** com `IntersectionObserver` e atraso escalonado; são desativadas em `prefers-reduced-motion`.
- **Barra fixa mobile** com preço + botão; aparece após o hero, some quando a oferta, o CTA final ou o rodapé estão visíveis, e atualiza `aria-hidden`/`tabindex`.
- **Foco visível**, link “pular para o conteúdo”, textos alternativos nas imagens informativas, botões com alvos de toque ≥ 44 px.
- Sem bibliotecas de terceiros no navegador: apenas HTML, CSS e JavaScript puro.

---

## 6. Responsividade e desempenho

- Layout testado em **320, 360, 390, 414, 480, 768, 820, 900, 1024, 1280, 1440 e 1920 px** sem rolagem horizontal.
- A composição do kit no hero é feita em CSS (Zeca ao centro + quatro capas reais em leque + selo), sem cortar os materiais; em telas pequenas ela se reorganiza abaixo do texto. A oferta usa uma página real do bônus, evitando repetição de capas ao longo da página.
- Cards de materiais mudam de 3 colunas → 1 coluna com mídia no topo no celular.
- Fontes locais em WOFF2 (subset latim) e pré-carregamento das duas fontes principais.
- Imagens com `width`/`height` para evitar layout shift, `fetchpriority="high"` na capa do hero e `loading="lazy"` nas demais.
- Peso inicial aproximado: ~1,1 MB (hero + fontes + CSS/JS). O restante das imagens carrega sob demanda.

---

## 7. Testes realizados

Scripts em `qa/` (usam o Chrome instalado e `playwright-core`). No projeto original, o caminho alternativo aponta para `../SAINDO-DO-VERMELHO/FONTES/node_modules`; em um clone isolado do repositório, rode `npm install` uma vez:

```powershell
npm install
node qa/interaction-test.mjs   # 105 verificações automatizadas
node qa/capture.mjs            # screenshots e relatório visual (desktop, laptop, tablet, mobile, 320px)
node qa/sections.mjs           # capturas por seção em desktop e mobile
```

Resultados da última execução:

- **105/105 testes aprovados** (`qa/interaction-report.json`):
  - Config real: `CHECKOUT_URL` é uma URL https da Kiwify, os 5 CTAs usam esse link e o preço aparece como R$ 27,90 em todos os pontos.
  - Pixel: código base no `<head>` com o ID 457010072156951, `init` + `PageView` no carregamento (na página e na prévia), `InitiateCheckout` no clique do CTA (com valor 27.9 e moeda BRL) e nenhum disparo quando o checkout está em placeholder. Nos testes, o `fbq` é substituído por um stub para não enviar eventos reais à Meta.
  - GoatCounter: script exato no `<head>`, contador visível no rodapé com o número retornado pelo endpoint simulado (`1.234 visitas`, ícone de olho), singular “1 visita” e oculto em resposta inválida, campo ausente ou HTTP 403. Nos testes, o `count.js` e o endpoint são simulados para não gerar visitas reais.
  - 12 larguras sem rolagem horizontal; header, CTA e palco do hero dentro da tela em todas; imagens visíveis carregadas.
  - FAQ: 8 perguntas, abertura/fechamento, fecha as demais, funciona com Enter; ARIA consistente.
  - Links internos com destino válido; 5 CTAs de checkout.
  - Navegação suave posiciona a seção abaixo do header fixo.
  - Modo placeholder: clique mostra aviso e não navega.
  - Modo configurado (URL de teste interceptada): todos os CTAs recebem a URL e o clique abre o checkout.
  - CTA fixo mobile: oculto no topo, aparece ao rolar, some na oferta/CTA final e reaparece; oculto no desktop.
  - Sem erros de console ou de JavaScript.
- **Sem imagens quebradas** nas larguras testadas (`qa/visual-report.json`).
- Capturas revisadas visualmente em desktop e celular: hero, problema, kit, como funciona, oferta, FAQ, CTA final e rodapé.

---

## 8. Checklist antes de publicar

1. Checkout já configurado em `js/config.js` com `https://pay.kiwify.com.br/gn9k50E`; se o link mudar, editar apenas `CHECKOUT_URL`.
2. Confirmar se o preço no checkout é R$ 27,90; se mudar, atualizar `PRICE_LABEL`.
3. Decidir `OPEN_IN_NEW_TAB` (`false` por padrão).
4. Ao publicar em um domínio, transformar `og:image` em URL absoluta (ex.: `https://seudominio.com.br/assets/img/kit-completo.png`) e, se quiser, adicionar `og:url`.
5. Revisar a política de garantia exibida na Kiwify; a página não menciona garantia nem prazo promocional.
6. Não publicar antes da aprovação.

---

## 9. Limitações e observações

- A página não processa pagamentos: apenas direciona ao checkout da Kiwify.
- Rastreadores instalados: Meta Pixel 457010072156951 (PageView e InitiateCheckout) e GoatCounter (contagem de visitas da página de vendas). Não há cookies próprios, formulários ou outros pixels no código. Eventos de compra (Purchase) devem ser configurados na integração da Kiwify; se outros pixels forem adicionados, incluir o aviso de privacidade correspondente.
- O visual usa retratos e cenas do Zeca já existentes; nenhuma ilustração foi redesenhada ou alterada.
- O FAQ menciona Adobe Acrobat Reader e Xodo apenas como exemplos de leitores compatíveis com formulários; o material não afirma que todos os aplicativos móveis salvam os campos — pelo contrário, orienta imprimir ou usar as linhas manuais quando necessário.
- O checkout já está configurado para `https://pay.kiwify.com.br/gn9k50E`. Se o link for alterado para o placeholder, os botões passam a exibir o aviso em vez de navegar (comportamento coberto pelos testes).

---

## 10. Créditos

- Marca, Zeca, capas e PDFs: **Juro que Aprendi** (arquivos fornecidos no projeto).
- Fontes: Bricolage Grotesque e DM Sans (SIL Open Font License 1.1).
- Página, copy e testes: produzidos para este projeto.
